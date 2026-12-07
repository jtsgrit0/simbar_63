"""Build the guest-mode release by overlaying reviewed sources on active Pages."""
import hashlib
import json
import shutil
from pathlib import Path

from prepare_native_pages import runtime_bytes
from prepare_safe_pages import active_runtime

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "Tools/WebGLTemplate/FastGame"
DOCS = ROOT / "docs"
FILES = ("boot.js", "game.js", "world.js", "darts.js", "festival-surf.js", "guest-rules.js", "guest-crowd.js",
         "guest-visit.js", "guest-visit.css", "art/guest-visit/actors.webp",
         "art/guest-visit/portraits.webp", "art/guest-visit/wristband.webp",
         "art/guest-visit/chalk.woff", "art/guest-visit/OFL.txt")


def prepare():
    shell = DOCS / "index.html"
    html = shell.read_text(encoding="utf-8")
    old_version = active_runtime(html)
    old = DOCS / "FastGame" / old_version
    manifest = json.loads((old / "runtime-manifest.json").read_text(encoding="utf-8"))
    if manifest.get("version") != old_version:
        raise ValueError("Version does not match the reviewed runtime.")
    rows = {item["path"]: item for item in manifest["files"]}
    files = {name: runtime_bytes(SOURCE / name) for name in FILES}
    boot = files["boot.js"]
    direct_url = b"new URL('art/'+name,import.meta.url)"
    base = b"assetsBase:new URL('art/',import.meta.url).href,"
    if boot.count(direct_url) != 2 or boot.count(base) != 1:
        raise ValueError("Runtime art resolution has changed.")
    files["boot.js"] = (b"import {artUrl} from './pages-shared-art.js';\n" +
        boot.replace(direct_url, b"artUrl(name,new URL('art/',import.meta.url))")
        .replace(base, base + b"resolveArtUrl:artUrl,"))
    for name, data in files.items():
        rows[name] = {"path": name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
    entries = [rows[name] for name in sorted(rows)]
    encoded = json.dumps(entries, separators=(",", ":"), ensure_ascii=True).encode()
    version = hashlib.sha256(encoded).hexdigest()[:16]
    if version != old_version:
        dest = old.with_name(version)
        if dest.exists():
            raise ValueError("Output already exists.")
        shutil.copytree(old, dest)
        for name, data in files.items():
            path = dest / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        for row in entries:
            if "sourceVersion" not in row and "sourceRepoCommit" not in row:
                data = (dest / row["path"]).read_bytes()
                if len(data) != row["bytes"] or hashlib.sha256(data).hexdigest() != row["sha256"]:
                    raise ValueError("Unreviewed asset: " + row["path"])
        (dest / "runtime-manifest.json").write_text(json.dumps(
            {"version": version, "algorithm": "sha256", "files": entries},
            indent=2) + "\n", encoding="utf-8")
        html = html.replace(f"FastGame/{old_version}/", f"FastGame/{version}/")
    if 'data-guest-visit="true"' not in html:
        html = html.replace('id="game-shell" data-player-state="loading"',
                            'id="game-shell" data-player-state="loading" data-guest-visit="true"')
    shell.write_text(html, encoding="utf-8")
    print(version)


if __name__ == "__main__":
    prepare()
