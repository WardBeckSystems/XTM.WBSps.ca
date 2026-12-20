#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The deploy's task screen: runs tools/deploy-xtm.sh and shows each task waiting, running, passed or failed, live.

Why: user, 2026-12-19: "can we make a tui of deployment tasks in that?" (the deploy window, tools/deploy-window.sh),
"the deploy should always have a restart sound card option for the user", "links to the local everything", "and links
to the WBSPS", "and to the donations coffee cup".

- Tasks: deploylib/chunks.py writes one JSON line per queued / start / end of a chunk to $XTM_DEPLOY_EVENTS.
- The last lines of the deploy's own output show under the tasks (the build, the uploads, the commits).
- Keys: S restart the sound card (PipeWire, its Pulse layer, WirePlumber, the XTM bridge, the Tap; asks first),
  1-9 / a-z open a link, F show the log of the last failed task, Q quit (asks first while the deploy runs).
- Links: Ctrl+click works too (OSC 8 hyperlinks).
- The result line (DEPLOYED <v> / DEPLOY FAILED …) goes to ~/.cache/xtm-deploy/deploy-last.result.

Usage: tools/deploy-tui.py "<short what>" [--golden-ok "<why>"] [--ignore-ci "<why>"]   (deploy-window.sh runs it)
Needs: python3 (stdlib only), a terminal.
"""
from __future__ import annotations

import json
import os
import select
import shutil
import signal
import subprocess
import sys
import termios
import time
import tty
from pathlib import Path

X = Path(__file__).resolve().parent.parent
W = X.parent
CACHE = Path(os.environ.get('XDG_CACHE_HOME', Path.home() / '.cache')) / 'xtm-deploy'
TAP = 'http://localhost:8467'

LINKS: list[tuple[str, list[tuple[str, str]]]] = [
    ('LOCAL', [
        ('XTM on the Tap', f'{TAP}/'),
        ('The Tap', f'{TAP}/tap'),
        ('CBC R+D', f'{TAP}/#cbc'),
        ('Tap version', f'{TAP}/api/version'),
        ('WBSps.ca (folder)', (W / 'WBSps.ca' / 'index.html').as_uri()),
        ('XTM build (dist)', (X / 'dist' / 'index.html').as_uri()),
    ]),
    ('LIVE', [
        ('xtm.wbsps.ca', 'https://xtm.wbsps.ca/'),
        ('ward-beck.ca', 'https://ward-beck.ca/'),
        ('WBSps.ca', 'https://wbsps.ca/'),
    ]),
    ('COFFEE CUP', [
        ('PayPal', 'https://paypal.me/APKaudio'),
        ('Buy a mug', 'https://like.audio'),
        ('Request a feature', 'https://paypal.me/APKaudio'),
        ('Report a bug', 'https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/new?labels=bug&title='),
        ('Preservation Society', 'https://github.com/WardBeckSystems/preservation-society/issues/new?title='),
    ]),
]
KEYS = '123456789abcdeghijklmnoprtuvwxyz'  # no f, q, s: they are commands

SOUND = [
    'systemctl --user restart pipewire.service pipewire-pulse.service wireplumber.service',
    'sleep 1',
    'systemctl --user restart xtm-audio-bridge.service',
    'systemctl --user restart ward-beck-audio-tap.service',
]

# ANSI
CSI = '\x1b['
B, DIM, R = CSI + '1m', CSI + '2m', CSI + '0m'
GRN, RED, YEL, CYN, ORG = CSI + '32m', CSI + '31m', CSI + '33m', CSI + '36m', CSI + '38;5;208m'
SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'

# The XTM's meter colours (user, 2026-12-19: "VU meters as installation progress bars... look at the XTM colours"):
# the VU face's warm backlight, its black legends and red zone; the POD-22's green, amber and red segments.
def fg(h: str) -> str: return f'{CSI}38;2;{int(h[1:3], 16)};{int(h[3:5], 16)};{int(h[5:7], 16)}m'
def bg(h: str) -> str: return f'{CSI}48;2;{int(h[1:3], 16)};{int(h[3:5], 16)};{int(h[5:7], 16)}m'
FACE, INK, VURED, NEEDLE = '#fff1c2', '#141008', '#c8102e', '#0b0c0d'
SEG_G, SEG_A, SEG_R, SEG_OFF = '#22c55e', '#f59e0b', '#ef4444', '#2a2b2a'
TIMES = Path(os.environ.get('XDG_CACHE_HOME', Path.home() / '.cache')) / 'xtm-deploy' / 'task-times.json'
GUESS = 60.0  # seconds, for a task never seen
# where each VU legend sits along the face (0 … 1), as on the XTM's VU (the scale is not linear)
VU_MARKS = [('-20', 0.0), ('10', 0.2), ('7', 0.33), ('5', 0.45), ('3', 0.6), ('2', 0.68), ('1', 0.76), ('0', 0.84), ('+1', 0.89), ('2', 0.94), ('3', 1.0)]
ZERO = 0.84


def seg_bar(k: float, n: int = 14, blink: bool = False) -> str:
    """A POD-22 style bar of n segments, k = elapsed / usual time: green to 70 %, amber to 90 %, red after; past 100 %
    all lit and the red ones blink."""
    lit = min(n, round(k * n))
    out = []
    for i in range(n):
        c = SEG_G if i < n * 0.7 else SEG_A if i < n * 0.9 else SEG_R
        on = i < lit and not (k > 1 and blink and c == SEG_R)
        out.append(fg(c if on else SEG_OFF) + '▮')
    return ''.join(out) + R


def vu_face(p: float, width: int, label: str) -> list[str]:
    """The deploy's VU: a backlit face, its legends, the red zone past 0 and the needle at p (1 = all the tasks done,
    at 0 VU; past 1 the needle goes into the red)."""
    width = max(40, width)
    pos = min(1.0, ZERO * max(0.0, p))
    x = round(pos * (width - 1))
    zero = round(ZERO * (width - 1))
    legend = [' '] * width
    for t, f in VU_MARKS:
        i = min(width - len(t), round(f * (width - 1)) - (len(t) - 1) // 2)
        for j, ch in enumerate(t):
            legend[max(0, i) + j] = ch
    row1 = ''.join((fg(VURED) if i >= zero else fg(INK)) + B + ch for i, ch in enumerate(legend))
    row2 = ''.join((fg(VURED) if i >= zero else fg(INK)) + ('▀' if i >= zero else '▔') for i in range(width))
    row3 = ''.join(fg(NEEDLE) + B + '┃' if i == x else ' ' for i in range(width))
    lab = f' VU  {label}'
    row4 = fg(INK) + B + lab[:width].ljust(width)
    return [bg(FACE) + ' ' + r + bg(FACE) + ' ' + R for r in (row1, row2, row3, row4)]


def link(text: str, url: str) -> str:
    return f'\x1b]8;;{url}\x1b\\{text}\x1b]8;;\x1b\\'


def mmss(s: float) -> str:
    s = int(s)
    return f'{s // 60}:{s % 60:02d}'


class Screen:
    def __init__(self, args: list[str]):
        CACHE.mkdir(parents=True, exist_ok=True)
        stamp = time.strftime('%H%M%S')
        self.events = CACHE / f'tui-{stamp}.events'
        self.out = CACHE / 'deploy-window.out'
        self.events.write_text('')
        self.t0 = time.time()
        self.tasks: dict[str, dict] = {}
        self.order: list[str] = []
        self.pos = 0
        self.msg = ''
        self.result = ''
        self.ask = ''  # 'sound' | 'quit' while a y/n question is open
        try:
            self.times: dict[str, float] = json.loads(TIMES.read_text())
        except (OSError, ValueError):
            self.times = {}
        (CACHE / 'deploy-last.result').unlink(missing_ok=True)
        self.outf = open(self.out, 'w', encoding='utf-8')
        env = {**os.environ, 'XTM_DEPLOY_EVENTS': str(self.events), 'PYTHONUNBUFFERED': '1'}
        cmd = os.environ.get('XTM_DEPLOY_TUI_CMD')  # a test stand-in for the deploy (shell text), else the deploy
        argv = ['bash', '-c', cmd] if cmd else ['bash', 'tools/deploy-xtm.sh', *args]
        self.proc = subprocess.Popen(argv, cwd=X, stdout=self.outf,
                                     stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=env, start_new_session=True)
        self.what = args[0] if args else ''
        self.flat = [(k, n, u) for k, (n, u) in zip(KEYS, [x for _, g in LINKS for x in g])]

    # ---- state
    def read_events(self):
        with open(self.events, encoding='utf-8') as f:
            f.seek(self.pos)
            for line in f:
                try:
                    e = json.loads(line)
                except ValueError:
                    continue
                n = e['name']
                if n not in self.tasks:
                    self.order.append(n)
                    self.tasks[n] = {'state': 'wait'}
                t = self.tasks[n]
                if e['kind'] == 'start':
                    t.update(state='run', t0=e['t'], log=e.get('log'))
                elif e['kind'] == 'end':
                    t.update(state='ok' if e.get('ok') else 'fail', secs=e.get('seconds', 0), why=e.get('why', ''), log=e.get('log'))
                    if e.get('ok') and e.get('seconds'):  # learn the usual time of each task, for its bar
                        old = self.times.get(n)
                        self.times[n] = round(e['seconds'] if old is None else 0.5 * old + 0.5 * e['seconds'], 1)
                        try:
                            TIMES.write_text(json.dumps(self.times, indent=1, sort_keys=True))
                        except OSError:
                            pass
            self.pos = f.tell()

    def tail(self, n: int) -> list[str]:
        try:
            lines = self.out.read_text(encoding='utf-8', errors='replace').splitlines()
        except OSError:
            return []
        lines = [l for l in lines if l.strip() and not l.lstrip().startswith(('✔', '✘'))]
        return lines[-n:]

    def finish(self):
        if self.result:
            return
        text = self.out.read_text(encoding='utf-8', errors='replace').splitlines()
        hits = [l for l in text if l.startswith('DEPLOYED') or 'DEPLOY FAILED' in l or 'Stopped, nothing uploaded' in l]
        self.result = hits[-1].strip() if hits else f'DEPLOY FAILED (exit {self.proc.returncode})'
        if self.proc.returncode != 0 and self.result.startswith('DEPLOYED'):
            self.result = f'DEPLOY FAILED (exit {self.proc.returncode})'
        (CACHE / 'deploy-last.result').write_text(self.result + '\n')
        try:
            subprocess.Popen(['notify-send', 'XTM DEPLOY', self.result], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError:
            pass

    def progress(self, now: float) -> float:
        """The tasks' share done, by their usual times: 1 when all are done; running ones count their time so far."""
        if not self.order:
            return 0.0
        total = done = 0.0
        for n in self.order:
            t, u = self.tasks[n], self.times.get(n, GUESS)
            total += u
            if t['state'] in ('ok', 'fail'):
                done += u
            elif t['state'] == 'run':
                done += min(u * 1.2, now - t['t0'])
        return done / total if total else 0.0

    # ---- drawing
    def draw(self):
        cols, rows = shutil.get_terminal_size((110, 45))
        now = time.time()
        running = self.proc.poll() is None
        o: list[str] = []
        head = f'{B}XTM DEPLOY{R}  {DIM}{self.what[:cols - 30]}{R}'
        o.append(f'{head}  {mmss(now - self.t0)}')
        if running:
            o.append(f'{YEL}{SPIN[int(now * 8) % len(SPIN)]} running{R}')
        else:
            c = GRN if self.result.startswith('DEPLOYED') else RED
            o.append(f'{c}{B}{self.result}{R}')
        o.append('')
        p = self.progress(now)
        if not running:
            p = 1.0 if self.result.startswith('DEPLOYED') else p
        label = ('BUILD' if not self.order else f'TASKS {round(min(p, 1) * 100)} %' if any(t['state'] in ('wait', 'run') for t in self.tasks.values())
                 else 'UPLOAD AND COMMIT' if running else 'DONE' if self.result.startswith('DEPLOYED') else 'STOPPED')
        o.extend(vu_face(p, min(cols - 4, 72), label))
        o.append('')
        done = sum(1 for t in self.tasks.values() if t['state'] in ('ok', 'fail'))
        o.append(f'{B}TASKS{R} {DIM}{done}/{len(self.tasks)}{R}')
        half = (len(self.order) + 1) // 2
        w = max(30, (cols - 2) // 2)

        def cell(n: str) -> str:
            t = self.tasks[n]
            s = t['state']
            if s == 'ok':
                return f'{GRN}✔{R} {n:<22} {DIM}{t["secs"]:6.1f}s{R}'
            if s == 'fail':
                return f'{RED}✘ {n:<22} {t["secs"]:6.1f}s{R}'
            if s == 'run':
                el = now - t['t0']
                k = el / self.times.get(n, GUESS)
                return f'{YEL}{SPIN[int(now * 8) % len(SPIN)]}{R} {B}{n:<22}{R} {seg_bar(k, 14, int(now * 2) % 2 == 0)} {YEL}{el:4.0f}s{R}'
            return f'{DIM}· {n:<22}   wait{R}'

        def vis(s: str) -> int:  # visible width of a cell
            import re
            return len(re.sub(r'\x1b\[[0-9;]*m', '', s))

        for i in range(half):
            a = cell(self.order[i])
            b = cell(self.order[i + half]) if i + half < len(self.order) else ''
            o.append(' ' + a + ' ' * max(1, w - vis(a)) + b)
        if not self.order:
            o.append(f'{DIM}  (the build and the quick checks come first){R}')
        fails = [n for n in self.order if self.tasks[n]['state'] == 'fail']
        for n in fails[-3:]:
            o.append(f'  {RED}{n}: {self.tasks[n].get("why", "")[: cols - len(n) - 6]}{R}')
        o.append('')
        o.append(f'{B}OUTPUT{R}')
        for l in self.tail(6):
            o.append(f'  {DIM}{l[: cols - 3]}{R}')
        o.append('')
        i = 0
        for title, group in LINKS:
            parts = []
            for name, url in group:
                k = KEYS[i]; i += 1
                parts.append(f'{CYN}{k}{R} {link(name, url)}')
            o.append(f'{B}{ORG if title == "COFFEE CUP" else ""}{title:<11}{R}' + '  '.join(parts))
        o.append('')
        if self.ask == 'sound':
            o.append(f'{YEL}{B}Restart the sound card?{R} PipeWire, Pulse, WirePlumber, the XTM bridge, the Tap: the sound stops for a moment.  {B}y{R}/n')
        elif self.ask == 'quit':
            o.append(f'{RED}{B}Stop the deploy?{R} Nothing uploads unless it got that far.  {B}y{R}/n')
        else:
            o.append(f'{B}S{R} restart sound card   {B}F{R} log of the failed task   {B}Q{R} {"stop" if running else "close"}   {DIM}keys or Ctrl+click open a link{R}')
        if self.msg:
            o.append(f'{DIM}{self.msg[: cols - 1]}{R}')
        o = o[:rows - 1]
        sys.stdout.write(CSI + 'H' + ''.join(l + CSI + 'K\n' for l in o) + CSI + 'J')
        sys.stdout.flush()

    # ---- keys
    def open_url(self, url: str, name: str):
        subprocess.Popen(['xdg-open', url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        self.msg = f'opened {name}: {url}'

    def restart_sound(self):
        self.msg = 'restarting the sound card…'
        self.draw()
        bad = []
        for c in SOUND:
            r = subprocess.run(c, shell=True, capture_output=True, text=True)
            if r.returncode != 0:
                bad.append(f'{c.split()[-1]}: {(r.stderr or r.stdout).strip()[:80]}')
        self.msg = 'sound card restarted (PipeWire, Pulse, WirePlumber, bridge, Tap)' if not bad else 'restart: ' + '; '.join(bad)

    def show_fail(self, saved):
        fails = [n for n in self.order if self.tasks[n]['state'] == 'fail' and self.tasks[n].get('log')]
        if not fails:
            self.msg = 'no failed task'
            return
        termios.tcsetattr(sys.stdin, termios.TCSADRAIN, saved)
        sys.stdout.write(CSI + '?25h' + CSI + '?1049l'); sys.stdout.flush()
        subprocess.run(['less', '-R', '+G', self.tasks[fails[-1]]['log']])
        sys.stdout.write(CSI + '?1049h' + CSI + '?25l'); sys.stdout.flush()
        tty.setcbreak(sys.stdin)

    def key(self, ch: str, saved) -> bool:
        """False: close."""
        lo = ch.lower()
        if self.ask:
            a, self.ask = self.ask, ''
            if lo == 'y':
                if a == 'sound':
                    self.restart_sound()
                elif a == 'quit':
                    try:
                        os.killpg(self.proc.pid, signal.SIGTERM)
                    except ProcessLookupError:
                        pass
                    self.msg = 'stopping the deploy…'
            return True
        if lo == 's':
            self.ask = 'sound'
        elif lo == 'f':
            self.show_fail(saved)
        elif lo == 'q':
            if self.proc.poll() is None:
                self.ask = 'quit'
            else:
                return False
        else:
            for k, n, u in self.flat:
                if lo == k:
                    self.open_url(u, n)
        return True

    def run(self):
        saved = termios.tcgetattr(sys.stdin)
        sys.stdout.write(CSI + '?1049h' + CSI + '?25l' + CSI + '2J')
        tty.setcbreak(sys.stdin)
        try:
            while True:
                self.read_events()
                if self.proc.poll() is not None:
                    self.finish()
                self.draw()
                r, _, _ = select.select([sys.stdin], [], [], 0.25)
                if r and not self.key(sys.stdin.read(1), saved):
                    break
        finally:
            termios.tcsetattr(sys.stdin, termios.TCSADRAIN, saved)
            sys.stdout.write(CSI + '?25h' + CSI + '?1049l')
            sys.stdout.flush()
        print(self.result or 'closed while the deploy ran')


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] in ('-h', '--help'):
        print(__doc__); sys.exit(0)
    Screen(sys.argv[1:]).run()
