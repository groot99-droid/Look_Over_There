#!/usr/bin/env python3
"""Copy esc-ZINE99's playable web build into the game, as games/zine99/.

    python3 tools/sync_zine99.py /path/to/esc-ZINE99          # build there, then copy
    python3 tools/sync_zine99.py /path/to/esc-ZINE99 --no-build
    python3 tools/sync_zine99.py --check                       # changes nothing: the copy is whole and unedited

esc-ZINE99 (groot99-droid/esc-ZINE99) holds the eleven games' designs, sources and their web build: the hub, each
game's loading screen and menu, and one playable module per 2D mode and 1D game. The owner, 2026-12-06: the game is
called esc-ZINE99 now and its games are parts of it; this copy is what the doors in the world open (shared/zine99.js).

The source's own build (tools/web/build.py, needs Pillow) writes web/data/ and web/assets/, which that repository does
not version; this script runs it, copies web/ whole, and writes games/zine99/SOURCE.json: the source commit and every
file's sha256. Nothing under games/zine99/ is edited by hand: change esc-ZINE99 and sync again. shared/zine99.test.js
checks the copy against SOURCE.json too, so CI holds it without Python.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "games" / "zine99"
MANIFEST = "SOURCE.json"
REPO = "groot99-droid/esc-ZINE99"


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def listing(d: Path) -> dict:
    return {p.relative_to(d).as_posix(): sha(p) for p in sorted(d.rglob("*")) if p.is_file() and p.name != MANIFEST}


def check() -> int:
    man = DEST / MANIFEST
    if not man.is_file():
        print(f"no {man.relative_to(ROOT)}: run tools/sync_zine99.py <esc-ZINE99 checkout>")
        return 1
    want, have = json.loads(man.read_text(encoding="utf-8"))["files"], listing(DEST)
    bad = sorted(set(want) ^ set(have)) + sorted(k for k in set(want) & set(have) if want[k] != have[k])
    if bad:
        print("games/zine99 differs from its SOURCE.json (edited by hand, or a sync was not finished):")
        for k in bad[:20]:
            print("  " + k)
        return 1
    print(f"ok   games/zine99: {len(have)} files, as synced from {REPO}")
    return 0


def sync(src: Path, build: bool) -> int:
    web = src / "web"
    if not (web / "index.html").is_file() or not (src / "tools" / "web" / "build.py").is_file():
        print(f"{src} is not an esc-ZINE99 checkout (no web/index.html or tools/web/build.py)")
        return 2
    if build:
        r = subprocess.run([sys.executable, "tools/web/build.py"], cwd=src)
        if r.returncode:
            print("esc-ZINE99's web build failed: nothing was copied")
            return r.returncode
    for need in ("data/catalog.js", "assets"):
        if not (web / need).exists():
            print(f"{web / need} is missing: run its build first (leave out --no-build)")
            return 2
    commit = subprocess.run(["git", "-C", str(src), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip() or None
    tmp = DEST.with_name(".zine99.tmp")
    if tmp.exists():
        shutil.rmtree(tmp)
    shutil.copytree(web, tmp, ignore=shutil.ignore_patterns(".*"))
    (tmp / MANIFEST).write_text(json.dumps({"repo": REPO, "commit": commit, "files": listing(tmp)}, indent=1) + "\n", encoding="utf-8")
    if DEST.exists():
        shutil.rmtree(DEST)
    tmp.replace(DEST)
    print(f"ok   games/zine99: {len(listing(DEST))} files from {REPO} at {commit}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("source", nargs="?", help="an esc-ZINE99 checkout")
    ap.add_argument("--check", action="store_true", help="change nothing: check the copy against SOURCE.json")
    ap.add_argument("--no-build", action="store_true", help="copy the checkout's web/ as it is")
    a = ap.parse_args()
    if a.check:
        return check()
    if not a.source:
        ap.error("give an esc-ZINE99 checkout, or --check")
    return sync(Path(a.source).resolve(), not a.no_build)


if __name__ == "__main__":
    sys.exit(main())
