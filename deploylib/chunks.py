# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""A pool of threads that runs chunks: each chunk is a name and either a list of shell commands (run one after the other,
stopping at the first that fails) or a Python callable. Each chunk writes its own log; one line is printed as each ends.

Why: the deploy's checks are independent; one after another they took longer than the upload (user, 2026-12-19:
"threads do the chunks").
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import threading
import time
from concurrent.futures import Future, ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable


@dataclass
class Chunk:
    """One piece of work: `commands` (shell commands, in order) or `check` (a callable that returns True when it passes)."""
    name: str
    commands: list[str] = field(default_factory=list)
    check: Callable[[Path], bool] | None = None
    timeout: float = 2700  # 45 minutes, as a CI (continuous integration) job


def event(kind: str, name: str, **details) -> None:
    """One line of JSON (JavaScript Object Notation) to $XTM_DEPLOY_EVENTS (queued / start / end of a chunk), when set. Why: the deploy window's task
    screen (tools/deploy-tui.py) shows each chunk waiting, running, passed or failed."""
    events_path = os.environ.get('XTM_DEPLOY_EVENTS')
    if not events_path:
        return
    try:
        with open(events_path, 'a', encoding='utf-8') as events_file:
            # 't' is the time key tools/deploy-tui.py reads
            events_file.write(json.dumps({'t': time.time(), 'kind': kind, 'name': name, **details}) + '\n')
    except OSError:
        pass


def proofs_note(log: Path) -> str:
    """What a chunk reused of the stored test results, from the `Proofs:` lines of its log (tools/proofs.mjs), or ''."""
    try:
        counts = re.findall(r'Proofs: reused (\d+), run (\d+), failed (\d+)', log.read_text(encoding='utf-8', errors='replace'))
    except OSError:
        return ''
    if not counts:
        return ''
    reused, ran, failed = (sum(int(line[column]) for line in counts) for column in range(3))
    return f'reused {reused}, run {ran}, failed {failed}'


@dataclass
class Result:
    name: str
    ok: bool
    seconds: float
    log: Path
    why: str = ''
    note: str = ''


class Pool:
    """Runs chunks on `threads` threads. submit() starts a chunk at once (or as soon as a thread is free); wait() gives
    every result in the order they were submitted."""

    def __init__(self, threads: int, logs: Path, working_directory: Path):
        self.executor = ThreadPoolExecutor(max_workers=max(1, threads), thread_name_prefix='chunk')
        self.logs, self.working_directory = logs, working_directory
        self.logs.mkdir(parents=True, exist_ok=True)
        self.futures: list[Future] = []
        self.lock = threading.Lock()

    def submit(self, chunk: Chunk) -> Future:
        event('queued', chunk.name)
        future = self.executor.submit(self._run, chunk)
        self.futures.append(future)
        return future

    def _run(self, chunk: Chunk) -> Result:
        log = self.logs / f"{chunk.name.replace('/', '-').replace(' ', '_')}.log"
        started_at = time.time()
        event('start', chunk.name, log=str(log))
        ok, why = True, ''
        try:
            if chunk.check is not None:
                ok = bool(chunk.check(log))
                why = '' if ok else 'failed'
            else:
                with open(log, 'w', encoding='utf-8') as out:
                    for command in chunk.commands:
                        out.write(f"$ {command}\n"); out.flush()
                        try:
                            completed = subprocess.run(command, shell=True, cwd=str(self.working_directory), stdout=out, stderr=subprocess.STDOUT,
                                                 timeout=chunk.timeout, env={**os.environ, 'CI': '1'})
                        except subprocess.TimeoutExpired:
                            ok, why = False, f'timed out: {command}'
                            break
                        if completed.returncode != 0:
                            ok, why = False, f'exit {completed.returncode}: {command}'
                            break
        except Exception as chunk_error:  # a chunk that throws fails alone
            ok, why = False, f'{type(chunk_error).__name__}: {chunk_error}'
        result = Result(chunk.name, ok, time.time() - started_at, log, why, proofs_note(log))
        event('end', chunk.name, ok=ok, seconds=round(result.seconds, 1), why=why, log=str(log), note=result.note)
        with self.lock:
            print(f"  {'✔' if ok else '✘'} {chunk.name:<22} {result.seconds:6.1f}s{f'  ({result.note})' if result.note else ''}{'' if ok else f'  {why}  (log: {log})'}", flush=True)
        return result

    def wait(self) -> list[Result]:
        out = [future.result() for future in self.futures]
        self.futures = []
        return out

    def close(self):
        self.executor.shutdown(wait=False, cancel_futures=True)


def threads_default() -> int:
    """Half the cores, at least 2: the browser checks each take a core or two."""
    return max(2, (os.cpu_count() or 4) // 2)
