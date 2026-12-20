#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Ward-Beck Systems XTM-4 — FTP Deployment Script
==============================================
Deploys the XTM.WBSps.ca standalone application to the remote server (WBSps.ca).
- Automatically loads credentials from docker/.env or local environment.
- Recursively creates remote directories and uploads HTML, JS, CSS, SVG, PNG, and .htaccess.
- Builds into a scratch folder and tests every module's face there against its stored golden snapshot
  (tools/module-test.mjs --golden) before anything is uploaded. A face that differs stops the deploy, with the
  module's name; dist/ and the version stay as they were.
- Threads do the chunks (user, 2026-12-19: "more modular but local so threads do the chunks"; deploylib/):
  the checks of ci.yml run HERE, each its own chunk on a pool of --threads threads, on the build that goes up:
  the source checks (types, themes, languages, API types) start with the build, the module faces, the perf
  budget and every other check of ci.yml (looks, boards, pages, cards, each unit test) start when it is done.
  One line per chunk as it ends; each its own log in the scratch folder. A chunk that fails stops the upload.
  The upload goes in --lanes FTPS connections at once, the Drive copy beside them; the root entry files last.
- Verifies remote deployment over HTTPS.
- FTPS checks the server's certificate (system CA store, host name) before the password is sent (XTM#177).
  The host is the name on the certificate: diggory.varialhosting.com (wbsps.ca's server; its certificate is
  *.varialhosting.com, so FTP_HOST=wbsps.ca fails the name check and stops before login).
- GitHub's CI (XTM#181) is only reported now: the same checks run here (above). --remote-ci waits for it as before:
  before anything is built or uploaded, GitHub is asked for the latest ci.yml run of HEAD
  (gh run list --commit <sha> --workflow ci.yml). Upload only when it is success. Red, cancelled, or no run
  (HEAD not pushed) stops the deploy with the run's URL. Still running: the build and module tests go on, and
  just before the upload the deploy waits for the run, up to --ci-wait minutes (default 30), then stops if it
  is not success. --ignore-ci "why" uploads anyway; the reason and the run's URL go in the build's commit
  message (--message-file). A dry run only reports the CI state.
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
  python3 deploy.py --ignore-ci "why"    # CI on HEAD is not green: deploy anyway, the reason goes in the commit message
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
import signal
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from deploylib.chunks import Chunk, Pool, threads_default  # noqa: E402  (the threaded parts: deploylib/)
from deploylib.local_ci import source_chunks, build_chunks, alone_chunks  # noqa: E402
from deploylib.upload import upload_lanes  # noqa: E402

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

def load_env_credentials():
    """Load credentials from environment or nearest .env file."""
    creds = {
        # the name on the server's certificate (*.varialhosting.com), not wbsps.ca: FTPS checks it (#177)
        'host': os.environ.get('FTP_HOST', 'diggory.varialhosting.com'),
        'user': os.environ.get('FTP_USER_NAME', 'wbsps@wbsps.ca'),
        'pass': os.environ.get('FTP_USER_PASS', ''),
        'port': int(os.environ.get('FTP_PORT', '21'))
    }

    env_paths = [
        HERE / '.env',
        HERE.parent / 'docker' / '.env',
        HERE.parent / '.env'
    ]

    for p in env_paths:
        if p.is_file():
            try:
                for line in p.read_text(encoding='utf-8').splitlines():
                    line = line.strip()
                    if not line or line.startswith('#') or '=' not in line:
                        continue
                    k, v = line.split('=', 1)
                    k, v = k.strip(), v.strip().strip('"').strip("'")
                    if k in ('FTP_HOST', 'FTP_SERVER'):
                        creds['host'] = v
                    elif k in ('FTP_USER', 'FTP_USER_NAME', 'FTP_LOGIN'):
                        creds['user'] = v
                    elif k in ('FTP_PASS', 'FTP_USER_PASS', 'FTP_PASSWORD'):
                        creds['pass'] = v
                    elif k == 'FTP_PORT':
                        creds['port'] = int(v)
            except Exception:
                pass
            break

    return creds

def ensure_remote_dir(ftp, remote_path):
    """Ensure a directory path exists on the remote FTP server."""
    if remote_path in ('', '/', '.'):
        ftp.cwd('/')
        return

    parts = [p for p in remote_path.strip('/').split('/') if p]
    ftp.cwd('/')
    for part in parts:
        try:
            ftp.cwd(part)
        except ftplib.error_perm:
            try:
                ftp.mkd(part)
                ftp.cwd(part)
            except ftplib.error_perm as e:
                # May have been created concurrently or permission error
                try:
                    ftp.cwd(part)
                except Exception:
                    raise e

# Root files that point at (or decide when to fetch) the hashed bundles. They go up LAST, in this
# order, so a visitor never gets a new index.html / version.json / service worker that names assets
# not yet on the server (#147). version.json is the very last: the page's update check reads it.
LAST_FILES = ('sw.js', 'manifest.json', 'controls.html', 'index.html', 'version.json')

# Socket timeouts (seconds): control/small files, and files over BIG_FILE_BYTES.
FTP_TIMEOUT = 15
BIG_FILE_BYTES = 250 * 1024
BIG_FILE_TIMEOUT = 120
STOR_ATTEMPTS = 3


def collect_upload_files(local_dir):
    """List (rel_dir, filename, local_path) to upload, in upload order.

    Same ignore rules as always (IGNORE_ITEMS, dotfiles skipped except .htaccess). Everything keeps
    the os.walk / sorted order except the root-level LAST_FILES, which are moved to the end in
    LAST_FILES order.
    """
    entries = []
    for root, dirs, files in os.walk(local_dir):
        # Filter out ignored directories
        dirs[:] = sorted(d for d in dirs if d not in IGNORE_ITEMS and not d.startswith('.'))
        rel_dir = os.path.relpath(root, local_dir).replace('\\', '/')
        for fn in sorted(files):
            if fn in IGNORE_ITEMS or fn.startswith('.'):
                if fn != '.htaccess':
                    continue
            entries.append((rel_dir, fn, os.path.join(root, fn)))

    def last_rank(item):
        rel_dir, fn, _ = item
        if rel_dir == '.' and fn in LAST_FILES:
            return 1 + LAST_FILES.index(fn)
        return 0

    # sorted() is stable: rank-0 files keep their walk order.
    return sorted(entries, key=last_rank)


def _cwd_path(ftp, remote_dir):
    """cwd to an existing remote_dir (absolute)."""
    ftp.cwd('/')
    for part in [p for p in remote_dir.strip('/').split('/') if p]:
        ftp.cwd(part)


def _stor_with_retry(ftp, reconnect, remote_dir, fn, local_path):
    """STOR one file, up to STOR_ATTEMPTS tries. Returns the (possibly new) ftp connection.

    On a timeout, TLS error, temporary FTP error (4xx) or socket error the connection is dropped,
    reconnect() opens and logs in a fresh one (same FTPS / plain mode as the first), and the file
    is sent again from the start. Permanent errors (5xx) are raised at once.
    """
    size = os.path.getsize(local_path)
    timeout = BIG_FILE_TIMEOUT if size > BIG_FILE_BYTES else FTP_TIMEOUT
    broken = False
    for attempt in range(1, STOR_ATTEMPTS + 1):
        try:
            if broken:
                ftp = reconnect()
                _cwd_path(ftp, remote_dir)
                broken = False
            if ftp.sock is not None:
                ftp.sock.settimeout(timeout)
            ftp.timeout = timeout  # storbinary's data socket uses ftp.timeout
            with open(local_path, 'rb') as f:
                ftp.storbinary(f"STOR {fn}", f)
            return ftp
        except (ftplib.error_temp, ssl.SSLError, TimeoutError, OSError, EOFError) as e:
            if attempt == STOR_ATTEMPTS or reconnect is None:
                raise
            print(f" [retry {attempt}/{STOR_ATTEMPTS - 1}: {e}]", end="", flush=True)
            try:
                ftp.close()
            except Exception:
                pass
            broken = True
            time.sleep(2 * attempt)
    return ftp


def upload_tree(ftp, local_dir, remote_base, reconnect=None):
    """Upload every file from local_dir to remote_base: assets first, root entry files last.

    Returns (uploaded_files, total_bytes, ftp) — ftp may be a new connection after a retry.

    It never deletes anything on the server, on purpose: old hashed assets stay so a page left open
    on the previous version can still load its lazy chunks.
    """
    uploaded_files = []
    total_bytes = 0
    current_remote = None

    for rel_dir, fn, local_path in collect_upload_files(local_dir):
        target_remote = remote_base if rel_dir == '.' else f"{remote_base.rstrip('/')}/{rel_dir}"
        if target_remote != current_remote:
            ensure_remote_dir(ftp, target_remote)
            current_remote = target_remote

        file_size = os.path.getsize(local_path)
        rel_file = fn if rel_dir == '.' else f"{rel_dir}/{fn}"

        print(f"  ▲ Uploading {rel_file} ({file_size:,} bytes)...", end="", flush=True)
        ftp = _stor_with_retry(ftp, reconnect, target_remote, fn, local_path)
        print(" [OK]")

        uploaded_files.append(rel_file)
        total_bytes += file_size

    return uploaded_files, total_bytes, ftp

# The Drive folder "WEBSITE - XTM - CORE", and the rclone remote that may write in it
DRIVE_REMOTE = os.environ.get('XTM_DRIVE_REMOTE', 'APK Google Drive')
DRIVE_FOLDER = '1t2rHWwb6wPE-PA-AnTOWEEEiD62JL4zH'


# Never from Drive: the page, the worker, the version check, the list itself and the server's settings
DRIVE_NEVER = {'index.html', 'sw.js', 'version.json', 'drive-files.json', '.htaccess', 'controls.html',
               'os-audio-bridge.html', 'manifest.json'}


def write_drive_list(dist: Path, folder: str | None) -> int:
    """Writes dist/drive-files.json: path -> Drive ID, size, SHA-256 for every file of the release folder on Drive.

    Each file is compared with dist/ here too: a file whose size or SHA-256 differs is left out (the site serves it).
    No folder, or no key: an empty list, and the site serves itself. Returns the number of files listed.
    """
    import hashlib
    key = os.environ.get('XTM_DRIVE_KEY', '').strip() or None
    files = {}
    if folder:
        res = subprocess.run(['rclone', 'lsjson', '-R', '--hash', '--files-only', f"{DRIVE_REMOTE}:{folder}",
                              '--drive-root-folder-id', DRIVE_FOLDER], capture_output=True, text=True, timeout=600)
        if res.returncode != 0:
            print(f"⚠ WARNING: no Drive list ({res.stderr.strip()[-300:]}); the site serves itself", file=sys.stderr)
        else:
            for e in json.loads(res.stdout):
                path = e['Path']
                sha = (e.get('Hashes') or {}).get('sha256')
                local = dist / path
                if path in DRIVE_NEVER or not sha or not e.get('ID') or not local.is_file():
                    continue
                if local.stat().st_size != e['Size'] or hashlib.sha256(local.read_bytes()).hexdigest() != sha:
                    continue
                files[path] = {'id': e['ID'], 'size': e['Size'], 'sha256': sha}
    if not key:
        print("⚠ Google Drive: no XTM_DRIVE_KEY, so the site serves itself (the gear's centre is red)", file=sys.stderr)
    version = json.loads((dist / 'version.json').read_text(encoding='utf-8')).get('version')
    (dist / 'drive-files.json').write_text(json.dumps(
        {'version': version, 'folder': folder, 'key': key, 'files': files if key else {}},
        separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"✔ drive-files.json: {len(files) if key else 0} files from Google Drive")
    return len(files) if key else 0


def keep_on_drive(dist: Path) -> str | None:
    """Copies a release to its own dated folder on Google Drive and compares it there. Returns that folder when it is
    complete, else None.

    Why a new folder each time (user, 2026-12-17: "each google release should be dated and unique and kept there"):
    the date, the time and the version make the name, so a second upload of one version does not touch the first.
    """
    try:
        version = json.loads((dist / 'version.json').read_text(encoding='utf-8'))['version']
    except (OSError, ValueError, KeyError) as e:
        print(f"⚠ WARNING: not kept on Google Drive: no version in {dist}/version.json ({e})", file=sys.stderr)
        return None
    target = f"{DRIVE_REMOTE}:releases/{time.strftime('%Y-%m-%d %H%M%S')} v{version}"
    print(f"\nKeeping this release on Google Drive: {target.split(':', 1)[1]}", flush=True)
    for cmd in (['copy', '--immutable', '--transfers', '8'], ['check', '--one-way']):
        try:
            res = subprocess.run(['rclone', *cmd, str(dist), target, '--drive-root-folder-id', DRIVE_FOLDER],
                                 capture_output=True, text=True, timeout=1800)
        except (OSError, subprocess.TimeoutExpired) as e:
            print(f"⚠ WARNING: not kept on Google Drive: {e}", file=sys.stderr)
            return None
        if res.returncode != 0:
            print(f"⚠ WARNING: not kept on Google Drive (rclone {cmd[0]}): {res.stderr.strip()[-600:]}\n"
                  "   Send it again: python3 deploy.py --drive-only", file=sys.stderr)
            return None
    print("✔ Google Drive: the release is complete there.")
    return target.split(':', 1)[1]


def verify_site(url, expected_str="Ward-Beck Systems"):
    """Verify that the site responds over HTTPS."""
    print(f"\nVerifying {url}...")
    ctx = ssl.create_default_context()
    req = urllib.request.Request(
        url,
        headers={'User-Agent': 'Mozilla/5.0 (Ward-Beck Systems Deploy Verifier)'}
    )
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=8) as resp:
            status = resp.status
            body = resp.read(2048).decode('utf-8', errors='ignore')
            has_match = expected_str in body
            print(f"  ✔ HTTP {status} OK (content match '{expected_str}': {'YES' if has_match else 'NO'})")
            return status == 200 and has_match
    except Exception as e:
        print(f"  ⚠ Verification note: {e}")
        return False

def get_current_version(repo_dir: Path) -> str:
    """Read current version from package.json."""
    pkg_path = repo_dir / 'package.json'
    if pkg_path.is_file():
        try:
            with open(pkg_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            return data.get('version', '1.0.0')
        except Exception:
            pass
    return '1.0.0'

def bump_version(repo_dir: Path, bump_type: str = 'patch', set_version: str = None) -> tuple[str, str]:
    """Increments the version in package.json (and package-lock.json if available).
    Returns (old_version, new_version).
    """
    old_version = get_current_version(repo_dir)

    if set_version:
        new_version = set_version.lstrip('v').strip()
    else:
        match = re.match(r'^(\d+)\.(\d+)\.(\d+)(.*)$', old_version)
        if bump_type == 'date':
            # date-based (user, 2026-12-07): YY.M.D, then YY.M.D-2, -3 … for more deploys the same day
            import datetime
            d = datetime.date.today()
            today = f"{d.year % 100}.{d.month}.{d.day}"
            m2 = re.match(r'^' + re.escape(today) + r'(?:-(\d+))?$', old_version)
            new_version = f"{today}-{int(m2.group(1) or 1) + 1}" if m2 else today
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
    npm_ok = False
    try:
        res = subprocess.run(
            ['npm', 'version', new_version, '--no-git-tag-version', '--allow-same-version'],
            cwd=str(repo_dir),
            capture_output=True,
            text=True
        )
        if res.returncode == 0:
            npm_ok = True
    except Exception:
        pass

    if not npm_ok:
        pkg_path = repo_dir / 'package.json'
        try:
            with open(pkg_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            data['version'] = new_version
            with open(pkg_path, 'w', encoding='utf-8') as f:
                json.dump(data, f, indent=2)
                f.write('\n')
        except Exception as e:
            print(f"  ⚠ Warning: Could not write package.json: {e}", file=sys.stderr)

    return old_version, new_version

def update_index_html_version(repo_dir: Path, version: str):
    """Synchronize the build-stamp span in index.html to match the current version."""
    index_path = repo_dir / 'index.html'
    if not index_path.is_file():
        return
    ver_tag = version if version.startswith('v') else f"v{version}"
    try:
        content = index_path.read_text(encoding='utf-8')
        updated = re.sub(
            r'(<span class="build-stamp"[^>]*>)[^<]*(</span>)',
            rf'\g<1>{ver_tag}\g<2>',
            content
        )
        if updated != content:
            index_path.write_text(updated, encoding='utf-8')
    except Exception:
        pass

def read_build_stamp(repo_dir: Path) -> str | None:
    """The version shown in index.html's build-stamp span, or None."""
    try:
        m = re.search(r'<span class="build-stamp"[^>]*>([^<]*)</span>', (repo_dir / 'index.html').read_text(encoding='utf-8'))
    except OSError:
        return None
    return m.group(1) if m else None


def golden_gate(build: Path, scratch: Path, golden_ok: str | None, say=print) -> str:
    """Tests every module on this build (links, headless view, golden snapshot) and stops the deploy on a FAIL.

    Why: 17 builds of one day went out with 34 modules' tests red, seen only by CI afterwards (XTM#149).
    --golden-ok passes faces that differ from their stored snapshot (a change on purpose). It does not pass
    a broken link, a view that does not show or a script error: those are faults, not a new look.
    Returns the lines for the build's commit message ('' when every face is as stored).
    """
    verdict = scratch / "verdict.json"
    say("\nModule tests: every face on this build against its golden snapshot (Tap blocked)...", flush=True)
    res = subprocess.run(["node", str(HERE / "tools" / "module-test.mjs"), "--all", "--no-rust", "--no-api", "--golden",
                          "--jobs", "4", "--build", str(build), "--scratch", str(scratch), "--json", str(verdict)],
                         cwd=str(HERE), capture_output=True, text=True)
    (scratch / "module-test.log").write_text(f"{res.stdout}\n{res.stderr}", encoding="utf-8")
    try:
        result = json.loads(verdict.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        sys.exit(f"❌ Stopped: the module tests gave no verdict (exit {res.returncode}): {res.stderr.strip()[-500:]}")
    failed = result["failed"]
    if res.returncode == 0 and not failed:
        say(f"✔ Module tests: {result['repos']} modules pass.")
        return ""
    for f in failed:
        say(f"  ✘ {f['repo']} {f['part']}: {f['why']}")
        for d in f["detail"][:3]:
            say(f"      {d[:300]}")
    faces = list(dict.fromkeys(f["repo"].split("/")[-1] for f in failed if f["part"] == "golden"))
    faults = list(dict.fromkeys(f["repo"].split("/")[-1] for f in failed if f["part"] != "golden"))
    if faults or not failed or not golden_ok:
        say(f"  Log and screenshots: {scratch}")
    if faults or not failed:
        sys.exit(f"❌ Stopped, nothing uploaded: the module tests fail: {', '.join(faults) or f'exit {res.returncode}'}"
                 + (f"; the face differs from its golden snapshot: {', '.join(faces)}" if faces else "")
                 + ("\n   --golden-ok passes only the faces that differ, not the failed tests." if golden_ok else ""))
    if not golden_ok:
        sys.exit(f"❌ Stopped, nothing uploaded: the face differs from its golden snapshot: {', '.join(faces)}\n"
                 "   Changed on purpose? Store the new face (node tools/module-test.mjs <Repo> --no-rust --no-api --bless)"
                 ' and commit it in the module\'s repo, or deploy with --golden-ok "why".')
    say(f"⚠ Golden differences accepted (--golden-ok): {golden_ok}")
    return f"Golden differences accepted: {golden_ok}\nModules: {', '.join(faces)}\n"


CI_REPO = os.environ.get('XTM_CI_REPO', 'WardBeckSystems/XTM.WBSps.ca')
CI_WORKFLOW = 'ci.yml'


def ci_state(sha: str) -> tuple[str, str, str]:
    """The latest ci.yml run of commit sha on GitHub: (state, conclusion, url).

    state: 'success', 'failed' (any finished conclusion but success), 'running', 'none' (no run: not pushed) or
    'unknown' (gh missing or failed; the detail is in conclusion)."""
    try:
        res = subprocess.run(['gh', 'run', 'list', '-R', CI_REPO, '--commit', sha, '--workflow', CI_WORKFLOW,
                              '--limit', '20', '--json', 'status,conclusion,url,createdAt'],
                             capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as e:
        return 'unknown', str(e), ''
    if res.returncode != 0:
        return 'unknown', res.stderr.strip()[-300:], ''
    runs = sorted(json.loads(res.stdout or '[]'), key=lambda r: r.get('createdAt', ''))
    if not runs:
        return 'none', '', ''
    r = runs[-1]
    if r.get('status') != 'completed':
        return 'running', r.get('status', ''), r.get('url', '')
    return ('success' if r.get('conclusion') == 'success' else 'failed'), r.get('conclusion', ''), r.get('url', '')


def ci_gate(sha: str, ignore_ci: str | None, wait_min: float = 0, report_only: bool = False) -> str:
    """Stops the deploy unless the latest ci.yml run of sha is success (XTM#181).

    Why: 8 deploys went out on 2026-12-18 while CI on their commits was red; deploy.py never asked GitHub.
    wait_min > 0: a run still going is waited for (polled every 30 s) up to that many minutes. With wait_min 0 a
    running CI passes for now (the deploy calls this again before the upload, with the wait).
    ignore_ci: upload anyway; the returned lines (reason + run URL) go in the build's commit message.
    report_only (dry run): print the state, never stop. Returns the commit-message lines ('' when CI is green).
    """
    short = sha[:10]
    deadline = time.time() + wait_min * 60
    while True:
        state, concl, url = ci_state(sha)
        if state != 'running' or wait_min <= 0 or time.time() >= deadline:
            break
        left = int((deadline - time.time()) / 60)
        print(f"  CI on {short} still {concl or 'running'} ({url}); waiting, {left} min left...", flush=True)
        time.sleep(30)
    if state == 'success':
        print(f"✔ CI ({CI_WORKFLOW}) on {short}: success  {url}")
        return ''
    if state == 'running' and wait_min <= 0 and not report_only:
        print(f"  CI ({CI_WORKFLOW}) on {short} is still {concl or 'running'}: checked again before the upload.  {url}")
        return ''
    why = {'failed': f"CI ({CI_WORKFLOW}) on {short} is {concl.upper()}: {url}",
           'running': f"CI ({CI_WORKFLOW}) on {short} is still {concl or 'running'} after {wait_min:g} min: {url}",
           'none': f"no CI ({CI_WORKFLOW}) run for {short} on GitHub: push the commit and let CI run",
           'unknown': f"CI ({CI_WORKFLOW}) on {short} could not be read (gh: {concl})"}[state]
    if report_only:
        print(f"⚠ {why} (reported only: the local chunks decide; --remote-ci waits for it)")
        return ''
    if ignore_ci:
        print(f"⚠ CI not green, deploying anyway (--ignore-ci): {ignore_ci}\n   {why}")
        return f"CI not green, deployed anyway: {ignore_ci}\n{why}\n"
    sys.exit(f"❌ Stopped, nothing uploaded: {why}\n"
             '   Fix CI first, or deploy with --ignore-ci "why" (the reason goes in the build\'s commit message).')


def perf_check(dist: Path, say=print):
    """Runs the launch perf budget (tools/perf-launch.mjs, #44) on dist/ and prints the result.

    Why: a regression in load speed must show before the upload. The check warns and does not stop the
    deploy: the budgets are targets that the open perf issues work towards (docs/PERFORMANCE.md).
    """
    say("\nPerf budget: tools/perf-launch.mjs --scenario launch on dist/ (Tap blocked)...")
    try:
        res = subprocess.run(["node", str(HERE / "tools" / "perf-launch.mjs"), "--dir", str(dist), "--top", "5"],
                             cwd=str(HERE), capture_output=True, text=True, timeout=180)
    except (OSError, subprocess.TimeoutExpired) as e:
        say(f"  ⚠ Perf budget not measured: {e}")
        return
    say(res.stdout.rstrip())
    if res.returncode == 1:
        say("  ⚠ WARNING: over the perf budget (see above). The deploy continues.")
    elif res.returncode != 0:
        say(f"  ⚠ Perf budget not measured (exit {res.returncode}): {res.stderr.strip()[:300]}")


def ftps_context() -> ssl.SSLContext:
    """The TLS context of every FTPS connection: the system CA store, the certificate checked, and its name
    checked against the host we connect to (verify_mode CERT_REQUIRED = 2, check_hostname True).

    Why (XTM#177): FTP_TLS() with no context checks nothing, so a man in the middle could take the FTP password and
    replace xtm.wbsps.ca, which every Tap trusts and which anchors drive-files.json.
    """
    ctx = ssl.create_default_context()
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    return ctx


def connect(host, port, user, password, plain=False, quiet=False):
    """Open and log in an FTP session: FTPS with a TLS data channel (prot_p), or plain FTP when
    plain=True (only ever after --insecure-ftp). Used by main() and by the upload retry path.

    FTPS: the TLS handshake (AUTH TLS, certificate and host name checked) comes before USER/PASS, so a wrong or
    self-signed certificate stops here and the password is never sent."""
    ftp = ftplib.FTP() if plain else ftplib.FTP_TLS(context=ftps_context())
    try:
        ftp.connect(host, port, timeout=FTP_TIMEOUT)
        banner = ftp.getwelcome()
        if not quiet:
            print(f"Connected: {banner.splitlines()[0] if banner else 'OK'}")
        if not plain:
            ftp.auth()   # raises ssl.SSLCertVerificationError on a bad certificate, before login
            if not quiet:
                print(f"TLS: certificate of {host} verified ({ftp.sock.version()}).")
        if not quiet:
            print(f"Authenticating as {user}{' (in the clear)' if plain else ''}...")
        ftp.login(user, password)
        if not plain:
            ftp.prot_p()
        if not quiet:
            print("Authentication successful (unencrypted)." if plain
                  else "FTPS authentication successful (TLS data channel secured)!")
        return ftp
    except Exception:
        try:
            ftp.close()
        except Exception:
            pass
        raise


def main():
    creds = load_env_credentials()

    parser = argparse.ArgumentParser(description="Deploy XTM.WBSps.ca to WBSps.ca via FTP")
    parser.add_argument("--host", default=creds['host'], help=f"FTP host (default: {creds['host']})")
    parser.add_argument("--port", type=int, default=creds['port'], help=f"FTP port (default: {creds['port']})")
    parser.add_argument("--user", default=creds['user'], help=f"FTP username (default: {creds['user']})")
    parser.add_argument("--password", default=creds['pass'], help="FTP password")
    parser.add_argument("--remote-dir", default=None,
                        help="Target remote directory (auto-detects 'XTM/' vs root)")
    parser.add_argument("--no-verify", action="store_true", help="Skip post-deployment HTTP verification")
    parser.add_argument("--bump", choices=['date', 'patch', 'minor', 'major'], default='date',
                        help="Version: date (YY.M.D, -2 … for more the same day; default), patch, minor or major")
    parser.add_argument("--no-bump", action="store_true",
                        help="Skip version increment for this deploy")
    parser.add_argument("--set-version", default=None,
                        help="Explicitly set a version (e.g. 1.2.0) instead of auto-incrementing")
    parser.add_argument("--insecure-ftp", action="store_true",
                        help="if FTPS fails, fall back to PLAIN FTP (password sent unencrypted; prints a warning)")
    parser.add_argument("--dry-run", action="store_true",
                        help="Bump version and build dist/ without connecting to FTP")
    parser.add_argument("--no-perf", action="store_true",
                        help="Skip the perf budget check (tools/perf-launch.mjs) of dist/")

    parser.add_argument("--golden-ok", metavar="WHY", default=None,
                        help="Deploy although faces differ from their golden snapshots; WHY goes in the build's commit message")
    parser.add_argument("--message-file", type=Path, default=None,
                        help="Write the extra lines for the build's commit message here (the --golden-ok reason)")

    parser.add_argument("--ignore-ci", metavar="WHY", default=None,
                        help="Upload although CI (ci.yml) on HEAD is not success; WHY goes in the build's commit message")
    parser.add_argument("--ci-wait", type=float, default=30, metavar="MIN",
                        help="Before the upload, wait up to MIN minutes for a CI run still going (default 30)")

    parser.add_argument("--minor", metavar="WHY", default=None,
                        help="A minor revision (user, 2026-12-19: \"so many rebuilds for such a small change\", \"minor revision "
                             "deployment\"): skip the heavy screenshot checks (module faces, looks, boards, set-labels) and the "
                             "launch timings; the build, the source checks, the cards, the unit tests and the quick page checks "
                             "still run. WHY goes in the build's commit message")
    parser.add_argument("--full", action="store_true",
                        help="A full deploy, every check, even when the change is small (by default a small change is a minor "
                             "revision by itself: deploylib/minor.py)")
    parser.add_argument("--threads", type=int, default=threads_default(), metavar="N",
                        help=f"Chunks (checks) at once on this machine (default {threads_default()}: half the cores)")
    parser.add_argument("--lanes", type=int, default=4, metavar="N", help="FTPS connections uploading at once (default 4)")
    parser.add_argument("--remote-ci", action="store_true",
                        help="Also wait for GitHub's CI on HEAD before the upload (the old gate); by default only reported")
    parser.add_argument("--no-local-ci", action="store_true",
                        help="Skip the local ci.yml chunks (the module faces and the perf budget still run)")

    parser.add_argument("--drive-only", action="store_true",
                        help="Only keep the current dist/ on Google Drive, as a new dated release folder")
    parser.add_argument("--no-drive", action="store_true", help="Do not keep this release on Google Drive")

    args = parser.parse_args()
    if args.drive_only:
        sys.exit(0 if keep_on_drive(HERE / "dist") else 1)
    if args.golden_ok is not None and not args.golden_ok.strip():
        parser.error("--golden-ok wants the reason")
    if args.ignore_ci is not None and not args.ignore_ci.strip():
        parser.error("--ignore-ci wants the reason")
    if args.minor is not None and not args.minor.strip():
        parser.error("--minor wants the reason")
    # a small change is a minor revision by itself (user, 2026-12-19: "yeah automagically minor changes...")
    if args.minor is None and not args.full and not args.drive_only:
        from deploylib.minor import decide
        small, why = decide(HERE)
        print(f"{'Minor revision' if small else 'Full deploy'} (by itself): {why}", flush=True)
        if small:
            args.minor = f"by itself: {why}"

    # `timeout` and a closed terminal end the deploy through the same clean-up as Ctrl-C
    def stop(n, _frame):
        # `timeout` signals twice (the process, then its group): the second must not break off the clean-up
        for sig in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT):
            signal.signal(sig, signal.SIG_IGN)
        sys.exit(128 + n)
    for sig in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, stop)

    before = (get_current_version(HERE), read_build_stamp(HERE))
    live = [False]   # True from the first upload on: the server may then hold files of the new version
    try:
        deploy(args, live)
    finally:
        sys.stdout.flush()
        # stopped before the upload (build, module tests, FTP login): the version goes back, so no number is lost
        if not live[0] and get_current_version(HERE) != before[0]:
            bump_version(HERE, set_version=before[0])
            if before[1]:
                update_index_html_version(HERE, before[1])
            print(f"Version back to v{before[0]}; dist/ not changed.", file=sys.stderr)


def deploy(args, live):
    """Bump, build, test, upload, verify. Sets live[0] when the new version counts (upload started, or a dry run passed)."""

    # 0. CI on HEAD (#181): red stops here, before the build; still running is checked again before the upload
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=str(HERE), capture_output=True, text=True).stdout.strip()
    if not head:
        sys.exit("❌ Stopped: no git HEAD here, so CI cannot be checked.")
    print(f"CI gate: {CI_REPO} {CI_WORKFLOW} on HEAD {head[:10]}...", flush=True)
    ci_message = ci_gate(head, args.ignore_ci, report_only=args.dry_run or not args.remote_ci)

    # 1. Version Increment Step
    if args.no_bump:
        active_version = get_current_version(HERE)
        ver_info = f"v{active_version} (bump skipped via --no-bump)"
    else:
        old_ver, new_ver = bump_version(HERE, bump_type=args.bump, set_version=args.set_version)
        update_index_html_version(HERE, new_ver)
        active_version = new_ver
        bump_desc = f"set to v{new_ver}" if args.set_version else f"{args.bump} bump"
        ver_info = f"v{old_ver} -> v{new_ver} ({bump_desc})"

    print("=" * 68)
    print(" Ward-Beck Systems — XTM.WBSps.ca Deployment")
    print("=" * 68)
    print(f" Version       : {ver_info}")
    print(f" Target Server : {args.host}:{args.port}")
    print(f" FTP Account   : {args.user}")
    print(f" Local Source  : {HERE}")
    print("-" * 68)

    # 2. Build TypeScript & WebAssembly before deployment, in a scratch folder: dist/ takes it when the tests pass
    scratch = Path(tempfile.mkdtemp(prefix="xtm-deploy-"))   # kept when the deploy stops: the log and the screenshots
    stage = scratch / "dist"
    # the chunks (deploylib/): the source checks start now, beside the build
    pool = Pool(args.threads, scratch / "chunks", HERE)
    t_chunks = time.time()
    print(f"\nChunks on {args.threads} threads (logs: {scratch / 'chunks'}):", flush=True)
    if not args.no_local_ci:
        for c in source_chunks():
            pool.submit(c)
    print(f"\nExecuting TypeScript + WebAssembly build (npm run build) for v{active_version}...")
    res = subprocess.run(["npm", "run", "build", "--", "--outDir", str(stage), "--emptyOutDir"], cwd=str(HERE), capture_output=True, text=True)
    if res.returncode != 0:
        pool.close()
        print(f"Build failed:\n{res.stderr}\n{res.stdout}", file=sys.stderr)
        sys.exit(1)
    print(f"✔ Build successful: ready for the module tests (v{active_version}).")

    print("Copying assets to the build's assets/...")
    assets_dir = HERE / "assets"
    dist_assets_dir = stage / "assets"
    if assets_dir.is_dir():
        dist_assets_dir.mkdir(parents=True, exist_ok=True)
        for item in os.listdir(assets_dir):
            src_item = assets_dir / item
            if src_item.is_file():
                shutil.copy(src_item, dist_assets_dir / item)
    else:
        print("  ⚠ Warning: 'assets' folder not found, skipping asset copy.")

    # the build's chunks: the module faces (the golden gate), the perf budget, and the rest of ci.yml
    golden = {'message': '', 'stop': None}
    def faces(log: Path) -> bool:
        lines: list[str] = []
        say = lambda *a, **k: lines.append(' '.join(str(x) for x in a))
        try:
            golden['message'] = golden_gate(stage, scratch, args.golden_ok, say=say)
            return True
        except SystemExit as e:
            golden['stop'] = str(e.code)
            return False
        finally:
            log.write_text('\n'.join(lines) + (f"\n{golden['stop']}\n" if golden['stop'] else '\n'), encoding='utf-8')
    def perf(log: Path) -> bool:
        lines: list[str] = []
        perf_check(stage, say=lambda *a, **k: lines.append(' '.join(str(x) for x in a)))
        text = '\n'.join(lines)
        log.write_text(text + '\n', encoding='utf-8')
        if 'over the perf budget' in text:
            print("  ⚠ perf budget: over (a warning, the deploy goes on; see its log)", flush=True)
        return True
    # a minor revision skips the heavy screenshot checks and the launch timings (--minor)
    HEAVY = {'looks', 'boards', 'set-labels'}
    if args.minor:
        print(f"Minor revision ({args.minor}): skipping module faces, {', '.join(sorted(HEAVY))}, perf", flush=True)
    else:
        pool.submit(Chunk('module faces', fn=faces))
    if not args.no_local_ci:
        for c in build_chunks(HERE, stage):
            if not (args.minor and c.name in HEAVY):
                pool.submit(c)
    results = pool.wait()
    # the launch timings, alone: one at a time on a quiet machine
    alone = Pool(1, scratch / "chunks", HERE)
    if not args.no_perf and not args.minor:
        alone.submit(Chunk('perf budget', fn=perf))
    if not args.no_local_ci and not args.minor:
        for c in alone_chunks(stage):
            alone.submit(c)
    results += alone.wait()
    alone.close()
    pool.close()
    failed = [r for r in results if not r.ok]
    print(f"Chunks: {len(results) - len(failed)} of {len(results)} pass in {time.time() - t_chunks:.0f}s.", flush=True)
    if golden['stop']:
        print(golden['stop'], file=sys.stderr)
    others = [r for r in failed if r.name != 'module faces']
    if golden['stop'] or (others and not args.ignore_ci):
        sys.exit("❌ Stopped, nothing uploaded: " + ", ".join(f"{r.name} ({r.log})" for r in failed)
                 + ('' if args.ignore_ci else '\n   --ignore-ci "why" uploads anyway (not the module faces: see --golden-ok).'))
    message = golden['message']
    if args.minor:
        message += f"Minor revision: module faces, looks, boards, set-labels and perf not run: {args.minor}\n"
    if others:
        message += f"Local checks failed, uploaded anyway: {args.ignore_ci}\nChecks: {', '.join(r.name for r in others)}\n"
    if not args.dry_run and not ci_message and args.remote_ci:
        # last word before anything is sent: wait for a run still going, and catch HEAD's CI turning red meanwhile
        print(f"\nCI gate before the upload (waits up to {args.ci_wait:g} min for a run still going)...", flush=True)
        ci_message = ci_gate(head, args.ignore_ci, wait_min=args.ci_wait)
    message += ci_message
    if args.message_file:
        args.message_file.write_text(message, encoding="utf-8")

    def take_build():
        """The tested build becomes dist/, and the new version counts from here on."""
        live[0] = True
        shutil.rmtree(HERE / "dist", ignore_errors=True)
        shutil.copytree(stage, HERE / "dist")
        shutil.rmtree(scratch, ignore_errors=True)

    if args.dry_run:
        take_build()
        print("\n✔ [DRY RUN] Build verified. Skipping FTP upload and remote verification.")
        print(f" Active version in package.json and dist/version.json: v{active_version}")
        return

    t0 = time.time()

    if not args.password:
        print("❌ Error: No FTP password provided. Set FTP_USER_PASS in docker/.env or pass --password.", file=sys.stderr)
        sys.exit(1)

    print(f"\nConnecting to {args.host}:{args.port} via FTPS (TLS)...")
    plain = False
    try:
        ftp = connect(args.host, args.port, args.user, args.password)
    except Exception as e_tls:
        # No silent fallback: plain FTP sends the password in the clear. Only --insecure-ftp allows it.
        if not args.insecure_ftp:
            hint = (f"\n   The certificate does not match {args.host!r}: connect by the name on the certificate "
                    "(FTP_HOST / --host, e.g. diggory.varialhosting.com)."
                    if isinstance(e_tls, ssl.SSLCertVerificationError) and 'mismatch' in str(e_tls).lower() else "")
            print(f"❌ FTPS failed: {e_tls}{hint}\n   Nothing uploaded; the password was not sent. "
                  "(--insecure-ftp would send it unencrypted.)", file=sys.stderr)
            sys.exit(2)
        print(f"⚠ WARNING: FTPS failed ({e_tls}). --insecure-ftp: connecting via PLAIN FTP — "
              "the password and every file travel UNENCRYPTED.", file=sys.stderr)
        plain = True
        ftp = connect(args.host, args.port, args.user, args.password, plain=True)

    def reconnect():
        # Same mode as the first connection: FTPS + prot_p, or plain only if --insecure-ftp chose it.
        return connect(args.host, args.port, args.user, args.password, plain=plain, quiet=True)

    try:

        # Auto-detect target directory:
        # If the account root contains 'XTM' directory or path says Wbsps.ca, deploy into XTM/
        remote_target = args.remote_dir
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
        dist_dir = HERE / "dist"
        try:
            ftp.quit()
        except Exception:
            pass
        # Drive beside the site's lanes: the Drive copy runs in its own thread while the lanes send the assets; the list
        # (drive-files.json) is written when both are done and goes up with the entry files, last (see the top of this file)
        import threading
        drive = {'folder': None}
        def to_drive():
            drive['folder'] = None if args.no_drive else keep_on_drive(dist_dir)
        drive_thread = threading.Thread(target=to_drive, name='drive')
        drive_thread.start()
        def before_last():
            drive_thread.join()
            write_drive_list(dist_dir, drive['folder'])
        entries = collect_upload_files(str(dist_dir))
        if not any(e[0] == '.' and e[1] == 'drive-files.json' for e in entries):
            entries.append(('.', 'drive-files.json', str(dist_dir / 'drive-files.json')))
        print(f"\nDeploying {len(entries)} files from '{dist_dir}' to '{remote_target}' on {args.lanes} FTPS lanes...")
        files_uploaded, bytes_uploaded = upload_lanes(entries, ('drive-files.json',) + LAST_FILES, remote_target, args.lanes,
                                                      reconnect, ensure_remote_dir, _stor_with_retry, before_last)
        print(f"✔ Completed '{remote_target}': {len(files_uploaded)} files ({bytes_uploaded:,} bytes)")
        ftp = reconnect()

        # wbsps.ca itself serves XTM/ through the account root's .htaccess (wbsps-root.htaccess)
        if remote_target.rstrip('/') == '/XTM' and (HERE / 'wbsps-root.htaccess').is_file():
            ftp.cwd('/')
            with open(HERE / 'wbsps-root.htaccess', 'rb') as fh:
                ftp.storbinary('STOR .htaccess', fh)
            print("✔ Root .htaccess: wbsps.ca → XTM/")

        ftp.quit()
        elapsed = time.time() - t0
        print(f"\nFTP transfer complete in {elapsed:.2f}s!")

    except Exception as e:
        print(f"\n❌ Deployment failed: {e}", file=sys.stderr)
        sys.exit(1)

    # Verification cycle
    if not args.no_verify:
        smoke_script = HERE.parent / "tools" / "smoke_test.py"
        if smoke_script.is_file():
            print("\nCoordinating ecosystem smoke test check-in...")
            subprocess.run([sys.executable, str(smoke_script)], check=False)
        else:
            test_urls = [
                ("https://xtm.wbsps.ca/", "Ward-Beck Systems"),
                ("https://ward-beck.ca/", "Ward-Beck Systems")
            ]
            print("\nCycling test URLs...")
            for url, expected in test_urls:
                verify_site(url, expected)

    print("\n" + "=" * 68)
    print(" Hosted Deployment Complete!")
    print(" Live URLs: https://xtm.wbsps.ca/ | https://ward-beck.ca/")
    print("=" * 68)

if __name__ == '__main__':
    main()
