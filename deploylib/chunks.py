# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""A pool of threads that runs chunks: each chunk is a name and either a list of shell commands (run one after the other,
stopping at the first that fails) or a Python callable. Each chunk writes its own log; one line is printed as each ends.

Why: the deploy's checks are independent; one after another they took longer than the upload (user, 2026-12-19:
"threads do the chunks").
"""

from __future__ import annotations

import json
import os
import subprocess
import threading
import time
from concurrent.futures import Future, ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable


@dataclass
class Chunk:
    """One piece of work: `cmds` (shell commands, in order) or `fn` (a callable that returns True when it passes)."""
    name: str
    cmds: list[str] = field(default_factory=list)
    fn: Callable[[Path], bool] | None = None
    timeout: float = 2700  # 45 min, as a CI job


def event(kind: str, name: str, **kw) -> None:
    """One line of JSON to $XTM_DEPLOY_EVENTS (queued / start / end of a chunk), when set. Why: the deploy window's task
    screen (tools/deploy-tui.py) shows each chunk waiting, running, passed or failed."""
    p = os.environ.get('XTM_DEPLOY_EVENTS')
    if not p:
        return
    try:
        with open(p, 'a', encoding='utf-8') as f:
            f.write(json.dumps({'t': time.time(), 'kind': kind, 'name': name, **kw}) + '\n')
    except OSError:
        pass


@dataclass
class Result:
    name: str
    ok: bool
    seconds: float
    log: Path
    why: str = ''


class Pool:
    """Runs chunks on `threads` threads. submit() starts a chunk at once (or as soon as a thread is free); wait() gives
    every result in the order they were submitted."""

    def __init__(self, threads: int, logs: Path, cwd: Path):
        self.ex = ThreadPoolExecutor(max_workers=max(1, threads), thread_name_prefix='chunk')
        self.logs, self.cwd = logs, cwd
        self.logs.mkdir(parents=True, exist_ok=True)
        self.futures: list[Future] = []
        self.lock = threading.Lock()

    def submit(self, c: Chunk) -> Future:
        event('queued', c.name)
        f = self.ex.submit(self._run, c)
        self.futures.append(f)
        return f

    def _run(self, c: Chunk) -> Result:
        log = self.logs / f"{c.name.replace('/', '-').replace(' ', '_')}.log"
        t0 = time.time()
        event('start', c.name, log=str(log))
        ok, why = True, ''
        try:
            if c.fn is not None:
                ok = bool(c.fn(log))
                why = '' if ok else 'failed'
            else:
                with open(log, 'w', encoding='utf-8') as out:
                    for cmd in c.cmds:
                        out.write(f"$ {cmd}\n"); out.flush()
                        try:
                            res = subprocess.run(cmd, shell=True, cwd=str(self.cwd), stdout=out, stderr=subprocess.STDOUT,
                                                 timeout=c.timeout, env={**os.environ, 'CI': '1'})
                        except subprocess.TimeoutExpired:
                            ok, why = False, f'timed out: {cmd}'
                            break
                        if res.returncode != 0:
                            ok, why = False, f'exit {res.returncode}: {cmd}'
                            break
        except Exception as e:  # a chunk that throws fails alone
            ok, why = False, f'{type(e).__name__}: {e}'
        r = Result(c.name, ok, time.time() - t0, log, why)
        event('end', c.name, ok=ok, seconds=round(r.seconds, 1), why=why, log=str(log))
        with self.lock:
            print(f"  {'✔' if ok else '✘'} {c.name:<22} {r.seconds:6.1f}s{'' if ok else f'  {why}  (log: {log})'}", flush=True)
        return r

    def wait(self) -> list[Result]:
        out = [f.result() for f in self.futures]
        self.futures = []
        return out

    def close(self):
        self.ex.shutdown(wait=False, cancel_futures=True)


def threads_default() -> int:
    """Half the cores, at least 2: the browser checks each take a core or two."""
    return max(2, (os.cpu_count() or 4) // 2)
