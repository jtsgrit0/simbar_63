"""Publish crowd-action changes over a protected immutable Pages runtime."""
import hashlib
import json
import shutil
from pathlib import Path

from prepare_native_pages import runtime_bytes
from prepare_safe_pages import active_runtime

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "Tools/WebGLTemplate/FastGame"
DOCS = ROOT / "docs"
MODULES = ("core.js", "boot.js", "progress-store.js", "showcase-desk.js", "festival.js", "inspection.js", "game.js",
           "action-impact.js", "style.css", "band-models.js", "art/band-models.json")


def retired_action_audio(name):
    return name == "action-bgm.js" or name.startswith("action-bgm/")


def prepare():
    shell = DOCS / "index.html"
    html = shell.read_text(encoding="utf8")
    prior = active_runtime(html)
    old = DOCS / "FastGame" / prior
    manifest = json.loads((old / "runtime-manifest.json").read_text(encoding="utf8"))
    if manifest.get("version") != prior:
        raise ValueError("Previous release and manifest disagree.")
    rows = {row["path"]: row for row in manifest["files"] if not retired_action_audio(row["path"])}
    sources = {name: runtime_bytes(SOURCE / name) for name in MODULES}
    boot = sources["boot.js"]
    direct_url = b"new URL('art/'+name,import.meta.url)"
    base = b"assetsBase:new URL('art/',import.meta.url).href,"
    if boot.count(direct_url) != 2 or boot.count(base) != 1:
        raise ValueError("Native boot asset resolution changed.")
    sources["boot.js"] = (b"import {artUrl} from './pages-shared-art.js';\n" +
        boot.replace(direct_url, b"artUrl(name,new URL('art/',import.meta.url))")
        .replace(base, base + b"resolveArtUrl:artUrl,"))
    bands = json.loads(sources["art/band-models.json"])
    for band in bands["bands"]:
        filename = band["file"]
        if Path(filename).name != filename or not filename.startswith("band-") or not filename.endswith(".png"):
            raise ValueError("Band model images must remain inside the art folder.")
        name = "art/" + filename
        data = runtime_bytes(SOURCE / name)
        if (name not in rows or hashlib.sha256(data).hexdigest() != rows[name]["sha256"]):
            sources[name] = data
    if "font.woff2" in rows and "sourceVersion" in rows["font.woff2"]:
        before = b"url('./font.woff2')"
        after = f"url('../{rows['font.woff2']['sourceVersion']}/font.woff2')".encode("ascii")
        if sources["style.css"].count(before) != 1:
            raise ValueError("Native runtime font declaration changed.")
        sources["style.css"] = sources["style.css"].replace(before, after)
    for name, data in sources.items():
        rows[name] = {"path": name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
    entries = [rows[name] for name in sorted(rows)]
    encoded = json.dumps(entries, separators=(",", ":"), ensure_ascii=True).encode()
    version = hashlib.sha256(encoded).hexdigest()[:16]
    if version == prior:
        print(version)
        return
    new = old.with_name(version)
    if new.exists():
        raise ValueError("Release already exists.")
    def ignore(directory, names):
        return [name for name in names if name in {"action-bgm.js", "action-bgm"}] if Path(directory) == old else []
    shutil.copytree(old, new, ignore=ignore)
    for name, data in sources.items():
        target = new / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    for row in entries:
        if "sourceVersion" not in row and "sourceRepoCommit" not in row:
            data = (new / row["path"]).read_bytes()
            if len(data) != row["bytes"] or hashlib.sha256(data).hexdigest() != row["sha256"]:
                raise ValueError("Invalid inherited release object: " + row["path"])
    (new / "runtime-manifest.json").write_text(json.dumps(
        {"version": version, "algorithm": "sha256", "files": entries},
        indent=2) + "\n", encoding="utf8")
    release_html = html.replace(f"FastGame/{prior}/", f"FastGame/{version}/")
    shell.write_text(release_html, encoding="utf8")
    print(version)


if __name__ == "__main__":
    prepare()
