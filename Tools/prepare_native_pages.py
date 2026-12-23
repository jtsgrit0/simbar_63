"""Package the complete browser-native game without touching the Unity build.

Run ``python Tools/prepare_native_pages.py --output Temp/NativePreview`` to
review locally. The default output is docs. Researched posters are copied for
on-demand use; music streams from the URLs in the root playlist.json.
"""

import argparse
import hashlib
import html
import json
from pathlib import Path
import re
import shutil
import uuid
from prepare_streaming_playlist import PLAYLIST, prepare_streaming_playlist
from patron_release_pins import atlas_path


PROJECT = Path(__file__).resolve().parent.parent
TEMPLATE = PROJECT / "Tools/WebGLTemplate"
SOURCE = TEMPLATE / "FastGame"
MODULES = ("boot.js", "game.js", "core.js", "world.js", "booking.js", "floor.js",
           "navigation.js", "catalog.js", "playlist.js", "legacy-save.js", "daily-poster.js", "music.js", "play-tracker.js", "play-stats.js", "play-stats-config.js", "aftershow.js", "album-art.js", "daydesk.js", "owner-venues.js", "band-models.js", "campaign.js", "audience.js", "festival.js", "action-impact.js", "spectator-feedback.js", "inspection.js", "view-mode.js", "background-loop.js", "drunk-incident.js", "patron-models.js")
ESSENTIAL_IMAGES = ("owner-female.png", "owner-ff.png", "owner-pet.png", "seoul.png", "seoul-freebird.png", "seoul-ff.png", "venue.png", "venue-freebird.png", "venue-ff.png", "standing-table.png", "standing-stool.png", "band-freewill.png", "band-july.png", "festival-gestures.png", "festival-vocals.png", "festival-surf.png", "freebird-arch.png", "freebird-wall-table.png", "cocktail-glass.png")
ESSENTIAL_IMAGES += ("inspectors.png", "venue-features.png")
ESSENTIAL_METADATA = ("venue.json", "sprites.json", "venue-ff.json", "venue-freebird.json", "band-models.json", "festival-models.json", "inspection-models.json", "venue-features.json", "audience/whole-models.json")
DEFERRED_IMAGES = ("office/desk-jessy.png", "office/desk-edison.png", "office/desk-jaiden.png")
ICONS = ("setup", "cash", "fans", "time", "staff", "guestsati", "perrform", "upgrades", "guest", "events")
EXCLUDED = {"index.html", "runtime-manifest.json", "package.json", "package-lock.json",
            "golden-fixtures.json", "world-pixel.js"}
EXCLUDED_PARTS = {"fixtures", "tests", "node_modules", "__pycache__"}
VERSION = re.compile(r"[0-9a-f]{16}")
DAYDESK_AUDIO = frozenset({
    "daydesk-audio/jessy-alt-rock.m4a",
    "daydesk-audio/edison-metal.m4a",
    "daydesk-audio/jaiden-jazz.m4a",
    "daydesk-audio/mobile-jessy-alt-rock.m4a",
    "daydesk-audio/mobile-edison-metal.m4a",
    "daydesk-audio/mobile-jaiden-jazz.m4a",
})


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def runtime_bytes(path):
    data = path.read_bytes()
    # Match Git's text checkout on every OS before assigning immutable URLs.
    if path.suffix in {".js", ".css", ".json", ".txt"}:
        data = data.replace(b"\r\n", b"\n")
    return data


def essential_images(source):
    crowd_file = source / "art/audience/whole-models.json"
    crowd_pages = json.loads(crowd_file.read_text(encoding="utf-8")).get("pages")
    if (not isinstance(crowd_pages, list) or not crowd_pages or
            any(not isinstance(name, str) or not re.fullmatch(r"whole-patrons-[0-9]{1,3}\.(?:png|webp)", name) for name in crowd_pages)):
        raise ValueError("Invalid crowd atlas filenames.")
    crowd = tuple("audience/" + name for name in crowd_pages)
    band_data = json.loads((source / "art/band-models.json").read_text(encoding="utf-8"))
    band_files = []
    for band in band_data.get("bands", []):
        name = band.get("file")
        if not isinstance(name, str) or not re.fullmatch(r"band-[a-z0-9-]+\.png", name):
            raise ValueError("Invalid performing band atlas filename.")
        band_files.append(name)
    band_images = tuple(sorted(set(band_files).difference(ESSENTIAL_IMAGES)))
    metadata = source / "art/sprites.json"
    if not metadata.is_file():
        raise FileNotFoundError("Native runtime is incomplete: art/sprites.json")
    data = json.loads(metadata.read_text(encoding="utf-8"))
    atlases = data.get("atlases")
    if not atlases:
        return ESSENTIAL_IMAGES + band_images + crowd + ("sprites.png",)
    if not isinstance(atlases, dict):
        raise ValueError("Sprite atlases must be an object of local PNG assets.")
    names = []
    for entry in atlases.values():
        name = entry.get("file") if isinstance(entry, dict) else None
        if (not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_./-]*\.png", name)
                or ".." in Path(name).parts or Path(name).is_absolute()):
            raise ValueError("Sprite atlas paths must stay inside the local art folder.")
        names.append(name)
    return ESSENTIAL_IMAGES + band_images + crowd + tuple(sorted(set(names)))


def runtime_files(source):
    files = []
    active_images = set(essential_images(source))
    for path in sorted(source.rglob("*")):
        relative = path.relative_to(source)
        if path.is_symlink():
            raise ValueError(f"Runtime symlinks are not supported: {relative}")
        if (not path.is_file() or path.name in EXCLUDED
                or any(part in EXCLUDED_PARTS for part in relative.parts)
                or path.name.startswith(("test_", "tests_"))):
            continue
        if path.suffix not in {".js", ".css", ".woff2", ".png", ".json", ".txt"}\
                and relative.as_posix() not in DAYDESK_AUDIO \
                and not (atlas_path(relative.as_posix()) and relative.as_posix()[4:] in active_images):
            continue
        # Keep retained former atlases in authoring, but the immutable runtime
        # contains only current manifest sheets plus essential venue/owner art.
        if relative.parent == Path("art") and path.suffix == ".png" and path.name not in active_images:
            continue
        files.append(path)
    required = set(MODULES) | {"style.css", "font.woff2", "OFL.txt"}
    required.update("art/" + name for name in essential_images(source) + ESSENTIAL_METADATA)
    required.update("art/" + name for name in DEFERRED_IMAGES)
    required.update("art/icons/" + name + ".png" for name in ICONS)
    missing = required - {path.relative_to(source).as_posix() for path in files}
    if missing:
        raise FileNotFoundError("Native runtime is incomplete: " + ", ".join(sorted(missing)))
    return files


def snapshot(source):
    files = runtime_files(source)
    entries = []
    for path in files:
        data = runtime_bytes(path)
        entries.append({"path": path.relative_to(source).as_posix(), "bytes": len(data),
                        "sha256": hashlib.sha256(data).hexdigest()})
    encoded = json.dumps(entries, separators=(",", ":"), ensure_ascii=True).encode()
    version = hashlib.sha256(encoded).hexdigest()[:16]
    return files, {"version": version, "algorithm": "sha256", "files": entries}


def assert_separate(source, output):
    if source == output or source.is_relative_to(output) or output.is_relative_to(source):
        raise ValueError("Native source and output folders must be separate.")



def pinned_runtime_versions(releases, kept):
    pins=set()
    for release in kept:
        manifest=release/"runtime-manifest.json"
        if not manifest.is_file():
            continue
        for row in json.loads(manifest.read_text(encoding="utf8")).get("files",[]):
            version=row.get("sourceVersion")
            if version is None:
                continue
            if not isinstance(version,str) or not VERSION.fullmatch(version) or not (releases/version).is_dir():
                raise ValueError("A retained Pages runtime has a missing or invalid art anchor.")
            pins.add(version)
    return pins


def prepare_native_pages(source=SOURCE, output=PROJECT / "docs", *, template=TEMPLATE,
                         streaming=PROJECT / "Assets/StreamingAssets", retain=2):
    source, output, template = Path(source).resolve(), Path(output).resolve(), Path(template).resolve()
    assert_separate(source, output)
    if retain < 1:
        raise ValueError("At least one native release must be retained.")
    if source == SOURCE.resolve():
        prepare_streaming_playlist()
    files, manifest = snapshot(source)
    version = manifest["version"]
    output.mkdir(parents=True, exist_ok=True)
    releases = output / "FastGame"
    releases.mkdir(exist_ok=True)
    release = releases / version
    # Assemble a complete immutable release before making the HTML reference it.
    if not release.exists():
        # These are public game assets. On Windows, TemporaryDirectory's private
        # ACL survives a rename and prevents the desktop builder from reading
        # the release under the user's account. Inherit the output folder ACL.
        stage = releases / (".native-stage-" + uuid.uuid4().hex)
        stage.mkdir(mode=0o755)
        try:
            for path in files:
                target = stage / path.relative_to(source)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(runtime_bytes(path))
            (stage / "runtime-manifest.json").write_text(
                json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n")
            for entry in manifest["files"]:
                if digest(stage / entry["path"]) != entry["sha256"]:
                    raise RuntimeError("Source changed while packaging; run packaging again.")
            stage.rename(release)
        finally:
            if stage.exists():
                if stage.resolve().parent != releases.resolve() or not stage.name.startswith(".native-stage-"):
                    raise RuntimeError("Refusing to remove staging outside the native output folder.")
                shutil.rmtree(stage)
    else:
        for entry in manifest["files"]:
            if not (release / entry["path"]).is_file() or digest(release / entry["path"]) != entry["sha256"]:
                raise RuntimeError(f"Existing release {version} does not match its content hash.")
    template_data = output / "TemplateData"
    template_data.mkdir(exist_ok=True)
    stylesheet = template_data / "style.css"
    shutil.copy2(template / "style.css", stylesheet)
    favicon = PROJECT / "docs/TemplateData/favicon.ico"
    if favicon.is_file() and favicon.resolve() != (template_data / "favicon.ico").resolve():
        shutil.copy2(favicon, template_data / "favicon.ico")
    if streaming and Path(streaming).is_dir():
        for folder in ("ScoutPosters",):
            root = Path(streaming) / folder
            if not root.is_dir():
                continue
            for path in sorted(root.rglob("*")):
                if path.is_file() and not path.name.endswith(".meta"):
                    target = output / "StreamingAssets" / folder / path.relative_to(root)
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(path, target)
    if source == SOURCE.resolve():
        shutil.copy2(PLAYLIST, output / "playlist.json")
    runtime = "FastGame/" + version
    hints = [f'<link rel="modulepreload" href="{runtime}/{module}">' for module in MODULES]
    hints.append(f'<link rel="preload" as="font" type="font/woff2" crossorigin href="{runtime}/font.woff2">')
    for name in essential_images(source):
        if not name.startswith("audience/whole-patrons-") and (source / "art" / name).is_file():
            hints.append(f'<link rel="preload" as="image" href="{runtime}/art/{html.escape(name, quote=True)}">')
    for name in ESSENTIAL_METADATA:
        if (source / "art" / name).is_file():
            hints.append(f'<link rel="preload" as="fetch" type="application/json" crossorigin href="{runtime}/art/{name}">')
    index = (source / "index.html").read_text(encoding="utf-8")
    index = (index.replace("__SIMBAR_RUNTIME__", runtime)
             .replace("__SIMBAR_ASSET_HINTS__", "\n  ".join(hints))
             .replace("__SIMBAR_STYLESHEET__", "TemplateData/style.css?v=" + digest(stylesheet)[:16]))
    if "__SIMBAR_" in index:
        raise RuntimeError("Unresolved native HTML template placeholder.")
    # Analytics is only enabled on the consent-gated public main entry point.
    if output == (PROJECT / "docs").resolve() and (output / "simbar-analytics.js").is_file():
        index = index.replace("location.replace(display);", "window.simbarAnalyticsRedirecting=true; location.replace(display);")
        index = index.replace("</head>", '  <script defer src="simbar-analytics.js?v=2"></script>\n</head>')
    # Preserve unrelated project mockups, the Unity fallback and prior release.
    (output / "index.html").write_text(index, encoding="utf-8", newline="\n")
    shutil.copyfile(source / "mobile-landscape.html", output / "mobile-landscape.html")
    (output / ".nojekyll").touch()
    previous = []
    for path in releases.iterdir():
        if not VERSION.fullmatch(path.name) or path == release:
            continue
        try:
            if path.is_dir() and (path / "runtime-manifest.json").is_file():
                previous.append((path.stat().st_mtime_ns, path))
        except PermissionError:
            # An unreadable historical artifact must not block a new release.
            continue
    previous = [path for _, path in sorted(previous, key=lambda entry: entry[0], reverse=True)]
    keep=previous[:max(0, retain-1)]
    pinned=pinned_runtime_versions(releases,[release,*keep])
    for old in previous[max(0, retain - 1):]:
        if old.name in pinned:
            continue
        resolved = old.resolve()
        if resolved.parent != releases.resolve() or not VERSION.fullmatch(resolved.name):
            raise RuntimeError("Refusing to remove a release outside the native output folder.")
        shutil.rmtree(resolved)
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE)
    parser.add_argument("--output", type=Path, default=PROJECT / "docs")
    args = parser.parse_args()
    output = args.output.resolve()
    if output == PROJECT or not output.is_relative_to(PROJECT):
        parser.error("Output must be a folder inside the project.")
    manifest = prepare_native_pages(args.source, output)
    print(f"Native game ready: {output}; release {manifest['version']}; "
          f"{sum(entry['bytes'] for entry in manifest['files']):,} runtime bytes")


if __name__ == "__main__":
    main()
