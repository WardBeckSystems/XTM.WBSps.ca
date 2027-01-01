#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Ward-Beck Systems XTM (Ward-Beck XTM console) — FTP Deployment Script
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
- Every module gets its revision here, from a hash of its own files (deploylib/revisions.py, tools/module-revisions.mjs):
  before the build, and checked after it. A changed module without a new revision stops the deploy; no option passes it.
- The checks on this computer decide (user, 2026-12-30: "eliminate as much git hub ci as possible"): a full deploy
  runs every one of them and does not ask GitHub. Only a deploy that does not run them all asks for GitHub's ci.yml
  (CI: continuous integration) run of HEAD, started by hand: --no-local-ci waits for its success (up to --ci-wait
  minutes, default 30). A small change is a minor revision by itself only when that run is success already (else every
  check runs here). --minor "why", typed by a person, is the override for the checks a minor revision skips.
  --remote-ci asks for success on a full deploy too.
  --ignore-ci "why" uploads anyway, past a check that is not green; the reason goes in the build's commit message
  (--message-file). A dry run only reports the state.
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
  python3 deploy.py --prune             # deploy, and remove the old assets from the server (the default only lists them)
  python3 deploy.py --prune-dry-run      # deploy, and only list the old assets that would be removed (the default)
  python3 deploy.py --no-prune           # deploy, list nothing and remove nothing from the server
  python3 deploy.py --drive-only         # only keep the current dist/ on Google Drive, as a new release folder
  python3 deploy.py --help
"""

import os
import sys
import argparse
import urllib.request
import ssl
import json
import re
import subprocess
import shutil
import signal
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from deploylib.chunks import Chunk, Pool, threads_default  # noqa: E402  (the parts of a deploy: deploylib/)
from deploylib.clean import clear_previous_builds  # noqa: E402
from deploylib.drive import keep_on_drive, write_drive_list  # noqa: E402
from deploylib.ftps import (LAST_FILES, collect_upload_files, connect, ensure_remote_directory,  # noqa: E402
                            load_environment_credentials, store_with_retry)
from deploylib.gates import (CI_REPOSITORY, CI_WORKFLOW, ci_gate, golden_gate, head_commit, minor_by_itself,  # noqa: E402
                             performance_check, upload_refusal)
from deploylib.local_ci import source_chunks, build_chunks, alone_chunks  # noqa: E402
from deploylib.revisions import Revisions  # noqa: E402
from deploylib.samples import add_samples  # noqa: E402
from deploylib.version import bump_version, get_current_version, read_build_stamp, update_index_html_version  # noqa: E402
from deploylib import changed_views, prune, unchanged  # noqa: E402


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
    parser.add_argument("--prune", action="store_true",
                        help=f"Remove from the server the old assets that no build of the last {prune.KEEP_DAYS} days used "
                             "(deploylib/prune.py). Without this option a deploy only lists them: removal is asked for, "
                             "after a person has read one such list")
    parser.add_argument("--no-prune", action="store_true",
                        help="List no old assets and remove none (the history of the assets is still kept)")
    parser.add_argument("--prune-dry-run", action="store_true",
                        help="Upload as usual, but only list the old assets that would be removed, also with --prune "
                             "(--dry-run lists none: it does not connect)")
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


def ci_before_build(options) -> tuple[str, str]:
    """CI (continuous integration) on HEAD: asked only when not every check runs here (--no-local-ci, --remote-ci).
    Then red stops here, before the build. Returns HEAD and the commit-message lines of an overridden run.
    Why: the checks on this machine decide (user, 2026-12-30: "eliminate as much git hub ci as possible")."""
    head = head_commit()
    if not (options.remote_ci or options.no_local_ci):
        return head, ''
    if not head:
        sys.exit("❌ Stopped: no git HEAD here, so CI cannot be checked.")
    print(f"CI gate: {CI_REPOSITORY} {CI_WORKFLOW} on HEAD {head[:10]}...", flush=True)
    success_required = options.remote_ci or options.no_local_ci
    return head, ci_gate(head, options.ignore_ci, report_only=options.dry_run, success_required=success_required)


def set_release_version(options) -> str:
    """Bumps the version (unless --no-bump) and prints what this deploy is. Returns the version."""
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
    return active_version


def build_site(options, stage: Path, pool: Pool, version: str) -> None:
    """Builds TypeScript and WebAssembly into `stage`, a scratch folder (dist/ takes it when the checks pass), with
    the assets. The source checks start on `pool` beside the build. A build that fails ends the deploy."""
    if not options.no_local_ci:
        for chunk in source_chunks():
            pool.submit(chunk)
    print(f"\nExecuting TypeScript + WebAssembly build (npm run build) for v{version}...")
    build_run = subprocess.run(["npm", "run", "build", "--", "--outDir", str(stage), "--emptyOutDir"], cwd=str(HERE), capture_output=True, text=True)
    if build_run.returncode != 0:
        pool.close()
        print(f"Build failed:\n{build_run.stderr}\n{build_run.stdout}", file=sys.stderr)
        sys.exit(1)
    print(f"✔ Build successful: ready for the module tests (v{version}).")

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


def check_build(options, stage: Path, scratch: Path, pool: Pool, started_at: float) -> str:
    """Runs the checks on the build and ends the deploy when one stops the upload. Closes `pool`. Returns the lines
    for the build's commit message."""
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
    print(f"Chunks: {len(results) - len(failed)} of {len(results)} pass in {time.time() - started_at:.0f}s.", flush=True)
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
    return message


def ci_before_upload(options, head: str, ci_message: str) -> str:
    """The last word before anything is sent: catches HEAD's CI turning red meanwhile, and waits for it where it must
    be success. A dry run is not asked, nor is a run already overridden (`ci_message`); a run that passed is asked again."""
    if options.dry_run or ci_message or not (options.remote_ci or options.no_local_ci):
        return ci_message
    success_required = options.remote_ci or options.no_local_ci
    print("\nCI gate before the upload" + (f" (waits up to {options.ci_wait:g} min for a run still going)" if success_required else "") + "...", flush=True)
    return ci_gate(head, options.ignore_ci, wait_minutes=options.ci_wait, success_required=success_required)


def take_build(stage: Path, scratch: Path, live: list) -> None:
    """The tested build becomes dist/, and the new version counts from here on."""
    live[0] = True
    shutil.rmtree(HERE / "dist", ignore_errors=True)
    shutil.copytree(stage, HERE / "dist")
    add_samples(HERE / "dist")
    shutil.rmtree(scratch, ignore_errors=True)


def open_server(options):
    """The first FTPS connection, before anything is sent. No password or no connection ends the deploy."""
    if not options.password:
        print("❌ Error: No FTP password provided. Set FTP_USER_PASS in the environment or in docker/.env.", file=sys.stderr)
        sys.exit(1)

    print(f"\nConnecting to {options.host}:{options.port} via FTPS (TLS)...")
    try:
        return connect(options.host, options.port, options.user, options.password)
    except Exception as tls_error:
        hint = (f"\n   The certificate does not match {options.host!r}: connect by the name on the certificate "
                "(FTP_HOST / --host, e.g. diggory.varialhosting.com)."
                if isinstance(tls_error, ssl.SSLCertVerificationError) and 'mismatch' in str(tls_error).lower() else "")
        print(f"❌ FTPS failed: {tls_error}{hint}\n   Nothing uploaded; the password was not sent.", file=sys.stderr)
        sys.exit(2)


def remote_folder(options, ftp) -> str:
    """--remote-dir, else XTM/ when the account root has one (the account is wbsps.ca's), else the account root."""
    if options.remote_dir is not None:
        return options.remote_dir
    listing = []
    try:
        listing = ftp.nlst()
    except Exception:
        pass

    if 'XTM' in listing:
        print("Auto-detected target folder: '/XTM' (inside Wbsps.ca)")
        return '/XTM'
    print("Auto-detected target folder: '/' (already inside XTM)")
    return '/'


def release_entries() -> list:
    """What goes up from dist/: collect_upload_files' list."""
    return collect_upload_files(str(HERE / "dist"))


def send_release(options, remote_target: str, reconnect) -> None:
    """Sends dist/ to `remote_target` in lanes, Google Drive beside them, the entry files last."""
    release_folder = HERE / "dist"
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
    entries = release_entries()
    if not any(entry[0] == '.' and entry[1] == 'drive-files.json' for entry in entries):
        entries.append(('.', 'drive-files.json', str(release_folder / 'drive-files.json')))
    print(f"\nDeploying {len(entries)} files from '{release_folder}' to '{remote_target}' on {options.lanes} FTPS lanes...")
    files_uploaded, bytes_uploaded = unchanged.upload_changed(
        entries, ('drive-files.json',) + LAST_FILES, remote_target, options.lanes, reconnect, ensure_remote_directory,
        store_with_retry, before_last, all_files=options.all_files)
    print(f"✔ Completed '{remote_target}': {len(files_uploaded)} files ({bytes_uploaded:,} bytes)")


def upload_build(options, stage: Path, scratch: Path, live: list) -> str:
    """Connects, makes the tested build dist/, and uploads it. Any failure ends the deploy. Returns the server folder."""
    upload_started_at = time.time()
    ftp = open_server(options)

    def reconnect():
        return connect(options.host, options.port, options.user, options.password, quiet=True)

    try:
        remote_target = remote_folder(options, ftp)
        take_build(stage, scratch, live)
        try:
            ftp.quit()
        except Exception:
            pass
        # before the first file: what this build and the one on the server use (deploylib/prune.py)
        prune.record(release_entries(), remote_target, reconnect, ensure_remote_directory, store_with_retry)
        send_release(options, remote_target, reconnect)
        ftp = reconnect()

        # wbsps.ca itself serves XTM/ through the account root's .htaccess (wbsps-root.htaccess)
        if remote_target.rstrip('/') == '/XTM' and (HERE / 'wbsps-root.htaccess').is_file():
            ftp.cwd('/')
            ftp = store_with_retry(ftp, reconnect, '/', '.htaccess', str(HERE / 'wbsps-root.htaccess'))
            print("✔ Root .htaccess: wbsps.ca → XTM/")

        ftp.quit()
        elapsed = time.time() - upload_started_at
        print(f"\nFTP transfer complete in {elapsed:.2f}s!")

    except Exception as upload_error:
        print(f"\n❌ Deployment failed: {upload_error}", file=sys.stderr)
        sys.exit(1)
    return remote_target


def clear_old_assets(options, remote_target: str) -> None:
    """Lists the server's assets that no build of the last prune.KEEP_DAYS days used; removes them with --prune. Never fails the deploy.

    Why list by default: removal has never run on the real server (tools issue 135). A person reads one list first,
    then asks for the removal with --prune.
    """
    def reconnect():
        return connect(options.host, options.port, options.user, options.password, quiet=True)
    action = prune.KEEP if options.no_prune else prune.REMOVE if options.prune and not options.prune_dry_run else prune.LIST
    if options.no_verify and action == prune.REMOVE:
        print("Old assets kept: the live sites were not checked (--no-verify).", flush=True)
        action = prune.KEEP
    prune.settle(release_entries(), remote_target, reconnect, ensure_remote_directory, store_with_retry, action=action)


def verify_release(options, version: str) -> None:
    """Checks the live sites after the upload, and puts the release into this computer's Audio Tap."""
    sites_pass = options.no_verify or check_live_sites(HERE.parent / "tools" / "smoke_test.py")

    refresh_local_tap(HERE / "dist")

    if not sites_pass:
        print(f"\n❌ Deployment check failed: v{version} is uploaded, but the live sites did not pass the check "
              "(see the lines above).", file=sys.stderr)
        sys.exit(CHECK_AFTER_UPLOAD_FAILED)

    print("\n" + "=" * 68)
    print(" Hosted Deployment Complete!")
    print(" Live URLs: https://xtm.wbsps.ca/ | https://ward-beck.ca/")
    print("=" * 68)


def deploy(options, live):
    """Bump, build, test, upload, verify. Sets live[0] when the new version counts (upload started, or a dry run passed)."""
    with Revisions(HERE) as revisions:
        deploy_steps(options, live, revisions)


def deploy_steps(options, live, revisions):
    """The steps of deploy(). `revisions`: the module revisions, put back when this ends before the upload is done."""
    head, ci_message = ci_before_build(options)
    version = set_release_version(options)

    if not options.dry_run:
        clear_previous_builds(HERE)
    scratch = Path(tempfile.mkdtemp(prefix="xtm-deploy-"))   # kept when the deploy stops: the log and the screenshots
    stage = scratch / "dist"
    # the chunks (deploylib/): the source checks start now, beside the build
    pool = Pool(options.threads, scratch / "chunks", HERE)
    chunks_started_at = time.time()
    print(f"\nChunks on {options.threads} threads (logs: {scratch / 'chunks'}):", flush=True)
    revisions.assign(version)
    build_site(options, stage, pool, version)
    message = check_build(options, stage, scratch, pool, chunks_started_at)
    revisions.settle(version, stage)

    message += ci_before_upload(options, head, ci_message)
    if options.message_file:
        options.message_file.write_text(message, encoding="utf-8")

    if options.dry_run:
        take_build(stage, scratch, live)
        print("\n✔ [DRY RUN] Build verified. Skipping FTP upload and remote verification.")
        print(f" Active version in package.json and dist/version.json: v{version}")
        return

    remote_target = upload_build(options, stage, scratch, live)
    revisions.uploaded = True
    verify_release(options, version)   # a failed check of the live sites ends here: nothing is removed then
    clear_old_assets(options, remote_target)


if __name__ == '__main__':
    main()
