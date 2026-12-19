# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The FTPS upload in lanes: the files but the root entry files are dealt into `lanes` piles of about equal bytes, each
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
    for e in sorted(entries, key=lambda e: -os.path.getsize(e[2])):
        i = sizes.index(min(sizes))
        piles[i].append(e)
        sizes[i] += os.path.getsize(e[2])
    order = {e: n for n, e in enumerate(entries)}
    return [sorted(p, key=order.__getitem__) for p in piles if p]


def upload_lanes(entries: list[tuple[str, str, str]], last: tuple[str, ...], remote_base: str, lanes: int,
                 open_ftp: Callable[[], object], ensure_dir: Callable, stor: Callable,
                 before_last: Callable[[], None] | None = None) -> tuple[list[str], int]:
    """Sends `entries` (rel_dir, name, local path; collect_upload_files' order) to `remote_base`.

    `open_ftp()` opens a logged-in connection; `ensure_dir(ftp, path)` makes and enters a folder; `stor(ftp, reconnect,
    remote_dir, name, local)` sends one file with retries and gives the connection back. `before_last()` runs when the
    lanes are done and before the entry files (deploy.py writes drive-files.json there). Returns (files, bytes).
    """
    is_last = lambda e: e[0] == '.' and e[1] in last
    rest = [e for e in entries if not is_last(e)]
    tail = [e for e in entries if is_last(e)]
    done: list[str] = []
    total = [0]
    lock = threading.Lock()

    def send(pile: list[tuple[str, str, str]], tag: str) -> None:
        ftp = open_ftp()
        cur = None
        try:
            for rel_dir, fn, local in pile:
                target = remote_base if rel_dir == '.' else f"{remote_base.rstrip('/')}/{rel_dir}"
                if target != cur:
                    ensure_dir(ftp, target)
                    cur = target
                ftp = stor(ftp, open_ftp, target, fn, local)
                rel = fn if rel_dir == '.' else f"{rel_dir}/{fn}"
                size = os.path.getsize(local)
                with lock:
                    done.append(rel)
                    total[0] += size
                    print(f"  ▲ [{tag}] {rel} ({size:,} bytes) [OK]", flush=True)
        finally:
            try:
                ftp.quit()
            except Exception:
                pass

    piles = deal(rest, lanes)
    with ThreadPoolExecutor(max_workers=len(piles) or 1, thread_name_prefix='lane') as ex:
        for f in [ex.submit(send, p, f"lane {i + 1}") for i, p in enumerate(piles)]:
            f.result()  # a lane that fails (after its retries) stops the upload before the entry files
    if before_last:
        before_last()
    # the entry files: refreshed from disk (before_last may have written one), in LAST_FILES order
    tail = sorted(tail, key=lambda e: last.index(e[1]))
    send(tail, 'last')
    return done, total[0]
