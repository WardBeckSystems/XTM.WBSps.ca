# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The release of the XTM (Ward-Beck XTM console) on Google Drive: its dated folder, and the list (drive-files.json) that connects the site to it.
Uploading that list is deploy.py's part.

Used by: deploy.py.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

from deploylib.ftps import environment_file_value
from deploylib.samples import FOLDER as SAMPLES_FOLDER


def drive_setting(name: str, default: str = '') -> str:
    """A setting of the Drive copy: the environment first, then the .env file of the deploy (deploylib/ftps.py), then `default`."""
    return os.environ.get(name, '').strip() or environment_file_value(name) or default


# The Drive folder "WEBSITE - XTM - CORE", and the rclone remote that may write in it
DRIVE_REMOTE = drive_setting('XTM_DRIVE_REMOTE', 'APK Google Drive')
DRIVE_FOLDER = '1t2rHWwb6wPE-PA-AnTOWEEEiD62JL4zH'

# Never from Drive: the page, the worker, the version check, the list itself and the server's settings
DRIVE_NEVER = {'index.html', 'sw.js', 'version.json', 'drive-files.json', '.htaccess', 'controls.html',
               'os-audio-bridge.html', 'manifest.json'}


def write_drive_list(build_folder: Path, folder: str | None) -> int:
    """Writes dist/drive-files.json: path -> Drive ID, size, SHA-256 for every file of the release folder on Drive.

    Each file is compared with dist/ here too: a file whose size or SHA-256 differs is left out (the site serves it).
    No folder, or no key: an empty list, and the site serves itself. Returns the number of files listed.
    """
    import hashlib
    key = drive_setting('XTM_DRIVE_KEY') or None
    files = {}
    if folder:
        listing_run = subprocess.run(['rclone', 'lsjson', '-R', '--hash', '--files-only', f"{DRIVE_REMOTE}:{folder}",
                              '--drive-root-folder-id', DRIVE_FOLDER], capture_output=True, text=True, timeout=600)
        if listing_run.returncode != 0:
            print(f"⚠ WARNING: no Drive list ({listing_run.stderr.strip()[-300:]}); the site serves itself", file=sys.stderr)
        else:
            for drive_entry in json.loads(listing_run.stdout):
                path = drive_entry['Path']
                sha = (drive_entry.get('Hashes') or {}).get('sha256')
                local = build_folder / path
                if path in DRIVE_NEVER or not sha or not drive_entry.get('ID') or not local.is_file():
                    continue
                if local.stat().st_size != drive_entry['Size'] or hashlib.sha256(local.read_bytes()).hexdigest() != sha:
                    continue
                files[path] = {'id': drive_entry['ID'], 'size': drive_entry['Size'], 'sha256': sha}
    if not key:
        print("⚠ Google Drive: no XTM_DRIVE_KEY, so the site serves itself (the gear's centre is red)", file=sys.stderr)
    version = json.loads((build_folder / 'version.json').read_text(encoding='utf-8')).get('version')
    (build_folder / 'drive-files.json').write_text(json.dumps(
        {'version': version, 'folder': folder, 'key': key, 'files': files if key else {}},
        separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"✔ drive-files.json: {len(files) if key else 0} files from Google Drive")
    return len(files) if key else 0


def keep_on_drive(build_folder: Path) -> str | None:
    """Copies a release to its own dated folder on Google Drive and compares it there. Returns that folder when it is
    complete, else None.

    Why a new folder each time (user, 2026-12-17: "each google release should be dated and unique and kept there"):
    the date, the time and the version make the name, so a second upload of one version does not touch the first.
    """
    try:
        version = json.loads((build_folder / 'version.json').read_text(encoding='utf-8'))['version']
    except (OSError, ValueError, KeyError) as drive_error:
        print(f"⚠ WARNING: not kept on Google Drive: no version in {build_folder}/version.json ({drive_error})", file=sys.stderr)
        return None
    target = f"{DRIVE_REMOTE}:releases/{time.strftime('%Y-%m-%d %H%M%S')} v{version}"
    print(f"\nKeeping this release on Google Drive: {target.split(':', 1)[1]}", flush=True)
    for rclone_arguments in (['copy', '--immutable', '--transfers', '8'], ['check', '--one-way']):
        rclone_arguments = [*rclone_arguments, '--exclude', f'{SAMPLES_FOLDER}/tracks/**']
        try:
            rclone_run = subprocess.run(['rclone', *rclone_arguments, str(build_folder), target, '--drive-root-folder-id', DRIVE_FOLDER],
                                 capture_output=True, text=True, timeout=1800)
        except (OSError, subprocess.TimeoutExpired) as drive_error:
            print(f"⚠ WARNING: not kept on Google Drive: {drive_error}", file=sys.stderr)
            return None
        if rclone_run.returncode != 0:
            print(f"⚠ WARNING: not kept on Google Drive (rclone {rclone_arguments[0]}): {rclone_run.stderr.strip()[-600:]}\n"
                  "   Send it again: python3 deploy.py --drive-only", file=sys.stderr)
            return None
    print("✔ Google Drive: the release is complete there.")
    return target.split(':', 1)[1]
