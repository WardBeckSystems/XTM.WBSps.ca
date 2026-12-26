# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The sample tracks of the site: taken from the library repository into dist/samples/ at deploy time, so that
ward-beck.ca serves them and this repository does not hold them a second time.

Why: src/modules/sample-library.ts reads samples/tracks.json beside the page, with the published list on GitHub Pages
as the source of new tracks. A deploy that cannot get the library goes on: the page then takes every track from GitHub
Pages.

WBS_SAMPLES_REPOSITORY names another copy of the repository (a folder or a URL (Uniform Resource Locator)).

Used by: deploy.py.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPOSITORY = 'https://github.com/WardBeckSystems/Ward-Beck-AI-SHLOCK-jingles.git'
FOLDER = 'samples'


def add_samples(build_folder: Path, say=print) -> int:
    """Writes build_folder/samples/ (tracks.json and tracks/). Returns the bytes of the tracks, 0 when it could not."""
    repository = os.environ.get('WBS_SAMPLES_REPOSITORY') or REPOSITORY
    with tempfile.TemporaryDirectory(prefix='wbs-samples-') as scratch:
        clone, site = Path(scratch) / 'repository', Path(scratch) / 'site'
        try:
            subprocess.run(['git', 'clone', '--quiet', '--depth', '1', repository, str(clone)], check=True, timeout=600)
            subprocess.run([sys.executable, str(clone / 'build_site.py'), str(site)], check=True, timeout=120, stdout=subprocess.DEVNULL)
        except (OSError, subprocess.SubprocessError) as error:
            say(f"⚠ WARNING: no sample tracks on the site ({error}); the page takes them from GitHub Pages")
            return 0
        target = build_folder / FOLDER
        shutil.rmtree(target, ignore_errors=True)
        shutil.copytree(site / 'tracks', target / 'tracks')
        shutil.copy2(site / 'tracks.json', target / 'tracks.json')
    size = sum(path.stat().st_size for path in (build_folder / FOLDER / 'tracks').iterdir())
    say(f"✔ sample tracks: {size:,} bytes in {FOLDER}/")
    return size


def already_on_server(ftp, remote_folder: str, file_name: str, local_path: str) -> bool:
    """Tells if a sample track is on the server with this size: a track that did not change does not go up again."""
    if not remote_folder.rstrip('/').endswith(f'/{FOLDER}/tracks'):
        return False
    try:
        ftp.voidcmd('TYPE I')  # SIZE is refused in text mode
        if ftp.size(file_name) != os.path.getsize(local_path):
            return False
        print(f"  = {FOLDER}/tracks/{file_name}: unchanged on the server, not sent", flush=True)
        return True
    except Exception:  # not there, or a server with no SIZE: send it
        return False
