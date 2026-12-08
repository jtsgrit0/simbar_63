"""Add optional SIMBAR Christmas art to the current immutable Pages runtime."""
import hashlib
import json
import shutil
from pathlib import Path

from prepare_safe_pages import active_runtime


def prepare():
    root = Path(__file__).resolve().parent.parent
    source = root / "Tools/WebGLTemplate/FastGame"
    shell = root / "docs/index.html"
    index = shell.read_text(encoding="utf-8")
    prior = active_runtime(index)
    old = shell.parent / "FastGame" / prior
    manifest = json.loads((old / "runtime-manifest.json").read_text(encoding="utf-8"))
    if manifest["version"] != prior:
        raise ValueError("Invalid base manifest.")
    paths = ["world.js", "seasonal-decor.js"]
    paths += [
        f"art/seasonal/{venue}-{layer}.png"
        for venue in ("pet-sounds", "ff", "freebird")
        for layer in ("tree", "wall")
    ]
    entries = {entry["path"]: entry for entry in manifest["files"]}
    payload = {name: (source / name).read_bytes() for name in paths}
    if "guest-visit.js" in entries:
        raise ValueError("Expected the owner-only base version.")
    for name, data in payload.items():
        entries[name] = dict(path=name, bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
    rows = [entries[name] for name in sorted(entries)]
    digest = hashlib.sha256(json.dumps(rows, separators=(",", ":"), ensure_ascii=True).encode())
    version = digest.hexdigest()[:16]
    if version == prior:
        print(version)
        return
    new = old.with_name(version)
    shutil.copytree(old, new)
    for name, data in payload.items():
        dest = new / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    (new / "runtime-manifest.json").write_text(json.dumps(
        {"version": version, "algorithm": "sha256", "files": rows}, indent=2) + "\n", encoding="utf-8")
    shell.write_text(index.replace(f"FastGame/{prior}/", f"FastGame/{version}/"), encoding="utf-8")
    print(version)


if __name__ == "__main__":
    prepare()
