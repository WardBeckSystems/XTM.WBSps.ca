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
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(programs.map((program) => ({ ...program, mode: 'off' })))); } catch { /* A private window. */ } };

/** The log, newest first. */
export const log: LogLine[] = [];
/** The state of the TAP: online, the last rev, the MIDI ports and MIDI LEARN. */
export const tap = { online: false, rev: 0, midiIn: [] as string[], midiOut: [] as string[], learning: false, learned: null as Learned | null };

/** The listeners for a change of the engine state. */
const listeners = new Set<() => void>();
/** The listeners for a block that fired. */
const fireListeners = new Set<(programId: string, blockId: string) => void>();
/** Listens for a change of the engine state. Returns an unsubscribe. */
export const onEngine = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };
/** Listens for a block that fired (to light it on the canvas). Returns an unsubscribe. */
export const onFire = (listener: (programId: string, blockId: string) => void) => { fireListeners.add(listener); return () => fireListeners.delete(listener); };
/** Calls the listeners. */
const tell = () => listeners.forEach((listener) => listener());

/** Sends one POST to /api/logic. It throws the error of the TAP. */
async function postLogic(body: unknown): Promise<any> {
  const response = await fetch(`${DAEMON}/api/logic`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error || `${response.status}`);
  return answer;
}
/** Writes a line in the log. Why: errors of the TAP show on the LOGIC screen. */
function say(text: string, kind: LogLine['kind'] = 'error'): void {
  log.unshift({ rev: 0, t: Date.now() / 1000, program: 'LOGIC', text, kind });
  tell();
}

/** Reads the LOGIC of the TAP one time: its programs, then what happened since the last read. Why: the view polls it while LOGIC shows. */
export async function readEngine(): Promise<void> {
  try {
    const response = await fetch(`${DAEMON}/api/logic?since=${tap.rev}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${response.status}`);
    const answer = await response.json();
    const first = !tap.online;
    tap.online = true;
    // The programs of the TAP win. A program that only this browser has goes to the TAP (the TAP was away when it was made).
    const theirs: Program[] = answer.programs ?? [];
    // Remove the blank program that this page made for a canvas and that was never edited, when the TAP has its own programs.
    if (first && theirs.length) {
      for (let programIndex = programs.length - 1; programIndex >= 0; programIndex--) if (!programs[programIndex].ws && !dirty.has(programs[programIndex].id) && !theirs.some((their) => their.id === programs[programIndex].id)) programs.splice(programIndex, 1);
    }
    for (const program of programs) if (program.ws && !theirs.some((their) => their.id === program.id)) void postLogic({ save: { id: program.id, name: program.name, ws: program.ws } }).catch(() => {});
    for (const their of theirs) {
      const mine = programs.find((program) => program.id === their.id);
      if (!mine) programs.push(their);
      else { mine.mode = their.mode; mine.mine = their.mine; mine.name = their.name; if (first || !dirty.has(their.id)) mine.ws = their.ws; }
    }
    keep();
    for (const line of [...(answer.log ?? [])].reverse()) log.unshift(line);
    if (log.length > 300) log.length = 300;
    for (const fired of answer.fired ?? []) fireListeners.forEach((listener) => listener(fired.program, fired.block));
    tap.rev = Number(answer.rev) || tap.rev;
    tap.midiIn = answer.midi?.in ?? [];
    tap.midiOut = answer.midi?.out ?? [];
    tap.learning = !!answer.learning;
    tap.learned = answer.learned ?? null;
  } catch {
    tap.online = false;
  }
  tell();
}

/** The programs whose canvas changed and is not sent yet, with their timers. */
const dirty = new Map<string, number>();
/** Records a change of the canvas. It sends the program to the TAP 400 milliseconds after the changes stop. Why: the canvas changes at each drag. */
export function edited(program: Program): void {
  keep();
  clearTimeout(dirty.get(program.id));
  dirty.set(program.id, window.setTimeout(() => {
    dirty.delete(program.id);
    if (tap.online) postLogic({ save: { id: program.id, name: program.name, ws: program.ws } }).catch((error) => say(`not saved in the TAP: ${error.message}`));
  }, 400));
}

/** Adds a program. Why: the NEW key, the examples and MIDI for a group add programs. */
export function addProgram(program: Program): void {
  programs.push(program);
  keep();
  // An empty program goes to the TAP with its first edit (edited). So a page that opens on an empty canvas leaves
  // nothing in the TAP (before, each new browser left a blank PROGRAM 1 in the TAP).
  if (tap.online && program.ws) postLogic({ save: { id: program.id, name: program.name, ws: program.ws } }).catch((error) => say(`not saved in the TAP: ${error.message}`));
}
/** Renames a program. */
export function renameProgram(program: Program, name: string): void { program.name = name; edited(program); }

/** Sets the mode of a program in the TAP (OFF / SIMULATE / ARMED). Why: the mode keys of the view call it. */
export async function setMode(program: Program, mode: Mode): Promise<void> {
  if (!tap.online) { say('NO TAP: programs run in the Ward-Beck Audio Tap; start it to run this one'); return; }
  // Send the latest canvas first, so that what runs is what shows.
  clearTimeout(dirty.get(program.id)); dirty.delete(program.id);
  await postLogic({ save: { id: program.id, name: program.name, ws: program.ws } }).catch(() => {});
  await postLogic({ mode: { id: program.id, mode } }).then(() => { program.mode = mode; }).catch((error) => say(`${program.name}: ${mode.toUpperCase()} refused (${error.message})`));
  await readEngine();
}
/** Sets all programs to OFF in the TAP. Why: the PANIC key. */
export async function panic(): Promise<void> {
  for (const program of programs) program.mode = 'off';
  tell();
  await postLogic({ panic: true }).catch((error) => say(`PANIC not sent: ${error.message}`));
  await readEngine();
}
/** Deletes a program here and in the TAP. */
export async function deleteProgram(program: Program): Promise<void> {
  programs.splice(programs.indexOf(program), 1);
  keep();
  if (tap.online) await postLogic({ delete: program.id }).catch((error) => say(`not deleted in the TAP: ${error.message}`));
  tell();
}
/** Starts MIDI LEARN in the TAP. Why: the user moves a control, and LOGIC makes a hat for it. */
export async function learnMidi(): Promise<void> {
  if (!tap.online) { say('NO TAP: MIDI is heard by the Ward-Beck Audio Tap'); return; }
  await postLogic({ learn: true }).catch((error) => say(`MIDI LEARN: ${error.message}`));
  await readEngine();
}
