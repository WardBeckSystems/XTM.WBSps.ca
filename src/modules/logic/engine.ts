/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LOGIC's link to its engine in the TAP (Ward-Beck-Audio-Tap apps/logic, GET / POST /api/logic). The programs run
 * there, so they keep working with every browser closed; this page edits them and shows what they do.
 *
 *   programs   the TAP's list (id, name, mode, ws, its own tallies); a copy kept in this browser so the canvas still
 *              opens without the TAP, and given to the TAP when it comes
 *   save       {save: {id, name, ws}} a moment after the canvas stops changing
 *   mode       OFF / SIMULATE / ARMED, PANIC, DELETE, MIDI LEARN: one POST each
 *   log, fired read as deltas (?since=rev) while LOGIC shows; nothing is read while it does not
 */

import { DAEMON } from './inventory';

export type Mode = 'off' | 'simulate' | 'armed';
export interface Program { id: string; name: string; mode: Mode; ws: any; mine?: Record<string, unknown> }
export interface LogLine { rev: number; t: number; program: string; text: string; kind: 'fire' | 'write' | 'would' | 'show' | 'stop' | 'error' }
export interface Learned { rev: number; port: string; kind: 'cc' | 'note'; num: number; ch: number; value: number }

const KEY = 'xtm.logic.programs';
export const programs: Program[] = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } })();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(programs.map((p) => ({ ...p, mode: 'off' })))); } catch { /* private window */ } };

export const log: LogLine[] = [];
export const tap = { online: false, rev: 0, midiIn: [] as string[], midiOut: [] as string[], learning: false, learned: null as Learned | null };

const listeners = new Set<() => void>();
const fireListeners = new Set<(programId: string, blockId: string) => void>();
export const onEngine = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
export const onFire = (f: (programId: string, blockId: string) => void) => { fireListeners.add(f); return () => fireListeners.delete(f); };
const tell = () => listeners.forEach((f) => f());

async function postLogic(body: unknown): Promise<any> {
  const r = await fetch(`${DAEMON}/api/logic`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `${r.status}`);
  return j;
}
function say(text: string, kind: LogLine['kind'] = 'error'): void {
  log.unshift({ rev: 0, t: Date.now() / 1000, program: 'LOGIC', text, kind });
  tell();
}

/** One read of the TAP's LOGIC: its programs, then what happened since the last read. */
export async function readEngine(): Promise<void> {
  try {
    const r = await fetch(`${DAEMON}/api/logic?since=${tap.rev}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${r.status}`);
    const d = await r.json();
    const first = !tap.online;
    tap.online = true;
    // the TAP's programs win; one only this browser has is given to it (the TAP was away when it was made)
    const theirs: Program[] = d.programs ?? [];
    // the blank one this page made to have a canvas, never edited: gone once the TAP has programs of its own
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

/** the programs whose canvas changed and is not yet sent */
const dirty = new Map<string, number>();
/** The canvas changed: sent to the TAP a moment after it stops changing. */
export function edited(p: Program): void {
  keep();
  clearTimeout(dirty.get(p.id));
  dirty.set(p.id, window.setTimeout(() => {
    dirty.delete(p.id);
    if (tap.online) postLogic({ save: { id: p.id, name: p.name, ws: p.ws } }).catch((e) => say(`not saved in the TAP: ${e.message}`));
  }, 400));
}

export function addProgram(p: Program): void {
  programs.push(p);
  keep();
  // an empty program reaches the TAP with its first edit (edited): a page opened on an empty canvas leaves nothing
  // there (every fresh browser used to leave a blank PROGRAM 1 in the TAP)
  if (tap.online && p.ws) postLogic({ save: { id: p.id, name: p.name, ws: p.ws } }).catch((e) => say(`not saved in the TAP: ${e.message}`));
}
export function renameProgram(p: Program, name: string): void { p.name = name; edited(p); }

export async function setMode(p: Program, mode: Mode): Promise<void> {
  if (!tap.online) { say('NO TAP: programs run in the Ward-Beck Audio Tap; start it to run this one'); return; }
  // its latest canvas first, so what runs is what is shown
  clearTimeout(dirty.get(p.id)); dirty.delete(p.id);
  await postLogic({ save: { id: p.id, name: p.name, ws: p.ws } }).catch(() => {});
  await postLogic({ mode: { id: p.id, mode } }).then(() => { p.mode = mode; }).catch((e) => say(`${p.name}: ${mode.toUpperCase()} refused (${e.message})`));
  await readEngine();
}
export async function panic(): Promise<void> {
  for (const p of programs) p.mode = 'off';
  tell();
  await postLogic({ panic: true }).catch((e) => say(`PANIC not sent: ${e.message}`));
  await readEngine();
}
export async function deleteProgram(p: Program): Promise<void> {
  programs.splice(programs.indexOf(p), 1);
  keep();
  if (tap.online) await postLogic({ delete: p.id }).catch((e) => say(`not deleted in the TAP: ${e.message}`));
  tell();
}
export async function learnMidi(): Promise<void> {
  if (!tap.online) { say('NO TAP: MIDI is heard by the Ward-Beck Audio Tap'); return; }
  await postLogic({ learn: true }).catch((e) => say(`MIDI LEARN: ${e.message}`));
  await readEngine();
}
