/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LOGIC's blocks (docs/LOGIC.md §4): the Scratch-look set (Blockly, `zelos` renderer) and the palette.
 *
 *   EVENTS   hats: when a tally turns on / off / changes, every n ms, when MIDI comes in, when an outside IS-07 source
 *            says, when an IS-12 property changes, when the program starts
 *   LOGIC    flip (not), and / or (Blockly's), xor, compare, a tally's value, any of / all of, just turned on / off,
 *            held for n ms
 *   CONTROL  if / else, repeat n, repeat until (Blockly's), wait n ms, flip / latch my tally
 *   NUMBERS  numbers and sums (Blockly's), scale, MIDI value
 *   OUT      set my tally (a new IS-07 source on the TAP's node), POST to the TAP's API, IS-12 set, send MIDI, show, log
 *
 * Generated (the palette's lower half, rebuilt when the inventory's shape moves): one category per tally group (every
 * tally as a ready block), the WILD IS-07 senders and TALLY IN, every IS-12 device (this TAP's /api paths, and each
 * device opened: its properties), PARAMETERS (the TAP's parameter registry, /api/params: each module's parameters by
 * name, each with its trigger, value, MIDI out and MIDI in pair; an older TAP: any value of its API by JSON pointer),
 * and the TAP's MIDI ports.
 */

import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as En from 'blockly/msg/en';
import { inventory, registryModules, tallyGroups } from './inventory';
import { shown } from '../../app/params';
import { tap } from './engine';

Blockly.setLocale(En as unknown as { [key: string]: string });

/** The category hues (Scratch's convention: events yellow, control orange, logic green, numbers blue, out pink). */
export const HUE = { events: '#d9a400', logic: '#3f9b4a', control: '#d9781a', numbers: '#3a78c2', out: '#c4407a', tally: '#7a5bd1', is07: '#1f8f8a', is12: '#4f6b8a', midi: '#9a4fb0' };

const defs: any[] = [
  // ── EVENTS (hats: the theme gives them the Scratch cap) ──
  { type: 'wbs_when_tally', message0: 'when tally %1 turns %2', args0: [
    { type: 'field_input', name: 'PATH', text: 'faders/*/CH ON' },
    { type: 'field_dropdown', name: 'EDGE', options: [['on', 'on'], ['off', 'off'], ['either way', 'change']] }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs the blocks under it when the tally (or, with *, any tally that matches) turns on, off, or either way.' },
  { type: 'wbs_when_every', message0: 'every %1 ms', args0: [{ type: 'field_number', name: 'MS', value: 500, min: 50, max: 3600000 }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs the blocks under it again and again (a loop with a beat). 50 ms at the fastest.' },
  { type: 'wbs_when_start', message0: 'when this program starts', nextStatement: null, style: 'wbs_event', tooltip: 'Runs once, when the program is set to SIMULATE or ARMED.' },
  { type: 'wbs_when_midi', message0: 'when MIDI %1 %2 on channel %3 from %4', args0: [
    { type: 'field_dropdown', name: 'KIND', options: [['CC', 'cc'], ['note', 'note']] },
    { type: 'field_number', name: 'NUM', value: 60, min: 0, max: 127, precision: 1 },
    { type: 'field_number', name: 'CH', value: 1, min: 1, max: 16, precision: 1 },
    { type: 'field_input', name: 'PORT', text: '*' }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs when a MIDI control change or note comes in. PORT * = any input. Its value is in “MIDI value”.' },
  { type: 'wbs_when_is07', message0: 'when IS-07 source %1 changes', args0: [{ type: 'field_input', name: 'SOURCE', text: '' }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs when an IS-07 sender heard on the network (WILD) changes its state.' },
  { type: 'wbs_when_is12', message0: 'when IS-12 %1 object %2 property %3 changes', args0: [
    { type: 'field_input', name: 'HREF', text: '' },
    { type: 'field_number', name: 'OID', value: 1, min: 1, precision: 1 },
    { type: 'field_input', name: 'PROP', text: '' }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs when a property of an IS-12 device changes (the TAP’s controller keeps the device open while this program runs).' },
  { type: 'wbs_when_api', message0: 'when API %1 value %2 changes', args0: [{ type: 'field_input', name: 'PATH', text: '/api/faders' }, { type: 'field_input', name: 'PTR', text: '/channels/0/level_db' }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs when a value of the TAP’s API changes (read once a second while the program runs). The value is in “MIDI value” too, for MIDI out.' },

  // ── LOGIC ──
  { type: 'wbs_tally', message0: 'tally %1', args0: [{ type: 'field_input', name: 'PATH', text: '' }], output: 'Boolean', style: 'wbs_tally', tooltip: 'True while this tally is on.' },
  { type: 'wbs_any_of', message0: '%1 of %2', args0: [
    { type: 'field_dropdown', name: 'HOW', options: [['any', 'any'], ['all', 'all']] },
    { type: 'field_input', name: 'PATH', text: 'faders/*/CH ON' }], output: 'Boolean', style: 'wbs_logic', tooltip: 'True if any (or all) of the tallies that match are on. * = one part of the path.' },
  { type: 'wbs_xor', message0: '%1 xor %2', args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }, { type: 'input_value', name: 'B', check: 'Boolean' }],
    inputsInline: true, output: 'Boolean', style: 'wbs_logic', tooltip: 'True when exactly one of the two is true.' },
  { type: 'wbs_edge', message0: '%1 just turned %2', args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }, { type: 'field_dropdown', name: 'EDGE', options: [['on', 'on'], ['off', 'off']] }],
    inputsInline: true, output: 'Boolean', style: 'wbs_logic', tooltip: 'True only the first time it is asked after the value turned on (or off): an edge.' },
  { type: 'wbs_held', message0: '%1 held for %2 ms', args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }, { type: 'field_number', name: 'MS', value: 2000, min: 0 }],
    inputsInline: true, output: 'Boolean', style: 'wbs_logic', tooltip: 'True once the value has stayed true this long (a debounce).' },
  { type: 'wbs_my_tally', message0: 'my tally %1', args0: [{ type: 'field_input', name: 'NAME', text: 'ON AIR' }], output: 'Boolean', style: 'wbs_out', tooltip: 'The value of one of this program’s own tallies.' },

  // ── CONTROL ──
  { type: 'wbs_wait', message0: 'wait %1 ms', args0: [{ type: 'field_number', name: 'MS', value: 1000, min: 0, max: 3600000 }],
    previousStatement: null, nextStatement: null, style: 'wbs_control', tooltip: 'Waits, then goes on with the blocks under it.' },
  { type: 'wbs_flip', message0: 'flip my tally %1', args0: [{ type: 'field_input', name: 'NAME', text: 'BLINK' }],
    previousStatement: null, nextStatement: null, style: 'wbs_control', tooltip: 'On becomes off, off becomes on (a T flip-flop). Published as an IS-07 source.' },
  { type: 'wbs_latch', message0: 'latch my tally %1 set %2 reset %3', args0: [
    { type: 'field_input', name: 'NAME', text: 'LATCH' }, { type: 'input_value', name: 'SET', check: 'Boolean' }, { type: 'input_value', name: 'RESET', check: 'Boolean' }],
    previousStatement: null, nextStatement: null, style: 'wbs_control', tooltip: 'Turns on when SET is true and stays on until RESET is true (an SR latch).' },

  // ── NUMBERS ──
  { type: 'wbs_midi_value', message0: 'MIDI value', output: 'Number', style: 'wbs_numbers', tooltip: 'The value (0–127) of the MIDI message that started this script.' },
  { type: 'wbs_scale', message0: 'scale %1 from %2 – %3 to %4 – %5', args0: [
    { type: 'input_value', name: 'X', check: 'Number' },
    { type: 'field_number', name: 'A', value: 0 }, { type: 'field_number', name: 'B', value: 127 },
    { type: 'field_number', name: 'C', value: -60 }, { type: 'field_number', name: 'D', value: 10 }],
    inputsInline: true, output: 'Number', style: 'wbs_numbers', tooltip: 'Maps a value from one range onto another (MIDI 0–127 onto a fader’s dB, for example). Clamped.' },
  { type: 'wbs_is12_value', message0: 'IS-12 %1 object %2 property %3', args0: [
    { type: 'field_input', name: 'HREF', text: '' }, { type: 'field_number', name: 'OID', value: 1, min: 1, precision: 1 }, { type: 'field_input', name: 'PROP', text: '' }],
    output: null, style: 'wbs_is12', tooltip: 'A property of an IS-12 device, as the TAP’s controller last read it.' },
  { type: 'wbs_is07_value', message0: 'IS-07 source %1', args0: [{ type: 'field_input', name: 'SOURCE', text: '' }], output: null, style: 'wbs_is07', tooltip: 'The state of an IS-07 sender heard on the network (WILD), or TALLY IN: the outside source the IS-07 module subscribes to.' },
  { type: 'wbs_api_value', message0: 'API %1 value %2', args0: [{ type: 'field_input', name: 'PATH', text: '/api/faders' }, { type: 'field_input', name: 'PTR', text: '/channels/0/level_db' }],
    output: null, style: 'wbs_numbers', tooltip: 'Any value of the TAP’s API: a GET path and a JSON pointer into its answer.' },

  // ── OUT ──
  { type: 'wbs_set_tally', message0: 'set my tally %1 to %2', args0: [{ type: 'field_input', name: 'NAME', text: 'ON AIR' }, { type: 'input_value', name: 'V' }],
    previousStatement: null, nextStatement: null, style: 'wbs_out', tooltip: 'Publishes a tally of this program’s own (logic/<program>/<name>) as an IS-07 source on the TAP’s node, for anything on the network to follow.' },
  { type: 'wbs_post', message0: 'POST %1 %2', args0: [{ type: 'field_input', name: 'PATH', text: '/api/' }, { type: 'field_input', name: 'BODY', text: '{}' }],
    previousStatement: null, nextStatement: null, style: 'wbs_out', tooltip: 'Calls the TAP’s API, exactly as the console’s own key would (ARMED only). $v in the body = the MIDI value.' },
  { type: 'wbs_is12_set', message0: 'IS-12 set %1 object %2 property %3.%4 to %5', args0: [
    { type: 'field_input', name: 'HREF', text: '' }, { type: 'field_number', name: 'OID', value: 4, min: 1, precision: 1 },
    { type: 'field_number', name: 'LEVEL', value: 1, min: 1, precision: 1 }, { type: 'field_number', name: 'INDEX', value: 6, min: 1, precision: 1 }, { type: 'input_value', name: 'V' }],
    previousStatement: null, nextStatement: null, style: 'wbs_is12', tooltip: 'Sets a property on an IS-12 device through the TAP’s controller (ARMED only).' },
  { type: 'wbs_midi_send', message0: 'send MIDI %1 %2 value %3 on channel %4 to %5', args0: [
    { type: 'field_dropdown', name: 'KIND', options: [['CC', 'cc'], ['note', 'note']] },
    { type: 'field_number', name: 'NUM', value: 60, min: 0, max: 127, precision: 1 },
    { type: 'input_value', name: 'V' },
    { type: 'field_number', name: 'CH', value: 1, min: 1, max: 16, precision: 1 },
    { type: 'field_input', name: 'PORT', text: '*' }],
    inputsInline: true, previousStatement: null, nextStatement: null, style: 'wbs_midi', tooltip: 'Sends a MIDI control change (or note on / off: value 0 = off) to an output. PORT * = every output.' },
  { type: 'wbs_show', message0: 'show %1', args0: [{ type: 'input_value', name: 'V' }], previousStatement: null, nextStatement: null, style: 'wbs_out', tooltip: 'Writes on the LOGIC screen.' },
];

let defined = false;
/** The blocks, once. Event blocks keep no previous connection: Scratch's hat. */
export function defineBlocks(): void {
  if (defined) return;
  defined = true;
  Blockly.common.defineBlocksWithJsonArray(defs);
}

/** #rrggbb darker by k (0…1: 0 black, 1 the same) */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.round(x * k).toString(16).padStart(2, '0'));
  return `#${c.join('')}`;
}

/** The theme: Scratch hues, the console's own plate and ink for the workspace. */
export function logicTheme(host: HTMLElement): Blockly.Theme {
  const css = getComputedStyle(host);
  // a token may be a gradient or a picture (the plates): its first colour, as #rrggbb (Blockly takes nothing else)
  const v = (n: string, d: string) => css.getPropertyValue(n).match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i)?.[0] ?? d;
  const style = (c: string, hat = false) => ({ colourPrimary: c, colourSecondary: c, colourTertiary: shade(c, 0.6), ...(hat ? { hat: 'cap' } : {}) });
  return Blockly.Theme.defineTheme(`wbs-logic-${Math.random().toString(36).slice(2, 7)}`, {
    name: 'wbs-logic',
    base: Blockly.Themes.Classic,
    blockStyles: {
      wbs_event: style(HUE.events, true), wbs_logic: style(HUE.logic), wbs_control: style(HUE.control), wbs_numbers: style(HUE.numbers),
      wbs_out: style(HUE.out), wbs_tally: style(HUE.tally), wbs_is07: style(HUE.is07), wbs_is12: style(HUE.is12), wbs_midi: style(HUE.midi),
      logic_blocks: style(HUE.logic), loop_blocks: style(HUE.control), math_blocks: style(HUE.numbers), text_blocks: style(HUE.numbers),
    },
    categoryStyles: {},
    componentStyles: {
      workspaceBackgroundColour: v('--wbs-bay-bg', '#1b1f24'),
      toolboxBackgroundColour: v('--wbs-plate', '#2b3038'),
      toolboxForegroundColour: v('--wbs-ink', '#e6eaee'),
      flyoutBackgroundColour: v('--wbs-plate', '#2b3038'),
      flyoutForegroundColour: v('--wbs-ink', '#e6eaee'),
      flyoutOpacity: 0.96,
      scrollbarColour: v('--wbs-edge', '#555c66'),
      insertionMarkerColour: '#ffffff',
      insertionMarkerOpacity: 0.3,
      cursorColour: v('--wbs-legend', '#ffd24a'),
    },
    fontStyle: { family: "'Helvetica Neue', Helvetica, Arial, sans-serif", weight: '700', size: 11 },
    startHats: true,
  });
}

const b = (type: string, fields: Record<string, unknown> = {}, inputs?: Record<string, unknown>) => ({ kind: 'block', type, fields, ...(inputs ? { inputs } : {}) });
const TRUE = { V: { shadow: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } } };
const num = (n: number) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });

/** The palette: the hand-made set, then the generated categories (filled when opened, from the inventory). */
export function toolbox(): Blockly.utils.toolbox.ToolboxDefinition {
  return {
    kind: 'categoryToolbox',
    contents: [
      { kind: 'category', name: 'EVENTS', colour: HUE.events, contents: [
        b('wbs_when_start'), b('wbs_when_every'), b('wbs_when_tally'), b('wbs_when_midi'), b('wbs_when_is07', { SOURCE: 'TALLY IN' }), b('wbs_when_is12'), b('wbs_when_api')] },
      { kind: 'category', name: 'LOGIC', colour: HUE.logic, contents: [
        b('logic_negate'), b('logic_operation'), b('wbs_xor'), b('logic_compare'), b('logic_boolean'),
        b('wbs_any_of'), b('wbs_edge'), b('wbs_held'), b('wbs_tally'), b('wbs_my_tally')] },
      { kind: 'category', name: 'CONTROL', colour: HUE.control, contents: [
        b('controls_if'), { kind: 'block', type: 'controls_if', extraState: { hasElse: true } },
        b('controls_repeat_ext', {}, { TIMES: num(4) }), b('controls_whileUntil'), b('wbs_wait'), b('wbs_flip'), b('wbs_latch')] },
      { kind: 'category', name: 'NUMBERS', colour: HUE.numbers, contents: [
        b('math_number'), b('math_arithmetic'), b('wbs_scale'), b('wbs_midi_value'), b('wbs_api_value'), b('text')] },
      { kind: 'category', name: 'OUT', colour: HUE.out, contents: [
        b('wbs_set_tally', {}, TRUE), b('wbs_show'), b('wbs_post'), b('wbs_midi_send', {}, { V: num(127) }), b('wbs_is12_set', {}, { V: num(0) })] },
      { kind: 'sep' },
      { kind: 'category', name: 'TALLIES', colour: HUE.tally, custom: 'WBS_TALLIES' },
      { kind: 'category', name: 'IS-07 IN', colour: HUE.is07, custom: 'WBS_IS07' },
      { kind: 'category', name: 'IS-12', colour: HUE.is12, custom: 'WBS_IS12' },
      { kind: 'category', name: 'PARAMETERS', colour: HUE.numbers, custom: 'WBS_PARAMS' },
      { kind: 'category', name: 'MIDI', colour: HUE.midi, custom: 'WBS_MIDI' },
    ],
  } as Blockly.utils.toolbox.ToolboxDefinition;
}

// the flyout's items (blocks, labels, buttons) as Blockly's JSON
type Flyout = any[];
const label = (text: string) => ({ kind: 'label', text });
/** How many of one group a flyout lists before it says "…and n more" (a flyout of 2,660 blocks is no use to anyone). */
const PER_GROUP = 60;

/** The generated categories. `group` = the tally group TALLIES shows (null: the list of groups). */
export function registerGenerated(ws: Blockly.WorkspaceSvg, state: { group: string | null; is12: string | null; api: string | null }, openIs12: (href: string) => void, openApi: (path: string) => void): void {
  ws.registerToolboxCategoryCallback('WBS_TALLIES', () => {
    const out: Flyout = [];
    const groups = tallyGroups();
    if (!groups.length) return [label(inventory.online ? 'No tallies yet: open a view and its lamps become tallies.' : 'NO TAP: the tallies live in the Ward-Beck Audio Tap.')];
    if (!state.group) {
      out.push(label(`${inventory.tallies.size} tallies in ${groups.length} groups. Pick a group:`));
      for (const [g, paths] of groups) out.push({ kind: 'button', text: `${g.toUpperCase()}  ${paths.length}`, callbackkey: `WBS_GROUP:${g}` });
      return out;
    }
    const paths = groups.find(([g]) => g === state.group)?.[1] ?? [];
    out.push({ kind: 'button', text: '◀ ALL GROUPS', callbackkey: 'WBS_GROUP:' });
    out.push(b('wbs_when_tally', { PATH: `${state.group}/**`, EDGE: 'change' }), b('wbs_any_of', { HOW: 'any', PATH: `${state.group}/**` }));
    for (const p of paths.slice(0, PER_GROUP)) out.push(b('wbs_when_tally', { PATH: p, EDGE: 'on' }), b('wbs_tally', { PATH: p }));
    if (paths.length > PER_GROUP) out.push(label(`…and ${paths.length - PER_GROUP} more: type the path, or use * (${state.group}/*/CH ON).`));
    return out;
  });
  ws.registerToolboxCategoryCallback('WBS_IS07', () => {
    const out: Flyout = [label('TALLY IN: the outside IS-07 source the IS-07 module subscribes to (pick it in NMOS IS-07):'),
      b('wbs_when_is07', { SOURCE: 'TALLY IN' }), b('wbs_is07_value', { SOURCE: 'TALLY IN' }), label('IS-07 senders heard on the network (WILD):')];
    if (!inventory.wild.length) out.push(label('None heard yet. Any that appear get their blocks here.'));
    for (const w of inventory.wild) out.push(b('wbs_when_is07', { SOURCE: w.id }), b('wbs_is07_value', { SOURCE: w.id }));
    out.push(label('This program’s own tallies go out as IS-07 sources:'), b('wbs_set_tally', {}, TRUE));
    return out;
  });
  ws.registerToolboxCategoryCallback('WBS_IS12', () => {
    const out: Flyout = [];
    if (state.is12) {
      const href = state.is12;
      out.push({ kind: 'button', text: '◀ ALL DEVICES', callbackkey: 'WBS_IS12:' });
      const objs = inventory.is12Objects.get(href) ?? [];
      if (!objs.length) out.push(label('Opening the device… (the TAP’s controller reads it; come back in a moment)'));
      for (const o of objs) {
        if (o.role === 'root' || /Manager$/.test(o.className)) continue;
        out.push(label(`${o.role} (${o.className}, object ${o.oid})`));
        for (const p of o.props) {
          if (p.id.level === 1) continue; // NcObject's own (classId, oid, owner…)
          out.push(b('wbs_when_is12', { HREF: href, OID: o.oid, PROP: p.name }), b('wbs_is12_value', { HREF: href, OID: o.oid, PROP: p.name }));
          if (!p.readOnly) out.push(b('wbs_is12_set', { HREF: href, OID: o.oid, LEVEL: p.id.level, INDEX: p.id.index }, { V: num(0) }));
        }
      }
      return out;
    }
    out.push(label('This TAP’s own modules: each /api path, as the console’s keys call it:'));
    for (const x of inventory.is12Blocks.filter((x) => x.post)) out.push(b('wbs_post', { PATH: x.path, BODY: '{}' }));
    out.push(label('IS-12 devices heard (open one for its properties):'));
    for (const e of inventory.is12Endpoints) out.push({ kind: 'button', text: `${e.mine ? '● ' : ''}${e.label}`, callbackkey: `WBS_IS12:${e.href}` });
    if (!inventory.is12Endpoints.length) out.push(label('None heard yet.'));
    return out;
  });
  ws.registerToolboxCategoryCallback('WBS_MIDI', () => {
    const out: Flyout = [];
    out.push(label(tap.midiIn.length ? `MIDI in (heard by the TAP): ${tap.midiIn.join(' · ')}` : 'No MIDI input on the TAP’s computer.'));
    for (const p of tap.midiIn) out.push(b('wbs_when_midi', { KIND: 'cc', NUM: 7, CH: 1, PORT: p }), b('wbs_when_midi', { KIND: 'note', NUM: 60, CH: 1, PORT: p }));
    if (!tap.midiIn.length) out.push(b('wbs_when_midi'));
    out.push(b('wbs_midi_value'), b('wbs_scale', {}, { X: { block: { type: 'wbs_midi_value' } } }));
    out.push(label(tap.midiOut.length ? `MIDI out: ${tap.midiOut.join(' · ')}` : 'No MIDI output on the TAP’s computer.'));
    for (const p of tap.midiOut) out.push(b('wbs_midi_send', { KIND: 'cc', NUM: 20, CH: 1, PORT: p }, { V: num(127) }));
    if (!tap.midiOut.length) out.push(b('wbs_midi_send', {}, { V: num(127) }));
    out.push(label('MIDI LEARN (the key on the LOGIC bar): move a control on the surface and its block lands on the canvas.'));
    out.push(label('MIDI for any parameter: open PARAMETERS, pick a value, and take its MIDI out / MIDI in pair.'));
    return out;
  });
  ws.registerToolboxCategoryCallback('WBS_PARAMS', () => {
    const out: Flyout = [];
    // the registry (docs/LOGIC.md §5): every parameter by its name, its read and its write from the module itself
    const mods = registryModules();
    if (mods.length) {
      const pick = state.api?.startsWith('mod:') ? state.api.slice(4) : null;
      const list = pick ? mods.find(([m]) => m === pick)?.[1] : undefined;
      if (!list) {
        out.push(label('The TAP’s parameters, module by module (each also an IS-07 tally and an IS-12 object). Pick a module:'));
        for (const [m, ps] of mods) out.push({ kind: 'button', text: `${m.toUpperCase()} (${ps.length})`, callbackkey: `WBS_API:mod:${m}` });
        return out;
      }
      out.push({ kind: 'button', text: '◀ ALL MODULES', callbackkey: 'WBS_API:' });
      out.push(label(`${pick!.toUpperCase()}: ${list.length} parameters. Each: its trigger, its value, MIDI out (CC 1 scaled from its range), MIDI in (CC 1 → its POST; $v = the MIDI value):`));
      list.slice(0, 120).forEach((p) => {
        out.push(label(`${p.label} = ${shown(p)}${p.on_air ? ' · ON AIR (needs ARM)' : ''}`));
        if (p.get) {
          out.push(b('wbs_when_api', { PATH: p.get.path, PTR: p.get.pointer }), b('wbs_api_value', { PATH: p.get.path, PTR: p.get.pointer }));
          const lo = p.kind === 'number' ? p.min ?? 0 : 0, hi = p.kind === 'number' ? p.max ?? 1 : 1;
          out.push({ kind: 'block', type: 'wbs_when_api', fields: { PATH: p.get.path, PTR: p.get.pointer }, next: { block: { type: 'wbs_midi_send', fields: { KIND: 'cc', NUM: 1, CH: 1, PORT: '*' },
            inputs: { V: { block: { type: 'wbs_scale', fields: { A: lo, B: hi, C: 0, D: 127 }, inputs: { X: { block: { type: 'wbs_api_value', fields: { PATH: p.get.path, PTR: p.get.pointer } } } } } } } } } });
        }
        if (p.set) out.push({ kind: 'block', type: 'wbs_when_midi', fields: { KIND: 'cc', NUM: 1, CH: 1, PORT: '*' }, next: { block: { type: 'wbs_post', fields: { PATH: p.set.path, BODY: p.set.body } } } });
      });
      if (list.length > 120) out.push(label(`…and ${list.length - 120} more: GET /api/params?module=${pick} lists them all.`));
      return out;
    }
    if (state.api) {
      const path = state.api;
      out.push({ kind: 'button', text: '◀ ALL PATHS', callbackkey: 'WBS_API:' });
      const vals = inventory.params.get(path);
      if (!vals) { out.push(label('Reading…')); return out; }
      out.push(label(`${path}: ${vals.length} values. Each: its trigger, its value, MIDI out (CC 1 scaled), MIDI in (CC 1 → POST, edit the body):`));
      vals.slice(0, 80).forEach(([ptr, v]) => {
        out.push(label(`${ptr} = ${JSON.stringify(v)}`));
        out.push(b('wbs_when_api', { PATH: path, PTR: ptr }), b('wbs_api_value', { PATH: path, PTR: ptr }));
        const lo = typeof v === 'number' ? Math.min(0, Math.floor(v * 2)) : 0, hi = typeof v === 'number' ? Math.max(1, Math.ceil(Math.abs(v) * 2)) : 1;
        out.push({ kind: 'block', type: 'wbs_when_api', fields: { PATH: path, PTR: ptr }, next: { block: { type: 'wbs_midi_send', fields: { KIND: 'cc', NUM: 1, CH: 1, PORT: '*' },
          inputs: { V: { block: { type: 'wbs_scale', fields: { A: lo, B: hi, C: 0, D: 127 }, inputs: { X: { block: { type: 'wbs_api_value', fields: { PATH: path, PTR: ptr } } } } } } } } } });
        out.push({ kind: 'block', type: 'wbs_when_midi', fields: { KIND: 'cc', NUM: 1, CH: 1, PORT: '*' }, next: { block: { type: 'wbs_post', fields: { PATH: path, BODY: '{"value": $v}' } } } });
      });
      if (vals.length > 80) out.push(label(`…and ${vals.length - 80} more: type the pointer in a block.`));
      return out;
    }
    out.push(label('Any value of the TAP’s API. Pick a path:'));
    for (const x of inventory.is12Blocks.filter((x) => x.get)) out.push({ kind: 'button', text: x.path, callbackkey: `WBS_API:${x.path}` });
    if (!inventory.is12Blocks.length) out.push(label(inventory.online ? 'Reading the TAP’s paths…' : 'NO TAP'));
    return out;
  });
  const refresh = () => { const tb = ws.getToolbox(); tb?.refreshSelection(); };
  ws.registerButtonCallback('WBS_GROUP:', () => { state.group = null; refresh(); });
  for (const [g] of tallyGroups()) ws.registerButtonCallback(`WBS_GROUP:${g}`, () => { state.group = g; refresh(); });
  ws.registerButtonCallback('WBS_IS12:', () => { state.is12 = null; refresh(); });
  ws.registerButtonCallback('WBS_API:', () => { state.api = null; refresh(); });
  for (const x of inventory.is12Blocks.filter((x) => x.get)) ws.registerButtonCallback(`WBS_API:${x.path}`, () => { state.api = x.path; openApi(x.path); refresh(); });
  for (const [m] of registryModules()) ws.registerButtonCallback(`WBS_API:mod:${m}`, () => { state.api = `mod:${m}`; refresh(); });
  for (const e of inventory.is12Endpoints) ws.registerButtonCallback(`WBS_IS12:${e.href}`, () => { state.is12 = e.href; openIs12(e.href); refresh(); });
}
