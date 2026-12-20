# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""Decides by itself whether a deploy is a minor revision (user, 2026-12-19: "so many rebuilds for such a small change",
"minor revision deployment..", "yeah automagically minor changes...").

A minor revision skips the heavy screenshot checks (deploy.py --minor). It is minor when, since the last FULL deploy
(the last "Build … (deployed)" commit without "Minor revision" in its message):
- at most MAX_FILES files changed, and MAX_LINES lines, counting each submodule's own files (dist/ not counted);
- nothing of the build itself changed (package*.json, vite / tsconfig, deploy.py, deploylib/, the check tools);
- that full deploy is less than MAX_AGE_H hours old, so the full checks still run at least once a day.
Anything else, or a doubt (no full deploy found, git fails): a full deploy.
"""
from __future__ import annotations

import subprocess
import time
from pathlib import Path

MAX_FILES, MAX_LINES, MAX_AGE_H = 12, 400, 24
BUILD_FILES = ('package.json', 'package-lock.json', 'vite.config', 'tsconfig', 'deploy.py', 'deploylib/', '.gitmodules',
               'tools/check-looks', 'tools/check-module-pcb', 'tools/golden', 'tools/perf-launch')


def _git(repo: Path, *a: str) -> str:
    return subprocess.run(['git', '-C', str(repo), *a], capture_output=True, text=True, check=True).stdout


def last_full(repo: Path) -> tuple[str, int] | None:
    """The last full deploy's commit and time (s), or None."""
    log = _git(repo, 'log', '-n', '60', '--format=%H%x1f%ct%x1f%s%x1f%b%x1e', '--', 'dist/version.json')
    for rec in log.split('\x1e'):
        f = rec.strip('\n').split('\x1f')
        if len(f) >= 4 and f[2].startswith('Build ') and '(deployed)' in f[2] and 'Minor revision' not in f[3]:
            return f[0], int(f[1])
    return None


def _numstat(repo: Path, a: str, b: str) -> list[tuple[int, int, str]]:
    out = []
    for line in _git(repo, 'diff', '--numstat', a, b).splitlines():
        p = line.split('\t')
        if len(p) == 3:
            out.append((int(p[0]) if p[0].isdigit() else 0, int(p[1]) if p[1].isdigit() else 0, p[2]))
    return out


def changes(repo: Path, base: str) -> list[tuple[str, int]]:
    """Every changed file since `base` with its changed lines; a submodule's own files under its path."""
    out: list[tuple[str, int]] = []
    subs = {}
    for line in _git(repo, 'diff', '--raw', '--no-abbrev', base, 'HEAD').splitlines():
        p = line.split()
        if len(p) >= 6 and (p[0] == ':160000' or p[1] == '160000'):
            subs[p[-1]] = (p[2], p[3])
    for add, rem, path in _numstat(repo, base, 'HEAD'):
        if path.startswith('dist/') or path in subs:
            continue
        out.append((path, add + rem))
    for path, (a, b) in subs.items():
        sub = repo / path
        if set(a) == {'0'} or set(b) == {'0'}:  # a submodule added or taken away: a big change
            out.append((path + '/ (added or removed)', MAX_LINES + 1))
            continue
        try:
            out += [(f'{path}/{p}', add + rem) for add, rem, p in _numstat(sub, a, b)]
        except subprocess.CalledProcessError:
            out.append((path + '/ (not checked out)', MAX_LINES + 1))
    return out


def decide(repo: Path) -> tuple[bool, str]:
    """(minor, why). Never raises: a doubt is a full deploy."""
    try:
        full = last_full(repo)
        if not full:
            return False, 'no full deploy found'
        base, when = full
        age = (time.time() - when) / 3600
        if age > MAX_AGE_H:
            return False, f'the last full deploy is {age:.0f} h old (a full one at least every {MAX_AGE_H} h)'
        ch = changes(repo, base)
        files, lines = len(ch), sum(n for _, n in ch)
        build = [p for p, _ in ch if any(p.startswith(b) or f'/{b}' in p for b in BUILD_FILES)]
        if build:
            return False, f'the build itself changed: {", ".join(build[:4])}'
        if files > MAX_FILES or lines > MAX_LINES:
            return False, f'{files} files, {lines} lines since the last full deploy (minor: up to {MAX_FILES} files, {MAX_LINES} lines)'
        return True, f'{files} files, {lines} lines since the last full deploy {base[:8]} ({age:.1f} h ago)'
    except Exception as e:  # noqa: BLE001 — a doubt is a full deploy
        return False, f'could not tell ({type(e).__name__}: {e})'


if __name__ == '__main__':
    import sys
    r = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
    m, why = decide(r)
    print(('MINOR: ' if m else 'FULL: ') + why)
    if '-v' in sys.argv and (f := last_full(r)):
        for p, n in sorted(changes(r, f[0]), key=lambda x: -x[1])[:30]:
            print(f'  {n:6d}  {p}')
