# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""Removes from the server the hashed assets that no build of the last KEEP_DAYS days used.

Purpose   Every build names its JavaScript, CSS (Cascading Style Sheets) and WebAssembly files after their content, and
          an upload adds them beside the old ones, so the server's assets/ folder only grew. Old files stay for a while
          so that a page left open on an earlier version can still load the parts it has not loaded yet.
Function  The server holds deploy-asset-history.json beside the site: for each asset, the last time it was part of the
          build on the server. record() notes a build before it is uploaded; settle() runs after the upload, once the
          live sites pass their check, and removes what is older than KEEP_DAYS.
Deletes   Only a file that is all of these: under assets/, named with a content hash, not in the build just uploaded,
          and in the history with a last use more than KEEP_DAYS days ago. A file the history does not know yet is
          written into it as used now, so nothing goes before the history has covered KEEP_DAYS days.
Note      A fault here is a warning, never a failed deploy. A deploy only lists what it would remove; `deploy.py --prune`
          removes it (`--prune-dry-run` lists also with `--prune`). `deploy.py --no-prune` lists nothing, removes
          nothing and only keeps the history. With `--no-verify` (no live site was checked) nothing is removed.

Used by: deploy.py.
"""

from __future__ import annotations

import ftplib
import io
import json
import posixpath
import re
import tempfile
import time
from pathlib import Path
from typing import Callable

HISTORY_NAME = 'deploy-asset-history.json'
FOLDER = 'assets'
KEEP_DAYS = 30
SECONDS_PER_DAY = 24 * 60 * 60
# name-HASH.extension, the hash of eight characters (also name-HASH.wasm.gz): a file without one is never removed
HASHED_NAME = re.compile(r'-[A-Za-z0-9_-]{8}(\.[A-Za-z0-9]+)+$')

# What settle() does with the old files
REMOVE, LIST, KEEP = 'remove', 'list', 'keep'


def build_assets(entries: list[tuple[str, str, str]]) -> set[str]:
    """The assets of a build, from deploy.py's upload entries (relative folder, name, local path)."""
    return {f"{folder}/{name}" for folder, name, _local_path in entries if folder == FOLDER or folder.startswith(f"{FOLDER}/")}


def read_history(ftp, remote_base: str) -> dict:
    """The history on the server: {'build': [paths], 'last_used': {path: seconds since the epoch}}.

    No file yet, or one that is not a history, gives an empty one (every age starts again, which only delays a
    removal). Any other fault is raised, so that a history that could not be read is not written over."""
    received = io.BytesIO()
    empty = {'build': [], 'last_used': {}}
    try:
        ftp.retrbinary(f"RETR {remote_base.rstrip('/')}/{HISTORY_NAME}", received.write)
    except ftplib.error_perm as refusal:
        if str(refusal).startswith('550'):  # no such file
            return empty
        raise
    try:
        history = json.loads(received.getvalue())
        return {'build': [str(path) for path in history['build']],
                'last_used': {str(path): float(used) for path, used in history['last_used'].items()}}
    except (ValueError, KeyError, TypeError, AttributeError):
        return empty


def absolute_folder(remote_base: str) -> str:
    """remote_base from the server's root: every path here is used after a change into that folder, where a relative
    one (`--remote-dir XTM`) would name XTM/XTM."""
    return posixpath.normpath('/' + remote_base.strip('/'))


def mark_used(history: dict, assets: set[str], now: float) -> None:
    """Notes as used now the assets of the build on the server and those of the build that takes its place."""
    for path in set(history['build']) | assets:
        history['last_used'][path] = now


def server_assets(ftp, remote_base: str, folder: str = FOLDER) -> list[str]:
    """Every file under the server's assets/, as paths relative to remote_base."""
    found = []
    for name, facts in list(ftp.mlsd(f"{remote_base.rstrip('/')}/{folder}", facts=['type'])):
        if name in ('.', '..') or '/' in name:
            continue
        kind = facts.get('type', '').lower()
        if kind == 'dir':
            found += server_assets(ftp, remote_base, f"{folder}/{name}")
        elif kind == 'file':
            found.append(f"{folder}/{name}")
    return found


def old_assets(found: list[str], history: dict, assets: set[str], now: float) -> list[str]:
    """The files of `found` to remove. Also brings the history up to `found`: a file it does not know is noted as used
    now, and a file that is neither on the server nor in the build is forgotten."""
    last_used = history['last_used']
    for path in found:
        last_used.setdefault(path, now)
    on_server = set(found)
    for path in [path for path in last_used if path not in on_server and path not in assets]:
        del last_used[path]
    return sorted(path for path in on_server - assets
                  if HASHED_NAME.search(path) and now - last_used[path] > KEEP_DAYS * SECONDS_PER_DAY)


def _write_history(ftp, open_ftp: Callable, ensure_directory: Callable, store_file: Callable, remote_base: str,
                   history: dict):
    """Sends the history. Returns the (possibly new) connection."""
    with tempfile.TemporaryDirectory(prefix='xtm-history-') as scratch:
        history_file = Path(scratch) / HISTORY_NAME
        history_file.write_text(json.dumps(history, separators=(',', ':'), sort_keys=True) + '\n', encoding='utf-8')
        ensure_directory(ftp, remote_base)
        return store_file(ftp, open_ftp, remote_base, HISTORY_NAME, str(history_file))


def record(entries: list[tuple[str, str, str]], remote_base: str, open_ftp: Callable, ensure_directory: Callable,
           store_file: Callable, now: float | None = None) -> None:
    """Before an upload: notes the new build's assets beside those of the build on the server. Both stay the current
    build until settle(), so an upload that stops part way loses neither."""
    now = time.time() if now is None else now
    assets = build_assets(entries)
    remote_base = absolute_folder(remote_base)
    try:
        ftp = open_ftp()
        ensure_directory(ftp, remote_base)
        history = read_history(ftp, remote_base)
        mark_used(history, assets, now)
        history['build'] = sorted(set(history['build']) | assets)
        ftp = _write_history(ftp, open_ftp, ensure_directory, store_file, remote_base, history)
        ftp.quit()
    except (*ftplib.all_errors, ValueError) as fault:
        print(f"⚠ WARNING: the asset history on the server was not written: {fault}", flush=True)


def settle(entries: list[tuple[str, str, str]], remote_base: str, open_ftp: Callable, ensure_directory: Callable,
           store_file: Callable, action: str = REMOVE, now: float | None = None) -> list[str]:
    """After an upload: the new build alone is the current one, and the old assets are removed (action REMOVE), only
    listed (LIST) or left alone (KEEP). Returns the files removed, or listed."""
    now = time.time() if now is None else now
    assets = build_assets(entries)
    remote_base = absolute_folder(remote_base)
    done: list[str] = []
    if not assets:  # not a build: with nothing to protect, nothing is touched
        return done
    try:
        ftp = open_ftp()
        ensure_directory(ftp, remote_base)
        history = read_history(ftp, remote_base)
        mark_used(history, assets, now)
        history['build'] = sorted(assets)
        # written before the listing: a fault while clearing must not leave the earlier builds noted as current
        ftp = _write_history(ftp, open_ftp, ensure_directory, store_file, remote_base, history)
        old = [] if action == KEEP else old_assets(server_assets(ftp, remote_base), history, assets, now)
        for path in old:
            if action == LIST:
                print(f"  would remove {path}", flush=True)
            else:
                try:
                    ftp.delete(f"{remote_base.rstrip('/')}/{path}")
                except ftplib.error_perm as refusal:
                    print(f"  ⚠ not removed: {path}: {refusal}", flush=True)
                    continue
                del history['last_used'][path]
            done.append(path)
        if action != KEEP:  # again, with what the listing and the removals changed
            ftp = _write_history(ftp, open_ftp, ensure_directory, store_file, remote_base, history)
        ftp.quit()
        if action != KEEP:
            verb = 'would be removed (dry run)' if action == LIST else 'removed'
            print(f"✔ Old assets: {len(done)} {verb}, unused for more than {KEEP_DAYS} days", flush=True)
    except (*ftplib.all_errors, ValueError) as fault:
        print(f"⚠ WARNING: old assets not cleared from the server ({len(done)} done): {fault}", flush=True)
    return done
