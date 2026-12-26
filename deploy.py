#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Ward-Beck Systems XTM-4 — FTP Deployment Script
==============================================
Deploys the XTM.WBSps.ca standalone application to the remote server (WBSps.ca).
- Automatically loads credentials from docker/.env or local environment.
- Recursively creates remote directories and uploads HTML (HyperText Markup Language), JavaScript, CSS (Cascading Style
  Sheets), SVG (Scalable Vector Graphics), PNG (Portable Network Graphics), and .htaccess.
- Builds into a scratch folder and tests every module's face there against its stored golden snapshot
  (tools/module-test.mjs --golden) before anything is uploaded. A face that differs stops the deploy, with the
  module's name; dist/ and the version stay as they were.
- Threads do the chunks (user, 2026-12-19: "more modular but local so threads do the chunks"; deploylib/):
  the checks of ci.yml run HERE, each its own chunk on a pool of --threads threads, on the build that goes up:
  the source checks (types, themes, languages, API (Application Programming Interface) types) start with the build,
  the module faces, the performance budget and every other check of ci.yml (looks, boards, pages, cards, each unit test) start when it is done.
  One line per chunk as it ends; each its own log in the scratch folder. A chunk that fails stops the upload.
  The upload goes in --lanes FTPS connections at once, the Drive copy beside them; the root entry files last.
  Only the files that changed since the last finished upload go (deploy-manifest.json on the server,
  deploylib/unchanged.py); --all-files sends every one.
  Each file goes up under a temporary name and is renamed onto the live name once it is whole, so a cut or
  failed transfer never leaves a half-written file where the site serves it.
- Verifies remote deployment over HTTPS (HyperText Transfer Protocol Secure). A check that fails ends the deploy with
  exit status 3 (CHECK_AFTER_UPLOAD_FAILED): the new version is on the server, but it is not reported as deployed.
- FTPS (File Transfer Protocol over TLS (Transport Layer Security)) checks the server's certificate (system CA (certificate authority) store, host name) before the password is sent (XTM#177).
  The host is the name on the certificate: diggory.varialhosting.com (wbsps.ca's server; its certificate is
  *.varialhosting.com, so FTP_HOST=wbsps.ca fails the name check and stops before login).
  There is no plain FTP (File Transfer Protocol): when FTPS fails, the deploy stops and the password is not sent.
  The password comes only from FTP_USER_PASS (environment or .env file). No option takes it: a command line is
  visible to every user of the computer in the process list.
- Nothing goes up without a green run of the checks (XTM (Ward-Beck XTM console) #181). Before anything is built or
  uploaded, GitHub is asked for the latest ci.yml (CI: continuous integration) run of HEAD
  (gh run list --commit <sha> --workflow ci.yml), and asked again just before the upload. A red or cancelled run stops
  the deploy with the run's URL (Uniform Resource Locator), also when the checks here pass. A run that is still going,
  or no run, does not stop a deploy that runs every check here. A deploy that does not run them all needs that run to
  be success: --no-local-ci waits for it (up to --ci-wait minutes, default 30), and a small change is a minor revision
  by itself only when it is success already (else every check runs here). --minor "why", typed by a person, is the
  override for the checks a minor revision skips. --remote-ci asks for success on a full deploy too.
  --ignore-ci "why" uploads anyway, past a GitHub run or a check here that is not green; the reason goes in the build's
  commit message (--message-file). A dry run only reports the GitHub state.
- Google Drive first, then the site (user, 2026-12-17: "deploy the site on google drive then connect it to the FTPS"):
  1. the tested build goes to its own folder on Drive, releases/<date> <time> v<version>/, and is compared there.
     Nothing there is ever overwritten or deleted.
  2. drive-files.json is written into dist/: each file's Drive ID, size and SHA-256, and the API key
     (XTM_DRIVE_KEY, limited to our addresses and the Drive API).
  3. the FTPS upload sends dist/ with that list. That connects the site to Drive: sw.js loads the app's files from
     Drive, checks each SHA-256, and takes the site's own copy if Drive is slow, blocked or wrong. The gear's centre
     is green when the files came from Drive, red when they came from the site.
  A Drive fault does not stop the deploy: the list is empty and the site serves itself. --drive-only sends the
  release to Drive again (then deploy again to connect it).

Usage:
  python3 deploy.py                      # Deploy to remote server
  python3 deploy.py --remote-dir /       # Deploy to root
  python3 deploy.py --remote-dir /XTM    # Deploy to /XTM subfolder
  python3 deploy.py --dry-run --no-bump  # build and test the modules only, upload nothing
  python3 deploy.py --golden-ok "why"    # the faces changed on purpose: deploy, the reason goes in the commit message
  python3 deploy.py --ignore-ci "why"    # the checks are not green: deploy anyway, the reason goes in the commit message
  python3 deploy.py --drive-only         # only keep the current dist/ on Google Drive, as a new release folder
  python3 deploy.py --help
"""

import sys
import os
import ftplib
import argparse
import time
import urllib.request
import ssl
import json
import re
import subprocess
import shutil
import secrets
import signal
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from deploylib.chunks import Chunk, Pool, threads_default  # noqa: E402  (the threaded parts: deploylib/)
from deploylib.clean import clear_previous_builds  # noqa: E402
from deploylib.samples import FOLDER as SAMPLES_FOLDER, add_samples, already_on_server  # noqa: E402
from deploylib.local_ci import source_chunks, build_chunks, alone_chunks  # noqa: E402
from deploylib import changed_views, unchanged  # noqa: E402

# File / folder ignore list for public web deployment
IGNORE_ITEMS = {
    '.git',
    '.gitignore',
    '__pycache__',
    '.env',
    'server.py',
    'run.sh',
    'deploy.py',
    'deploy.sh',
    '.ftpquota'
}

def load_environment_credentials():
    """Load credentials from environment or nearest .env file."""
    credentials = {
        # the name on the server's certificate (*.varialhosting.com), not wbsps.ca: FTPS checks it (#177)
        'host': os.environ.get('FTP_HOST', 'diggory.varialhosting.com'),
        'user': os.environ.get('FTP_USER_NAME', 'wbsps@wbsps.ca'),
        'pass': os.environ.get('FTP_USER_PASS', ''),
        'port': int(os.environ.get('FTP_PORT', '21'))
    }

    environment_file_paths = [
        HERE / '.env',
        HERE.parent / 'docker' / '.env',
        HERE.parent / '.env'
    ]

    for environment_path in environment_file_paths:
        if environment_path.is_file():
            try:
                for line in environment_path.read_text(encoding='utf-8').splitlines():
                    line = line.strip()
                    if not line or line.startswith('#') or '=' not in line:
                        continue
                    setting_name, setting_value = line.split('=', 1)
                    setting_name, setting_value = setting_name.strip(), setting_value.strip().strip('"').strip("'")
                    if setting_name in ('FTP_HOST', 'FTP_SERVER'):
                        credentials['host'] = setting_value
                    elif setting_name in ('FTP_USER', 'FTP_USER_NAME', 'FTP_LOGIN'):
                        credentials['user'] = setting_value
                    elif setting_name in ('FTP_PASS', 'FTP_USER_PASS', 'FTP_PASSWORD'):
                        credentials['pass'] = setting_value
                    elif setting_name == 'FTP_PORT':
                        credentials['port'] = int(setting_value)
            except Exception:
                pass
            break

    return credentials

def ensure_remote_directory(ftp, remote_path):
    """Ensure a directory path exists on the remote FTP server."""
    if remote_path in ('', '/', '.'):
        ftp.cwd('/')
        return

    parts = [path_part for path_part in remote_path.strip('/').split('/') if path_part]
    ftp.cwd('/')
    for part in parts:
        try:
            ftp.cwd(part)
        except ftplib.error_perm:
            try:
                ftp.mkd(part)
                ftp.cwd(part)
            except ftplib.error_perm as permission_error:
                # May have been created concurrently or permission error
                try:
                    ftp.cwd(part)
                except Exception:
                    raise permission_error

# Root files that point at (or decide when to fetch) the hashed bundles. They go up LAST, in this
# order, so a visitor never gets a new index.html / version.json / service worker that names assets
# not yet on the server (#147). version.json is the very last: the page's update check reads it.
LAST_FILES = ('sw.js', 'manifest.json', 'controls.html', 'index.html', 'version.json')

# Socket timeouts (seconds): control/small files, and files over BIG_FILE_BYTES.
FTP_TIMEOUT = 15
BIG_FILE_BYTES = 250 * 1024
BIG_FILE_TIMEOUT = 120
STORE_ATTEMPTS = 3


def collect_upload_files(local_folder):
    """List (relative folder, file name, local path) to upload, in upload order.

    Same ignore rules as always (IGNORE_ITEMS, dotfiles skipped except .htaccess). Everything keeps
    the os.walk / sorted order except the root-level LAST_FILES, which are moved to the end in
    LAST_FILES order.
    """
    entries = []
    for root, folder_names, files in os.walk(local_folder):
        # Filter out ignored directories
        folder_names[:] = sorted(folder_name for folder_name in folder_names if folder_name not in IGNORE_ITEMS and not folder_name.startswith('.'))
        relative_folder = os.path.relpath(root, local_folder).replace('\\', '/')
        for file_name in sorted(files):
            if file_name in IGNORE_ITEMS or file_name.startswith('.'):
                if file_name != '.htaccess':
                    continue
            entries.append((relative_folder, file_name, os.path.join(root, file_name)))

    def last_rank(item):
        relative_folder, file_name, _ = item
        if relative_folder == '.' and file_name in LAST_FILES:
            return 1 + LAST_FILES.index(file_name)
        return 0

    # sorted() is stable: rank-0 files keep their walk order.
    return sorted(entries, key=last_rank)


def _change_to_remote_folder(ftp, remote_folder):
    """Changes to an existing remote_folder (absolute)."""
    ftp.cwd('/')
    for part in [path_part for path_part in remote_folder.strip('/').split('/') if path_part]:
        ftp.cwd(part)


def _discard_temporary_file(ftp, reconnect, remote_folder, temporary_name):
    """Removes what a failed upload left under its temporary name, as far as the server lets it. Never raises:
    the upload's own error is the one that must reach the caller. A fresh connection is used when there is a
    reconnect(), since the failed one may be dead or still waiting for the reply to the cut transfer.
    """
    try:
        if reconnect is None:
            ftp.delete(temporary_name)
            return
        fresh_ftp = reconnect()
        try:
            _change_to_remote_folder(fresh_ftp, remote_folder)
            fresh_ftp.delete(temporary_name)
        finally:
            fresh_ftp.close()
    except Exception as cleanup_error:
        print(f" [{remote_folder.rstrip('/')}/{temporary_name} may be left on the server: {cleanup_error}]",
              end="", flush=True)


def _store_with_retry(ftp, reconnect, remote_folder, file_name, local_path):
    """Sends one file, up to STORE_ATTEMPTS tries. Returns the (possibly new) ftp connection.

    The bytes are stored (the FTP `STOR` command) under a temporary name beside the live file, then renamed
    (`RNFR` / `RNTO`) onto file_name: the server swaps them in one step, so the live file is always either the
    old one or the whole new one.

    On a timeout, TLS error, temporary FTP error (4xx) or socket error the connection is dropped,
    reconnect() opens and logs in a fresh one (FTPS, like the first), and the file
    is sent again from the start. Permanent errors (5xx) are raised at once. When the upload is given up,
    the temporary file is removed and the live file is left as it was.
    """
    if already_on_server(ftp, remote_folder, file_name, local_path):
        return ftp
    size = os.path.getsize(local_path)
    timeout = BIG_FILE_TIMEOUT if size > BIG_FILE_BYTES else FTP_TIMEOUT
    # random, so two deploys at once never write into each other's temporary file
    temporary_name = f"{file_name}.upload-{secrets.token_hex(8)}"
    broken = False
    renamed = False
    try:
        for attempt in range(1, STORE_ATTEMPTS + 1):
            try:
                if broken:
                    ftp = reconnect()
                    _change_to_remote_folder(ftp, remote_folder)
                    broken = False
                if ftp.sock is not None:
                    ftp.sock.settimeout(timeout)
                ftp.timeout = timeout  # storbinary's data socket uses ftp.timeout
                with open(local_path, 'rb') as local_file:
                    ftp.storbinary(f"STOR {temporary_name}", local_file)
                ftp.rename(temporary_name, file_name)
                renamed = True
                break
            except (ftplib.error_temp, ssl.SSLError, TimeoutError, OSError, EOFError) as transfer_error:
                if attempt == STORE_ATTEMPTS or reconnect is None:
                    raise
                print(f" [retry {attempt}/{STORE_ATTEMPTS - 1}: {transfer_error}]", end="", flush=True)
                try:
                    ftp.close()
                except Exception:
                    pass
                broken = True
                time.sleep(2 * attempt)
    finally:
        if not renamed:
            _discard_temporary_file(ftp, reconnect, remote_folder, temporary_name)
    return ftp


def upload_tree(ftp, local_folder, remote_base, reconnect=None):
    """Upload every file from local_folder to remote_base: assets first, root entry files last.

    Returns (uploaded_files, total_bytes, ftp) — ftp may be a new connection after a retry.

    It never deletes anything on the server, on purpose: old hashed assets stay so a page left open
    on the previous version can still load its lazy chunks.
    """
    uploaded_files = []
    total_bytes = 0
    current_remote = None

    for relative_folder, file_name, local_path in collect_upload_files(local_folder):
        target_remote = remote_base if relative_folder == '.' else f"{remote_base.rstrip('/')}/{relative_folder}"
        if target_remote != current_remote:
            ensure_remote_directory(ftp, target_remote)
            current_remote = target_remote

        file_size = os.path.getsize(local_path)
        relative_file = file_name if relative_folder == '.' else f"{relative_folder}/{file_name}"

        print(f"  ▲ Uploading {relative_file} ({file_size:,} bytes)...", end="", flush=True)
        ftp = _store_with_retry(ftp, reconnect, target_remote, file_name, local_path)
        print(" [OK]")

        uploaded_files.append(relative_file)
        total_bytes += file_size

    return uploaded_files, total_bytes, ftp

# The Drive folder "WEBSITE - XTM - CORE", and the rclone remote that may write in it
DRIVE_REMOTE = os.environ.get('XTM_DRIVE_REMOTE', 'APK Google Drive')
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
    key = os.environ.get('XTM_DRIVE_KEY', '').strip() or None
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


def verify_site(url, expected_text="Ward-Beck Systems"):
    """Verify that the site responds over HTTPS (HyperText Transfer Protocol Secure)."""
    print(f"\nVerifying {url}...")
    tls_context = ssl.create_default_context()
    request = urllib.request.Request(
        url,
        headers={'User-Agent': 'Mozilla/5.0 (Ward-Beck Systems Deploy Verifier)'}
    )
    try:
        with urllib.request.urlopen(request, context=tls_context, timeout=8) as response:
            status = response.status
            body = response.read(2048).decode('utf-8', errors='ignore')
            has_match = expected_text in body
            print(f"  ✔ HTTP {status} OK (content match '{expected_text}': {'YES' if has_match else 'NO'})")
            return status == 200 and has_match
    except Exception as verification_error:
        print(f"  ⚠ Verification note: {verification_error}")
        return False

# Exit status when the upload went out but the check of the live sites after it failed (tools/deploy-xtm.sh reads it:
# the build is on the server, so it is committed, and the deploy is reported as failed)
CHECK_AFTER_UPLOAD_FAILED = 3


def check_live_sites(smoke_script: Path) -> bool:
    """True when the live sites pass their check after the upload: the workspace's smoke test (exit status 0) when it
    is there, else every address of this function."""
    if smoke_script.is_file():
        print("\nCoordinating ecosystem smoke test check-in...", flush=True)
        return subprocess.run([sys.executable, str(smoke_script)], check=False).returncode == 0
    print("\nCycling test URLs...")
    test_addresses = [
        ("https://xtm.wbsps.ca/", "Ward-Beck Systems"),
        ("https://ward-beck.ca/", "Ward-Beck Systems")
    ]
    # a list, not a generator: every address is checked and printed, also after one has failed
    return all([verify_site(url, expected) for url, expected in test_addresses])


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


def golden_gate(build: Path, scratch: Path, golden_ok: str | None, say=print, repositories: list[str] | None = None,
                proofs: str = '') -> str:
    """Tests every module (or only `repositories`) on this build (links, headless view, golden snapshot) and stops the deploy on a FAIL.

    Why: 17 builds of one day went out with 34 modules' tests red, seen only by CI afterwards (XTM (Ward-Beck XTM console) #149).
    --golden-ok passes faces that differ from their stored snapshot (a change on purpose). It does not pass
    a broken link, a view that does not show or a script error: those are faults, not a new look.
    Returns the lines for the build's commit message ('' when every face is as stored).
    """
    verdict = scratch / "verdict.json"
    say(f"\nModule tests: {'every face' if repositories is None else 'the changed faces'} on this build against its golden snapshot (Tap blocked)...", flush=True)
    module_test_run = subprocess.run(["node", str(HERE / "tools" / "module-test.mjs"), *(["--all"] if repositories is None else repositories), "--no-rust", "--no-api", "--golden",
                          "--jobs", "4", "--build", str(build), "--scratch", str(scratch), "--json", str(verdict), *proofs.split()],
                         cwd=str(HERE), capture_output=True, text=True)
    (scratch / "module-test.log").write_text(f"{module_test_run.stdout}\n{module_test_run.stderr}", encoding="utf-8")
    try:
        result = json.loads(verdict.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        sys.exit(f"❌ Stopped: the module tests gave no verdict (exit {module_test_run.returncode}): {module_test_run.stderr.strip()[-500:]}")
    failed = result["failed"]
    for line in module_test_run.stdout.splitlines():
        if line.startswith(('Proofs: ', 'no tests (')):
            say(line)
    if module_test_run.returncode == 0 and not failed:
        say(f"✔ Module tests: {result['repos']} modules pass.")
        return ""
    for failure in failed:
        say(f"  ✘ {failure['repo']} {failure['part']}: {failure['why']}")
        for detail_line in failure["detail"][:3]:
            say(f"      {detail_line[:300]}")
    faces = list(dict.fromkeys(failure["repo"].split("/")[-1] for failure in failed if failure["part"] == "golden"))
    faults = list(dict.fromkeys(failure["repo"].split("/")[-1] for failure in failed if failure["part"] != "golden"))
    if faults or not failed or not golden_ok:
        say(f"  Log and screenshots: {scratch}")
    if faults or not failed:
        sys.exit(f"❌ Stopped, nothing uploaded: the module tests fail: {', '.join(faults) or f'exit {module_test_run.returncode}'}"
                 + (f"; the face differs from its golden snapshot: {', '.join(faces)}" if faces else "")
                 + ("\n   --golden-ok passes only the faces that differ, not the failed tests." if golden_ok else ""))
    if not golden_ok:
        sys.exit(f"❌ Stopped, nothing uploaded: the face differs from its golden snapshot: {', '.join(faces)}\n"
                 "   Changed on purpose? Store the new face (node tools/module-test.mjs <Repo> --no-rust --no-api --bless)"
                 ' and commit it in the module\'s repo, or deploy with --golden-ok "why".')
    say(f"⚠ Golden differences accepted (--golden-ok): {golden_ok}")
    return f"Golden differences accepted: {golden_ok}\nModules: {', '.join(faces)}\n"


CI_REPOSITORY = os.environ.get('XTM_CI_REPO', 'WardBeckSystems/XTM.WBSps.ca')
CI_WORKFLOW = 'ci.yml'


def ci_state(sha: str) -> tuple[str, str, str]:
    """The latest ci.yml run of commit sha on GitHub: (state, conclusion, url).

    state: 'success', 'failed' (any finished conclusion but success), 'running', 'none' (no run: not pushed) or
    'unknown' (gh missing or failed; the detail is in conclusion)."""
    try:
        github_run_list = subprocess.run(['gh', 'run', 'list', '-R', CI_REPOSITORY, '--commit', sha, '--workflow', CI_WORKFLOW,
                              '--limit', '20', '--json', 'status,conclusion,url,createdAt'],
                             capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as github_error:
        return 'unknown', str(github_error), ''
    if github_run_list.returncode != 0:
        return 'unknown', github_run_list.stderr.strip()[-300:], ''
    runs = sorted(json.loads(github_run_list.stdout or '[]'), key=lambda workflow_run: workflow_run.get('createdAt', ''))
    if not runs:
        return 'none', '', ''
    workflow_run = runs[-1]
    if workflow_run.get('status') != 'completed':
        return 'running', workflow_run.get('status', ''), workflow_run.get('url', '')
    return ('success' if workflow_run.get('conclusion') == 'success' else 'failed'), workflow_run.get('conclusion', ''), workflow_run.get('url', '')


def ci_gate(sha: str, ignore_ci: str | None, wait_minutes: float = 0, report_only: bool = False,
            success_required: bool = False) -> str:
    """Stops the deploy when the latest ci.yml run of sha is red, or is not success and success_required (XTM#181).

    Why: 8 deploys went out on 2026-12-18 while CI on their commits was red; deploy.py never asked GitHub.
    success_required: the checks here do not all run (or --remote-ci), so only a success of GitHub's run is green.
    Without it, a run that is not finished, not there or not readable leaves the decision to the checks here.
    wait_minutes > 0 with success_required: a run still going is waited for (polled every 30 seconds) up to that many
    minutes. With wait_minutes 0 a running CI passes for now (the deploy calls this again before the upload).
    ignore_ci: upload anyway; the returned lines (reason + run URL (Uniform Resource Locator)) go in the build's commit message.
    report_only (dry run): print the state, never stop. Returns the commit-message lines ('' when nothing was overridden).
    """
    short = sha[:10]
    deadline = time.time() + wait_minutes * 60
    while True:
        state, conclusion, url = ci_state(sha)
        if state != 'running' or not success_required or wait_minutes <= 0 or time.time() >= deadline:
            break
        left = int((deadline - time.time()) / 60)
        print(f"  CI on {short} still {conclusion or 'running'} ({url}); waiting, {left} min left...", flush=True)
        time.sleep(30)
    if state == 'success':
        print(f"✔ CI ({CI_WORKFLOW}) on {short}: success  {url}")
        return ''
    if state == 'running' and success_required and wait_minutes <= 0 and not report_only:
        print(f"  CI ({CI_WORKFLOW}) on {short} is still {conclusion or 'running'}: checked again before the upload.  {url}")
        return ''
    why = {'failed': f"CI ({CI_WORKFLOW}) on {short} is {conclusion.upper()}: {url}",
           'running': f"CI ({CI_WORKFLOW}) on {short} is still {conclusion or 'running'}: {url}",
           'none': f"no CI ({CI_WORKFLOW}) run for {short} on GitHub: push the commit and let CI run",
           'unknown': f"CI ({CI_WORKFLOW}) on {short} could not be read (gh: {conclusion})"}[state]
    if report_only:
        print(f"⚠ {why} (dry run: reported only)")
        return ''
    if state != 'failed' and not success_required:
        print(f"⚠ {why} (the checks here decide)")
        return ''
    if ignore_ci:
        print(f"⚠ CI not green, deploying anyway (--ignore-ci): {ignore_ci}\n   {why}")
        return f"CI not green, deployed anyway: {ignore_ci}\n{why}\n"
    sys.exit(f"❌ Stopped, nothing uploaded: {why}\n"
             '   Fix CI first, or deploy with --ignore-ci "why" (the reason goes in the build\'s commit message).')


def head_commit() -> str:
    """The commit that is checked out here ('' when git cannot say)."""
    return subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=str(HERE), capture_output=True, text=True).stdout.strip()


def minor_by_itself(ignore_ci: str | None) -> str | None:
    """The reason when this deploy is a minor revision by itself, else None (a full deploy).

    A small change (deploylib/minor.py) skips checks, and nobody asked for that: it is a minor revision only when
    GitHub's CI on HEAD, which runs them all, is success, or --ignore-ci gives a reason (XTM#181)."""
    from deploylib.minor import decide
    small, why = decide(HERE)
    if small and not ignore_ci and ci_state(head_commit())[0] != 'success':
        small, why = False, f"{why}, but CI ({CI_WORKFLOW}) on HEAD is not success, so every check runs here"
    print(f"{'Minor revision' if small else 'Full deploy'} (by itself): {why}", flush=True)
    return f"by itself: {why}" if small else None


def upload_refusal(failed: list, golden_stop: str | None, ignore_ci: str | None) -> str | None:
    """Why the failed checks here (results of deploylib/chunks.py) stop the upload, or None when they do not.

    --ignore-ci passes a failed check, but never the module faces: those stop also when their test itself broke."""
    faces_failed = bool(golden_stop) or any(result.name == 'module faces' for result in failed)
    others = [result for result in failed if result.name != 'module faces']
    if not faces_failed and (not others or ignore_ci):
        return None
    return ("❌ Stopped, nothing uploaded: " + (", ".join(f"{result.name} ({result.log})" for result in failed) or 'module faces')
            + ('' if ignore_ci else '\n   --ignore-ci "why" uploads anyway (not the module faces: see --golden-ok).'))


def performance_check(build_folder: Path, say=print):
    """Runs the launch performance budget (tools/perf-launch.mjs, #44) on dist/ and prints the result.

    Why: a regression in load speed must show before the upload. The check warns and does not stop the
    deploy: the budgets are targets that the open performance issues work towards (docs/PERFORMANCE.md).
    """
    say("\nPerf budget: tools/perf-launch.mjs --scenario launch on dist/ (Tap blocked)...")
    try:
        launch_run = subprocess.run(["node", str(HERE / "tools" / "perf-launch.mjs"), "--dir", str(build_folder), "--top", "5"],
                             cwd=str(HERE), capture_output=True, text=True, timeout=180)
    except (OSError, subprocess.TimeoutExpired) as launch_error:
        say(f"  ⚠ Perf budget not measured: {launch_error}")
        return
    say(launch_run.stdout.rstrip())
    if launch_run.returncode == 1:
        say("  ⚠ WARNING: over the perf budget (see above). The deploy continues.")
    elif launch_run.returncode != 0:
        say(f"  ⚠ Perf budget not measured (exit {launch_run.returncode}): {launch_run.stderr.strip()[:300]}")


def ftps_context() -> ssl.SSLContext:
    """The TLS context of every FTPS connection: the system CA store, the certificate checked, and its name
    checked against the host we connect to (verify_mode CERT_REQUIRED = 2, check_hostname True).

    Why (XTM#177): FTP_TLS() with no context checks nothing, so a man in the middle could take the FTP password and
    replace xtm.wbsps.ca, which every Tap trusts and which anchors drive-files.json.
    """
    tls_context = ssl.create_default_context()
    tls_context.minimum_version = ssl.TLSVersion.TLSv1_2
    return tls_context


def connect(host, port, user, password, quiet=False):
    """Open and log in an FTPS session with a TLS data channel (prot_p). Used by main() and by the upload retry path.

    FTPS: the TLS handshake (`AUTH TLS`, certificate and host name checked) comes before USER/PASS, so a wrong or
    self-signed certificate stops here and the password is never sent."""
    ftp = ftplib.FTP_TLS(context=ftps_context())
    try:
        ftp.connect(host, port, timeout=FTP_TIMEOUT)
        banner = ftp.getwelcome()
        if not quiet:
            print(f"Connected: {banner.splitlines()[0] if banner else 'OK'}")
        ftp.auth()   # raises ssl.SSLCertVerificationError on a bad certificate, before login
        if not quiet:
            print(f"TLS: certificate of {host} verified ({ftp.sock.version()}).")
            print(f"Authenticating as {user}...")
        ftp.login(user, password)
        ftp.prot_p()
        if not quiet:
            print("FTPS authentication successful (TLS data channel secured)!")
        return ftp
    except Exception:
        try:
            ftp.close()
        except Exception:
            pass
        raise


def refresh_local_tap(distribution: Path) -> None:
    """Puts the site just deployed into the Audio Tap of this computer (user, 2026-12-24: "why is the local copy not
    updated with each deploy?"): the Tap serves its own copy, which otherwise changes only with a Tap release. The copy
    it had stays beside it as site.prev. No Tap site folder: nothing to do. A fault here does not fail the deploy."""
    site = Path.home() / '.local/share/ward-beck-audio-tap/site'
    if not site.is_dir():
        return
    fresh, previous = site.with_name('site.new'), site.with_name('site.prev')
    try:
        shutil.rmtree(fresh, ignore_errors=True)
        shutil.copytree(distribution, fresh)
        stamp = json.loads((distribution / 'version.json').read_text(encoding='utf-8'))
        commit = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=HERE, capture_output=True, text=True).stdout.strip()
        (fresh / 'site-version.json').write_text(json.dumps(
            {'xtm_version': stamp['version'], 'xtm_commit': commit, 'built': stamp['buildTime']}), encoding='utf-8')
        shutil.rmtree(previous, ignore_errors=True)
        site.rename(previous)
        fresh.rename(site)
        print(f"✔ Audio Tap on this computer: now serves {stamp['version']} (the one before: {previous})")
    except (OSError, KeyError, ValueError) as fault:
        print(f"⚠ Audio Tap on this computer not updated: {fault}", file=sys.stderr)


def main():
    credentials = load_environment_credentials()

    parser = argparse.ArgumentParser(description="Deploy XTM.WBSps.ca to WBSps.ca via FTPS")
    parser.add_argument("--host", default=credentials['host'], help=f"FTP host (default: {credentials['host']})")
    parser.add_argument("--port", type=int, default=credentials['port'], help=f"FTP port (default: {credentials['port']})")
    parser.add_argument("--user", default=credentials['user'], help=f"FTP username (default: {credentials['user']})")
    parser.set_defaults(password=credentials['pass'])   # never an option: the process list would show it
    parser.add_argument("--remote-dir", default=None,
                        help="Target remote directory (auto-detects 'XTM/' vs root)")
    parser.add_argument("--no-verify", action="store_true", help="Skip post-deployment HTTP verification")
    parser.add_argument("--bump", choices=['date', 'patch', 'minor', 'major'], default='date',
                        help="Version: date (YY.M.D, -2 … for more the same day; default), patch, minor or major")
    parser.add_argument("--no-bump", action="store_true",
                        help="Skip version increment for this deploy")
    parser.add_argument("--set-version", default=None,
                        help="Explicitly set a version (e.g. 1.2.0) instead of auto-incrementing")
    parser.add_argument("--dry-run", action="store_true",
                        help="Bump version and build dist/ without connecting to FTP")
    parser.add_argument("--no-perf", action="store_true",
                        help="Skip the perf budget check (tools/perf-launch.mjs) of dist/")

    parser.add_argument("--golden-ok", metavar="WHY", default=None,
                        help="Deploy although faces differ from their golden snapshots; WHY goes in the build's commit message")
    parser.add_argument("--message-file", type=Path, default=None,
                        help="Write the extra lines for the build's commit message here (the --golden-ok reason)")

    parser.add_argument("--ignore-ci", metavar="WHY", default=None,
                        help="Upload although CI (ci.yml) on HEAD or a check here is not green; WHY goes in the build's commit message")
    parser.add_argument("--ci-wait", type=float, default=30, metavar="MIN",
                        help="Before the upload, wait up to MIN minutes for a CI run still going (default 30)")

    parser.add_argument("--minor", metavar="WHY", default=None,
                        help="A minor revision (user, 2026-12-19: \"so many rebuilds for such a small change\", \"minor revision "
                             "deployment\"): skip the whole screenshot checks (module faces, looks, boards, set-labels) and the "
                             "launch timings, and check the changed views only (deploylib/changed_views.py); the build, the source checks, the cards, the unit tests and the quick page checks "
                             "still run. WHY goes in the build's commit message")
    parser.add_argument("--full", action="store_true",
                        help="A full deploy, every check, even when the change is small (by default a small change is a minor "
                             "revision by itself: deploylib/minor.py)")
    parser.add_argument("--threads", type=int, default=threads_default(), metavar="N",
                        help=f"Chunks (checks) at once on this machine (default {threads_default()}: half the cores)")
    parser.add_argument("--lanes", type=int, default=4, metavar="N", help="FTPS connections uploading at once (default 4)")
    parser.add_argument("--all-files", action="store_true",
                        help="Upload every file, also those the server's deploy-manifest.json says it has (deploylib/unchanged.py)")
    parser.add_argument("--remote-ci", action="store_true",
                        help="Upload only when GitHub's CI on HEAD is success (waits for it), also when every check runs here")
    parser.add_argument("--no-local-ci", action="store_true",
                        help="Skip the local ci.yml chunks (the module faces and the perf budget still run); "
                             "the upload then needs GitHub's CI on HEAD to be success, or --ignore-ci")

    parser.add_argument("--drive-only", action="store_true",
                        help="Only keep the current dist/ on Google Drive, as a new dated release folder")
    parser.add_argument("--no-drive", action="store_true", help="Do not keep this release on Google Drive")

    options = parser.parse_args()
    if options.drive_only:
        sys.exit(0 if keep_on_drive(HERE / "dist") else 1)
    if options.golden_ok is not None and not options.golden_ok.strip():
        parser.error("--golden-ok wants the reason")
    if options.ignore_ci is not None and not options.ignore_ci.strip():
        parser.error("--ignore-ci wants the reason")
    if options.minor is not None and not options.minor.strip():
        parser.error("--minor wants the reason")
    # a small change is a minor revision by itself (user, 2026-12-19: "yeah automagically minor changes...")
    if options.minor is None and not options.full and not options.drive_only:
        options.minor = minor_by_itself(options.ignore_ci)

    # `timeout` and a closed terminal end the deploy through the same clean-up as Ctrl-C
    def stop(signal_number, _frame):
        # `timeout` signals twice (the process, then its group): the second must not break off the clean-up
        for stop_signal in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT):
            signal.signal(stop_signal, signal.SIG_IGN)
        sys.exit(128 + signal_number)
    for stop_signal in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(stop_signal, stop)

    before = (get_current_version(HERE), read_build_stamp(HERE))
    live = [False]   # True from the first upload on: the server may then hold files of the new version
    try:
        deploy(options, live)
    finally:
        sys.stdout.flush()
        # stopped before the upload (build, module tests, FTP login): the version goes back, so no number is lost
        if not live[0] and get_current_version(HERE) != before[0]:
            bump_version(HERE, set_version=before[0])
            if before[1]:
                update_index_html_version(HERE, before[1])
            print(f"Version back to v{before[0]}; dist/ not changed.", file=sys.stderr)


def deploy(options, live):
    """Bump, build, test, upload, verify. Sets live[0] when the new version counts (upload started, or a dry run passed)."""

    # 0. CI on HEAD (#181): red stops here, before the build; it is asked again before the upload
    head = head_commit()
    if not head:
        sys.exit("❌ Stopped: no git HEAD here, so CI cannot be checked.")
    print(f"CI gate: {CI_REPOSITORY} {CI_WORKFLOW} on HEAD {head[:10]}...", flush=True)
    success_required = options.remote_ci or options.no_local_ci
    ci_message = ci_gate(head, options.ignore_ci, report_only=options.dry_run, success_required=success_required)

    # 1. Version Increment Step
    if options.no_bump:
        active_version = get_current_version(HERE)
        version_summary = f"v{active_version} (bump skipped via --no-bump)"
    else:
        old_version, new_version = bump_version(HERE, bump_type=options.bump, set_version=options.set_version)
        update_index_html_version(HERE, new_version)
        active_version = new_version
        bump_description = f"set to v{new_version}" if options.set_version else f"{options.bump} bump"
        version_summary = f"v{old_version} -> v{new_version} ({bump_description})"

    print("=" * 68)
    print(" Ward-Beck Systems — XTM.WBSps.ca Deployment")
    print("=" * 68)
    print(f" Version       : {version_summary}")
    print(f" Target Server : {options.host}:{options.port}")
    print(f" FTP Account   : {options.user}")
    print(f" Local Source  : {HERE}")
    print("-" * 68)

    # 2. Build TypeScript & WebAssembly before deployment, in a scratch folder: dist/ takes it when the tests pass
    if not options.dry_run:
        clear_previous_builds(HERE)
    scratch = Path(tempfile.mkdtemp(prefix="xtm-deploy-"))   # kept when the deploy stops: the log and the screenshots
    stage = scratch / "dist"
    # the chunks (deploylib/): the source checks start now, beside the build
    pool = Pool(options.threads, scratch / "chunks", HERE)
    chunks_started_at = time.time()
    print(f"\nChunks on {options.threads} threads (logs: {scratch / 'chunks'}):", flush=True)
    if not options.no_local_ci:
        for chunk in source_chunks():
            pool.submit(chunk)
    print(f"\nExecuting TypeScript + WebAssembly build (npm run build) for v{active_version}...")
    build_run = subprocess.run(["npm", "run", "build", "--", "--outDir", str(stage), "--emptyOutDir"], cwd=str(HERE), capture_output=True, text=True)
    if build_run.returncode != 0:
        pool.close()
        print(f"Build failed:\n{build_run.stderr}\n{build_run.stdout}", file=sys.stderr)
        sys.exit(1)
    print(f"✔ Build successful: ready for the module tests (v{active_version}).")

    print("Copying assets to the build's assets/...")
    assets_folder = HERE / "assets"
    stage_assets_folder = stage / "assets"
    if assets_folder.is_dir():
        stage_assets_folder.mkdir(parents=True, exist_ok=True)
        for item in os.listdir(assets_folder):
            source_item = assets_folder / item
            if source_item.is_file():
                shutil.copy(source_item, stage_assets_folder / item)
    else:
        print("  ⚠ Warning: 'assets' folder not found, skipping asset copy.")

    # stored test results (tools/proofs.mjs): a check whose files did not change since it last passed is not run again;
    # --full asks for every check and reuses nothing
    proofs = ' --proofs --no-reuse' if options.full else ' --proofs'
    print(f"Test proofs: {'--full: every check runs, none reused' if options.full else 'checks proved for the same files are reused'}", flush=True)

    # the build's chunks: the module faces (the golden gate), the performance budget, and the rest of ci.yml
    golden = {'message': '', 'stop': None}
    def faces(log: Path) -> bool:
        lines: list[str] = []
        say = lambda *words, **_print_options: lines.append(' '.join(str(word) for word in words))
        try:
            golden['message'] = golden_gate(stage, scratch, options.golden_ok, say=say,
                                            repositories=short.repositories if short else None, proofs=proofs)
            return True
        except SystemExit as exit_request:
            golden['stop'] = str(exit_request.code)
            return False
        finally:
            log.write_text('\n'.join(lines) + (f"\n{golden['stop']}\n" if golden['stop'] else '\n'), encoding='utf-8')
    def launch_budget(log: Path) -> bool:
        lines: list[str] = []
        performance_check(stage, say=lambda *words, **_print_options: lines.append(' '.join(str(word) for word in words)))
        text = '\n'.join(lines)
        log.write_text(text + '\n', encoding='utf-8')
        if 'over the perf budget' in text:
            print("  ⚠ perf budget: over (a warning, the deploy goes on; see its log)", flush=True)
        return True
    # a minor revision skips the heavy screenshot checks and the launch timings (--minor)
    HEAVY = {'looks', 'boards', 'set-labels'}
    # a minor revision looks at the views it changed instead (deploylib/changed_views.py, XTM#262)
    short = changed_views.plan(HERE) if options.minor and not options.no_local_ci else None
    if options.minor:
        print(f"Minor revision ({options.minor}): skipping the whole of module faces, {', '.join(sorted(HEAVY))}, perf", flush=True)
        if short:
            print(f"Short check of the change: {changed_views.describe(short)}", flush=True)
            for chunk in changed_views.view_chunks(HERE, stage, short, proofs):
                pool.submit(chunk)
    if not options.minor or (short and short.repositories):
        pool.submit(Chunk('module faces', check=faces))
    if not options.no_local_ci:
        for chunk in build_chunks(HERE, stage, proofs):
            if not (options.minor and chunk.name in HEAVY):
                pool.submit(chunk)
    results = pool.wait()
    # the launch timings, alone: one at a time on a quiet machine
    alone = Pool(1, scratch / "chunks", HERE)
    if not options.no_perf and not options.minor:
        alone.submit(Chunk('perf budget', check=launch_budget))
    if not options.no_local_ci and not options.minor:
        for chunk in alone_chunks(stage):
            alone.submit(chunk)
    results += alone.wait()
    alone.close()
    pool.close()
    failed = [result for result in results if not result.ok]
    counted = [[int(number) for number in re.findall(r'\d+', result.note)] for result in results if result.note]
    if counted:
        reused, ran, not_passed = (sum(column) for column in zip(*counted))
        print(f"Test proofs: reused {reused}, run {ran}, failed {not_passed}.", flush=True)
    print(f"Chunks: {len(results) - len(failed)} of {len(results)} pass in {time.time() - chunks_started_at:.0f}s.", flush=True)
    if golden['stop']:
        print(golden['stop'], file=sys.stderr)
    refusal = upload_refusal(failed, golden['stop'], options.ignore_ci)
    if refusal:
        sys.exit(refusal)
    others = [result for result in failed if result.name != 'module faces']
    message = golden['message']
    if options.minor:
        message += (f"Minor revision: the whole module faces, looks, boards, set-labels and perf not run: {options.minor}\n"
                    f"Short check: {changed_views.describe(short) if short else 'none (--no-local-ci)'}\n")
    if others:
        message += f"Local checks failed, uploaded anyway: {options.ignore_ci}\nChecks: {', '.join(result.name for result in others)}\n"
    if not options.dry_run and not ci_message:
        # last word before anything is sent: catch HEAD's CI turning red meanwhile, and wait for it where it must be success
        print("\nCI gate before the upload" + (f" (waits up to {options.ci_wait:g} min for a run still going)" if success_required else "") + "...", flush=True)
        ci_message = ci_gate(head, options.ignore_ci, wait_minutes=options.ci_wait, success_required=success_required)
    message += ci_message
    if options.message_file:
        options.message_file.write_text(message, encoding="utf-8")

    def take_build():
        """The tested build becomes dist/, and the new version counts from here on."""
        live[0] = True
        shutil.rmtree(HERE / "dist", ignore_errors=True)
        shutil.copytree(stage, HERE / "dist")
        add_samples(HERE / "dist")
        shutil.rmtree(scratch, ignore_errors=True)

    if options.dry_run:
        take_build()
        print("\n✔ [DRY RUN] Build verified. Skipping FTP upload and remote verification.")
        print(f" Active version in package.json and dist/version.json: v{active_version}")
        return

    upload_started_at = time.time()

    if not options.password:
        print("❌ Error: No FTP password provided. Set FTP_USER_PASS in the environment or in docker/.env.", file=sys.stderr)
        sys.exit(1)

    print(f"\nConnecting to {options.host}:{options.port} via FTPS (TLS)...")
    try:
        ftp = connect(options.host, options.port, options.user, options.password)
    except Exception as tls_error:
        hint = (f"\n   The certificate does not match {options.host!r}: connect by the name on the certificate "
                "(FTP_HOST / --host, e.g. diggory.varialhosting.com)."
                if isinstance(tls_error, ssl.SSLCertVerificationError) and 'mismatch' in str(tls_error).lower() else "")
        print(f"❌ FTPS failed: {tls_error}{hint}\n   Nothing uploaded; the password was not sent.", file=sys.stderr)
        sys.exit(2)

    def reconnect():
        return connect(options.host, options.port, options.user, options.password, quiet=True)

    try:

        # Auto-detect target directory:
        # If the account root contains 'XTM' directory or path says Wbsps.ca, deploy into XTM/
        remote_target = options.remote_dir
        if remote_target is None:
            listing = []
            try:
                listing = ftp.nlst()
            except Exception:
                pass

            if 'XTM' in listing:
                remote_target = '/XTM'
                print("Auto-detected target folder: '/XTM' (inside Wbsps.ca)")
            else:
                remote_target = '/'
                print("Auto-detected target folder: '/' (already inside XTM)")

        take_build()
        release_folder = HERE / "dist"
        try:
            ftp.quit()
        except Exception:
            pass
        # Drive beside the site's lanes: the Drive copy runs in its own thread while the lanes send the assets; the list
        # (drive-files.json) is written when both are done and goes up with the entry files, last (see the top of this file)
        import threading
        drive = {'folder': None}
        def to_drive():
            drive['folder'] = None if options.no_drive else keep_on_drive(release_folder)
        drive_thread = threading.Thread(target=to_drive, name='drive')
        drive_thread.start()
        def before_last():
            drive_thread.join()
            write_drive_list(release_folder, drive['folder'])
        entries = collect_upload_files(str(release_folder))
        if not any(entry[0] == '.' and entry[1] == 'drive-files.json' for entry in entries):
            entries.append(('.', 'drive-files.json', str(release_folder / 'drive-files.json')))
        print(f"\nDeploying {len(entries)} files from '{release_folder}' to '{remote_target}' on {options.lanes} FTPS lanes...")
        files_uploaded, bytes_uploaded = unchanged.upload_changed(
            entries, ('drive-files.json',) + LAST_FILES, remote_target, options.lanes, reconnect, ensure_remote_directory,
            _store_with_retry, before_last, all_files=options.all_files)
        print(f"✔ Completed '{remote_target}': {len(files_uploaded)} files ({bytes_uploaded:,} bytes)")
        ftp = reconnect()

        # wbsps.ca itself serves XTM/ through the account root's .htaccess (wbsps-root.htaccess)
        if remote_target.rstrip('/') == '/XTM' and (HERE / 'wbsps-root.htaccess').is_file():
            ftp.cwd('/')
            ftp = _store_with_retry(ftp, reconnect, '/', '.htaccess', str(HERE / 'wbsps-root.htaccess'))
            print("✔ Root .htaccess: wbsps.ca → XTM/")

        ftp.quit()
        elapsed = time.time() - upload_started_at
        print(f"\nFTP transfer complete in {elapsed:.2f}s!")

    except Exception as upload_error:
        print(f"\n❌ Deployment failed: {upload_error}", file=sys.stderr)
        sys.exit(1)

    # Verification cycle
    sites_pass = options.no_verify or check_live_sites(HERE.parent / "tools" / "smoke_test.py")

    refresh_local_tap(HERE / "dist")

    if not sites_pass:
        print(f"\n❌ Deployment check failed: v{active_version} is uploaded, but the live sites did not pass the check "
              "(see the lines above).", file=sys.stderr)
        sys.exit(CHECK_AFTER_UPLOAD_FAILED)

    print("\n" + "=" * 68)
    print(" Hosted Deployment Complete!")
    print(" Live URLs: https://xtm.wbsps.ca/ | https://ward-beck.ca/")
    print("=" * 68)

if __name__ == '__main__':
    main()
