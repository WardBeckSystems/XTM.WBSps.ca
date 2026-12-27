# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""Only the files that changed go up (XTM (Ward-Beck XTM console) #309).

Purpose   A deploy sent every file each time, so it was slow and could time out.
Function  The server holds deploy-manifest.json beside the site: the SHA-256 of each file the last finished upload
          left there. A file whose digest is the same in the new build, and whose size on the server is still that,
          is not sent. Before an upload starts the manifest is emptied, so a deploy that stops part way is followed by
          a full one: the list never speaks of files that may have changed since.
Note      The entry files (deploy.py LAST_FILES and drive-files.json) always go up. This module deletes nothing on the
          server (old assets: deploylib/prune.py).
          `deploy.py --all-files` sends everything.

Used by: deploy.py.
"""

from __future__ import annotations

import ftplib
import hashlib
import io
import json
import os
import tempfile
from pathlib import Path
from typing import Callable

from deploylib.upload import upload_lanes

NAME = 'deploy-manifest.json'


def digest(path: str) -> str:
    """The SHA-256 of a file, as hexadecimal."""
    with open(path, 'rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()


def digests(entries: list[tuple[str, str, str]], always: tuple[str, ...]) -> dict[str, str]:
    """The manifest of `entries` (relative folder, name, local path): all but the root files named in `always`."""
    return {name if folder == '.' else f"{folder}/{name}": digest(local)
            for folder, name, local in entries if not (folder == '.' and name in always)}


def read(ftp, remote_base: str) -> dict[str, str]:
    """The manifest on the server; empty when there is none or it cannot be read (then everything goes up)."""
    received = io.BytesIO()
    try:
        ftp.retrbinary(f"RETR {remote_base.rstrip('/')}/{NAME}", received.write)
        listed = json.loads(received.getvalue())
    except (*ftplib.all_errors, ValueError):
        return {}
    return listed if isinstance(listed, dict) else {}


def unchanged(ftp, listed: dict[str, str], relative_path: str, file_name: str, local_path: str) -> bool:
    """Tells if the file may stay as it is: the same digest as listed, and the same size in the current folder of
    `ftp`. Any doubt (not listed, not there, a server with no SIZE) sends it."""
    if listed.get(relative_path) != digest(local_path):
        return False
    try:
        ftp.voidcmd('TYPE I')  # SIZE is refused in text mode
        return ftp.size(file_name) == os.path.getsize(local_path)
    except ftplib.all_errors:
        return False


def upload_changed(entries: list[tuple[str, str, str]], always: tuple[str, ...], remote_base: str, lanes: int,
                   open_ftp: Callable[[], object], ensure_directory: Callable, store_file: Callable,
                   before_last: Callable[[], None] | None = None, all_files: bool = False) -> tuple[list[str], int]:
    """Sends the files of `entries` that the server does not have (`all_files`: every one), the root files `always`
    last and every time, and keeps the manifest. The parameters are upload_lanes'. Returns (files sent, bytes sent)."""
    with tempfile.TemporaryDirectory(prefix='xtm-manifest-') as scratch:
        manifest_file = Path(scratch) / NAME

        def keep(listed: dict[str, str]) -> None:
            manifest_file.write_text(json.dumps(listed, separators=(',', ':')) + '\n', encoding='utf-8')
            ftp = open_ftp()
            ensure_directory(ftp, remote_base)
            ftp = store_file(ftp, open_ftp, remote_base, NAME, str(manifest_file))
            ftp.quit()

        ftp = open_ftp()
        ensure_directory(ftp, remote_base)
        listed = {} if all_files else read(ftp, remote_base)
        ftp.quit()
        keep({})  # from here on the server may differ from the old list: a stop part way is followed by a full upload
        sent = upload_lanes(entries, always, remote_base, lanes, open_ftp, ensure_directory, store_file, before_last,
                            stays=lambda lane_ftp, relative_path, file_name, local: unchanged(lane_ftp, listed, relative_path, file_name, local))
        keep(digests(entries, always))  # last of all: every file of this build is on the server now
    return sent
