"""Experimental versioned Pages snapshot with immutable shared artwork."""
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import re
import shutil
import sys
from patron_release_pins import atlas_bytes, pin

PINNED_STATIC=frozenset(('OFL.txt', 'font.woff2', 'vendor/HLS-LICENSE.txt', 'vendor/HLS-NOTICE.txt', 'vendor/hls-light.js'))
DAYDESK_LOOPS=frozenset(('daydesk-audio/edison-metal.m4a', 'daydesk-audio/jaiden-jazz.m4a', 'daydesk-audio/jessy-alt-rock.m4a'))
VERSION=re.compile(r"[0-9a-f]{16}")
PATH=re.compile(r"[A-Za-z0-9_][A-Za-z0-9_./-]*")
SPECIAL=("art/album-covers.json","art/album-covers/")

def direct_art(path):
    return path.startswith("art/") and not path.startswith(SPECIAL) and PATH.fullmatch(path) and not any(x in ("",".","..") for x in path.split("/"))

def anchor_candidates(releases):
    found={}
    for release in sorted(releases.iterdir(),key=lambda r:r.name):
        if not VERSION.fullmatch(release.name) or not release.is_dir() or release.is_symlink():
            continue
        mf=release/"runtime-manifest.json"
        if not mf.is_file() or mf.is_symlink():
            continue
        m=json.loads(mf.read_text(encoding="utf8"))
        if m.get("version")!=release.name or m.get("algorithm")!="sha256":
            continue
        for row in m.get("files",[]):
            rel=row.get("path","")
            if not (direct_art(rel) or rel in DAYDESK_LOOPS or rel in PINNED_STATIC) or row.get("sourceVersion") is not None:
                continue
            f=release/rel
            if f.is_file() and not f.is_symlink():
                key=(rel,row.get("sha256"),row.get("bytes"))
                found.setdefault(key,[]).append((release.name,f))
    return found

def compact(docs,full_source,donors=(),revision=None):
    from prepare_native_pages import snapshot,runtime_bytes
    docs,full_source=Path(docs).resolve(),Path(full_source).resolve()
    if full_source==docs or docs in full_source.parents or full_source in docs.parents:
        raise ValueError("Authoring and published folders must be separate.")
    _,manifest=snapshot(full_source)
    if len(donors)>12 or len(set(donors))!=len(donors) or bool(donors)!=bool(revision):
        raise ValueError("Invalid public patron art selection.")
    rows={row["path"]:row for row in manifest["files"]}
    public={name:pin(name,{**rows[name],"sourceRepoCommit":revision}) for name in donors}
    for name in public:
        record={**rows[name],"sourceRepoCommit":revision}
        if atlas_bytes(docs.parent,name,record)!=(full_source/name).read_bytes():
            raise ValueError("Authoring art differs from its published pin.")
    releases=docs/"FastGame"
    pinned=anchor_candidates(releases)
    refs={}
    for row in manifest["files"]:
        rel=row["path"]
        if rel in public:continue
        h,n=row["sha256"],row["bytes"]
        for version,source in pinned.get((rel,h,n),[]):
            data=source.read_bytes()
            if len(data)==n and sha256(data).hexdigest()==h:
                refs[rel]=version
                break
    if not refs:
        raise ValueError("No reusable immutable art.")
    index=docs/"index.html"
    html=index.read_text(encoding="utf8")
    with TemporaryDirectory() as folder:
        materialized=Path(folder)/"runtime"
        shutil.copytree(full_source,materialized)
        if public:
            catalog=materialized/"art/audience/whole-models.json"
            models=json.loads(catalog.read_text(encoding="utf8"))
            if "remotePages" in models or not all(name.rsplit("/",1)[-1] in models["pages"] for name in public):
                raise ValueError("Public patron atlas pin must identify a current local authoring page.")
            models["remotePages"]={name.rsplit("/",1)[-1]:meta for name,meta in sorted(public.items())}
            catalog.write_text(json.dumps(models,separators=(",",":")),encoding="ascii",newline="\n")
        shared={name[4:]:version for name,version in sorted(refs.items()) if direct_art(name)}
        loops={name:version for name,version in sorted(refs.items()) if name in DAYDESK_LOOPS}
        module="const assets=Object.freeze("+json.dumps(shared,separators=(",",":"))+");\n"
        module+='export function artUrl(name,base){const v=Object.prototype.hasOwnProperty.call(assets,name)?assets[name]:null;return new URL(v?"../../"+v+"/art/"+name:name,base);}\n'
        if loops:
            module+="const daydesk=Object.freeze("+json.dumps(loops,separators=(",",":"))+");\n"
            module+='export function dayDeskUrl(name,base){const v=Object.prototype.hasOwnProperty.call(daydesk,name)?daydesk[name]:null;return new URL(v?"../"+v+"/"+name:name,base);}\n'
            player=materialized/"daydesk-music.js"
            js=player.read_text(encoding="utf8")
            old="new URL(tracks[owner],import.meta.url)"
            if js.count(old)!=1:
                raise ValueError("Unexpected daytime music loader")
            player.write_text("import {dayDeskUrl} from './pages-shared-art.js';\n"+js.replace(old,"dayDeskUrl(tracks[owner],import.meta.url)"),encoding="utf8",newline="\n")
        (materialized/"pages-shared-art.js").write_text(module,encoding="ascii",newline="\n")
        for name,old,new,expected in (
            ("boot.js","new URL('art/'+name,import.meta.url)","artUrl(name,new URL('art/',import.meta.url))",2),
            ("game.js","asset=name=>new URL(name,base).href","asset=name=>artUrl(name,base).href",1),
        ):
            file=materialized/name
            s=file.read_text(encoding="utf8")
            if s.count(old)!=expected:
                raise ValueError("Unexpected authoring runtime shape")
            file.write_text("import {artUrl} from './pages-shared-art.js';\n"+s.replace(old,new),encoding="utf8",newline="\n")
        for asset,module,fragment in (
            ("font.woff2","style.css","url('./font.woff2')"),
            ("vendor/hls-light.js","music.js","from './vendor/hls-light.js'"),
        ):
            if asset not in refs:
                continue
            file=materialized/module
            s=file.read_text(encoding="utf8")
            if s.count(fragment)!=1:
                raise ValueError("Unexpected immutable asset reference: "+asset)
            file.write_text(s.replace(fragment,fragment.replace("./"+asset,"../"+refs[asset]+"/"+asset)),encoding="utf8",newline="\n")
        files,manifest=snapshot(materialized)
        for row in manifest["files"]:
            if row["path"] in refs:
                row["sourceVersion"]=refs[row["path"]]
            if row["path"] in public:
                row["sourceRepoCommit"]=revision
        encoded=json.dumps(manifest["files"],separators=(",",":"),ensure_ascii=True).encode()
        version=sha256(encoded).hexdigest()[:16]
        manifest["version"]=version
        known={row["path"] for row in manifest["files"]}
        def relink(m):
            path=m.group(2)
            if path not in known or path in public:
                raise ValueError("Versioned shell resource not in runtime manifest: "+path)
            return "FastGame/"+refs.get(path,version)+"/"+path
        html=re.sub(r"FastGame/([0-9a-f]{16})/([A-Za-z0-9_./-]+)",relink,html)
        dst=releases/version
        if dst.exists():
            raise FileExistsError("Compact runtime already exists")
        dst.mkdir()
        for file in files:
            rel=file.relative_to(materialized).as_posix()
            if rel in refs or rel in public:continue
            target=dst/rel;target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes(runtime_bytes(file))
        (dst/"runtime-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf8",newline="\n")
        index.write_text(html,encoding="utf8",newline="\n")
    return version,len(refs),sum(row["bytes"] for row in manifest["files"] if "sourceVersion" in row)

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--docs",required=True,type=Path)
    ap.add_argument("--full-source",required=True,type=Path)
    ap.add_argument("--tools",required=True,type=Path)
    ap.add_argument("--patron-donor",action="append",default=[])
    ap.add_argument("--patron-revision")
    args=ap.parse_args()
    sys.path.insert(0,str(args.tools))
    print("Compact build (version, reused art files, duplicate bytes omitted):",compact(args.docs,args.full_source,args.patron_donor,args.patron_revision),flush=True)
