# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""Decides by itself whether a deploy is a minor revision (user, 2026-12-19: "so many rebuilds for such a small change",
"minor revision deployment..", "yeah automagically minor changes...").

A minor revision skips the whole screenshot checks and looks at the changed views only (deploy.py --minor,
changed_views.py). It is minor when, since the last FULL deploy
(the last "Build … (deployed)" commit without "Minor revision" in its message):
- at most MAXIMUM_FILES files changed, and MAXIMUM_LINES lines, counting each submodule's own files (dist/ not counted);
- nothing of the build itself changed (package*.json, vite / tsconfig, deploy.py, deploylib/, the check tools);
- that full deploy is less than MAXIMUM_AGE_HOURS hours old, so the full checks still run at least once a day.
Anything else, or a doubt (no full deploy found, git fails): a full deploy.
"""
from __future__ import annotations

import subprocess
import time
from pathlib import Path

MAXIMUM_FILES, MAXIMUM_LINES, MAXIMUM_AGE_HOURS = 12, 400, 24
BUILD_FILES = ('package.json', 'package-lock.json', 'vite.config', 'tsconfig', 'deploy.py', 'deploylib/', '.gitmodules',
               'tools/check-looks', 'tools/check-module-pcb', 'tools/golden', 'tools/perf-launch')


def _run_git(repository: Path, *git_arguments: str) -> str:
    return subprocess.run(['git', '-C', str(repository), *git_arguments], capture_output=True, text=True, check=True).stdout


def last_full(repository: Path) -> tuple[str, int] | None:
    """The last full deploy's commit and time (seconds since the epoch), or None."""
    log = _run_git(repository, 'log', '-n', '60', '--format=%H%x1f%ct%x1f%s%x1f%b%x1e', '--', 'dist/version.json')
    for record in log.split('\x1e'):
        fields = record.strip('\n').split('\x1f')
        if len(fields) >= 4 and fields[2].startswith('Build ') and '(deployed)' in fields[2] and 'Minor revision' not in fields[3]:
            return fields[0], int(fields[1])
    return None


def _numstat(repository: Path, from_commit: str, to_commit: str) -> list[tuple[int, int, str]]:
    out = []
    for line in _run_git(repository, 'diff', '--numstat', from_commit, to_commit).splitlines():
        columns = line.split('\t')
        if len(columns) == 3:
            out.append((int(columns[0]) if columns[0].isdigit() else 0, int(columns[1]) if columns[1].isdigit() else 0, columns[2]))
    return out


def stored_result(path: str) -> bool:
    """A repository's stored test results (tools/publish-results.mjs): they change nothing that is built or shown."""
    return path.startswith('test/results/')


def changes(repository: Path, base: str, head: str = 'HEAD') -> list[tuple[str, int]]:
    """Every changed file since `base` with its changed lines; a submodule's own files under its path, at any depth.
    Stored test results do not count."""
    out: list[tuple[str, int]] = []
    submodules = {}
    for line in _run_git(repository, 'diff', '--raw', '--no-abbrev', base, head).splitlines():
        columns = line.split()
        if len(columns) >= 6 and (columns[0] == ':160000' or columns[1] == '160000'):
            submodules[columns[-1]] = (columns[2], columns[3])
    for added, removed, path in _numstat(repository, base, head):
        if path.startswith('dist/') or path in submodules or stored_result(path):
            continue
        out.append((path, added + removed))
    for path, (old_commit, new_commit) in submodules.items():
        submodule = repository / path
        if set(old_commit) == {'0'} or set(new_commit) == {'0'}:  # a submodule added or taken away: a big change
            out.append((path + '/ (added or removed)', MAXIMUM_LINES + 1))
            continue
        try:
            out += [(f'{path}/{file_path}', count) for file_path, count in changes(submodule, old_commit, new_commit)]
        except subprocess.CalledProcessError:
            out.append((path + '/ (not checked out)', MAXIMUM_LINES + 1))
    return out


def decide(repository: Path) -> tuple[bool, str]:
    """(minor, why). Never raises: a doubt is a full deploy."""
    try:
        full = last_full(repository)
        if not full:
            return False, 'no full deploy found'
        base, when = full
        age = (time.time() - when) / 3600
        if age > MAXIMUM_AGE_HOURS:
            return False, f'the last full deploy is {age:.0f} h old (a full one at least every {MAXIMUM_AGE_HOURS} h)'
        changed = changes(repository, base)
        files, lines = len(changed), sum(line_count for _, line_count in changed)
        build = [path for path, _ in changed if any(path.startswith(build_file) or f'/{build_file}' in path for build_file in BUILD_FILES)]
        if build:
            return False, f'the build itself changed: {", ".join(build[:4])}'
        if files > MAXIMUM_FILES or lines > MAXIMUM_LINES:
            return False, f'{files} files, {lines} lines since the last full deploy (minor: up to {MAXIMUM_FILES} files, {MAXIMUM_LINES} lines)'
        return True, f'{files} files, {lines} lines since the last full deploy {base[:8]} ({age:.1f} h ago)'
    except Exception as decide_error:  # noqa: BLE001 — a doubt is a full deploy
        return False, f'could not tell ({type(decide_error).__name__}: {decide_error})'


if __name__ == '__main__':
    import sys
    repository_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
    minor, why = decide(repository_path)
    print(('MINOR: ' if minor else 'FULL: ') + why)
    if '-v' in sys.argv and (full_deploy := last_full(repository_path)):
        for path, line_count in sorted(changes(repository_path, full_deploy[0]), key=lambda change: -change[1])[:30]:
            print(f'  {line_count:6d}  {path}')
