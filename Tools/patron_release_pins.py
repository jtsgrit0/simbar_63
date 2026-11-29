"""Validate commit-pinned public patron art. No arbitrary remote destinations."""
import hashlib
from pathlib import Path
import re
import struct
import subprocess

PREFIX = "Tools/WebGLTemplate/FastGame/"
REMOTE = "https://github.com/jtsgrit0/simbar_63.git"
ATLAS = re.compile(r"art/audience/whole-patrons-[0-9]{1,3}\.webp")
REVISION = re.compile(r"[0-9a-f]{40}")
SHA256 = re.compile(r"[0-9a-f]{64}")
LIMIT = 900_000

def atlas_path(path):
    return isinstance(path, str) and ATLAS.fullmatch(path) is not None

def pin(path, entry):
    commit = entry.get("sourceRepoCommit")
    size = entry.get("bytes")
    digest = entry.get("sha256")
    if (not atlas_path(path) or not isinstance(commit, str) or not REVISION.fullmatch(commit)
            or type(size) is not int or not 0 < size <= LIMIT
            or not isinstance(digest, str) or not SHA256.fullmatch(digest)):
        raise ValueError("Invalid public patron atlas pin.")
    return {"commit": commit, "bytes": size, "sha256": digest}

def atlas_bytes(repo, path, ref, *, fetch=False):
    repo = Path(repo).resolve(strict=True)
    meta = pin(path, ref)
    commit = meta["commit"]
    def git(*args, check=True):
        return subprocess.run(("git", "-C", str(repo), *args), check=check, timeout=45,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if git("cat-file", "-e", commit + "^{commit}", check=False).returncode:
        if not fetch:
            raise ValueError("Pinned patron art commit missing from this checkout.")
        git("fetch", "--no-tags", "--depth=1", REMOTE, commit)
    name = PREFIX + path
    blob = commit + ":" + name
    if int(git("cat-file", "-s", blob).stdout) != meta["bytes"]:
        raise ValueError("Pinned patron art blob size mismatch.")
    data = git("cat-file", "blob", blob).stdout
    if len(data) != meta["bytes"] or hashlib.sha256(data).hexdigest() != meta["sha256"]:
        raise ValueError("Pinned patron art digest mismatch.")
    if data[:4] != b"RIFF" or len(data) < 20 or data[8:12] != b"WEBP" or struct.unpack_from("<I", data, 4)[0] + 8 != len(data):
        raise ValueError("Pinned patron art is not a WebP file.")
    off = 12
    chunks = []
    while off + 8 <= len(data):
        kind, n = struct.unpack_from("<4sI", data, off)
        chunks.append(kind)
        off += 8 + n + (n & 1)
    if off != len(data) or chunks.count(b"VP8L") != 1 or set(chunks) & {b"VP8 ", b"ANIM", b"ANMF"}:
        raise ValueError("Pinned patron art must use a single lossless frame.")
    return data
