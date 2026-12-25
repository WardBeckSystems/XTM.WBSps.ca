#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Checks that a deploy with a failed check, pull or push ends with a failure, never with DEPLOYED (security M12), and
that deploy.py takes no password on the command line and never falls back to plain FTP (File Transfer Protocol)
(security L1).

tools/deploy-xtm.sh runs in throwaway git repositories with a stand-in deploy.py: nothing is built, uploaded or pushed
outside a temporary folder. deploy.py's check of the live sites runs with stand-in smoke tests, and its connection with
a stand-in FTPS (FTP over Transport Layer Security) session: no network.

Reads:   tools/deploy-xtm.sh, deploy.py
Writes:  nothing outside a temporary folder
Needs:   bash, git, flock, timeout, python3
Usage:   python3 tools/check_deploy_failures.py
"""

import ftplib
import os
import shutil
import ssl
import subprocess
import sys
import tempfile
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import deploy  # noqa: E402

# what deploy.py leaves behind, without building or uploading anything; the exit status comes from the environment
STAND_IN_DEPLOY = """import os, sys
from pathlib import Path
Path('uploaded').write_text('yes')
Path('dist/version.json').write_text('{"version": "26.1.1"}')
Path(sys.argv[sys.argv.index('--message-file') + 1]).write_text('')
status = int(os.environ.get('STAND_IN_STATUS', '0'))
if status == 0:
    print('Hosted Deployment Complete!')
sys.exit(status)
"""


def git(folder: Path, environment: dict, *arguments: str) -> str:
    return subprocess.run(['git', '-C', str(folder), *arguments], env=environment, capture_output=True, text=True,
                          check=True).stdout


def make_repositories(base: Path, environment: dict) -> tuple[Path, Path]:
    """A workspace and its XTM (Ward-Beck XTM console) folder, each with a bare origin, holding the script and the stand-in deploy.py."""
    workspace = base / 'workspace'
    xtm = workspace / 'XTM.WBSps.ca'
    for folder, origin in ((xtm, base / 'xtm.git'), (workspace, base / 'workspace.git')):
        folder.mkdir(parents=True, exist_ok=True)
        subprocess.run(['git', 'init', '-q', '--bare', '-b', 'main', str(origin)], env=environment, check=True)
        subprocess.run(['git', 'init', '-q', '-b', 'main', str(folder)], env=environment, check=True)
        git(folder, environment, 'remote', 'add', 'origin', str(origin))
    (xtm / 'tools').mkdir()
    (xtm / 'dist' / 'assets').mkdir(parents=True)
    shutil.copy(ROOT / 'tools' / 'deploy-xtm.sh', xtm / 'tools' / 'deploy-xtm.sh')
    (xtm / 'deploy.py').write_text(STAND_IN_DEPLOY)
    for name in ('dist/assets/a.js', 'dist/index.html', 'dist/version.json', 'index.html', 'package.json', 'package-lock.json'):
        (xtm / name).write_text('{}\n')
    (xtm / '.gitignore').write_text('uploaded\n')
    for folder, added in ((xtm, '.'), (workspace, 'XTM.WBSps.ca')):
        git(folder, environment, '-c', 'advice.addEmbeddedRepo=false', 'add', added)
        git(folder, environment, 'commit', '-q', '-m', 'first')
        git(folder, environment, 'push', '-q', '-u', 'origin', 'main')
    return workspace, xtm


def run_script(break_it=None, status: int = 0) -> tuple[int, str, bool, bool]:
    """(exit status, output, deploy.py ran, the build commit reached XTM's origin)."""
    with tempfile.TemporaryDirectory(prefix='check-deploy-') as folder:
        base = Path(folder)
        environment = {**os.environ, 'HOME': str(base), 'XDG_CACHE_HOME': str(base / 'cache'), 'XTM_DEPLOY_LOGS': str(base / 'logs'),
                       'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1', 'STAND_IN_STATUS': str(status),
                       'GIT_AUTHOR_NAME': 'check', 'GIT_AUTHOR_EMAIL': 'check@localhost',
                       'GIT_COMMITTER_NAME': 'check', 'GIT_COMMITTER_EMAIL': 'check@localhost'}
        workspace, xtm = make_repositories(base, environment)
        if break_it:
            break_it(base, workspace, xtm, environment)
        completed = subprocess.run(['bash', str(xtm / 'tools' / 'deploy-xtm.sh'), 'check'], env=environment,
                                   capture_output=True, text=True, timeout=120)
        pushed = 'Build 26.1.1 (deployed)' in git(base / 'xtm.git', environment, 'log', '--format=%s', 'main')
        return completed.returncode, completed.stdout + completed.stderr, (xtm / 'uploaded').exists(), pushed


def break_pull(base, workspace, xtm, environment):
    git(xtm, environment, 'remote', 'set-url', 'origin', str(base / 'nowhere.git'))


def break_push(base, workspace, xtm, environment):
    git(xtm, environment, 'remote', 'set-url', '--push', 'origin', str(base / 'nowhere.git'))


def break_autostash(base, workspace, xtm, environment):
    """An uncommitted change that conflicts with what the pull brings: git pull still exits 0."""
    other = base / 'other'
    subprocess.run(['git', 'clone', '-q', str(base / 'xtm.git'), str(other)], env=environment, check=True)
    (other / 'index.html').write_text('theirs\n')
    git(other, environment, 'commit', '-q', '-a', '-m', 'theirs')
    git(other, environment, 'push', '-q')
    (xtm / 'index.html').write_text('ours\n')


def break_workspace_push(base, workspace, xtm, environment):
    git(workspace, environment, 'remote', 'set-url', '--push', 'origin', str(base / 'nowhere.git'))


def check_script():
    status, output, ran, pushed = run_script()
    assert status == 0 and 'DEPLOYED 26.1.1' in output and ran and pushed, output
    for broken in (break_pull, break_push, break_autostash):
        status, output, ran, pushed = run_script(broken)
        assert status != 0 and not ran and 'DEPLOY FAILED' in output and 'DEPLOYED' not in output, (broken.__name__, output)
    status, output, ran, pushed = run_script(status=1)
    assert status != 0 and not pushed and 'DEPLOYED' not in output, output
    # uploaded, check failed: the build is still recorded, the result is a failure
    status, output, ran, pushed = run_script(status=deploy.CHECK_AFTER_UPLOAD_FAILED)
    assert status != 0 and pushed and 'DEPLOY FAILED the check' in output and 'DEPLOYED' not in output, output
    status, output, ran, pushed = run_script(break_workspace_push)
    assert status != 0 and pushed and 'DEPLOY FAILED to record' in output and 'DEPLOYED' not in output, output


def check_live_sites():
    with tempfile.TemporaryDirectory(prefix='check-deploy-') as folder:
        smoke_script = Path(folder) / 'smoke_test.py'
        for status, passes in ((0, True), (1, False)):
            smoke_script.write_text(f'raise SystemExit({status})\n')
            assert deploy.check_live_sites(smoke_script) is passes, status
    # no smoke test: every address is checked, and one failure fails the whole
    asked = []
    original = deploy.verify_site
    try:
        deploy.verify_site = lambda url, expected_text: asked.append(url) or len(asked) > 1
        assert deploy.check_live_sites(Path(folder) / 'absent.py') is False and len(asked) == 2, asked
    finally:
        deploy.verify_site = original


def check_no_password_option_and_no_plain_ftp():
    shown = subprocess.run([sys.executable, '-B', str(ROOT / 'deploy.py'), '--help'], capture_output=True, text=True,
                           timeout=60, check=True).stdout
    assert '--host' in shown and '--password' not in shown and '--insecure-ftp' not in shown, shown
    refused = ssl.SSLCertVerificationError('stand-in: bad certificate')
    with mock.patch.object(ftplib.FTP_TLS, 'connect'), mock.patch.object(ftplib.FTP_TLS, 'getwelcome', return_value=''), \
            mock.patch.object(ftplib.FTP_TLS, 'auth', side_effect=refused), \
            mock.patch.object(ftplib.FTP_TLS, 'login') as encrypted_login, mock.patch.object(ftplib.FTP, 'login') as plain_login:
        try:
            deploy.connect('host.invalid', 21, 'user', 'secret', quiet=True)
        except ssl.SSLCertVerificationError:
            pass
        else:
            raise AssertionError('a bad certificate did not stop the connection')
        assert not encrypted_login.called and not plain_login.called, 'the password was sent'


if __name__ == '__main__':
    check_script()
    check_live_sites()
    check_no_password_option_and_no_plain_ftp()
    print('deploy failures: all checks pass')
