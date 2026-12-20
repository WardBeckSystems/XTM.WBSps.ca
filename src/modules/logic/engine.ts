/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The link from LOGIC to its engine in the TAP (Ward-Beck-Audio-Tap apps/logic, GET / POST /api/logic).
 *
 * Why: the programs run in the TAP, so they continue to work when all browsers are closed. This page edits the
 * programs and shows what they do.
 *
 *   programs   The list of the TAP (id, name, mode, websocket, its own tallies). This browser keeps a copy, so the canvas
 *              opens without the TAP. The copy goes to the TAP when the TAP comes.
 *   save       {save: {id, name, websocket}}, a short time after the canvas stops changing.
 *   mode       OFF / SIMULATE / ARMED, PANIC, DELETE, MIDI (Musical Instrument Digital Interface) LEARN: one POST each.
 *   log, fired Read as deltas (?since=rev) while LOGIC shows. Nothing is read while it does not show.
 *
 * Why a separate file: this is the state and the API (Application Programming Interface) of the programs; index.ts is the view. Used by: index.ts,
 * blocks.ts and examples.ts.
 */

import { DAEMON } from './inventory';

/** The run mode of a program. */
export type Mode = 'off' | 'simulate' | 'armed';
/** One program. `ws`: its Blockly workspace JSON (JavaScript Object Notation). `mine`: its own tallies, from the TAP. */
export interface Program { id: string; name: string; mode: Mode; ws: any; mine?: Record<string, unknown> }
/** One line of the LOGIC log. */
export interface LogLine { rev: number; t: number; program: string; text: string; kind: 'fire' | 'write' | 'would' | 'show' | 'stop' | 'error' }
/** The last control that MIDI LEARN heard. */
export interface Learned { rev: number; port: string; kind: 'cc' | 'note'; num: number; ch: number; value: number }

/** The localStorage key of the copy of the programs. */
const KEY = 'xtm.logic.programs';
/** The programs. Why: the view and the palette read them. */
export const programs: Program[] = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } })();
/** Keeps a copy of the programs in this browser, all with mode OFF. */
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(programs.map((p) => ({ ...p, mode: 'off' })))); } catch { /* A private window. */ } };

/** The log, newest first. */
export const log: LogLine[] = [];
/** The state of the TAP: online, the last rev, the MIDI ports and MIDI LEARN. */
export const tap = { online: false, rev: 0, midiIn: [] as string[], midiOut: [] as string[], learning: false, learned: null as Learned | null };

/** The listeners for a change of the engine state. */
const listeners = new Set<() => void>();
/** The listeners for a block that fired. */
const fireListeners = new Set<(programId: string, blockId: string) => void>();
/** Listens for a change of the engine state. Returns an unsubscribe. */
export const onEngine = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
/** Listens for a block that fired (to light it on the canvas). Returns an unsubscribe. */
export const onFire = (f: (programId: string, blockId: string) => void) => { fireListeners.add(f); return () => fireListeners.delete(f); };
/** Calls the listeners. */
const tell = () => listeners.forEach((f) => f());

/** Sends one POST to /api/logic. It throws the error of the TAP. */
async function postLogic(body: unknown): Promise<any> {
  const r = await fetch(`${DAEMON}/api/logic`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `${r.status}`);
  return j;
}
/** Writes a line in the log. Why: errors of the TAP show on the LOGIC screen. */
function say(text: string, kind: LogLine['kind'] = 'error'): void {
  log.unshift({ rev: 0, t: Date.now() / 1000, program: 'LOGIC', text, kind });
  tell();
}

/** Reads the LOGIC of the TAP one time: its programs, then what happened since the last read. Why: the view polls it while LOGIC shows. */
export async function readEngine(): Promise<void> {
  try {
    const r = await fetch(`${DAEMON}/api/logic?since=${tap.rev}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${r.status}`);
    const d = await r.json();
    const first = !tap.online;
    tap.online = true;
    // The programs of the TAP win. A program that only this browser has goes to the TAP (the TAP was away when it was made).
    const theirs: Program[] = d.programs ?? [];
    // Remove the blank program that this page made for a canvas and that was never edited, when the TAP has its own programs.
    if (first && theirs.length) {
      for (let i = programs.length - 1; i >= 0; i--) if (!programs[i].ws && !dirty.has(programs[i].id) && !theirs.some((t) => t.id === programs[i].id)) programs.splice(i, 1);
    }
    for (const p of programs) if (p.ws && !theirs.some((t) => t.id === p.id)) void postLogic({ save: { id: p.id, name: p.name, ws: p.ws } }).catch(() => {});
    for (const t of theirs) {
      const mine = programs.find((p) => p.id === t.id);
      if (!mine) programs.push(t);
      else { mine.mode = t.mode; mine.mine = t.mine; mine.name = t.name; if (first || !dirty.has(t.id)) mine.ws = t.ws; }
    }
    keep();
    for (const l of [...(d.log ?? [])].reverse()) log.unshift(l);
    if (log.length > 300) log.length = 300;
    for (const f of d.fired ?? []) fireListeners.forEach((fn) => fn(f.program, f.block));
    tap.rev = Number(d.rev) || tap.rev;
    tap.midiIn = d.midi?.in ?? [];
    tap.midiOut = d.midi?.out ?? [];
    tap.learning = !!d.learning;
    tap.learned = d.learned ?? null;
  } catch {
    tap.online = false;
  }
  tell();
}

/** The programs whose canvas changed and is not sent yet, with their timers. */
const dirty = new Map<string, number>();
/** Records a change of the canvas. It sends the program to the TAP 400 milliseconds after the changes stop. Why: the canvas changes at each drag. */
export function edited(p: Program): void {
  keep();
  clearTimeout(dirty.get(p.id));
  dirty.set(p.id, window.setTimeout(() => {
    dirty.delete(p.id);
    if (tap.online) postLogic({ save: { id: p.id, name: p.name, ws: p.ws } }).catch((e) => say(`not saved in the TAP: ${e.message}`));
  }, 400));
}

/** Adds a program. Why: the NEW key, the examples and MIDI for a group add programs. */
export function addProgram(p: Program): void {
  programs.push(p);
  keep();
  // An empty program goes to the TAP with its first edit (edited). So a page that opens on an empty canvas leaves
  // nothing in the TAP (before, each new browser left a blank PROGRAM 1 in the TAP).
  if (tap.online && p.ws) postLogic({ save: { id: p.id, name: p.name, ws: p.ws } }).catch((e) => say(`not saved in the TAP: ${e.message}`));
}
/** Renames a program. */
export function renameProgram(p: Program, name: string): void { p.name = name; edited(p); }

/** Sets the mode of a program in the TAP (OFF / SIMULATE / ARMED). Why: the mode keys of the view call it. */
export async function setMode(p: Program, mode: Mode): Promise<void> {
  if (!tap.online) { say('NO TAP: programs run in the Ward-Beck Audio Tap; start it to run this one'); return; }
  // Send the latest canvas first, so that what runs is what shows.
  clearTimeout(dirty.get(p.id)); dirty.delete(p.id);
  await postLogic({ save: { id: p.id, name: p.name, ws: p.ws } }).catch(() => {});
  await postLogic({ mode: { id: p.id, mode } }).then(() => { p.mode = mode; }).catch((e) => say(`${p.name}: ${mode.toUpperCase()} refused (${e.message})`));
  await readEngine();
}
/** Sets all programs to OFF in the TAP. Why: the PANIC key. */
export async function panic(): Promise<void> {
  for (const p of programs) p.mode = 'off';
  tell();
  await postLogic({ panic: true }).catch((e) => say(`PANIC not sent: ${e.message}`));
  await readEngine();
}
/** Deletes a program here and in the TAP. */
export async function deleteProgram(p: Program): Promise<void> {
  programs.splice(programs.indexOf(p), 1);
  keep();
  if (tap.online) await postLogic({ delete: p.id }).catch((e) => say(`not deleted in the TAP: ${e.message}`));
  tell();
}
/** Starts MIDI LEARN in the TAP. Why: the user moves a control, and LOGIC makes a hat for it. */
export async function learnMidi(): Promise<void> {
  if (!tap.online) { say('NO TAP: MIDI is heard by the Ward-Beck Audio Tap'); return; }
  await postLogic({ learn: true }).catch((e) => say(`MIDI LEARN: ${e.message}`));
  await readEngine();
}
