"""Refresh only public music metadata for SIMBAR's verified channel allowlist."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
import argparse
import json
import re
import urllib.request
import xml.etree.ElementTree as ET

CHANNELS = {
    'freewill': 'UCJN57Vnrbug9h5zeWdmy0Rw',
    'julywantsmore': 'UCSxn3sL8rqXwlTW2J0WsoQw',
    'the-fix': 'UC3R95aJVMErCj9bPfHTBPFQ',
    'the-volunteers': 'UCVlcbGb0bA8Db7DAZVuIPJw',
    'polyamory': 'UCjDL85GXpV7VP6MhQUrNbUQ',
    'silica-gel': 'UCXteMTpHAvyDP05G0QULuZA',
    'se-so-neon': 'UCpltpdgUIrAlf5oPmHslyLQ',
    'hyukoh': 'UCuvdmRlSWAlwB_rJZgg1cmQ',
    'the-black-skirts': 'UCMywBcgtpid_7bWQP-pEn2w',
}
ATOM = 'http://www.w3.org/2005/Atom'
YT = 'http://www.youtube.com/xml/schemas/2015'
VIDEO = re.compile(r'^[A-Za-z0-9_-]{11}$')
INCLUDE = re.compile(r'\b(?:mv|m\s*/\s*v|music video|official (?:audio|video|visualizer)|live|lyric video|visuali[sz]er|full album)\b|\ubba4\uc9c1\ube44\ub514\uc624|\ub77c\uc774\ube0c|\uacf5\uc5f0|\uc5f0\uc8fc', re.I)
EXCLUDE = re.compile(r'\b(?:private|unlisted|draft|teaser|trailer|preview|interview|shorts?|behind|vlog|cover|remix|reaction|q\s*&\s*a|epk|highlight|after movie)\b|\ube44\uacf5\uac1c|\ubbf8\uacf5\uac1c|\uc608\uace0|\ud2f0\uc800|\uc778\ud130\ubdf0|\ucee4\ubc84|\uc1fc\uce20', re.I)
SPECIAL = {'silica-gel': {'A9O5ORlcQS0'}, 'the-black-skirts': {'Yay61n44nA0'}}
FEED = 'https://www.youtube.com/feeds/videos.xml?channel_id='
LIVE = 'https://jtsgrit0.github.io/simbar_63/showcase-latest.json'


def get(url):
    headers = {'User-Agent': 'Python-urllib/3.12'}
    if url.startswith(FEED):
        headers['Origin'] = 'https://jtsgrit0.github.io'
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=9) as response:
        data = response.read(262145)
    if len(data) > 262144:
        raise ValueError('Response too large')
    return data


def date(value):
    parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if parsed.tzinfo is None:
        raise ValueError('Missing timezone')
    return parsed


def stamp(value):
    return value.astimezone(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')


def parse(data, artist, channel, now):
    if b'<!DOCTYPE' in data.upper() or b'<!ENTITY' in data.upper():
        raise ValueError('Unexpected XML declaration')
    root = ET.fromstring(data)
    if root.tag != '{'+ATOM+'}feed' or root.findtext('{'+YT+'}channelId') not in (channel, channel[2:]):
        raise ValueError('Unexpected channel')
    candidates = []
    for entry in root.findall('{'+ATOM+'}entry'):
        vid = entry.findtext('{'+YT+'}videoId', '')
        title = entry.findtext('{'+ATOM+'}title', '')
        link = entry.find('{'+ATOM+'}link')
        if (not VIDEO.fullmatch(vid) or entry.findtext('{'+YT+'}channelId') != channel
                or link is None or link.get('href') != 'https://www.youtube.com/watch?v='+vid
                or EXCLUDE.search(title) or not (INCLUDE.search(title) or vid in SPECIAL.get(artist, set()))):
            continue
        try:
            published = date(entry.findtext('{'+ATOM+'}published', ''))
        except ValueError:
            continue
        if published <= now:
            candidates.append((published, vid))
    if not candidates:
        return None
    published, vid = max(candidates)
    return {'videoId': vid, 'publishedAt': stamp(published), 'checkedAt': stamp(now), 'channelId': channel}


def validated(blob, now):
    result = {}
    if not isinstance(blob, dict) or not isinstance(blob.get('videos'), dict):
        return result
    for artist, channel in CHANNELS.items():
        item = blob['videos'].get(artist)
        if not isinstance(item, dict) or item.get('channelId') != channel:
            continue
        vid, published, checked = (item.get(key) for key in ('videoId', 'publishedAt', 'checkedAt'))
        if not all(isinstance(v, str) for v in (vid, published, checked)) or not VIDEO.fullmatch(vid):
            continue
        try:
            if date(published) <= date(checked) <= now:
                result[artist] = {'videoId': vid, 'publishedAt': published, 'checkedAt': checked, 'channelId': channel}
        except ValueError:
            pass
    return result


def refresh(target, reuse_live=False, required=False):
    now = datetime.now(timezone.utc)
    previous = {}
    if target.is_file():
        previous.update(validated(json.loads(target.read_bytes()), now))
    if reuse_live:
        try:
            live = validated(json.loads(get(LIVE)), now)
            for name, row in live.items():
                if name not in previous or date(row['checkedAt']) > date(previous[name]['checkedAt']):
                    previous[name] = row
        except (OSError, ValueError):
            pass

    def check(item):
        artist, channel = item
        try:
            return artist, parse(get(FEED + channel), artist, channel, now), True
        except (OSError, ValueError, ET.ParseError):
            return artist, None, False

    with ThreadPoolExecutor(max_workers=4) as pool:
        outcomes = list(pool.map(check, CHANNELS.items()))
    successes = 0
    for artist, row, ok in outcomes:
        if row:
            successes += 1
            previous[artist] = row
        elif ok:
            previous.pop(artist, None)
        print(artist, row['videoId'] if row else 'fallback' if ok else 'unavailable')
    if required and not successes:
        raise RuntimeError('No fresh verified videos; previous publication stays online')
    target.write_text(json.dumps({'videos': previous}, sort_keys=True, indent=2)+'\n', encoding='ascii', newline='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('target', type=Path)
    parser.add_argument('--reuse-live', action='store_true')
    parser.add_argument('--require-fresh', action='store_true')
    args = parser.parse_args()
    refresh(args.target, args.reuse_live, args.require_fresh)
