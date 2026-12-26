#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The deploy's task screen: runs tools/deploy-xtm.sh and shows each task waiting, running, passed or failed, live.

Why: user, 2026-12-19: "can we make a tui of deployment tasks in that?" (the deploy window, tools/deploy-window.sh),
"the deploy should always have a restart sound card option for the user", "links to the local everything", "and links
to the WBSPS", "and to the donations coffee cup".

- Tasks: deploylib/chunks.py writes one JSON (JavaScript Object Notation) line per queued / start / end of a chunk to $XTM_DEPLOY_EVENTS.
- The last lines of the deploy's own output show under the tasks (the build, the uploads, the commits).
- A long task's own items (user, 2026-12-20: "cards takes the longest, i know its a billion things.... show them all in
  the tui", "and no-input"): a check that prints progress lines into its chunk log gets a block of its own under the
  tasks, every item named, waiting dim, open yellow, passed green, failed red, and its bar counts the items, not the time:
      · todo ITEM ITEM …     the items, first (one word each)
      · open ITEM            an item starts
      · step ITEM TEXT       the step an item is on
      · done N/TOTAL ITEM ok|fail …   an item ends
  tools/check-module-cards.mjs (the views) prints them.
- Keys: S restart the sound card (PipeWire, its Pulse layer, WirePlumber, the XTM (Ward-Beck XTM console) bridge, the Tap; asks
  first), Control+click opens a link (no key does: a stray key must open nothing, least of all paypal.me), F show the log of the last failed task, Q quit (asks first while the deploy runs).
- Links: Control+click works too (terminal operating system command 8 hyperlinks).
- The result line (DEPLOYED <version> / DEPLOY FAILED …) goes to ~/.cache/xtm-deploy/deploy-last.result.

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

XTM_FOLDER = Path(__file__).resolve().parent.parent
WORKSPACE_FOLDER = XTM_FOLDER.parent
CACHE = Path(os.environ.get('XDG_CACHE_HOME', Path.home() / '.cache')) / 'xtm-deploy'
TAP = 'http://localhost:8467'

LINKS: list[tuple[str, list[tuple[str, str]]]] = [
    ('LOCAL', [
        ('XTM on the Tap', f'{TAP}/'),
        ('The Tap', f'{TAP}/tap'),
        ('CBC R+D', f'{TAP}/#cbc'),
        ('Tap version', f'{TAP}/api/version'),
        ('WBSps.ca (folder)', (WORKSPACE_FOLDER / 'WBSps.ca' / 'index.html').as_uri()),
        ('XTM build (dist)', (XTM_FOLDER / 'dist' / 'index.html').as_uri()),
    ]),
    ('LIVE', [
        ('xtm.wbsps.ca', 'https://xtm.wbsps.ca/'),
        ('ward-beck.ca', 'https://ward-beck.ca/'),
        ('WBSps.ca', 'https://wbsps.ca/'),
    ]),
    ('COFFEE CUP', [
        ('Buy a mug', 'https://like.audio'),
        ('Report a bug', 'https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/new?labels=bug&title='),
        ('Preservation Society', 'https://github.com/WardBeckSystems/preservation-society/issues/new?title='),
    ]),
]

SOUND = [
    'systemctl --user restart pipewire.service pipewire-pulse.service wireplumber.service',
    'sleep 1',
    'systemctl --user restart xtm-audio-bridge.service',
    'systemctl --user restart ward-beck-audio-tap.service',
]

# ANSI (American National Standards Institute) terminal escape sequences
CONTROL_SEQUENCE = '\x1b['
BOLD, DIM, RESET = CONTROL_SEQUENCE + '1m', CONTROL_SEQUENCE + '2m', CONTROL_SEQUENCE + '0m'
GREEN, RED, YELLOW, CYAN, ORANGE = CONTROL_SEQUENCE + '32m', CONTROL_SEQUENCE + '31m', CONTROL_SEQUENCE + '33m', CONTROL_SEQUENCE + '36m', CONTROL_SEQUENCE + '38;5;208m'
SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'

# The XTM's meter colours (user, 2026-12-19: "VU meters as installation progress bars... look at the XTM colours"):
# the VU face's warm backlight, its black legends and red zone; the POD-22's green, amber and red segments.
def foreground(hexadecimal_colour: str) -> str: return f'{CONTROL_SEQUENCE}38;2;{int(hexadecimal_colour[1:3], 16)};{int(hexadecimal_colour[3:5], 16)};{int(hexadecimal_colour[5:7], 16)}m'
def background(hexadecimal_colour: str) -> str: return f'{CONTROL_SEQUENCE}48;2;{int(hexadecimal_colour[1:3], 16)};{int(hexadecimal_colour[3:5], 16)};{int(hexadecimal_colour[5:7], 16)}m'
FACE, INK, VURED, NEEDLE = '#fff1c2', '#141008', '#c8102e', '#0b0c0d'
SEGMENT_GREEN, SEGMENT_AMBER, SEGMENT_RED, SEGMENT_OFF = '#22c55e', '#f59e0b', '#ef4444', '#2a2b2a'
TIMES = Path(os.environ.get('XDG_CACHE_HOME', Path.home() / '.cache')) / 'xtm-deploy' / 'task-times.json'
GUESS = 60.0  # seconds, for a task never seen
# where each VU legend sits along the face (0 … 1), as on the XTM's VU (the scale is not linear)
VU_MARKS = [('-20', 0.0), ('10', 0.2), ('7', 0.33), ('5', 0.45), ('3', 0.6), ('2', 0.68), ('1', 0.76), ('0', 0.84), ('+1', 0.89), ('2', 0.94), ('3', 1.0)]
ZERO = 0.84


def segment_bar(usual_time_fraction: float, segment_count: int = 14, blink: bool = False) -> str:
    """A POD-22 style bar of n segments, k = elapsed / usual time: green to 70 %, amber to 90 %, red after; past 100 %
    all lit and the red ones blink."""
    lit = min(segment_count, round(usual_time_fraction * segment_count))
    out = []
    for segment_index in range(segment_count):
        colour = SEGMENT_GREEN if segment_index < segment_count * 0.7 else SEGMENT_AMBER if segment_index < segment_count * 0.9 else SEGMENT_RED
        on = segment_index < lit and not (usual_time_fraction > 1 and blink and colour == SEGMENT_RED)
        out.append(foreground(colour if on else SEGMENT_OFF) + '▮')
    return ''.join(out) + RESET


def vu_face(needle_position: float, width: int, label: str) -> list[str]:
    """The deploy's VU (Volume Unit) meter: a backlit face, its legends, the red zone past 0 and the needle at p (1 = all the tasks done,
    at 0 VU; past 1 the needle goes into the red)."""
    width = max(40, width)
    needle_fraction = min(1.0, ZERO * max(0.0, needle_position))
    needle_column = round(needle_fraction * (width - 1))
    zero = round(ZERO * (width - 1))
    legend = [' '] * width
    for legend_text, legend_fraction in VU_MARKS:
        column = min(width - len(legend_text), round(legend_fraction * (width - 1)) - (len(legend_text) - 1) // 2)
        for character_offset, character in enumerate(legend_text):
            legend[max(0, column) + character_offset] = character
    row1 = ''.join((foreground(VURED) if column >= zero else foreground(INK)) + BOLD + character for column, character in enumerate(legend))
    row2 = ''.join((foreground(VURED) if column >= zero else foreground(INK)) + ('▀' if column >= zero else '▔') for column in range(width))
    row3 = ''.join(foreground(NEEDLE) + BOLD + '┃' if column == needle_column else ' ' for column in range(width))
    label_text = f' VU  {label}'
    row4 = foreground(INK) + BOLD + label_text[:width].ljust(width)
    return [background(FACE) + ' ' + row + background(FACE) + ' ' + RESET for row in (row1, row2, row3, row4)]


def link(text: str, url: str) -> str:
    return f'\x1b]8;;{url}\x1b\\{text}\x1b]8;;\x1b\\'


def minutes_seconds(seconds: float) -> str:
    seconds = int(seconds)
    return f'{seconds // 60}:{seconds % 60:02d}'


class Screen:
    def __init__(self, deploy_arguments: list[str]):
        CACHE.mkdir(parents=True, exist_ok=True)
        stamp = time.strftime('%H%M%S')
        self.events = CACHE / f'tui-{stamp}.events'
        self.out = CACHE / 'deploy-window.out'
        self.events.write_text('')
        self.started_at = time.time()
        self.tasks: dict[str, dict] = {}
        self.order: list[str] = []
        self.events_offset = 0
        self.message = ''
        self.result = ''
        self.ask = ''  # 'sound' | 'quit' while a y/n question is open
        # each task's items from its chunk log: {order, state, step, done, total, offset, log}
        self.task_items: dict[str, dict] = {}
        try:
            self.times: dict[str, float] = json.loads(TIMES.read_text())
        except (OSError, ValueError):
            self.times = {}
        (CACHE / 'deploy-last.result').unlink(missing_ok=True)
        self.out_file = open(self.out, 'w', encoding='utf-8')
        environment = {**os.environ, 'XTM_DEPLOY_EVENTS': str(self.events), 'PYTHONUNBUFFERED': '1'}
        test_command = os.environ.get('XTM_DEPLOY_TUI_CMD')  # a test stand-in for the deploy (shell text), else the deploy
        command_line = ['bash', '-c', test_command] if test_command else ['bash', 'tools/deploy-xtm.sh', *deploy_arguments]
        self.process = subprocess.Popen(command_line, cwd=XTM_FOLDER, stdout=self.out_file,
                                     stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=environment, start_new_session=True)
        self.what = deploy_arguments[0] if deploy_arguments else ''

    # ---- state
    def read_events(self):
        with open(self.events, encoding='utf-8') as events_file:
            events_file.seek(self.events_offset)
            for line in events_file:
                try:
                    event = json.loads(line)
                except ValueError:
                    continue
                task_name = event['name']
                if task_name not in self.tasks:
                    self.order.append(task_name)
                    self.tasks[task_name] = {'state': 'wait'}
                task = self.tasks[task_name]
                if event['kind'] == 'start':
                    task.update(state='run', started_at=event['t'], log=event.get('log'))
                elif event['kind'] == 'end':
                    task.update(state='ok' if event.get('ok') else 'fail', seconds=event.get('seconds', 0), why=event.get('why', ''), log=event.get('log'), note=event.get('note', ''))
                    if event.get('ok') and event.get('seconds'):  # learn the usual time of each task, for its bar
                        old = self.times.get(task_name)
                        self.times[task_name] = round(event['seconds'] if old is None else 0.5 * old + 0.5 * event['seconds'], 1)
                        try:
                            TIMES.write_text(json.dumps(self.times, indent=1, sort_keys=True))
                        except OSError:
                            pass
            self.events_offset = events_file.tell()
        self.read_items()

    def read_items(self):
        """Reads the new progress lines of each task's chunk log (the format: the module docstring)."""
        for task_name, task in self.tasks.items():
            log_path = task.get('log')
            if not log_path or task['state'] == 'wait':
                continue
            items = self.task_items.setdefault(task_name, {'order': [], 'state': {}, 'step': {}, 'done': 0, 'total': 0, 'offset': 0, 'log': log_path})
            if items['log'] != log_path:  # (a task run again writes a new log)
                items.update(order=[], state={}, step={}, done=0, total=0, offset=0, log=log_path)
            if items.get('closed'):
                continue
            try:
                with open(log_path, 'rb') as log_file:
                    log_file.seek(items['offset'])
                    chunk = log_file.read()
            except OSError:
                continue
            complete = chunk.rfind(b'\n') + 1  # only whole lines; the rest is read next time
            items['offset'] += complete
            if task['state'] in ('ok', 'fail') and complete == len(chunk):
                items['closed'] = True  # the task has ended and its log is read to the end
            for line in chunk[:complete].decode('utf-8', errors='replace').splitlines():
                if not line.startswith('· '):
                    continue
                words = line[2:].split(' ')
                kind, rest = words[0], words[1:]
                if kind == 'todo':
                    items['order'] = [word for word in rest if word]
                    items['state'] = {item: 'wait' for item in items['order']}
                    items['total'] = len(items['order'])
                elif kind == 'open' and rest:
                    items['state'][rest[0]] = 'run'
                    if rest[0] not in items['order']:
                        items['order'].append(rest[0])
                elif kind == 'step' and rest:
                    items['step'][rest[0]] = ' '.join(rest[1:])
                elif kind == 'done' and len(rest) >= 3:
                    count, item, outcome = rest[0], rest[1], rest[2]
                    items['state'][item] = 'ok' if outcome == 'ok' else 'fail'
                    items['step'].pop(item, None)
                    if item not in items['order']:
                        items['order'].append(item)
                    finished, _, total = count.partition('/')
                    if finished.isdigit() and total.isdigit():
                        items['done'], items['total'] = int(finished), int(total)

    def tail(self, line_count: int) -> list[str]:
        try:
            lines = self.out.read_text(encoding='utf-8', errors='replace').splitlines()
        except OSError:
            return []
        lines = [line for line in lines if line.strip() and not line.lstrip().startswith(('✔', '✘'))]
        return lines[-line_count:]

    def finish(self):
        if self.result:
            return
        text = self.out.read_text(encoding='utf-8', errors='replace').splitlines()
        hits = [line for line in text if line.startswith('DEPLOYED') or 'DEPLOY FAILED' in line or 'Stopped, nothing uploaded' in line]
        self.result = hits[-1].strip() if hits else f'DEPLOY FAILED (exit {self.process.returncode})'
        if self.process.returncode != 0 and self.result.startswith('DEPLOYED'):
            self.result = f'DEPLOY FAILED (exit {self.process.returncode})'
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
        for task_name in self.order:
            task, usual_seconds = self.tasks[task_name], self.times.get(task_name, GUESS)
            total += usual_seconds
            if task['state'] in ('ok', 'fail'):
                done += usual_seconds
            elif task['state'] == 'run':
                done += min(usual_seconds * 1.2, now - task['started_at'])
        return done / total if total else 0.0

    # ---- drawing
    def draw(self):
        columns, rows = shutil.get_terminal_size((110, 45))
        now = time.time()
        running = self.process.poll() is None
        screen_lines: list[str] = []
        head = f'{BOLD}XTM DEPLOY{RESET}  {DIM}{self.what[:columns - 30]}{RESET}'
        screen_lines.append(f'{head}  {minutes_seconds(now - self.started_at)}')
        if running:
            screen_lines.append(f'{YELLOW}{SPIN[int(now * 8) % len(SPIN)]} running{RESET}')
        else:
            result_colour = GREEN if self.result.startswith('DEPLOYED') else RED
            screen_lines.append(f'{result_colour}{BOLD}{self.result}{RESET}')
        screen_lines.append('')
        progress_share = self.progress(now)
        if not running:
            progress_share = 1.0 if self.result.startswith('DEPLOYED') else progress_share
        label = ('BUILD' if not self.order else f'TASKS {round(min(progress_share, 1) * 100)} %' if any(task['state'] in ('wait', 'run') for task in self.tasks.values())
                 else 'UPLOAD AND COMMIT' if running else 'DONE' if self.result.startswith('DEPLOYED') else 'STOPPED')
        screen_lines.extend(vu_face(progress_share, min(columns - 4, 72), label))
        screen_lines.append('')
        done = sum(1 for task in self.tasks.values() if task['state'] in ('ok', 'fail'))
        screen_lines.append(f'{BOLD}TASKS{RESET} {DIM}{done}/{len(self.tasks)}{RESET}')
        half = (len(self.order) + 1) // 2
        cell_width = max(30, (columns - 2) // 2)

        def cell(task_name: str) -> str:
            task = self.tasks[task_name]
            state = task['state']
            if state == 'ok':
                return f'{GREEN}✔{RESET} {task_name:<22} {DIM}{task["seconds"]:6.1f}s{RESET}'
            if state == 'fail':
                return f'{RED}✘ {task_name:<22} {task["seconds"]:6.1f}s{RESET}'
            if state == 'run':
                elapsed = now - task['started_at']
                items = self.task_items.get(task_name)
                if items and items['total']:  # its items counted: the bar is the share of them done
                    count = f'{items["done"]}/{items["total"]}'
                    return f'{YELLOW}{SPIN[int(now * 8) % len(SPIN)]}{RESET} {BOLD}{task_name:<22}{RESET} {segment_bar(items["done"] / items["total"], 14)} {YELLOW}{elapsed:4.0f}s{RESET} {DIM}{count}{RESET}'
                # (a task once timed under 0.05 seconds is stored as 0.0: at least a second, never a division by zero)
                usual_fraction = elapsed / max(self.times.get(task_name, GUESS), 1.0)
                return f'{YELLOW}{SPIN[int(now * 8) % len(SPIN)]}{RESET} {BOLD}{task_name:<22}{RESET} {segment_bar(usual_fraction, 14, int(now * 2) % 2 == 0)} {YELLOW}{elapsed:4.0f}s{RESET}'
            return f'{DIM}· {task_name:<22}   wait{RESET}'

        def visible_width(text: str) -> int:  # visible width of a cell
            import re
            return len(re.sub(r'\x1b\[[0-9;]*m', '', text))

        for row_index in range(half):
            left_cell = cell(self.order[row_index])
            right_cell = cell(self.order[row_index + half]) if row_index + half < len(self.order) else ''
            screen_lines.append(' ' + left_cell + ' ' * max(1, cell_width - visible_width(left_cell)) + right_cell)
        if not self.order:
            screen_lines.append(f'{DIM}  (the build and the quick checks come first){RESET}')
        # the stored test results (tools/proofs.mjs): what the finished tasks reused and what they ran
        import re as expressions
        counted = [[int(number) for number in expressions.findall(r'\d+', task['note'])] for task in self.tasks.values() if task.get('note')]
        if counted:
            reused, ran, not_passed = (sum(column) for column in zip(*counted))
            screen_lines.append(f'  {GREEN}TEST PROOFS{RESET}  reused {BOLD}{reused}{RESET}  run {BOLD}{ran}{RESET}  failed {RED if not_passed else DIM}{not_passed}{RESET}')
        screen_lines.extend(self.item_blocks(now, columns))
        fails = [task_name for task_name in self.order if self.tasks[task_name]['state'] == 'fail']
        for task_name in fails[-3:]:
            screen_lines.append(f'  {RED}{task_name}: {self.tasks[task_name].get("why", "")[: columns - len(task_name) - 6]}{RESET}')
        screen_lines.append('')
        screen_lines.append(f'{BOLD}OUTPUT{RESET}')
        for output_line in self.tail(6):
            screen_lines.append(f'  {DIM}{output_line[: columns - 3]}{RESET}')
        screen_lines.append('')
        for title, group in LINKS:
            parts = [link(name, url) for name, url in group]
            screen_lines.append(f'{BOLD}{ORANGE if title == "COFFEE CUP" else ""}{title:<11}{RESET}' + '  '.join(parts))
        screen_lines.append('')
        if self.ask == 'sound':
            screen_lines.append(f'{YELLOW}{BOLD}Restart the sound card?{RESET} PipeWire, Pulse, WirePlumber, the XTM bridge, the Tap: the sound stops for a moment.  {BOLD}y{RESET}/n')
        elif self.ask == 'quit':
            screen_lines.append(f'{RED}{BOLD}Stop the deploy?{RESET} Nothing uploads unless it got that far.  {BOLD}y{RESET}/n')
        else:
            screen_lines.append(f'{BOLD}S{RESET} restart sound card   {BOLD}F{RESET} log of the failed task   {BOLD}Q{RESET} {"stop" if running else "close"}   {DIM}Ctrl+click opens a link{RESET}')
        if self.message:
            screen_lines.append(f'{DIM}{self.message[: columns - 1]}{RESET}')
        screen_lines = screen_lines[:rows - 1]
        sys.stdout.write(CONTROL_SEQUENCE + 'H' + ''.join(output_line + CONTROL_SEQUENCE + 'K\n' for output_line in screen_lines) + CONTROL_SEQUENCE + 'J')
        sys.stdout.flush()

    def item_blocks(self, now: float, columns: int) -> list[str]:
        """Each running task's items: its name and count, the step of each open item, then every item by name."""
        colours = {'wait': DIM, 'run': YELLOW + BOLD, 'ok': GREEN, 'fail': RED + BOLD}
        out: list[str] = []
        for task_name in self.order:
            items = self.task_items.get(task_name)
            if self.tasks[task_name]['state'] != 'run' or not items or not items['order']:
                continue
            failed = sum(1 for state in items['state'].values() if state == 'fail')
            out.append('')
            out.append(f'{BOLD}{task_name.upper()}{RESET} {DIM}{items["done"]}/{items["total"] or len(items["order"])}{RESET}' + (f'  {RED}{failed} failed{RESET}' if failed else ''))
            for item, step_text in list(items['step'].items())[:4]:
                if items['state'].get(item) == 'run':
                    out.append(f'  {YELLOW}{SPIN[int(now * 8) % len(SPIN)]} {item}{RESET}  {DIM}{step_text[: columns - len(item) - 8]}{RESET}')
            # every item, in rows as wide as the window, at most twelve rows (then how many more)
            width = max(len(item) for item in items['order']) + 2
            per_row = max(1, (columns - 2) // width)
            rows = [items['order'][start:start + per_row] for start in range(0, len(items['order']), per_row)]
            for row in rows[:12]:
                out.append('  ' + ''.join(colours[items['state'].get(item, 'wait')] + item.ljust(width) + RESET for item in row))
            if len(rows) > 12:
                out.append(f'  {DIM}… {sum(len(row) for row in rows[12:])} more{RESET}')
        return out

    # ---- keys
    def restart_sound(self):
        self.message = 'restarting the sound card…'
        self.draw()
        bad = []
        for command in SOUND:
            completed = subprocess.run(command, shell=True, capture_output=True, text=True)
            if completed.returncode != 0:
                bad.append(f'{command.split()[-1]}: {(completed.stderr or completed.stdout).strip()[:80]}')
        self.message = 'sound card restarted (PipeWire, Pulse, WirePlumber, bridge, Tap)' if not bad else 'restart: ' + '; '.join(bad)

    def show_fail(self, saved):
        fails = [task_name for task_name in self.order if self.tasks[task_name]['state'] == 'fail' and self.tasks[task_name].get('log')]
        if not fails:
            self.message = 'no failed task'
            return
        termios.tcsetattr(sys.stdin, termios.TCSADRAIN, saved)
        sys.stdout.write(CONTROL_SEQUENCE + '?25h' + CONTROL_SEQUENCE + '?1049l'); sys.stdout.flush()
        subprocess.run(['less', '-R', '+G', self.tasks[fails[-1]]['log']])
        sys.stdout.write(CONTROL_SEQUENCE + '?1049h' + CONTROL_SEQUENCE + '?25l'); sys.stdout.flush()
        tty.setcbreak(sys.stdin)

    def key(self, character: str, saved) -> bool:
        """False: close."""
        lowered = character.lower()
        if self.ask:
            question, self.ask = self.ask, ''
            if lowered == 'y':
                if question == 'sound':
                    self.restart_sound()
                elif question == 'quit':
                    try:
                        os.killpg(self.process.pid, signal.SIGTERM)
                    except ProcessLookupError:
                        pass
                    self.message = 'stopping the deploy…'
            return True
        if lowered == 's':
            self.ask = 'sound'
        elif lowered == 'f':
            self.show_fail(saved)
        elif lowered == 'q':
            if self.process.poll() is None:
                self.ask = 'quit'
            else:
                return False
        # no key opens a link (user, 2026-12-19: a stray key opened paypal.me: "should never ever open the pay pal me
        # link"): a link opens only with Control+click on it
        return True

    def run(self):
        saved = termios.tcgetattr(sys.stdin)
        sys.stdout.write(CONTROL_SEQUENCE + '?1049h' + CONTROL_SEQUENCE + '?25l' + CONTROL_SEQUENCE + '2J')
        tty.setcbreak(sys.stdin)
        try:
            while True:
                self.read_events()
                if self.process.poll() is not None:
                    self.finish()
                self.draw()
                ready, _, _ = select.select([sys.stdin], [], [], 0.25)
                if ready and not self.key(sys.stdin.read(1), saved):
                    break
        finally:
            termios.tcsetattr(sys.stdin, termios.TCSADRAIN, saved)
            sys.stdout.write(CONTROL_SEQUENCE + '?25h' + CONTROL_SEQUENCE + '?1049l')
            sys.stdout.flush()
        print(self.result or 'closed while the deploy ran')


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] in ('-h', '--help'):
        print(__doc__); sys.exit(0)
    Screen(sys.argv[1:]).run()
