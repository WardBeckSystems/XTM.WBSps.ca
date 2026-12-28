# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""What stops an upload: the module faces (the golden gate), GitHub's CI (continuous integration) run of HEAD, the
checks run here, and what is only warned about (the performance budget). Also whether a deploy is a minor revision.

Used by: deploy.py.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

# the XTM (Ward-Beck XTM console) folder: the one that holds deploy.py
HERE = Path(__file__).resolve().parent.parent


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
