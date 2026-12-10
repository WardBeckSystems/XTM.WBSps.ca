/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Programs generated from the inventory (docs/LOGIC.md §10): made from the tallies the TAP holds right now, so each
 * names real lamps. All start OFF.
 *
 *   ON AIR       any channel ON in the console → my tally ON AIR (an IS-07 source others can follow)
 *   <flow> LOST  a flow's SIG off for 2 s → my tally <flow> LOST + a line on the screen; back → cleared
 *   BLINK        every 500 ms → flip my tally BLINK (the loop and the flip)
 *   COUNT IN     when started → repeat 4: flip PULSE, wait 250 ms
 *   MIDI TALK    MIDI note 60 → flip my tally TALK → the note's LED follows (MIDI in and MIDI out)
 *   MIDI <group> every tally of a group → a MIDI note out (note n = the group's n-th tally), on and off
 */

import { inventory, tallyGroups } from './inventory';
import type { Program } from './engine';

let n = 0;
const id = () => `g${Date.now().toString(36)}${(n++).toString(36)}`;
type B = Record<string, any>;
const blk = (type: string, fields: B = {}, inputs: B = {}, next?: B): B => ({
  type, id: id(), fields,
  ...(Object.keys(inputs).length ? { inputs: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { block: v }])) } : {}),
  ...(next ? { next: { block: next } } : {}),
});
const chain = (...bs: B[]): B => { for (let i = bs.length - 2; i >= 0; i--) bs[i].next = { block: bs[i + 1] }; return bs[0]; };
const top = (b: B, x: number, y: number) => ({ ...b, x, y });
const bool = (v: boolean) => blk('logic_boolean', { BOOL: v ? 'TRUE' : 'FALSE' });
const num = (v: number) => blk('math_number', { NUM: v });
const ws = (...tops: B[]) => ({ blocks: { languageVersion: 0, blocks: tops } });
const ifElse = (cond: B, yes: B, no: B): B => ({ ...blk('controls_if', {}, { IF0: cond, DO0: yes, ELSE: no }), extraState: { hasElse: true } });
const prog = (name: string, w: B): Program => ({ id: id(), name, mode: 'off', ws: w });

/** The channel-on keys to watch: the console's CH ON (or any ON) as a pattern. */
function onAirPattern(): string {
  const paths = [...inventory.tallies.keys()];
  for (const want of [/^faders\/[^/]+\/CH ON$/, /^a566\/[^/]+\/CH ON$/, /\/CH ON$/, /\/ON$/]) {
    const hit = paths.find((p) => want.test(p));
    if (hit) { const parts = hit.split('/'); return `${parts[0]}/*/${parts.slice(2).join('/')}`; }
  }
  return 'faders/*/CH ON';
}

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

/** MIDI out for every tally of a group: tally n (in path order, up to 128) → note n, 127 on / 0 off, channel 1. */
export function midiForGroup(group: string): Program {
  const paths = [...inventory.tallies.keys()].filter((p) => p.startsWith(`${group}/`)).sort().slice(0, 128);
  const tops = paths.map((p, i) => {
    const send = (on: boolean) => blk('wbs_midi_send', { KIND: 'note', NUM: i, CH: 1, PORT: '*' }, { V: num(on ? 127 : 0) });
    const iff = ifElse(blk('wbs_tally', { PATH: p }), send(true), send(false));
    return top(blk('wbs_when_tally', { PATH: p, EDGE: 'change' }, {}, iff), 30 + (i % 4) * 520, 30 + Math.floor(i / 4) * 200);
  });
  return prog(`MIDI ${group.toUpperCase()}`, ws(...tops));
}

/** A MIDI-learned control, as a ready pair: MIDI in → a POST, and a hat to start from. */
export function learnedBlock(port: string, kind: 'cc' | 'note', num: number, ch: number): B {
  return blk('wbs_when_midi', { KIND: kind, NUM: num, CH: ch, PORT: port || '*' }, {},
    blk('wbs_show', {}, { V: blk('wbs_scale', { A: 0, B: 127, C: 0, D: 100 }, { X: blk('wbs_midi_value') }) }));
}
