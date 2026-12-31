# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The FTPS (File Transfer Protocol over Transport Layer Security) side of a deploy: the credentials, the connection,
which files go up and in what order, and how one file is sent (under a temporary name, then renamed, with retries).
The lanes are deploylib/upload.py's; what may stay on the server as it is, deploylib/unchanged.py's.

Used by: deploy.py.
"""

from __future__ import annotations

import ftplib
import os
import secrets
import ssl
import time
from pathlib import Path

from deploylib.samples import already_on_server

# the XTM (Ward-Beck XTM console) folder: the one that holds deploy.py
HERE = Path(__file__).resolve().parent.parent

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


def environment_files() -> list[Path]:
    """The .env files that hold the settings of a deploy, the nearest first."""
    return [HERE / '.env', HERE.parent / 'docker' / '.env', HERE.parent / '.env']


def environment_file_value(name: str) -> str:
    """The value of `name` in the first .env file that exists; empty when it has none.

    Why (XTM #308): the key of the Google Drive copy stood in that file beside the FTP password, and only the FTP names
    were read from it. A deploy from a shell without the variable wrote an empty list, and the site served itself.
    """
    for environment_path in environment_files():
        if not environment_path.is_file():
            continue
        try:
            lines = environment_path.read_text(encoding='utf-8').splitlines()
        except OSError:
            return ''
        for line in lines:
            setting_name, separator, setting_value = line.strip().partition('=')
            if separator and setting_name.strip() == name:
                return setting_value.strip().strip('"').strip("'")
        return ''
    return ''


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


def store_with_retry(ftp, reconnect, remote_folder, file_name, local_path):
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


def ftps_context() -> ssl.SSLContext:
    """The TLS (Transport Layer Security) context of every FTPS connection: the system CA store, the certificate checked, and its name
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
