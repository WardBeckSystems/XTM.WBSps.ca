#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Checks that a deploy with a failed check, pull or push ends with a failure, never with DEPLOYED (security M12), that
nothing goes up without a green run of the checks (XTM (Ward-Beck XTM console) #181), that deploy() calls its steps in
order, and
that deploy.py takes no password on the command line and never falls back to plain FTP (File Transfer Protocol)
(security L1).

tools/deploy-xtm.sh runs in throwaway git repositories with a stand-in deploy.py: nothing is built, uploaded or pushed
outside a temporary folder. The deploy's gates run with a stand-in answer of GitHub, and its check of the live sites runs with stand-in smoke tests, and its connection with
a stand-in FTPS (FTP over Transport Layer Security) session: no network.

Reads:   tools/deploy-xtm.sh, deploy.py, deploylib/
Writes:  nothing outside a temporary folder
Needs:   bash, git, flock, timeout, python3
Usage:   python3 tools/check_deploy_failures.py
"""

import ftplib
import io
import json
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
from deploylib import ftps, gates, prune, unchanged  # noqa: E402

# what deploy.py leaves behind, without building or uploading anything; the exit status comes from the environment
STAND_IN_DEPLOY = """import os, sys
from pathlib import Path
assert set(os.environ['STAND_IN_OPTIONS'].split()) <= set(sys.argv), sys.argv
Path('uploaded').write_text('yes')
Path('dist/version.json').write_text('{"version": "26.1.1"}')
Path('dist/assets/new-hash.js').write_text('new')
Path('public').mkdir()
Path('public/module-revisions.json').write_text('{}')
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


def run_script(break_it=None, status: int = 0, options: tuple[str, ...] = ()) -> tuple[int, str, bool, bool]:
    """(exit status, output, deploy.py ran, the build commit reached XTM's origin)."""
    with tempfile.TemporaryDirectory(prefix='check-deploy-') as folder:
        base = Path(folder)
        environment = {**os.environ, 'HOME': str(base), 'XDG_CACHE_HOME': str(base / 'cache'), 'XTM_DEPLOY_LOGS': str(base / 'logs'),
                       'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1', 'STAND_IN_STATUS': str(status),
                       'STAND_IN_OPTIONS': ' '.join(options),
                       'GIT_AUTHOR_NAME': 'check', 'GIT_AUTHOR_EMAIL': 'check@localhost',
                       'GIT_COMMITTER_NAME': 'check', 'GIT_COMMITTER_EMAIL': 'check@localhost'}
        workspace, xtm = make_repositories(base, environment)
        if break_it:
            break_it(base, workspace, xtm, environment)
        completed = subprocess.run(['bash', str(xtm / 'tools' / 'deploy-xtm.sh'), 'check', *options],
                                   env=environment,
                                   capture_output=True, text=True, timeout=120)
        pushed = 'Build 26.1.1 (deployed)' in git(base / 'xtm.git', environment, 'log', '--format=%s', 'main')
        # a new hashed asset goes into the build's commit with the changed files
        held = git(base / 'xtm.git', environment, 'ls-tree', '-r', '--name-only', 'main')
        completed.stdout += ''.join(f'BUILD HOLDS {name}\n' for name in held.split() if name.startswith(('dist/assets/new', 'public/')))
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
    assert 'BUILD HOLDS dist/assets/new-hash.js' in output, output
    assert 'BUILD HOLDS public/module-revisions.json' in output, output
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


def check_ci_gate():
    run = 'https://github.invalid/run/1'

    def refused(state, **options) -> bool:
        with mock.patch.object(gates, 'ci_state', return_value=(state, 'failure' if state == 'failed' else '', run)):
            try:
                gates.ci_gate('0123456789abcdef', options.pop('ignore_ci', None), **options)
            except SystemExit as stopped:
                assert state != 'failed' or run in str(stopped.code), stopped.code
                return True
        return False

    assert refused('failed') and refused('failed', success_required=True)
    assert not refused('failed', ignore_ci='why') and not refused('failed', report_only=True)
    assert not refused('success', success_required=True)
    for state in ('none', 'unknown'):
        assert refused(state, success_required=True) and not refused(state), state
    # still going: passes before the build, and before the upload unless success is required
    assert not refused('running', success_required=True) and not refused('running', wait_minutes=30)
    with mock.patch.object(gates.time, 'sleep'), mock.patch.object(gates.time, 'time', side_effect=range(0, 100000, 600)):
        assert refused('running', success_required=True, wait_minutes=30)
    with mock.patch.object(gates, 'ci_state', return_value=('failed', 'failure', run)):
        message = gates.ci_gate('0123456789abcdef', 'the reason')
    assert 'the reason' in message and run in message, message


def check_red_run_stops_before_the_build():
    # a full deploy runs every check here and does not ask GitHub
    with mock.patch.object(deploy, 'head_commit', return_value='head'), mock.patch.object(deploy, 'ci_gate') as asked:
        assert deploy.ci_before_build(mock.Mock(remote_ci=False, no_local_ci=False)) == ('head', '') and not asked.called
        assert deploy.ci_before_upload(mock.Mock(dry_run=False, remote_ci=False, no_local_ci=False), 'head', '') == '' and not asked.called
    # one that asks (--remote-ci) stops on a red run; the clean-up is stood in, so a fault here cannot remove a running deploy
    options = mock.Mock(ignore_ci=None, dry_run=False, remote_ci=True, no_local_ci=False)
    with mock.patch.object(gates, 'ci_state', return_value=('failed', 'failure', 'url')), mock.patch.object(deploy, 'clear_previous_builds'), \
            mock.patch.object(deploy, 'bump_version') as bumped, mock.patch.object(deploy, 'connect') as connected:
        try:
            deploy.deploy(options, [False])
        except SystemExit as stopped:
            assert 'nothing uploaded' in str(stopped.code), stopped.code
        else:
            raise AssertionError('a red run did not stop the deploy')
        assert not bumped.called and not connected.called


def run_deploy(dry_run: bool, refused_at_upload: bool = False) -> tuple[list[str], str, str]:
    """deploy() in a temporary folder, with the build, the checks, the network and this computer's Audio Tap stood in.
    Returns (the steps in the order they ran, the build's commit message, what stopped it)."""
    steps: list[str] = []

    def gate(sha, ignore_ci, **options):
        steps.append('gate')
        if refused_at_upload and steps.count('gate') == 2:
            sys.exit('stand-in: red, nothing uploaded')
        return ''

    def build(options, stage, pool, version):
        steps.append('build')
        stage.mkdir(parents=True)
        (stage / 'index.html').write_text('built')

    def checks(options, stage, scratch, pool, started_at):
        steps.append('checks')
        pool.close()
        return 'from the checks\n'

    class StandInRevisions(deploy.Revisions):
        def _run(self, action, version):
            steps.append(f'{action} revisions')
            self.ledger.parent.mkdir(exist_ok=True)
            self.ledger.write_text(f'{action} {version}')

    with tempfile.TemporaryDirectory(prefix='check-deploy-') as folder:
        base = Path(folder)

        def send(options, remote_target, reconnect):
            assert (base / 'dist' / 'index.html').read_text() == 'built', 'the tested build is not dist/'
            assert (base / 'dist' / 'module-revisions.json').read_text() == 'settle 26.1.1', 'the build has not the last revisions'
            steps.append(f'send to {remote_target}')

        options = mock.Mock(ignore_ci=None, dry_run=dry_run, remote_ci=True, no_local_ci=False, no_bump=True, threads=1,
                            password='stand-in', remote_dir='/XTM', no_verify=False, ci_wait=0,
                            message_file=base / 'message.txt')
        replacements = {'HERE': base, 'head_commit': lambda: '0123456789abcdef', 'ci_gate': gate,
                     'get_current_version': lambda folder: '26.1.1', 'clear_previous_builds': mock.Mock(),
                     'build_site': build, 'check_build': checks, 'add_samples': mock.Mock(),
                     'connect': mock.Mock(), 'send_release': send, 'Revisions': StandInRevisions,
                     'check_live_sites': lambda script: steps.append('live sites') or True,
                     'refresh_local_tap': lambda build_folder: steps.append('local Audio Tap')}
        live = [False]
        stopped = ''
        with mock.patch.multiple(deploy, **replacements), mock.patch('builtins.print'):
            try:
                deploy.deploy(options, live)
            except SystemExit as exit_request:
                stopped = str(exit_request.code)
        message = options.message_file.read_text() if options.message_file.exists() else ''
        assert live[0] is (base / 'dist' / 'index.html').exists(), (live, steps)
        # new revisions stay only when the build went up
        assert (base / 'public' / 'module-revisions.json').exists() is any(step.startswith('send') for step in steps), steps
    return steps, message, stopped


def check_deploy_runs_its_steps():
    before_upload = ['gate', 'assign revisions', 'build', 'checks', 'settle revisions', 'gate']
    steps, message, stopped = run_deploy(dry_run=False)
    assert steps == before_upload + ['send to /XTM', 'live sites', 'local Audio Tap'], steps
    assert message == 'from the checks\n' and not stopped, (message, stopped)
    # a dry run takes the build and sends nothing
    steps, message, stopped = run_deploy(dry_run=True)
    assert steps == before_upload[:-1] and message == 'from the checks\n' and not stopped, (steps, stopped)
    # CI (continuous integration) turned red during the build
    steps, message, stopped = run_deploy(dry_run=False, refused_at_upload=True)
    assert steps == before_upload and not message and 'nothing uploaded' in stopped, (steps, message, stopped)


def check_build_stops_a_refused_build():
    """check_build() itself: it returns the golden gate's lines, and ends the deploy when that gate stops."""
    options = mock.Mock(full=False, golden_ok=None, minor=None, no_local_ci=True, no_perf=True, ignore_ci=None)
    for gate, stops in ((mock.Mock(return_value='golden lines\n'), False),
                        (mock.Mock(side_effect=SystemExit('a face differs')), True)):
        with tempfile.TemporaryDirectory(prefix='check-deploy-') as folder:
            scratch = Path(folder)
            stopped = message = ''
            with mock.patch.object(deploy, 'golden_gate', gate), mock.patch('builtins.print'):
                try:
                    message = deploy.check_build(options, scratch / 'dist', scratch,
                                                 deploy.Pool(1, scratch / 'chunks', ROOT), 0.0)
                except SystemExit as exit_request:
                    stopped = str(exit_request.code)
            assert gate.called and bool(stopped) is stops and message == ('' if stops else 'golden lines\n'), (message, stopped)


def check_minor_by_itself():
    for small, state, ignore_ci, minor in ((True, 'success', None, True), (True, 'running', None, False),
                                           (True, 'failed', None, False), (True, 'failed', 'why', True),
                                           (False, 'success', None, False)):
        with mock.patch('deploylib.minor.decide', return_value=(small, 'stand-in')), \
                mock.patch.object(gates, 'ci_state', return_value=(state, '', '')):
            assert (gates.minor_by_itself(ignore_ci) is not None) is minor, (small, state, ignore_ci)


def check_failed_checks_stop_the_upload():
    themes, faces = mock.Mock(log='themes.log'), mock.Mock(log='faces.log')
    themes.name, faces.name = 'themes', 'module faces'
    assert gates.upload_refusal([], None, None) is None
    assert 'themes' in gates.upload_refusal([themes], None, None)
    assert gates.upload_refusal([themes], None, 'why') is None
    # the module faces pass no --ignore-ci, with a verdict or with a test that broke without one
    assert gates.upload_refusal([faces], None, 'why') and gates.upload_refusal([], 'a face differs', 'why')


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
    assert '--no-prune' in shown and '--prune-dry-run' in shown and '--prune ' in shown, shown
    refused = ssl.SSLCertVerificationError('stand-in: bad certificate')
    with mock.patch.object(ftplib.FTP_TLS, 'connect'), mock.patch.object(ftplib.FTP_TLS, 'getwelcome', return_value=''), \
            mock.patch.object(ftplib.FTP_TLS, 'auth', side_effect=refused), \
            mock.patch.object(ftplib.FTP_TLS, 'login') as encrypted_login, mock.patch.object(ftplib.FTP, 'login') as plain_login:
        try:
            ftps.connect('host.invalid', 21, 'user', 'secret', quiet=True)
        except ssl.SSLCertVerificationError:
            pass
        else:
            raise AssertionError('a bad certificate did not stop the connection')
        assert not encrypted_login.called and not plain_login.called, 'the password was sent'


class StandInServer:
    """An FTP (File Transfer Protocol) server in memory, as far as the upload uses one. `sent` names what arrived."""

    def __init__(self):
        self.files: dict[str, bytes] = {}
        self.sent: list[str] = []
        self.refused = ''  # a file whose upload the server refuses

    def open(self):
        server = self
        folder = ['/']
        stored = [b'']

        def path(name):
            return name if name.startswith('/') else f"{folder[0].rstrip('/')}/{name}"

        def change_folder(name):
            folder[0] = '/' if name == '/' else path(name)

        def store(command, file):
            stored[0] = file.read()

        def rename(temporary, name):
            if name == server.refused:
                raise ftplib.error_perm('550 stand-in: refused')
            server.files[path(name)] = stored[0]
            server.sent.append(path(name))

        def retrieve(command, take):
            asked = path(command.split(' ', 1)[1])
            if asked not in server.files:
                raise ftplib.error_perm('550 no such file')
            take(server.files[asked])

        # a mock with ftplib.FTP_TLS's names only: a method it does not have fails, one not given here does nothing
        session = mock.Mock(spec=ftplib.FTP_TLS, sock=None, storbinary=store, rename=rename, retrbinary=retrieve,
                            size=lambda name: len(server.files[path(name)]))
        session.cwd.side_effect = change_folder
        return session


def check_only_changed_files_go_up():
    """A second upload of the same build sends the entry files alone; a changed file goes again; a stop part way is
    followed by a full upload (XTM.WBSps.ca#309)."""
    always = ('drive-files.json',) + ftps.LAST_FILES
    with tempfile.TemporaryDirectory(prefix='check-upload-') as folder:
        build = Path(folder)
        (build / 'assets').mkdir()
        for name, content in (('assets/a.js', 'a'), ('assets/b.wasm', 'bb'), ('index.html', 'page'), ('version.json', '{}'),
                              ('drive-files.json', '{}'), ('.htaccess', 'rules')):
            (build / name).write_text(content)
        server = StandInServer()

        def upload(**options):
            server.sent.clear()
            with mock.patch('builtins.print'):
                unchanged.upload_changed(ftps.collect_upload_files(str(build)), always, '/XTM', 2, server.open,
                                         ftps.ensure_remote_directory, ftps.store_with_retry, **options)
            return sorted(name.removeprefix('/XTM/') for name in server.sent if not name.endswith(unchanged.NAME))

        everything = ['.htaccess', 'assets/a.js', 'assets/b.wasm', 'drive-files.json', 'index.html', 'version.json']
        entry_files = ['drive-files.json', 'index.html', 'version.json']
        assert upload() == everything, server.sent
        assert upload() == entry_files, server.sent
        assert set(json.loads(server.files['/XTM/deploy-manifest.json'])) == {'.htaccess', 'assets/a.js', 'assets/b.wasm'}
        assert upload(all_files=True) == everything, server.sent
        (build / 'assets' / 'a.js').write_text('z')  # changed, at the same size
        assert upload() == sorted(entry_files + ['assets/a.js']), server.sent
        server.files['/XTM/assets/b.wasm'] = b'cut'  # not what the list says any more
        assert upload() == sorted(entry_files + ['assets/b.wasm']), server.sent
        server.refused = 'version.json'
        try:
            upload()
        except ftplib.error_perm:
            pass
        else:
            raise AssertionError('a refused file did not stop the upload')
        server.refused = ''
        assert upload() == everything, server.sent


DAY = prune.SECONDS_PER_DAY


class PruneServer(StandInServer):
    """The stand-in server with what clearing old assets also uses: a listing (`MLSD`) and a removal (`DELE`)."""

    kept = ''  # a file whose removal the server refuses

    def open(self):
        session = super().open()

        def listing(folder, facts):
            found = {}
            for path in self.files:
                if path.startswith(f'{folder}/'):
                    name, separator, _rest = path.removeprefix(f'{folder}/').partition('/')
                    found[name] = {'type': 'dir' if separator else 'file'}
            return [('.', {'type': 'cdir'}), *found.items()]

        session.mlsd.side_effect = listing
        
        def delete(path):
            if path == self.kept:
                raise ftplib.error_perm('550 stand-in: kept')
            del self.files[path]

        session.delete.side_effect = delete
        return session


def check_old_assets_are_removed():
    """Only hashed assets that no build of the last 30 days used leave the server
    (WardBeckSystems/WBSps.ca-Site-building-tools#47)."""
    server = PruneServer()

    def build(*names):
        return [('assets', name, '') for name in names] + [('.', 'index.html', '')]

    def upload(day, *names, action=prune.REMOVE, finished=True, folder='/XTM'):
        """One deploy on `day`: the history, the files, then (the live sites passed) the clearing."""
        with mock.patch('builtins.print'):
            prune.record(build(*names), folder, server.open, ftps.ensure_remote_directory, ftps.store_with_retry, now=day * DAY)
            server.files.update({f'/XTM/assets/{name}': b'x' for name in names})
            if not finished:
                return []
            return prune.settle(build(*names), folder, server.open, ftps.ensure_remote_directory,
                                ftps.store_with_retry, action=action, now=day * DAY)

    def held():
        return sorted(path.removeprefix('/XTM/assets/') for path in server.files if path.startswith('/XTM/assets/'))

    first, second, third = 'app-AAAAAAAA.js', 'app-BBBBBBBB.js', 'app-CCCCCCCC.js'
    stray, plain = 'deep/dsp-0a1b2c3d.wasm.gz', 'swatch-dark-blue-enamel.png'
    server.files.update({f'/XTM/assets/{stray}': b'x', f'/XTM/assets/{plain}': b'x', '/XTM/other-AAAAAAAA.js': b'x'})
    assert upload(0, first) == []  # nothing is known yet, so nothing is old
    assert upload(29, first) == []
    # day 40: the stray file, unknown since day 0, is old; the first build was on the server until this upload
    assert upload(40, second) == [f'assets/{stray}'], held()
    assert held() == sorted([first, second, plain])
    assert upload(70, second) == []  # 30 days after the first build left: not yet more
    assert upload(71, second, action=prune.LIST) == [f'assets/{first}'] and first in held()
    assert upload(71, second, action=prune.KEEP) == [] and first in held()
    assert upload(71, second) == [f'assets/{first}'], held()
    # an upload that stops part way: the build that stayed live keeps its age until a later one finishes
    assert upload(80, third, finished=False) == []
    assert upload(200, third) == [] and second in held()
    assert upload(231, third) == [f'assets/{second}']
    # a file without a content hash and a file outside assets/ stay
    assert held() == sorted([third, plain]) and '/XTM/other-AAAAAAAA.js' in server.files
    # a history that is not one: every age starts again
    server.files['/XTM/deploy-asset-history.json'] = b'cut'
    server.files['/XTM/assets/app-DDDDDDDD.js'] = b'x'
    assert upload(400, third) == [] and 'app-DDDDDDDD.js' in held()
    # a history that cannot be read: a warning, nothing removed, the history not written over
    before = server.files['/XTM/deploy-asset-history.json']
    with mock.patch.object(prune, 'read_history', side_effect=ftplib.error_temp('421 stand-in: busy')):
        assert upload(900, third) == []
    assert server.files['/XTM/deploy-asset-history.json'] == before and 'app-DDDDDDDD.js' in held()

    def history():
        return json.loads(server.files['/XTM/deploy-asset-history.json'])

    # `--remote-dir XTM` (relative) is the same folder: the same history, and old files go
    assert upload(1000, third, folder='XTM') == ['assets/app-DDDDDDDD.js'], held()
    assert not [path for path in server.files if path.startswith('/XTM/XTM/')]
    # a listing the server refuses: nothing removed, and the history names the new build alone as the current one
    fourth, fifth = 'app-EEEEEEEE.js', 'app-FFFFFFFF.js'
    with mock.patch.object(prune, 'server_assets', side_effect=ftplib.error_perm('500 stand-in: no MLSD')):
        assert upload(1001, fourth) == []
    assert history()['build'] == [f'assets/{fourth}'] and third in held()
    # a removal the server refuses: that file stays and stays known, the others go
    server.files['/XTM/assets/app-GGGGGGGG.js'] = b'x'
    assert upload(1002, fifth) == []
    server.kept = '/XTM/assets/app-GGGGGGGG.js'
    removed = upload(1100, fifth)
    assert f'assets/{third}' in removed and 'assets/app-GGGGGGGG.js' not in removed, removed
    assert 'assets/app-GGGGGGGG.js' in history()['last_used'] and f'assets/{third}' not in history()['last_used']
    # a file gone from the server by another hand is forgotten
    del server.files['/XTM/assets/app-GGGGGGGG.js']
    upload(1101, fifth)
    assert sorted(history()['last_used']) == sorted([f'assets/{fifth}', f'assets/{plain}']), history()
    # a build without assets touches nothing
    untouched = dict(server.files)
    assert prune.settle([('.', 'index.html', '')], '/XTM', server.open, ftps.ensure_remote_directory,
                        ftps.store_with_retry, now=2000 * DAY) == [] and server.files == untouched
    # only "no such file" reads as an empty history: any other refusal is raised
    session = mock.Mock()
    session.retrbinary.side_effect = ftplib.error_perm('530 stand-in: not logged in')
    try:
        prune.read_history(session, '/XTM')
    except ftplib.error_perm:
        pass
    else:
        raise AssertionError('a refused read of the history was taken for an empty one')


def check_the_build_is_noted_before_the_upload():
    """upload_build notes the build in the asset history before the first file goes up."""
    steps = mock.Mock()
    options = mock.Mock(remote_dir='/XTM')
    with mock.patch.object(deploy, 'open_server'), mock.patch.object(deploy, 'take_build'), \
            mock.patch.object(deploy, 'connect'), mock.patch.object(deploy, 'release_entries', return_value=[]), \
            mock.patch.object(deploy, 'store_with_retry'), mock.patch.object(prune, 'record', steps.record), \
            mock.patch.object(deploy, 'send_release', steps.send_release), mock.patch('builtins.print'):
        deploy.upload_build(options, Path('unused'), Path('unused'), [False])
    assert [step[0] for step in steps.mock_calls] == ['record', 'send_release'], steps.mock_calls


def check_the_script_passes_the_prune_options():
    """tools/deploy-xtm.sh hands --prune, --no-prune and --prune-dry-run on to deploy.py."""
    for option in ('--prune', '--no-prune', '--prune-dry-run'):
        status, output, uploaded, _pushed = run_script(options=(option,))
        assert status == 0 and uploaded, (option, output)


def check_old_assets_stay_after_a_failed_check():
    options = mock.Mock(dry_run=False, message_file=None, threads=1)
    for sites_pass in (True, False):
        with mock.patch.object(deploy, 'ci_before_build', return_value=('head', '')), \
                mock.patch.object(deploy, 'set_release_version', return_value='26.1.1'), \
                mock.patch.object(deploy, 'clear_previous_builds'), mock.patch.object(deploy, 'build_site'), \
                mock.patch.object(deploy, 'check_build', return_value=''), mock.patch.object(deploy, 'Pool'), \
                mock.patch.object(deploy.tempfile, 'mkdtemp', return_value='unused'), \
                mock.patch.object(deploy, 'Revisions'), \
                mock.patch.object(deploy, 'ci_before_upload', return_value=''), \
                mock.patch.object(deploy, 'upload_build', return_value='/XTM'), \
                mock.patch.object(deploy, 'check_live_sites', return_value=sites_pass), \
                mock.patch.object(deploy, 'refresh_local_tap'), mock.patch.object(deploy, 'clear_old_assets') as cleared, \
                mock.patch('builtins.print'):
            options.no_verify = False
            try:
                deploy.deploy(options, [False])
            except SystemExit as stopped:
                assert not sites_pass and stopped.code == deploy.CHECK_AFTER_UPLOAD_FAILED, stopped.code
            assert cleared.called is sites_pass, sites_pass


def check_old_assets_need_a_checked_site():
    """A deploy only lists the old assets; --prune removes them, but never with --no-verify (no live site was checked)."""
    for no_verify, asked, prune_dry_run, no_prune, action in (
            (False, False, False, False, prune.LIST), (True, False, False, False, prune.LIST),
            (False, True, False, False, prune.REMOVE), (True, True, False, False, prune.KEEP),
            (False, True, True, False, prune.LIST), (True, False, True, False, prune.LIST),
            (False, False, False, True, prune.KEEP), (False, True, False, True, prune.KEEP)):
        options = mock.Mock(no_verify=no_verify, prune=asked, prune_dry_run=prune_dry_run, no_prune=no_prune)
        with mock.patch.object(deploy, 'release_entries', return_value=[]), mock.patch.object(prune, 'settle') as settled, \
                mock.patch('builtins.print'):
            deploy.clear_old_assets(options, '/XTM')
        assert settled.call_args.kwargs['action'] == action, (no_verify, asked, prune_dry_run, no_prune)


if __name__ == '__main__':
    check_script()
    check_live_sites()
    check_ci_gate()
    check_red_run_stops_before_the_build()
    check_deploy_runs_its_steps()
    check_build_stops_a_refused_build()
    check_minor_by_itself()
    check_failed_checks_stop_the_upload()
    check_no_password_option_and_no_plain_ftp()
    check_only_changed_files_go_up()
    check_old_assets_are_removed()
    check_old_assets_stay_after_a_failed_check()
    check_old_assets_need_a_checked_site()
    check_the_build_is_noted_before_the_upload()
    check_the_script_passes_the_prune_options()
    print('deploy failures: all checks pass')
