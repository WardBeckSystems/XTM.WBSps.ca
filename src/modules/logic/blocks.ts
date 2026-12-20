/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LOGIC blocks (docs/LOGIC.md §4) in Blockly: the set with the Scratch look (`zelos` renderer), the theme and the
 * palette.
 *
 *   EVENTS   Hats: when a tally turns on / off / changes, each n milliseconds, when MIDI (Musical Instrument Digital Interface) comes in, when an outside IS-07 source
 *            changes, when an IS-12 property changes, when the program starts.
 *   LOGIC    flip (not), and / or (from Blockly), xor, compare, the value of a tally, any of / all of, just turned
 *            on / off, held for n milliseconds.
 *   CONTROL  if / else, repeat n, repeat until (from Blockly), wait n milliseconds, flip / latch my tally.
 *   NUMBERS  numbers and sums (from Blockly), scale, MIDI value.
 *   OUT      set my tally (a new IS-07 source on the node of the TAP), POST to the API (Application Programming Interface) of the TAP, IS-12 set, send
 *            MIDI, show, log.
 *
 * The lower half of the palette is generated, and is built again when the shape of the inventory changes:
 * - one category for each tally group (each tally as a ready block),
 * - the WILD IS-07 senders and TALLY IN,
 * - each IS-12 device (the /api paths of this TAP, and the properties of each open device),
 * - PARAMETERS (the parameter registry of the TAP, /api/params): the parameters of each module by name, each with
 *   its trigger, value, MIDI out and MIDI in pair. With an older TAP: any value of its API by JSON (JavaScript Object Notation) pointer.
 * - the MIDI ports of the TAP.
 *
 * Why a separate file: only this file and index.ts load Blockly, and index.ts loads only when LOGIC opens.
 * Used by: index.ts.
 */

import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as En from 'blockly/msg/en';
import { inventory, registryModules, tallyGroups } from './inventory';
import { FieldPanel } from './field-panel';
import { shown } from '../../app/params';
import { tap } from './engine';
import { definitions } from './defs';

Blockly.setLocale(En as unknown as { [key: string]: string });

/** The colours of the categories (the Scratch convention: events yellow, control orange, logic green, numbers blue, out pink). */
export const HUE = { events: '#d9a400', logic: '#3f9b4a', control: '#d9781a', numbers: '#3a78c2', out: '#c4407a', tally: '#7a5bd1', is07: '#1f8f8a', is12: '#4f6b8a', midi: '#9a4fb0', panel: '#d0602e' };


/** True after the blocks are defined. */
let defined = false;
/** Defines the blocks in Blockly, one time. Event blocks have no previous connection: the Scratch hat. Why: index.ts calls it before it makes the workspace. */
export function defineBlocks(): void {
  if (defined) return;
  defined = true;
  Blockly.fieldRegistry.register('field_wbs_panel', FieldPanel);
  Blockly.common.defineBlocksWithJsonArray(definitions);
}

/** Makes #rrggbb darker by k (0…1: 0 = black, 1 = the same). */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.round(x * k).toString(16).padStart(2, '0'));
  return `#${c.join('')}`;
}

/** Gives the Blockly theme: the Scratch colours for the blocks, and the plate and ink of the console theme for the workspace. Why: the LOGIC view follows the theme. */
export function logicTheme(host: HTMLElement): Blockly.Theme {
  const css = getComputedStyle(host);
  // A token can be a gradient or a picture (the plates). Use its first colour, as #rrggbb (Blockly accepts only this).
  const v = (n: string, d: string) => css.getPropertyValue(n).match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i)?.[0] ?? d;
  const style = (c: string, hat = false) => ({ colourPrimary: c, colourSecondary: c, colourTertiary: shade(c, 0.6), ...(hat ? { hat: 'cap' } : {}) });
  return Blockly.Theme.defineTheme(`wbs-logic-${Math.random().toString(36).slice(2, 7)}`, {
    name: 'wbs-logic',
    base: Blockly.Themes.Classic,
    blockStyles: {
      wbs_event: style(HUE.events, true), wbs_logic: style(HUE.logic), wbs_control: style(HUE.control), wbs_numbers: style(HUE.numbers),
      wbs_out: style(HUE.out), wbs_tally: style(HUE.tally), wbs_is07: style(HUE.is07), wbs_is12: style(HUE.is12), wbs_midi: style(HUE.midi),
      wbs_panel: style(HUE.panel), wbs_panel_event: style(HUE.panel, true),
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

/** Gives a palette block with its fields and inputs. */
const b = (type: string, fields: Record<string, unknown> = {}, inputs?: Record<string, unknown>) => ({ kind: 'block', type, fields, ...(inputs ? { inputs } : {}) });
/** A true shadow input. */
const TRUE = { V: { shadow: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } } };
/** Gives a number shadow input. */
const num = (n: number) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });

/** Gives the palette: the fixed categories, then the generated categories (filled from the inventory when they open). Why: index.ts gives it to the workspace. */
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
      { kind: 'category', name: 'TOUCH PANEL', colour: HUE.panel, custom: 'WBS_PANEL' },
      { kind: 'category', name: 'TALLIES', colour: HUE.tally, custom: 'WBS_TALLIES' },
      { kind: 'category', name: 'IS-07 IN', colour: HUE.is07, custom: 'WBS_IS07' },
      { kind: 'category', name: 'IS-12', colour: HUE.is12, custom: 'WBS_IS12' },
      { kind: 'category', name: 'PARAMETERS', colour: HUE.numbers, custom: 'WBS_PARAMS' },
      { kind: 'category', name: 'MIDI', colour: HUE.midi, custom: 'WBS_MIDI' },
    ],
  } as Blockly.utils.toolbox.ToolboxDefinition;
}

/** The items of a flyout (blocks, labels, buttons) as Blockly JSON. */
type Flyout = any[];
/** Gives a label item. */
const label = (text: string) => ({ kind: 'label', text });
/** The number of tallies of one group that a flyout lists before it says "…and n more". Why: a flyout of 2,660 blocks is not usable. */
const PER_GROUP = 60;

/**
 * Registers the generated categories and their buttons on the workspace. `state.group`: the tally group that
 * TALLIES shows (null: the list of groups). `state.is12` and `state.api`: the open device and the open path.
 *
 * Why: index.ts calls it again when the shape of the inventory changes, so the palette shows the live inventory.
 */
export function registerGenerated(ws: Blockly.WorkspaceSvg, state: { group: string | null; is12: string | null; api: string | null }, openIs12: (href: string) => void, openApi: (path: string) => void): void {
  ws.registerToolboxCategoryCallback('WBS_PANEL', () => {
    // Each control of the TOUCH PANEL BUILDER as its actions: its event, its value, and the block that sets it.
    const out: Flyout = [{ kind: 'button', text: 'OPEN THE TOUCH PANEL BUILDER', callbackkey: 'WBS_PANEL_OPEN' }];
    if (!inventory.panel.length) return [...out, label(inventory.online ? 'No controls yet: add a button there, and its blocks come here.' : 'NO TAP: the touch panel lives in the Ward-Beck Audio Tap.')];
    let page = '';
    for (const c of inventory.panel) {
      if (c.page !== page) out.push(label(page = c.page));
      const f = { CONTROL: c.id };
      if (c.kind === 'button') out.push(b('wbs_when_panel', { ...f, EDGE: 'press' }), b('wbs_when_panel', { ...f, EDGE: 'release' }));
      else if (c.kind !== 'lamp' && c.kind !== 'meter') out.push(b('wbs_when_panel', { ...f, EDGE: 'change' }));
      out.push(b('wbs_panel_value', f));
      // A meter or a lamp that follows a parameter cannot be set.
      if (c.path && (c.kind === 'lamp' || c.kind === 'meter')) continue;
      out.push(b('wbs_panel_set', f, c.kind === 'button' || c.kind === 'lamp' ? TRUE
        : { V: c.kind === 'selector' ? { shadow: { type: 'text', fields: { TEXT: c.options?.[0] ?? '' } } } : num(0) }));
    }
    return out;
  });
  ws.registerButtonCallback('WBS_PANEL_OPEN', () => { location.hash = 'touchpanel'; });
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
          if (p.id.level === 1) continue; // The properties of NcObject itself (classId, oid, owner…).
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
    // The registry (docs/LOGIC.md §5): each parameter by its name, with its read and its write from the module itself.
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
