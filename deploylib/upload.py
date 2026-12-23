# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The FTPS (File Transfer Protocol over Transport Layer Security) upload in lanes: the files but the root entry files are dealt into `lanes` piles of about equal bytes, each
sent on its own connection in its own thread; then the entry files (LAST_FILES) go up one after the other, in order, on
one connection, once every lane is done. The order rule of #147 holds: no page names an asset not yet there.

Why: 250-odd files one after another on one connection were most of the upload's time (user, 2026-12-19: "threads do
the chunks"). The server (Pure-FTPd) takes several logins of one account at once.
"""

from __future__ import annotations

import os
import threading
from concurrent.futures import ThreadPoolExecutor
from typing import Callable


def deal(entries: list[tuple[str, str, str]], lanes: int) -> list[list[tuple[str, str, str]]]:
    """Deals files into `lanes` piles of about equal bytes, biggest first; each pile in its walk order (folder by folder)."""
    piles: list[list[tuple[str, str, str]]] = [[] for _ in range(max(1, lanes))]
    sizes = [0] * len(piles)
    for entry in sorted(entries, key=lambda sized_entry: -os.path.getsize(sized_entry[2])):
        pile_index = sizes.index(min(sizes))
        piles[pile_index].append(entry)
        sizes[pile_index] += os.path.getsize(entry[2])
    order = {entry: position for position, entry in enumerate(entries)}
    return [sorted(pile, key=order.__getitem__) for pile in piles if pile]


def upload_lanes(entries: list[tuple[str, str, str]], last: tuple[str, ...], remote_base: str, lanes: int,
                 open_ftp: Callable[[], object], ensure_directory: Callable, store_file: Callable,
                 before_last: Callable[[], None] | None = None) -> tuple[list[str], int]:
    """Sends `entries` (relative folder, name, local path; collect_upload_files' order) to `remote_base`.

    `open_ftp()` opens a logged-in connection; `ensure_directory(ftp, path)` makes and enters a folder; `store_file(ftp,
    reconnect, remote_folder, name, local)` sends one file with retries and gives the connection back. `before_last()` runs when the
    lanes are done and before the entry files (deploy.py writes drive-files.json there). Returns (files, bytes).
    """
    is_last = lambda entry: entry[0] == '.' and entry[1] in last
    rest = [entry for entry in entries if not is_last(entry)]
    tail = [entry for entry in entries if is_last(entry)]
    done: list[str] = []
    total = [0]
    lock = threading.Lock()

    def send(pile: list[tuple[str, str, str]], tag: str) -> None:
        ftp = open_ftp()
        current_folder = None
        try:
            for relative_folder, file_name, local in pile:
                target = remote_base if relative_folder == '.' else f"{remote_base.rstrip('/')}/{relative_folder}"
                if target != current_folder:
                    ensure_directory(ftp, target)
                    current_folder = target
                ftp = store_file(ftp, open_ftp, target, file_name, local)
                relative_path = file_name if relative_folder == '.' else f"{relative_folder}/{file_name}"
                size = os.path.getsize(local)
                with lock:
                    done.append(relative_path)
                    total[0] += size
                    print(f"  ▲ [{tag}] {relative_path} ({size:,} bytes) [OK]", flush=True)
        finally:
            try:
                ftp.quit()
            except Exception:
                pass

    piles = deal(rest, lanes)
    with ThreadPoolExecutor(max_workers=len(piles) or 1, thread_name_prefix='lane') as executor:
        for future in [executor.submit(send, pile, f"lane {lane_index + 1}") for lane_index, pile in enumerate(piles)]:
            future.result()  # a lane that fails (after its retries) stops the upload before the entry files
    if before_last:
        before_last()
    # the entry files: refreshed from disk (before_last may have written one), in LAST_FILES order
    tail = sorted(tail, key=lambda entry: last.index(entry[1]))
    send(tail, 'last')
    return done, total[0]
