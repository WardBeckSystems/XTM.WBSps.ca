#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Checks three parts of the deploy that check_deploy_failures.py does not: the version number (deploylib/version.py), the
Google Drive copy (deploylib/drive.py) and the reading of the FTP (File Transfer Protocol) credentials
(deploylib/ftps.py).

npm and rclone are stand-ins and the files are in a temporary folder: no server, no network, and no real .env is read.

Reads:   deploylib/
Writes:  nothing outside a temporary folder
Needs:   python3
Usage:   python3 tools/check_deploy_library.py
"""

import contextlib
import datetime
import hashlib
import io
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

from deploylib import drive, ftps, version  # noqa: E402


@contextlib.contextmanager
def scratch():
    with tempfile.TemporaryDirectory(prefix='check-deploy-library-') as folder:
        yield Path(folder)


# ---------------------------------------------------------------- the version number

def bumped(old: str, *arguments, today=(2026, 12, 30), package_manager=None) -> str:
    """The version that a bump of `old` writes in package.json. `package_manager`: the stand-in for npm (default: not there)."""
    stand_in_date = mock.Mock(**{'today.return_value': datetime.date(*today)})

    with scratch() as folder:
        package = folder / 'package.json'
        package.write_text(json.dumps({'name': 'xtm', 'version': old, 'license': 'Apache-2.0'}))
        with mock.patch.object(version.subprocess, 'run', side_effect=package_manager or FileNotFoundError('npm')), \
                mock.patch.object(datetime, 'date', stand_in_date):
            before, after = version.bump_version(folder, *arguments)
        written = json.loads(package.read_text())
        assert before == old and written['version'] == after, (old, before, after, written)
        assert written['name'] == 'xtm' and written['license'] == 'Apache-2.0', written
        return after


def check_bumps():
    # a release is named by its day; more of them on one day count up from 2
    assert bumped('26.12.29-4', 'date') == '26.12.30'
    assert bumped('26.12.30', 'date') == '26.12.30-2'
    assert bumped('26.12.30-9', 'date') == '26.12.30-10'
    assert bumped('26.1.3', 'date', today=(2026, 1, 30)) == '26.1.30'
    assert bumped('4.5.6', 'major') == '5.0.0'
    assert bumped('4.5.6', 'minor') == '4.6.0'
    assert bumped('4.5.6-7', 'patch') == '4.5.7'
    assert bumped('4.5', 'patch') == '4.6'
    assert bumped('next', 'patch') == 'next.1'
    assert bumped('4.5.6', 'patch', 'v7.8.9 ') == '7.8.9'


def check_package_manager_writes_the_version():
    calls = []

    def stand_in(command, **options):
        calls.append(command)
        package = Path(options['cwd']) / 'package.json'
        package.write_text(json.dumps({**json.loads(package.read_text()), 'version': command[2]}))
        return subprocess.CompletedProcess(command, 0, '', '')

    assert bumped('4.5.6', 'patch', package_manager=stand_in) == '4.5.7'
    # no commit and no tag: deploy-xtm.sh commits a build after it went up
    assert calls == [['npm', 'version', '4.5.7', '--no-git-tag-version', '--allow-same-version']], calls
    # npm refuses: package.json gets the version all the same
    assert bumped('4.5.6', 'patch', package_manager=lambda command, **_options: subprocess.CompletedProcess(command, 1, '', 'no')) == '4.5.7'


def check_version_is_read_and_stamped():
    with scratch() as folder:
        assert version.get_current_version(folder) == '1.0.0'
        assert version.read_build_stamp(folder) is None
        version.update_index_html_version(folder, '4.5.6')   # no page: nothing to do
        (folder / 'package.json').write_text('{broken')
        assert version.get_current_version(folder) == '1.0.0'
        page = folder / 'index.html'
        page.write_text('<p>v1</p><span class="build-stamp" title="the build">v1.0.0</span><span>v1.0.0</span>')
        for given in ('4.5.6', 'v4.5.6'):
            version.update_index_html_version(folder, given)
            assert page.read_text() == '<p>v1</p><span class="build-stamp" title="the build">v4.5.6</span><span>v1.0.0</span>'
        assert version.read_build_stamp(folder) == 'v4.5.6'
        page.write_text('<p>no stamp</p>')
        version.update_index_html_version(folder, '4.5.6')
        assert page.read_text() == '<p>no stamp</p>' and version.read_build_stamp(folder) is None


# ---------------------------------------------------------------- the Google Drive copy

def drive_entry(path: str, content: bytes, **changes) -> dict:
    """What `rclone lsjson --hash` says of a file."""
    return {'Path': path, 'ID': f'id of {path}', 'Size': len(content), 'Hashes': {'sha256': hashlib.sha256(content).hexdigest()}, **changes}


def drive_list(entries: list[dict], key: str = 'a key', status: int = 0, folder: str | None = 'releases/today',
               file_key: str = '') -> tuple[int, dict, str]:
    """write_drive_list() with a stand-in rclone: the number it gives, the list it writes, and what it warns.
    `key`: XTM_DRIVE_KEY of the environment; `file_key`: the one of the .env file."""
    with scratch() as build:
        for name in ('index.html', 'assets/one.js', 'assets/two.js'):
            (build / name).parent.mkdir(exist_ok=True)
            (build / name).write_bytes(name.encode())
        (build / 'version.json').write_text('{"version": "26.1.1"}')
        rclone = mock.Mock(return_value=subprocess.CompletedProcess([], status, json.dumps(entries), 'no such remote'))
        warnings = io.StringIO()
        # (no .env file of this computer is read: the test must give the same answer on each)
        with mock.patch.object(drive.subprocess, 'run', rclone), mock.patch.dict(os.environ, {'XTM_DRIVE_KEY': key}), \
                mock.patch.object(drive, 'environment_file_value', return_value=file_key), \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(warnings):
            count = drive.write_drive_list(build, folder)
        assert rclone.called is bool(folder)
        return count, json.loads((build / 'drive-files.json').read_text()), warnings.getvalue()


def check_drive_list():
    good = drive_entry('assets/one.js', b'assets/one.js')
    count, listed, warnings = drive_list([
        good,
        drive_entry('index.html', b'index.html'),                           # the site itself always serves the page
        drive_entry('assets/two.js', b'assets/TWO.js'),                     # the same size, other bytes
        drive_entry('assets/two.js', b'assets/two.js', Size=4),
        drive_entry('assets/two.js', b'assets/two.js', Hashes=None),
        drive_entry('assets/two.js', b'assets/two.js', ID=''),
        drive_entry('assets/gone.js', b'assets/gone.js'),                   # not in this build
    ])
    assert count == 1 and not warnings, (count, warnings)
    assert listed == {'version': '26.1.1', 'folder': 'releases/today', 'key': 'a key', 'files': {
        'assets/one.js': {'id': good['ID'], 'size': good['Size'], 'sha256': good['Hashes']['sha256']}}}, listed
    # with no key a browser cannot read Drive: the list is empty, and the deploy says so
    count, listed, warnings = drive_list([good], key=' ')
    assert count == 0 and listed['files'] == {} and listed['key'] is None and 'XTM_DRIVE_KEY' in warnings, (listed, warnings)
    # the key of the .env file counts when the shell has none (XTM (Ward-Beck XTM console) #308); the one of the shell wins
    count, listed, warnings = drive_list([good], key=' ', file_key='file key')
    assert count == 1 and listed['key'] == 'file key' and not warnings, (listed, warnings)
    assert drive_list([good], key='shell key', file_key='file key')[1]['key'] == 'shell key'
    count, listed, warnings = drive_list([good], status=1)
    assert count == 0 and listed['files'] == {} and 'no such remote' in warnings, (listed, warnings)
    count, listed, warnings = drive_list([good], folder=None)
    assert count == 0 and listed['files'] == {} and listed['folder'] is None, listed


def check_environment_file_value():
    """A name is read from the first .env file that exists, also with quotes; a later file and another name are not."""
    with scratch() as folder:
        near, far = folder / 'near.env', folder / 'far.env'
        far.write_text('XTM_DRIVE_KEY=far\n')
        with mock.patch.object(ftps, 'environment_files', return_value=[folder / 'none.env', near, far]):
            assert ftps.environment_file_value('XTM_DRIVE_KEY') == 'far'
            near.write_text('# settings\nFTP_USER_PASS=secret\n XTM_DRIVE_KEY = "near" \n')
            assert ftps.environment_file_value('XTM_DRIVE_KEY') == 'near'
            assert ftps.environment_file_value('XTM_DRIVE_REMOTE') == '' and ftps.environment_file_value('DRIVE_KEY') == ''


def kept(answers: list, version_file: str | None = '{"version": "26.1.1"}') -> tuple[str | None, list[list[str]], str]:
    """keep_on_drive() with a stand-in rclone that gives `answers` in turn: the folder, the commands and the warnings."""
    with scratch() as build:
        if version_file is not None:
            (build / 'version.json').write_text(version_file)
        rclone = mock.Mock(side_effect=answers)
        warnings = io.StringIO()
        with mock.patch.object(drive.subprocess, 'run', rclone), mock.patch.object(drive.time, 'strftime', return_value='2026-01-01 120000'), \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(warnings):
            folder = drive.keep_on_drive(build)
        return folder, [call.args[0] for call in rclone.call_args_list], warnings.getvalue()


def check_release_is_kept_on_drive():
    good, bad = subprocess.CompletedProcess([], 0, '', ''), subprocess.CompletedProcess([], 1, '', 'quota exceeded')
    folder, commands, warnings = kept([good, good])
    assert folder == 'releases/2026-01-01 120000 v26.1.1' and not warnings, (folder, warnings)
    # the copy never replaces a file of an older release, and is compared after it
    assert [command[1] for command in commands] == ['copy', 'check'] and '--immutable' in commands[0], commands
    assert all(f'{drive.DRIVE_REMOTE}:{folder}' in command and drive.DRIVE_FOLDER in command for command in commands), commands
    for answers, commands_run, reason in (([bad], 1, 'quota exceeded'), ([good, bad], 2, 'quota exceeded'),
                                          ([FileNotFoundError('no rclone')], 1, 'no rclone'),
                                          ([subprocess.TimeoutExpired('rclone', 1800)], 1, 'timed out')):
        folder, commands, warnings = kept(answers)
        assert folder is None and len(commands) == commands_run and reason in warnings, (answers, folder, commands, warnings)
    for broken in (None, '{broken', '{}'):
        folder, commands, warnings = kept([], broken)
        assert folder is None and not commands and 'no version' in warnings, (broken, folder, commands)


# ---------------------------------------------------------------- the credentials

def credentials(environment: dict | None = None, **files: str) -> dict:
    """load_environment_credentials() with only `environment` set and only these .env files there: own, docker, workspace."""
    with scratch() as workspace:
        own = workspace / 'xtm'
        places = {'own': own / '.env', 'docker': workspace / 'docker' / '.env', 'workspace': workspace / '.env'}
        for path in places.values():
            path.parent.mkdir(exist_ok=True)
        for name, text in files.items():
            places[name].write_text(text)
        with mock.patch.object(ftps, 'HERE', own), mock.patch.dict(os.environ, environment or {}, clear=True):
            return ftps.load_environment_credentials()


def check_credentials():
    # with nothing set there is no password, so the deploy stops; the port is that of FTP
    nothing = credentials()
    assert nothing['pass'] == '' and nothing['port'] == 21 and nothing['host'] and nothing['user'], nothing
    given = {'FTP_HOST': 'a.example', 'FTP_USER_NAME': 'person', 'FTP_USER_PASS': 'word', 'FTP_PORT': '2121'}
    assert credentials(given) == {'host': 'a.example', 'user': 'person', 'pass': 'word', 'port': 2121}
    # a file: comments and lines with no value are passed over, quotes come off, and a password may hold a =
    text = '# FTP_HOST=comment.example\n\nFTP_HOST = "b.example"\nFTP_USER_NAME=\'someone\'\nFTP_USER_PASS=one=two\nFTP_PORT=2222\nnonsense\nOTHER=x\n'
    assert credentials(own=text) == {'host': 'b.example', 'user': 'someone', 'pass': 'one=two', 'port': 2222}
    # the other names of the settings
    assert credentials(own='FTP_SERVER=c.example\nFTP_LOGIN=other\nFTP_PASSWORD=secret') == {'host': 'c.example', 'user': 'other', 'pass': 'secret', 'port': 21}
    # the file wins over the environment, and only for what it sets
    mixed = credentials(given, own='FTP_USER_PASS=newer')
    assert mixed == {'host': 'a.example', 'user': 'person', 'pass': 'newer', 'port': 2121}, mixed
    # the nearest file is the only one that is read
    assert credentials(own='FTP_HOST=own.example', docker='FTP_HOST=docker.example\nFTP_USER_PASS=docker')['pass'] == ''
    assert credentials(docker='FTP_HOST=docker.example', workspace='FTP_HOST=workspace.example')['host'] == 'docker.example'
    assert credentials(workspace='FTP_HOST=workspace.example')['host'] == 'workspace.example'


if __name__ == '__main__':
    check_bumps()
    check_package_manager_writes_the_version()
    check_version_is_read_and_stamped()
    check_drive_list()
    check_environment_file_value()
    check_release_is_kept_on_drive()
    check_credentials()
    print('deploy library: the version, the Drive copy and the credentials do what they say')
