/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Example programs, made from the inventory (docs/LOGIC.md §10). They use the tallies that the TAP holds now, so each
 * example names real lamps. All examples start OFF.
 *
 *   ON AIR       A channel ON in the console → my tally ON AIR (an IS-07 source that others can follow).
 *   <flow> LOST  The `SIG` (signal) of a flow is off for 2 s → my tally <flow> LOST + a line on the screen. `SIG` back → cleared.
 *   BLINK        Each 500 milliseconds → flip my tally BLINK (the loop and the flip).
 *   COUNT IN     When started → repeat 4: flip PULSE, wait 250 milliseconds.
 *   MIDI (Musical Instrument Digital Interface) TALK    MIDI note 60 → flip my tally TALK → the LED of the note follows (MIDI in and MIDI out).
 *   MIDI <group> Each tally of a group → a MIDI note out (note n = tally n of the group), on and off.
 *
 * Why a separate file: the examples are data for new users, not the editor. Used by: index.ts.
 */

import { inventory, tallyGroups } from './inventory';
import type { Program } from './engine';

/** The counter for the ids. */
let n = 0;
/** Gives a new unique id. */
const id = () => `g${Date.now().toString(36)}${(n++).toString(36)}`;
/** A block or a part of the workspace JSON (JavaScript Object Notation) of Blockly. */
type B = Record<string, any>;
/** Gives a block with its fields, its plugged inputs and its next block. */
const blk = (type: string, fields: B = {}, inputs: B = {}, next?: B): B => ({
  type, id: id(), fields,
  ...(Object.keys(inputs).length ? { inputs: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { block: v }])) } : {}),
  ...(next ? { next: { block: next } } : {}),
});
/** Links blocks into one stack. */
const chain = (...bs: B[]): B => { for (let i = bs.length - 2; i >= 0; i--) bs[i].next = { block: bs[i + 1] }; return bs[0]; };
/** Puts a top stack at (x, y). */
const top = (b: B, x: number, y: number) => ({ ...b, x, y });
/** Small block makers: true / false, a number, a workspace, an if-else and a program. */
const bool = (v: boolean) => blk('logic_boolean', { BOOL: v ? 'TRUE' : 'FALSE' });
const num = (v: number) => blk('math_number', { NUM: v });
const ws = (...tops: B[]) => ({ blocks: { languageVersion: 0, blocks: tops } });
const ifElse = (cond: B, yes: B, no: B): B => ({ ...blk('controls_if', {}, { IF0: cond, DO0: yes, ELSE: no }), extraState: { hasElse: true } });
const prog = (name: string, w: B): Program => ({ id: id(), name, mode: 'off', ws: w });

/** Gives the channel-on keys to watch: the CHANNEL ON of the console (or any ON), as a pattern. Why: the ON AIR example needs a real path. */
function onAirPattern(): string {
  const paths = [...inventory.tallies.keys()];
  for (const want of [/^faders\/[^/]+\/CH ON$/, /^a566\/[^/]+\/CH ON$/, /\/CH ON$/, /\/ON$/]) {
    const hit = paths.find((p) => want.test(p));
    if (hit) { const parts = hit.split('/'); return `${parts[0]}/*/${parts.slice(2).join('/')}`; }
  }
  return 'faders/*/CH ON';
}

/** Gives the example programs. Why: index.ts adds them when the user asks for examples. */
export function examples(): Program[] {
  const out: Program[] = [];
  const air = onAirPattern();
  const onAir = () => blk('wbs_set_tally', { NAME: 'ON AIR' }, { V: blk('wbs_any_of', { HOW: 'any', PATH: air }) });
  out.push(prog('ON AIR', ws(
    top(blk('wbs_when_start', {}, {}, onAir()), 30, 30),
    top(blk('wbs_when_tally', { PATH: air, EDGE: 'change' }, {}, onAir()), 30, 200))));

  const sig = [...inventory.tallies.keys()].find((p) => p.startsWith('tap/sig/')) ?? 'tap/sig/wbs-arena-mix';
  const flow = sig.split('/').pop()!.replace(/^wbs-/, '').toUpperCase();
  const lost = `${flow} LOST`;
  out.push(prog(lost, ws(
    top(blk('wbs_when_tally', { PATH: sig, EDGE: 'off' }, {}, chain(
      blk('wbs_wait', { MS: 2000 }),
      blk('controls_if', {}, { IF0: blk('logic_negate', {}, { BOOL: blk('wbs_tally', { PATH: sig }) }),
        DO0: chain(blk('wbs_set_tally', { NAME: lost }, { V: bool(true) }), blk('wbs_show', {}, { V: blk('text', { TEXT: `NO ${flow}` }) })) }))), 30, 30),
    top(blk('wbs_when_tally', { PATH: sig, EDGE: 'on' }, {}, blk('wbs_set_tally', { NAME: lost }, { V: bool(false) })), 30, 260))));

  out.push(prog('BLINK', ws(top(blk('wbs_when_every', { MS: 500 }, {}, blk('wbs_flip', { NAME: 'BLINK' })), 30, 30))));

  out.push(prog('COUNT IN', ws(top(blk('wbs_when_start', {}, {}, blk('controls_repeat_ext', {}, {
    TIMES: num(4), DO: chain(blk('wbs_flip', { NAME: 'PULSE' }), blk('wbs_wait', { MS: 250 })) })), 30, 30))));

  const talkLed = ifElse(blk('wbs_my_tally', { NAME: 'TALK' }),
    blk('wbs_midi_send', { KIND: 'note', NUM: 60, CH: 1, PORT: '*' }, { V: num(127) }),
    blk('wbs_midi_send', { KIND: 'note', NUM: 60, CH: 1, PORT: '*' }, { V: num(0) }));
  out.push(prog('MIDI TALK', ws(top(blk('wbs_when_midi', { KIND: 'note', NUM: 60, CH: 1, PORT: '*' }, {}, blk('controls_if', {}, {
    IF0: blk('logic_compare', { OP: 'GT' }, { A: blk('wbs_midi_value'), B: num(0) }),
    DO0: chain(blk('wbs_flip', { NAME: 'TALK' }), talkLed) })), 30, 30))));

  const g = tallyGroups().find(([k]) => k === 'faders') ?? tallyGroups()[0];
  if (g) out.push(midiForGroup(g[0]));
  return out;
}

/** Gives a program that sends MIDI for each tally of a group: tally n (in path order, at most 128) → note n, 127 on / 0 off, channel 1. Why: index.ts offers it for each group. */
export function midiForGroup(group: string): Program {
  const paths = [...inventory.tallies.keys()].filter((p) => p.startsWith(`${group}/`)).sort().slice(0, 128);
  const tops = paths.map((p, i) => {
    const send = (on: boolean) => blk('wbs_midi_send', { KIND: 'note', NUM: i, CH: 1, PORT: '*' }, { V: num(on ? 127 : 0) });
    const iff = ifElse(blk('wbs_tally', { PATH: p }), send(true), send(false));
    return top(blk('wbs_when_tally', { PATH: p, EDGE: 'change' }, {}, iff), 30 + (i % 4) * 520, 30 + Math.floor(i / 4) * 200);
  });
  return prog(`MIDI ${group.toUpperCase()}`, ws(...tops));
}

/** Gives a hat for a control that MIDI LEARN heard: when that MIDI comes in, show its scaled value. Why: the user starts a program from it. */
export function learnedBlock(port: string, kind: 'cc' | 'note', num: number, ch: number): B {
  return blk('wbs_when_midi', { KIND: kind, NUM: num, CH: ch, PORT: port || '*' }, {},
    blk('wbs_show', {}, { V: blk('wbs_scale', { A: 0, B: 127, C: 0, D: 100 }, { X: blk('wbs_midi_value') }) }));
}
