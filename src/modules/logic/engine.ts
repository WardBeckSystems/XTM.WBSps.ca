/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * LOGIC's engine (docs/LOGIC.md §4, §8): runs the programs' blocks, as saved (Blockly's JSON), without Blockly.
 *
 * Each program is OFF, SIMULATE or ARMED.
 *   SIMULATE  every event fires and every block runs against the live values, but nothing is written: each write is
 *             logged as "would …" and its block glows on the canvas.
 *   ARMED     the writes are real: my tallies go out as IS-07 sources on the TAP's node (POST /api/is07, under
 *             logic/<program>/<name>), POSTs go to the TAP's API, IS-12 sets go through the TAP's controller, MIDI
 *             goes out.
 * PANIC sets every program OFF.
 *
 * Events: a tick every 100 ms while any program is on (and only then: lazy) reads the tallies' changes and the WILD
 * IS-07 senders, fires `when tally` / `every` / `when IS-07`; IS-12 properties are read once a second for the devices a
 * running program asks about; MIDI arrives as it comes.
 *
 * Limits: 1,000 blocks per run of a script (a loop that never ends is stopped and logged), a script still running
 * (waiting) is not started again, `repeat` at most 10,000. In this first build the engine runs in the page: a closed
 * page runs nothing (the TAP-side engine, apps/logic, is the next step: docs/LOGIC.md §11).
 */

import { DAEMON, inventory, matchPaths, midiAccess, readIs12Device, readTallies, truth } from './inventory';

export type Mode = 'off' | 'simulate' | 'armed';
export interface Program { id: string; name: string; mode: Mode; ws: any }
export interface LogLine { t: number; program: string; text: string; kind: 'fire' | 'write' | 'would' | 'show' | 'stop' | 'error' }

type Blk = { type: string; id: string; fields?: Record<string, any>; inputs?: Record<string, { block?: Blk; shadow?: Blk }>; next?: { block?: Blk }; extraState?: any };

const KEY = 'xtm.logic.programs';
const STEP_LIMIT = 1000;
const TICK_MS = 100;

export const programs: Program[] = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } })();
/** Programs come back OFF after a reload: nothing writes until someone says so. */
for (const p of programs) if (p.mode === 'armed') p.mode = 'off';
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(programs)); } catch { /* private window */ } };

export const log: LogLine[] = [];
const LOG_MAX = 200;
const logListeners = new Set<(l: LogLine) => void>();
const fireListeners = new Set<(programId: string, blockId: string) => void>();
export const onLog = (f: (l: LogLine) => void) => { logListeners.add(f); return () => logListeners.delete(f); };
export const onFire = (f: (programId: string, blockId: string) => void) => { fireListeners.add(f); return () => fireListeners.delete(f); };
function say(p: Program, text: string, kind: LogLine['kind']): void {
  const l = { t: Date.now(), program: p.name, text, kind };
  log.unshift(l);
  if (log.length > LOG_MAX) log.length = LOG_MAX;
  logListeners.forEach((f) => f(l));
}

/** Each program's own tallies (name → value), and the memory of its edge / held blocks. */
const mine = new Map<string, Map<string, unknown>>();
const edgeMem = new Map<string, boolean>();
const heldSince = new Map<string, number>();
const running = new Set<string>();
const lastEvery = new Map<string, number>();
/** the tallies' truth as last seen, to find what turned on or off */
let seenTruth = new Map<string, boolean>();
let seenWild = new Map<string, string>();
const seenIs12 = new Map<string, string>();
/** bumped when a program's mode changes: a waiting script of the old run stops */
const epoch = new Map<string, number>();

export const myTallies = (p: Program) => mine.get(p.id) ?? mine.set(p.id, new Map()).get(p.id)!;
const slug = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/\//g, '-') || 'program';

function topBlocks(p: Program): Blk[] { return p.ws?.blocks?.blocks ?? []; }

// ── values ──
interface Ctx { p: Program; steps: number; midi: number; epoch: number }
function input(b: Blk, name: string): Blk | undefined { const i = b.inputs?.[name]; return i?.block ?? i?.shadow; }
function val(ctx: Ctx, b: Blk | undefined): any {
  if (!b) return undefined;
  if (++ctx.steps > STEP_LIMIT) throw new Error('more than 1,000 blocks in one go: a loop that never ends?');
  const f = b.fields ?? {};
  switch (b.type) {
    case 'logic_boolean': return f.BOOL === 'TRUE';
    case 'logic_negate': return !truth(val(ctx, input(b, 'BOOL')));
    case 'logic_operation': { const a = truth(val(ctx, input(b, 'A'))); return f.OP === 'AND' ? a && truth(val(ctx, input(b, 'B'))) : a || truth(val(ctx, input(b, 'B'))); }
    case 'wbs_xor': return truth(val(ctx, input(b, 'A'))) !== truth(val(ctx, input(b, 'B')));
    case 'logic_compare': {
      const a = val(ctx, input(b, 'A')), c = val(ctx, input(b, 'B'));
      return ({ EQ: a == c, NEQ: a != c, LT: a < c, LTE: a <= c, GT: a > c, GTE: a >= c } as Record<string, boolean>)[f.OP] ?? false;
    }
    case 'math_number': return Number(f.NUM);
    case 'text': return String(f.TEXT ?? '');
    case 'math_arithmetic': {
      const a = Number(val(ctx, input(b, 'A'))), c = Number(val(ctx, input(b, 'B')));
      return ({ ADD: a + c, MINUS: a - c, MULTIPLY: a * c, DIVIDE: c ? a / c : 0, POWER: a ** c } as Record<string, number>)[f.OP] ?? 0;
    }
    case 'wbs_tally': return truth(inventory.tallies.get(String(f.PATH))?.value);
    case 'wbs_any_of': {
      const paths = matchPaths(String(f.PATH));
      const on = paths.map((x) => truth(inventory.tallies.get(x)?.value));
      return f.HOW === 'all' ? on.length > 0 && on.every(Boolean) : on.some(Boolean);
    }
    case 'wbs_edge': {
      const now = truth(val(ctx, input(b, 'A')));
      const was = edgeMem.get(b.id) ?? now;
      edgeMem.set(b.id, now);
      return f.EDGE === 'off' ? was && !now : !was && now;
    }
    case 'wbs_held': {
      const now = truth(val(ctx, input(b, 'A')));
      if (!now) { heldSince.delete(b.id); return false; }
      const since = heldSince.get(b.id) ?? heldSince.set(b.id, Date.now()).get(b.id)!;
      return Date.now() - since >= Number(f.MS);
    }
    case 'wbs_my_tally': return truth(myTallies(ctx.p).get(String(f.NAME)));
    case 'wbs_midi_value': return ctx.midi;
    case 'wbs_scale': {
      const x = Number(val(ctx, input(b, 'X'))), a = Number(f.A), c = Number(f.B), lo = Number(f.C), hi = Number(f.D);
      const u = c === a ? 0 : Math.min(1, Math.max(0, (x - a) / (c - a)));
      return lo + u * (hi - lo);
    }
    case 'wbs_is12_value': {
      const o = inventory.is12Objects.get(String(f.HREF))?.find((x) => x.oid === Number(f.OID));
      wantIs12.add(String(f.HREF));
      return o?.props.find((x) => x.name === f.PROP)?.value;
    }
    case 'wbs_is07_value': return inventory.wild.find((w) => w.id === f.SOURCE)?.value;
    default: return undefined;
  }
}

// ── statements ──
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const alive = (ctx: Ctx) => ctx.p.mode !== 'off' && epoch.get(ctx.p.id) === ctx.epoch;

async function write(ctx: Ctx, what: string, act: () => Promise<unknown>): Promise<void> {
  if (ctx.p.mode !== 'armed') { say(ctx.p, `would ${what}`, 'would'); return; }
  try { await act(); say(ctx.p, what, 'write'); } catch (e) { say(ctx.p, `${what}: FAILED (${(e as Error).message})`, 'error'); }
}
async function postJson(path: string, body: unknown): Promise<unknown> {
  const r = await fetch(`${DAEMON}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${r.status} ${await r.text().catch(() => '')}`.trim());
  return r.json().catch(() => null);
}

/** A tally of the program's own: kept, and (ARMED) published as an IS-07 source. */
async function setMine(ctx: Ctx, name: string, v: unknown): Promise<void> {
  const t = myTallies(ctx.p);
  if (t.get(name) === v) return;
  t.set(name, v);
  const path = `logic/${slug(ctx.p.name)}/${slug(name)}`;
  await write(ctx, `set ${path} = ${JSON.stringify(v)}`, () => postJson('/api/is07', { lamps: { [path]: { label: `LOGIC ${ctx.p.name} · ${name}`, group: 'LOGIC', value: v } } }));
}

async function midiSend(kind: string, num: number, v: number, ch: number, port: string): Promise<void> {
  const m = await midiAccess();
  if (!m) throw new Error('no MIDI');
  const outs = [...m.outputs.values()].filter((o) => port === '*' || o.name === port);
  if (!outs.length) throw new Error(`no MIDI output ${port}`);
  const value = Math.max(0, Math.min(127, Math.round(v)));
  const status = (kind === 'note' ? (value ? 0x90 : 0x80) : 0xb0) | ((ch - 1) & 15);
  for (const o of outs) o.send([status, num & 127, value]);
}

async function run(ctx: Ctx, b: Blk | undefined): Promise<void> {
  while (b && alive(ctx)) {
    if (++ctx.steps > STEP_LIMIT) throw new Error('more than 1,000 blocks in one go: a loop that never ends?');
    fireListeners.forEach((f) => f(ctx.p.id, b!.id));
    const f = b.fields ?? {};
    switch (b.type) {
      case 'controls_if': {
        const n = Number(b.extraState?.elseIfCount ?? 0);
        let done = false;
        for (let i = 0; i <= n && !done; i++) if (truth(val(ctx, input(b, `IF${i}`)))) { await run(ctx, input(b, `DO${i}`)); done = true; }
        if (!done && b.extraState?.hasElse) await run(ctx, input(b, 'ELSE'));
        break;
      }
      case 'controls_repeat_ext': {
        const n = Math.min(10000, Math.max(0, Math.floor(Number(val(ctx, input(b, 'TIMES'))) || 0)));
        for (let i = 0; i < n && alive(ctx); i++) await run(ctx, input(b, 'DO'));
        break;
      }
      case 'controls_whileUntil': {
        const until = f.MODE === 'UNTIL';
        while (alive(ctx) && truth(val(ctx, input(b, 'BOOL'))) !== until) { await run(ctx, input(b, 'DO')); await sleep(0); }
        break;
      }
      case 'wbs_wait': { const ms = Number(f.MS); ctx.steps = 0; await sleep(ms); break; }
      case 'wbs_flip': await setMine(ctx, String(f.NAME), !truth(myTallies(ctx.p).get(String(f.NAME)))); break;
      case 'wbs_latch': {
        const name = String(f.NAME);
        if (truth(val(ctx, input(b, 'RESET')))) await setMine(ctx, name, false);
        else if (truth(val(ctx, input(b, 'SET')))) await setMine(ctx, name, true);
        break;
      }
      case 'wbs_set_tally': await setMine(ctx, String(f.NAME), val(ctx, input(b, 'V')) ?? false); break;
      case 'wbs_show': say(ctx.p, String(val(ctx, input(b, 'V'))), 'show'); break;
      case 'wbs_post': {
        const body = String(f.BODY || '{}').replace(/\$v/g, String(ctx.midi));
        let parsed: unknown;
        try { parsed = JSON.parse(body); } catch { say(ctx.p, `POST ${f.PATH}: the body is not JSON (${body})`, 'error'); break; }
        await write(ctx, `POST ${f.PATH} ${body}`, () => postJson(String(f.PATH), parsed));
        break;
      }
      case 'wbs_is12_set': {
        const v = val(ctx, input(b, 'V'));
        const set = { href: f.HREF, oid: Number(f.OID), id: { level: Number(f.LEVEL), index: Number(f.INDEX) }, value: v };
        await write(ctx, `IS-12 set ${f.HREF} object ${f.OID} ${f.LEVEL}p${f.INDEX} = ${JSON.stringify(v)}`, () => postJson('/api/is12', { set }));
        break;
      }
      case 'wbs_midi_send': {
        const v = Number(val(ctx, input(b, 'V')) ?? 0);
        await write(ctx, `MIDI ${f.KIND} ${f.NUM} = ${Math.round(v)} ch ${f.CH} → ${f.PORT}`, () => midiSend(String(f.KIND), Number(f.NUM), v, Number(f.CH), String(f.PORT)));
        break;
      }
      default: val(ctx, b);
    }
    b = b.next?.block;
  }
}

/** Start the script under a hat (not again while its last run is still going). */
function fire(p: Program, hat: Blk, why: string, midi = 0): void {
  if (running.has(hat.id) || !hat.next?.block) return;
  running.add(hat.id);
  const ctx: Ctx = { p, steps: 0, midi, epoch: epoch.get(p.id) ?? 0 };
  say(p, why, 'fire');
  fireListeners.forEach((f) => f(p.id, hat.id));
  run(ctx, hat.next.block)
    .catch((e) => { say(p, `stopped: ${(e as Error).message}`, 'stop'); })
    .finally(() => running.delete(hat.id));
}

const active = () => programs.filter((p) => p.mode !== 'off');
const wantIs12 = new Set<string>();

// ── the tick (only while a program is on) ──
let timer = 0;
let ticks = 0;
async function tick(): Promise<void> {
  ticks++;
  const on = active();
  if (!on.length) { stopTick(); return; }
  await readTallies();
  const now = Date.now();
  const truthNow = new Map<string, boolean>();
  for (const [p, t] of inventory.tallies) truthNow.set(p, truth(t.value));
  const wildNow = new Map(inventory.wild.map((w) => [w.id, JSON.stringify(w.value)]));
  if (ticks % 10 === 0) for (const h of wantIs12) void readIs12Device(h);
  for (const p of on) {
    for (const hat of topBlocks(p)) {
      const f = hat.fields ?? {};
      if (hat.type === 'wbs_when_every') {
        const last = lastEvery.get(hat.id) ?? 0;
        if (now - last >= Math.max(TICK_MS, Number(f.MS))) { lastEvery.set(hat.id, now); fire(p, hat, `every ${f.MS} ms`); }
      } else if (hat.type === 'wbs_when_tally' && seenTruth.size) {
        for (const path of matchPaths(String(f.PATH))) {
          const was = seenTruth.get(path), is = truthNow.get(path);
          if (was === undefined || was === is) continue;
          if (f.EDGE === 'change' || (f.EDGE === 'on' && is) || (f.EDGE === 'off' && !is)) { fire(p, hat, `${path} turned ${is ? 'on' : 'off'}`); break; }
        }
      } else if (hat.type === 'wbs_when_is07') {
        const id = String(f.SOURCE), was = seenWild.get(id), is = wildNow.get(id);
        if (was !== undefined && is !== undefined && was !== is) fire(p, hat, `IS-07 ${id} = ${is}`);
      } else if (hat.type === 'wbs_when_is12') {
        const href = String(f.HREF);
        wantIs12.add(href);
        const v = inventory.is12Objects.get(href)?.find((o) => o.oid === Number(f.OID))?.props.find((x) => x.name === f.PROP)?.value;
        const k = `${hat.id}`, s = JSON.stringify(v);
        if (v !== undefined && seenIs12.has(k) && seenIs12.get(k) !== s) fire(p, hat, `IS-12 ${f.PROP} = ${s}`);
        if (v !== undefined) seenIs12.set(k, s);
      }
    }
  }
  seenTruth = truthNow;
  seenWild = wildNow;
}
function startTick(): void { if (!timer) timer = window.setInterval(() => { void tick(); }, TICK_MS); }
function stopTick(): void { if (timer) { clearInterval(timer); timer = 0; } seenTruth = new Map(); seenWild = new Map(); }

// ── MIDI in ──
let midiHooked = false;
async function hookMidi(): Promise<void> {
  const m = await midiAccess();
  if (!m || midiHooked) return;
  midiHooked = true;
  const hook = () => m.inputs.forEach((port) => { port.onmidimessage = (e) => onMidi(port.name ?? '', e.data); });
  hook();
  m.addEventListener('statechange', hook);
}
/** the next MIDI message goes here instead (MIDI LEARN) */
let learner: ((port: string, kind: 'cc' | 'note', num: number, ch: number) => void) | null = null;
export const learnMidi = (fn: typeof learner) => { learner = fn; void hookMidi(); };
function onMidi(port: string, data: Uint8Array | null): void {
  if (!data || data.length < 3) return;
  const type = data[0] & 0xf0, ch = (data[0] & 15) + 1;
  const kind = type === 0xb0 ? 'cc' : type === 0x90 || type === 0x80 ? 'note' : null;
  if (!kind) return;
  const num = data[1], value = type === 0x80 ? 0 : data[2];
  if (learner) { const l = learner; learner = null; l(port, kind, num, ch); return; }
  for (const p of active()) for (const hat of topBlocks(p)) {
    const f = hat.fields ?? {};
    if (hat.type !== 'wbs_when_midi' || f.KIND !== kind || Number(f.NUM) !== num || Number(f.CH) !== ch) continue;
    if (f.PORT !== '*' && f.PORT !== port) continue;
    fire(p, hat, `MIDI ${kind} ${num} = ${value} ch ${ch}`, value);
  }
}

/** A program's mode: its waiting scripts of the last run stop; `when this program starts` fires. */
export function setMode(p: Program, mode: Mode): void {
  if (p.mode === mode) return;
  p.mode = mode;
  epoch.set(p.id, (epoch.get(p.id) ?? 0) + 1);
  save();
  say(p, mode === 'off' ? 'OFF' : mode === 'simulate' ? 'SIMULATE: runs, writes nothing' : 'ARMED: writes are real', 'fire');
  if (mode === 'off') return;
  if (topBlocks(p).some((h) => h.type === 'wbs_when_midi')) void hookMidi();
  startTick();
  for (const hat of topBlocks(p)) if (hat.type === 'wbs_when_start') fire(p, hat, 'started');
}
/** PANIC: every program OFF. */
export function panic(): void { for (const p of programs) setMode(p, 'off'); }
