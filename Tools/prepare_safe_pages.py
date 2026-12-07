"""Create a Pages artifact without republishing the former public audio host.

This copies the site; it never changes or deletes the source files. The former
host is read from the existing legacy playlist instead of being placed in code
or build logs. The active runtime must already use the protected audio gateway.
"""

import argparse
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from patron_release_pins import atlas_bytes, pin
from prepare_native_pages import ACTION_BGM


EXPECTED_IDS = {f"track_{n:03}" for n in range(1, 6)}
PINNED_STATIC=frozenset(('OFL.txt', 'font.woff2', 'vendor/HLS-LICENSE.txt', 'vendor/HLS-NOTICE.txt', 'vendor/hls-light.js'))
DAYDESK_LOOPS=frozenset(('daydesk-audio/edison-metal.m4a', 'daydesk-audio/jaiden-jazz.m4a', 'daydesk-audio/jessy-alt-rock.m4a'))
DISABLED_HOST = b"audio-disabled.invalid"



def active_runtime(index):
    boot = re.findall(r'<script\s+type="module"\s+src="FastGame/([0-9a-f]{16})/boot\.js"\s*></script>',index)
    if not boot:
        legacy=set(re.findall(r"FastGame/([0-9a-f]{16})/",index))
        if len(legacy)==1:return next(iter(legacy))
    if len(boot)!=1:
        raise ValueError("The published index must identify exactly one active boot runtime.")
    return boot[0]


def verify_runtime_files(source,index,active,manifest,old_host):
    entries=manifest.get("files",[])
    if not isinstance(entries,list) or not entries:
        raise ValueError("Missing runtime entries.")
    approved_shared=set()
    shared_map={}
    daydesk_map={}
    static_map={}
    public={}
    anchors={}
    names=set()
    for entry in entries:
        name=entry.get("path")
        if (not isinstance(name,str) or not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_./-]*",name)
                or any(x in ("",".","..") for x in name.split("/")) or name in names):
            raise ValueError("Invalid or repeated runtime file path.")
        names.add(name)
        if name.lower().endswith(".mp3") and name not in ACTION_BGM:
            raise ValueError("Only approved action BGM MP3 files are allowed in the active runtime.")
        version=entry.get("sourceVersion")
        if "sourceRepoCommit" in entry:
            if version is not None or len(public)>=12:
                raise ValueError("Conflicting or excessive public patron atlas pins.")
            path=source/"FastGame"/active/name
            if path.exists() or path.is_symlink():
                raise ValueError("A public pin cannot shadow a packaged file.")
            public[name.rsplit("/",1)[-1]]=pin(name,entry)
            atlas_bytes(source.parent,name,entry,fetch=True)
            continue
        if version is not None:
            if (not isinstance(version,str) or not re.fullmatch(r"[0-9a-f]{16}",version)
                    or version==active
                    or (name not in DAYDESK_LOOPS and name not in PINNED_STATIC and (not name.startswith("art/") or name=="art/album-covers.json"
                    or name.startswith("art/album-covers/")))):
                raise ValueError("Invalid pinned art reference.")
            if version not in anchors:
                manifest_path=source/"FastGame"/version/"runtime-manifest.json"
                if manifest_path.is_symlink():
                    raise ValueError("A pinned manifest cannot be a symbolic link.")
                anchor=json.loads(manifest_path.read_text(encoding="utf8"))
                if anchor.get("version")!=version or anchor.get("algorithm")!="sha256":
                    raise ValueError("Invalid pinned asset manifest.")
                anchors[version]={row["path"]:row for row in anchor["files"]}
            ref=anchors[version].get(name,{})
            if ref.get("sourceVersion") is not None or any(ref.get(k)!=entry.get(k) for k in ("sha256","bytes")):
                raise ValueError("Pinned asset must match a direct immutable file.")
            approved_shared.add((version,name))
            if name in DAYDESK_LOOPS:daydesk_map[name]=version
            elif name in PINNED_STATIC:static_map[name]=version
            else:shared_map[name[4:]]=version
        else:
            version=active
        release=source/"FastGame"/version
        path=release/name
        if release.is_symlink() or path.is_symlink() or not path.resolve().is_relative_to(release.resolve()):
            raise ValueError("Runtime assets must be regular files in their own release.")
        data=path.read_bytes()
        if old_host.lower() in data.lower():
            raise ValueError("Active runtime references the former audio host.")
        if len(data)!=entry.get("bytes") or hashlib.sha256(data).hexdigest()!=entry.get("sha256"):
            raise ValueError("Active runtime file failed integrity check.")
    if "action-bgm.js" in names and not ACTION_BGM.issubset(names):
        raise ValueError("The active runtime is missing an action BGM variant.")
    for asset,module,fragment in (
        ("font.woff2","style.css","url('./font.woff2')"),
        ("vendor/hls-light.js","music.js","from './vendor/hls-light.js'"),
    ):
        if asset in static_map:
            s=(source/"FastGame"/active/module).read_text(encoding="utf8")
            expected=fragment.replace("./"+asset,"../"+static_map[asset]+"/"+asset)
            if s.count(expected)!=1:
                raise ValueError("Invalid immutable dependency reference.")
    patron_catalog=source/"FastGame"/active/"art/audience/whole-models.json"
    if patron_catalog.is_file():
        catalog=json.loads(patron_catalog.read_text(encoding="utf8"))
        if catalog.get("remotePages",{})!=public or any(n not in catalog["pages"] for n in public):
            raise ValueError("Public patron routing does not match the runtime manifest.")
    elif public:
        raise ValueError("Missing public patron routing catalog.")
    shell_refs=re.findall(r'FastGame/([0-9a-f]{16})/([A-Za-z0-9_./-]+)',index)
    if any((v,x) not in approved_shared for v,x in shell_refs if v!=active) or any("art/audience/"+n==x for _,x in shell_refs for n in public):
        raise ValueError("The index references a historical asset not approved by its runtime.")
    if approved_shared or public:
        if "pages-shared-art.js" not in names:
            raise ValueError("Missing pinned asset routing module.")
        resolver="const assets=Object.freeze("+json.dumps(dict(sorted(shared_map.items())),separators=(",",":"))+");\n"
        resolver+='export function artUrl(name,base){const v=Object.prototype.hasOwnProperty.call(assets,name)?assets[name]:null;return new URL(v?"../../"+v+"/art/"+name:name,base);}\n'
        if daydesk_map:
            resolver+="const daydesk=Object.freeze("+json.dumps(dict(sorted(daydesk_map.items())),separators=(",",":"))+");\n"
            resolver+='export function dayDeskUrl(name,base){const v=Object.prototype.hasOwnProperty.call(daydesk,name)?daydesk[name]:null;return new URL(v?"../"+v+"/"+name:name,base);}\n'
        if (source/"FastGame"/active/"pages-shared-art.js").read_bytes()!=resolver.encode("ascii"):
            raise ValueError("Pinned asset routing does not match the manifest.")
        encoded=json.dumps(entries,separators=(",",":"),ensure_ascii=True).encode()
        if hashlib.sha256(encoded).hexdigest()[:16]!=active:
            raise ValueError("Compact runtime version must hash the complete logical manifest.")


def prepare(source: Path, output: Path) -> None:
    source = source.resolve(strict=True)
    output = output.resolve()
    if not source.is_dir() or output.exists() or output == source or source in output.parents:
        raise ValueError("Output must be a new directory outside the source directory.")

    playlist = json.loads((source / "playlist.json").read_text(encoding="utf-8"))
    tracks = playlist.get("tracks")
    if not isinstance(tracks, list) or len(tracks) != 5 or {t.get("id") for t in tracks} != EXPECTED_IDS:
        raise ValueError("The legacy playlist must contain exactly the five approved track IDs.")
    urls = [urlsplit(t.get("audio_url", "")) for t in tracks]
    if (any(u.scheme != "https" or not u.hostname or u.username or u.password or u.query or u.fragment
            or not u.path.lower().endswith(".mp3") for u in urls)
            or len({u.hostname for u in urls}) != 1
            or len({u.path for u in urls}) != 5):
        raise ValueError("The legacy playlist must identify five distinct source files on one HTTPS host.")
    old_host = urls[0].hostname.encode("ascii")
    if old_host == DISABLED_HOST or not old_host.endswith(b".r2.dev"):
        raise ValueError("The former R2 host is missing or is not valid.")

    index = (source / "index.html").read_text(encoding="utf-8")
    active = active_runtime(index)
    runtime = source / "FastGame" / active
    manifest = json.loads((runtime / "runtime-manifest.json").read_text(encoding="utf-8"))
    if manifest.get("version") != active or manifest.get("algorithm") != "sha256":
        raise ValueError("The active runtime manifest is invalid.")
    verify_runtime_files(source, index, active, manifest, old_host)
    if not manifest.get("files"):
        raise ValueError("The active runtime manifest is empty.")

    output.mkdir(parents=True, exist_ok=False)
    files = 0
    altered = 0
    found_paths = set()
    source_urls = [u.geturl().encode("utf-8") for u in urls]
    for path in source.rglob("*"):
        if path.is_symlink():
            raise ValueError("Pages source must not contain symbolic links.")
        rel = path.relative_to(source)
        dest = output / rel
        if path.is_dir():
            dest.mkdir(parents=True, exist_ok=True)
            continue
        if not path.is_file():
            raise ValueError("Pages source must contain only regular files and directories.")
        data = path.read_bytes()
        found_paths.update(i for i, address in enumerate(source_urls) if address in data)
        if old_host.lower() in data.lower():
            if runtime in path.parents:
                raise ValueError("The active runtime still references the former audio host.")
            if path.suffix.lower() not in {".html", ".js", ".json", ".css", ".txt"}:
                raise ValueError("A non-text asset contains the former audio host.")
            data, count = re.subn(re.escape(old_host), DISABLED_HOST, data, flags=re.IGNORECASE)
            if count:
                altered += 1
        if old_host.lower() in data.lower():
            raise ValueError("An output file still contains the former audio host.")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        files += 1
    if found_paths != set(range(5)) or not altered:
        raise ValueError("The five legacy audio references were not all accounted for.")
    print(f"Prepared {files} files; sanitized {altered} legacy files; active runtime {active} verified.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=Path("docs"))
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    prepare(args.source, args.output)
