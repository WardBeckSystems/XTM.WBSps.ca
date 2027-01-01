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
 *   SOLO TO MONITOR  A solo input of the console (PFL, AFL) → the Cue/HP monitor module plays that bus (solo-program.ts).
 *
 * Why a separate file: the examples are data for new users, not the editor. Used by: index.ts.
 */

import { inventory, tallyGroups } from './inventory';
import type { Program } from './engine';
import { SOLO_PROGRAM_NAME, soloToMonitorWorkspace } from './solo-program';

/** The counter for the ids. */
let blockCount = 0;
/** Gives a new unique id. */
const id = () => `g${Date.now().toString(36)}${(blockCount++).toString(36)}`;
/** A block or a part of the workspace JSON (JavaScript Object Notation) of Blockly. */
type BlockJson = Record<string, any>;
/** Gives a block with its fields, its plugged inputs and its next block. */
const block = (type: string, fields: BlockJson = {}, inputs: BlockJson = {}, next?: BlockJson): BlockJson => ({
  type, id: id(), fields,
  ...(Object.keys(inputs).length ? { inputs: Object.fromEntries(Object.entries(inputs).map(([name, value]) => [name, { block: value }])) } : {}),
  ...(next ? { next: { block: next } } : {}),
});
/** Links blocks into one stack. */
const chain = (...blocks: BlockJson[]): BlockJson => { for (let blockIndex = blocks.length - 2; blockIndex >= 0; blockIndex--) blocks[blockIndex].next = { block: blocks[blockIndex + 1] }; return blocks[0]; };
/** Puts a top stack at (x, y). */
const top = (topBlock: BlockJson, across: number, down: number) => ({ ...topBlock, x: across, y: down });
/** Small block makers: true / false, a number, a workspace, an if-else and a program. */
const booleanBlock = (truthValue: boolean) => block('logic_boolean', { BOOL: truthValue ? 'TRUE' : 'FALSE' });
const numberBlock = (numberValue: number) => block('math_number', { NUM: numberValue });
const workspace = (...tops: BlockJson[]) => ({ blocks: { languageVersion: 0, blocks: tops } });
const ifElse = (condition: BlockJson, yes: BlockJson, no: BlockJson): BlockJson => ({ ...block('controls_if', {}, { IF0: condition, DO0: yes, ELSE: no }), extraState: { hasElse: true } });
const program = (name: string, workspaceJson: BlockJson): Program => ({ id: id(), name, mode: 'off', ws: workspaceJson });

/**
 * Gives the tallies to watch for a live microphone, as a pattern: the on-air tally that the Audio Tap works out for each
 * channel from the whole path (source, CHANNEL ON, fader, assigns, sub-group, GCA (group control amplifier), solo in
 * place; issue 401). An older Tap has none: then the CHANNEL ON of the console (or any ON), as before.
 * Why: the example of the live microphone needs a real path. It fires for any channel: narrow the path to the microphones.
 */
export function microphoneLivePattern(paths: readonly string[] = [...inventory.tallies.keys()]): string {
  if (paths.some((tallyPath) => /^faders\/\d+\/on_air$/.test(tallyPath))) return 'faders/*/on_air';
  for (const want of [/^faders\/[^/]+\/CH ON$/, /^a566\/[^/]+\/CH ON$/, /\/CH ON$/, /\/ON$/]) {
    const hit = paths.find((tallyPath) => want.test(tallyPath));
    if (hit) { const parts = hit.split('/'); return `${parts[0]}/*/${parts.slice(2).join('/')}`; }
  }
  return 'faders/*/CH ON';
}

/** Gives the example programs. Why: index.ts adds them when the user asks for examples. */
export function examples(): Program[] {
  const out: Program[] = [];
  // Named for the live microphone, not ON AIR: ON AIR is the state of the show (issue 399), and its light follows the venue (issue 450).
  const air = microphoneLivePattern();
  const onAir = () => block('wbs_set_tally', { NAME: 'MIC LIVE' }, { V: block('wbs_any_of', { HOW: 'any', PATH: air }) });
  out.push(program('MIC LIVE', workspace(
    top(block('wbs_when_start', {}, {}, onAir()), 30, 30),
    top(block('wbs_when_tally', { PATH: air, EDGE: 'change' }, {}, onAir()), 30, 200))));

  const signalPath = [...inventory.tallies.keys()].find((tallyPath) => tallyPath.startsWith('tap/sig/')) ?? 'tap/sig/wbs-arena-mix';
  const flow = signalPath.split('/').pop()!.replace(/^wbs-/, '').toUpperCase();
  const lost = `${flow} LOST`;
  out.push(program(lost, workspace(
    top(block('wbs_when_tally', { PATH: signalPath, EDGE: 'off' }, {}, chain(
      block('wbs_wait', { MS: 2000 }),
      block('controls_if', {}, { IF0: block('logic_negate', {}, { BOOL: block('wbs_tally', { PATH: signalPath }) }),
        DO0: chain(block('wbs_set_tally', { NAME: lost }, { V: booleanBlock(true) }), block('wbs_show', {}, { V: block('text', { TEXT: `NO ${flow}` }) })) }))), 30, 30),
    top(block('wbs_when_tally', { PATH: signalPath, EDGE: 'on' }, {}, block('wbs_set_tally', { NAME: lost }, { V: booleanBlock(false) })), 30, 260))));

  out.push(program('BLINK', workspace(top(block('wbs_when_every', { MS: 500 }, {}, block('wbs_flip', { NAME: 'BLINK' })), 30, 30))));

  out.push(program('COUNT IN', workspace(top(block('wbs_when_start', {}, {}, block('controls_repeat_ext', {}, {
    TIMES: numberBlock(4), DO: chain(block('wbs_flip', { NAME: 'PULSE' }), block('wbs_wait', { MS: 250 })) })), 30, 30))));

  const talkLed = ifElse(block('wbs_my_tally', { NAME: 'TALK' }),
    block('wbs_midi_send', { KIND: 'note', NUM: 60, CH: 1, PORT: '*' }, { V: numberBlock(127) }),
    block('wbs_midi_send', { KIND: 'note', NUM: 60, CH: 1, PORT: '*' }, { V: numberBlock(0) }));
  out.push(program('MIDI TALK', workspace(top(block('wbs_when_midi', { KIND: 'note', NUM: 60, CH: 1, PORT: '*' }, {}, block('controls_if', {}, {
    IF0: block('logic_compare', { OP: 'GT' }, { A: block('wbs_midi_value'), B: numberBlock(0) }),
    DO0: chain(block('wbs_flip', { NAME: 'TALK' }), talkLed) })), 30, 30))));

  const group = tallyGroups().find(([groupName]) => groupName === 'faders') ?? tallyGroups()[0];
  if (group) out.push(midiForGroup(group[0]));
  // The solo inputs set the monitor module (XTM (Ward-Beck XTM console) issue 452). It needs SOLO ASSIGN on LOGIC on that module.
  out.push(program(SOLO_PROGRAM_NAME, soloToMonitorWorkspace(id)));
  return out;
}

/** Gives a program that sends MIDI for each tally of a group: tally n (in path order, at most 128) → note n, 127 on / 0 off, channel 1. Why: index.ts offers it for each group. */
export function midiForGroup(group: string): Program {
  const paths = [...inventory.tallies.keys()].filter((tallyPath) => tallyPath.startsWith(`${group}/`)).sort().slice(0, 128);
  const tops = paths.map((tallyPath, tallyIndex) => {
    const send = (on: boolean) => block('wbs_midi_send', { KIND: 'note', NUM: tallyIndex, CH: 1, PORT: '*' }, { V: numberBlock(on ? 127 : 0) });
    const ifBlock = ifElse(block('wbs_tally', { PATH: tallyPath }), send(true), send(false));
    return top(block('wbs_when_tally', { PATH: tallyPath, EDGE: 'change' }, {}, ifBlock), 30 + (tallyIndex % 4) * 520, 30 + Math.floor(tallyIndex / 4) * 200);
  });
  return program(`MIDI ${group.toUpperCase()}`, workspace(...tops));
}

/** Gives a hat for a control that MIDI LEARN heard: when that MIDI comes in, show its scaled value. Why: the user starts a program from it. */
export function learnedBlock(port: string, kind: 'cc' | 'note', controlNumber: number, channel: number): BlockJson {
  return block('wbs_when_midi', { KIND: kind, NUM: controlNumber, CH: channel, PORT: port || '*' }, {},
    block('wbs_show', {}, { V: block('wbs_scale', { A: 0, B: 127, C: 0, D: 100 }, { X: block('wbs_midi_value') }) }));
}
