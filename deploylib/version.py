# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The version number of a release: read, bump, write into index.html.

Used by: deploy.py.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path


def get_current_version(repository_folder: Path) -> str:
    """Read current version from package.json."""
    package_path = repository_folder / 'package.json'
    if package_path.is_file():
        try:
            with open(package_path, 'r', encoding='utf-8') as package_file:
                data = json.load(package_file)
            return data.get('version', '1.0.0')
        except Exception:
            pass
    return '1.0.0'


def bump_version(repository_folder: Path, bump_type: str = 'patch', set_version: str = None) -> tuple[str, str]:
    """Increments the version in package.json (and package-lock.json if available).
    Returns (old_version, new_version).
    """
    old_version = get_current_version(repository_folder)

    if set_version:
        new_version = set_version.lstrip('v').strip()
    else:
        match = re.match(r'^(\d+)\.(\d+)\.(\d+)(.*)$', old_version)
        if bump_type == 'date':
            # date-based (user, 2026-12-07): YY.M.D, then YY.M.D-2, -3 … for more deploys the same day
            import datetime
            today_date = datetime.date.today()
            today = f"{today_date.year % 100}.{today_date.month}.{today_date.day}"
            same_day_match = re.match(r'^' + re.escape(today) + r'(?:-(\d+))?$', old_version)
            new_version = f"{today}-{int(same_day_match.group(1) or 1) + 1}" if same_day_match else today
        elif match:
            major, minor, patch, suffix = match.groups()
            if bump_type == 'major':
                new_version = f"{int(major) + 1}.0.0"
            elif bump_type == 'minor':
                new_version = f"{major}.{int(minor) + 1}.0"
            else:  # patch
                new_version = f"{major}.{minor}.{int(patch) + 1}"
        else:
            parts = old_version.split('.')
            if parts and parts[-1].isdigit():
                parts[-1] = str(int(parts[-1]) + 1)
                new_version = '.'.join(parts)
            else:
                new_version = f"{old_version}.1"

    # Attempt to update via npm version to keep package-lock.json in sync
    version_written = False
    try:
        version_command_run = subprocess.run(
            ['npm', 'version', new_version, '--no-git-tag-version', '--allow-same-version'],
            cwd=str(repository_folder),
            capture_output=True,
            text=True
        )
        if version_command_run.returncode == 0:
            version_written = True
    except Exception:
        pass

    if not version_written:
        package_path = repository_folder / 'package.json'
        try:
            with open(package_path, 'r', encoding='utf-8') as package_file:
                data = json.load(package_file)
            data['version'] = new_version
            with open(package_path, 'w', encoding='utf-8') as package_file:
                json.dump(data, package_file, indent=2)
                package_file.write('\n')
        except Exception as write_error:
            print(f"  ⚠ Warning: Could not write package.json: {write_error}", file=sys.stderr)

    return old_version, new_version


def update_index_html_version(repository_folder: Path, version: str):
    """Synchronize the build-stamp span in index.html to match the current version."""
    index_path = repository_folder / 'index.html'
    if not index_path.is_file():
        return
    version_tag = version if version.startswith('v') else f"v{version}"
    try:
        content = index_path.read_text(encoding='utf-8')
        updated = re.sub(
            r'(<span class="build-stamp"[^>]*>)[^<]*(</span>)',
            rf'\g<1>{version_tag}\g<2>',
            content
        )
        if updated != content:
            index_path.write_text(updated, encoding='utf-8')
    except Exception:
        pass


def read_build_stamp(repository_folder: Path) -> str | None:
    """The version shown in index.html's build-stamp span, or None."""
    try:
        stamp_match = re.search(r'<span class="build-stamp"[^>]*>([^<]*)</span>', (repository_folder / 'index.html').read_text(encoding='utf-8'))
    except OSError:
        return None
    return stamp_match.group(1) if stamp_match else None
