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
import * as englishMessages from 'blockly/msg/en';
import { inventory, registryModules, tallyGroups } from './inventory';
import { FieldPanel } from './field-panel';
import { shown } from '../../app/params';
import { tap } from './engine';
import { definitions } from './defs';

Blockly.setLocale(englishMessages as unknown as { [key: string]: string });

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
function shade(colour: string, factor: number): string {
  const packed = parseInt(colour.slice(1), 16);
  const channels = [packed >> 16, (packed >> 8) & 255, packed & 255].map((channel) => Math.round(channel * factor).toString(16).padStart(2, '0'));
  return `#${channels.join('')}`;
}

/** Gives the Blockly theme: the Scratch colours for the blocks, and the plate and ink of the console theme for the workspace. Why: the LOGIC view follows the theme. */
export function logicTheme(host: HTMLElement): Blockly.Theme {
  const css = getComputedStyle(host);
  // A token can be a gradient or a picture (the plates). Use its first colour, as #rrggbb (Blockly accepts only this).
  const token = (propertyName: string, fallback: string) => css.getPropertyValue(propertyName).match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i)?.[0] ?? fallback;
  const style = (colour: string, hat = false) => ({ colourPrimary: colour, colourSecondary: colour, colourTertiary: shade(colour, 0.6), ...(hat ? { hat: 'cap' } : {}) });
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
      workspaceBackgroundColour: token('--wbs-bay-bg', '#1b1f24'),
      toolboxBackgroundColour: token('--wbs-plate', '#2b3038'),
      toolboxForegroundColour: token('--wbs-ink', '#e6eaee'),
      flyoutBackgroundColour: token('--wbs-plate', '#2b3038'),
      flyoutForegroundColour: token('--wbs-ink', '#e6eaee'),
      flyoutOpacity: 0.96,
      scrollbarColour: token('--wbs-edge', '#555c66'),
      insertionMarkerColour: '#ffffff',
      insertionMarkerOpacity: 0.3,
      cursorColour: token('--wbs-legend', '#ffd24a'),
    },
    fontStyle: { family: "'Helvetica Neue', Helvetica, Arial, sans-serif", weight: '700', size: 11 },
    startHats: true,
  });
}

/** Gives a palette block with its fields and inputs. */
const paletteBlock = (type: string, fields: Record<string, unknown> = {}, inputs?: Record<string, unknown>) => ({ kind: 'block', type, fields, ...(inputs ? { inputs } : {}) });
/** A true shadow input. */
const TRUE = { V: { shadow: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } } };
/** Gives a number shadow input. */
const numberShadow = (number: number) => ({ shadow: { type: 'math_number', fields: { NUM: number } } });

/** Gives the palette: the fixed categories, then the generated categories (filled from the inventory when they open). Why: index.ts gives it to the workspace. */
export function toolbox(): Blockly.utils.toolbox.ToolboxDefinition {
  return {
    kind: 'categoryToolbox',
    contents: [
      { kind: 'category', name: 'EVENTS', colour: HUE.events, contents: [
        paletteBlock('wbs_when_start'), paletteBlock('wbs_when_every'), paletteBlock('wbs_when_tally'), paletteBlock('wbs_when_midi'), paletteBlock('wbs_when_is07', { SOURCE: 'TALLY IN' }), paletteBlock('wbs_when_is12'), paletteBlock('wbs_when_api')] },
      { kind: 'category', name: 'LOGIC', colour: HUE.logic, contents: [
        paletteBlock('logic_negate'), paletteBlock('logic_operation'), paletteBlock('wbs_xor'), paletteBlock('logic_compare'), paletteBlock('logic_boolean'),
        paletteBlock('wbs_any_of'), paletteBlock('wbs_edge'), paletteBlock('wbs_held'), paletteBlock('wbs_tally'), paletteBlock('wbs_my_tally')] },
      { kind: 'category', name: 'CONTROL', colour: HUE.control, contents: [
        paletteBlock('controls_if'), { kind: 'block', type: 'controls_if', extraState: { hasElse: true } },
        paletteBlock('controls_repeat_ext', {}, { TIMES: numberShadow(4) }), paletteBlock('controls_whileUntil'), paletteBlock('wbs_wait'), paletteBlock('wbs_flip'), paletteBlock('wbs_latch')] },
      { kind: 'category', name: 'NUMBERS', colour: HUE.numbers, contents: [
        paletteBlock('math_number'), paletteBlock('math_arithmetic'), paletteBlock('wbs_scale'), paletteBlock('wbs_midi_value'), paletteBlock('wbs_api_value'), paletteBlock('text')] },
      { kind: 'category', name: 'OUT', colour: HUE.out, contents: [
        paletteBlock('wbs_set_tally', {}, TRUE), paletteBlock('wbs_show'), paletteBlock('wbs_post'), paletteBlock('wbs_midi_send', {}, { V: numberShadow(127) }), paletteBlock('wbs_is12_set', {}, { V: numberShadow(0) })] },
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
export function registerGenerated(workspace: Blockly.WorkspaceSvg, state: { group: string | null; is12: string | null; api: string | null }, openIs12: (href: string) => void, openApi: (path: string) => void): void {
  workspace.registerToolboxCategoryCallback('WBS_PANEL', () => {
    // Each control of the TOUCH PANEL BUILDER as its actions: its event, its value, and the block that sets it.
    const out: Flyout = [{ kind: 'button', text: 'OPEN THE TOUCH PANEL BUILDER', callbackkey: 'WBS_PANEL_OPEN' }];
    if (!inventory.panel.length) return [...out, label(inventory.online ? 'No controls yet: add a button there, and its blocks come here.' : 'NO TAP: the touch panel lives in the Ward-Beck Audio Tap.')];
    let page = '';
    for (const control of inventory.panel) {
      if (control.page !== page) out.push(label(page = control.page));
      const fields = { CONTROL: control.id };
      if (control.kind === 'button') out.push(paletteBlock('wbs_when_panel', { ...fields, EDGE: 'press' }), paletteBlock('wbs_when_panel', { ...fields, EDGE: 'release' }));
      else if (control.kind !== 'lamp' && control.kind !== 'meter') out.push(paletteBlock('wbs_when_panel', { ...fields, EDGE: 'change' }));
      out.push(paletteBlock('wbs_panel_value', fields));
      // A meter or a lamp that follows a parameter cannot be set.
      if (control.path && (control.kind === 'lamp' || control.kind === 'meter')) continue;
      out.push(paletteBlock('wbs_panel_set', fields, control.kind === 'button' || control.kind === 'lamp' ? TRUE
        : { V: control.kind === 'selector' ? { shadow: { type: 'text', fields: { TEXT: control.options?.[0] ?? '' } } } : numberShadow(0) }));
    }
    return out;
  });
  workspace.registerButtonCallback('WBS_PANEL_OPEN', () => { location.hash = 'touchpanel'; });
  workspace.registerToolboxCategoryCallback('WBS_TALLIES', () => {
    const out: Flyout = [];
    const groups = tallyGroups();
    if (!groups.length) return [label(inventory.online ? 'No tallies yet: open a bucket and its lamps become tallies.' : 'NO TAP: the tallies live in the Ward-Beck Audio Tap.')];
    if (!state.group) {
      out.push(label(`${inventory.tallies.size} tallies in ${groups.length} groups. Pick a group:`));
      for (const [group, paths] of groups) out.push({ kind: 'button', text: `${group.toUpperCase()}  ${paths.length}`, callbackkey: `WBS_GROUP:${group}` });
      return out;
    }
    const paths = groups.find(([group]) => group === state.group)?.[1] ?? [];
    out.push({ kind: 'button', text: '◀ ALL GROUPS', callbackkey: 'WBS_GROUP:' });
    out.push(paletteBlock('wbs_when_tally', { PATH: `${state.group}/**`, EDGE: 'change' }), paletteBlock('wbs_any_of', { HOW: 'any', PATH: `${state.group}/**` }));
    for (const tallyPath of paths.slice(0, PER_GROUP)) out.push(paletteBlock('wbs_when_tally', { PATH: tallyPath, EDGE: 'on' }), paletteBlock('wbs_tally', { PATH: tallyPath }));
    if (paths.length > PER_GROUP) out.push(label(`…and ${paths.length - PER_GROUP} more: type the path, or use * (${state.group}/*/CH ON).`));
    return out;
  });
  workspace.registerToolboxCategoryCallback('WBS_IS07', () => {
    const out: Flyout = [label('TALLY IN: the outside IS-07 source the IS-07 module subscribes to (pick it in NMOS IS-07):'),
      paletteBlock('wbs_when_is07', { SOURCE: 'TALLY IN' }), paletteBlock('wbs_is07_value', { SOURCE: 'TALLY IN' }), label('IS-07 senders heard on the network (WILD):')];
    if (!inventory.wild.length) out.push(label('None heard yet. Any that appear get their blocks here.'));
    for (const sender of inventory.wild) out.push(paletteBlock('wbs_when_is07', { SOURCE: sender.id }), paletteBlock('wbs_is07_value', { SOURCE: sender.id }));
    out.push(label('This program’s own tallies go out as IS-07 sources:'), paletteBlock('wbs_set_tally', {}, TRUE));
    return out;
  });
  workspace.registerToolboxCategoryCallback('WBS_IS12', () => {
    const out: Flyout = [];
    if (state.is12) {
      const href = state.is12;
      out.push({ kind: 'button', text: '◀ ALL DEVICES', callbackkey: 'WBS_IS12:' });
      const objects = inventory.is12Objects.get(href) ?? [];
      if (!objects.length) out.push(label('Opening the device… (the TAP’s controller reads it; come back in a moment)'));
      for (const object of objects) {
        if (object.role === 'root' || /Manager$/.test(object.className)) continue;
        out.push(label(`${object.role} (${object.className}, object ${object.oid})`));
        for (const property of object.properties) {
          if (property.id.level === 1) continue; // The properties of NcObject itself (classId, oid, owner…).
          out.push(paletteBlock('wbs_when_is12', { HREF: href, OID: object.oid, PROP: property.name }), paletteBlock('wbs_is12_value', { HREF: href, OID: object.oid, PROP: property.name }));
          if (!property.readOnly) out.push(paletteBlock('wbs_is12_set', { HREF: href, OID: object.oid, LEVEL: property.id.level, INDEX: property.id.index }, { V: numberShadow(0) }));
        }
      }
      return out;
    }
    out.push(label('This TAP’s own modules: each /api path, as the console’s keys call it:'));
    for (const block of inventory.is12Blocks.filter((block) => block.post)) out.push(paletteBlock('wbs_post', { PATH: block.path, BODY: '{}' }));
    out.push(label('IS-12 devices heard (open one for its properties):'));
    for (const endpoint of inventory.is12Endpoints) out.push({ kind: 'button', text: `${endpoint.mine ? '● ' : ''}${endpoint.label}`, callbackkey: `WBS_IS12:${endpoint.href}` });
    if (!inventory.is12Endpoints.length) out.push(label('None heard yet.'));
    return out;
  });
  workspace.registerToolboxCategoryCallback('WBS_MIDI', () => {
    const out: Flyout = [];
    out.push(label(tap.midiIn.length ? `MIDI in (heard by the TAP): ${tap.midiIn.join(' · ')}` : 'No MIDI input on the TAP’s computer.'));
    for (const port of tap.midiIn) out.push(paletteBlock('wbs_when_midi', { KIND: 'cc', NUM: 7, CH: 1, PORT: port }), paletteBlock('wbs_when_midi', { KIND: 'note', NUM: 60, CH: 1, PORT: port }));
    if (!tap.midiIn.length) out.push(paletteBlock('wbs_when_midi'));
    out.push(paletteBlock('wbs_midi_value'), paletteBlock('wbs_scale', {}, { X: { block: { type: 'wbs_midi_value' } } }));
    out.push(label(tap.midiOut.length ? `MIDI out: ${tap.midiOut.join(' · ')}` : 'No MIDI output on the TAP’s computer.'));
    for (const port of tap.midiOut) out.push(paletteBlock('wbs_midi_send', { KIND: 'cc', NUM: 20, CH: 1, PORT: port }, { V: numberShadow(127) }));
    if (!tap.midiOut.length) out.push(paletteBlock('wbs_midi_send', {}, { V: numberShadow(127) }));
    out.push(label('MIDI LEARN (the key on the LOGIC bar): move a control on the surface and its block lands on the canvas.'));
    out.push(label('MIDI for any parameter: open PARAMETERS, pick a value, and take its MIDI out / MIDI in pair.'));
    return out;
  });
  workspace.registerToolboxCategoryCallback('WBS_PARAMS', () => {
    const out: Flyout = [];
    // The registry (docs/LOGIC.md §5): each parameter by its name, with its read and its write from the module itself.
    const mods = registryModules();
    if (mods.length) {
      const pick = state.api?.startsWith('mod:') ? state.api.slice(4) : null;
      const list = pick ? mods.find(([module]) => module === pick)?.[1] : undefined;
      if (!list) {
        out.push(label('The TAP’s parameters, module by module (each also an IS-07 tally and an IS-12 object). Pick a module:'));
        for (const [module, moduleParameters] of mods) out.push({ kind: 'button', text: `${module.toUpperCase()} (${moduleParameters.length})`, callbackkey: `WBS_API:mod:${module}` });
        return out;
      }
      out.push({ kind: 'button', text: '◀ ALL MODULES', callbackkey: 'WBS_API:' });
      out.push(label(`${pick!.toUpperCase()}: ${list.length} parameters. Each: its trigger, its value, MIDI out (CC 1 scaled from its range), MIDI in (CC 1 → its POST; $v = the MIDI value):`));
      list.slice(0, 120).forEach((parameter) => {
        out.push(label(`${parameter.label} = ${shown(parameter)}${parameter.on_air ? ' · ON AIR (needs ARM)' : ''}`));
        if (parameter.get) {
          out.push(paletteBlock('wbs_when_api', { PATH: parameter.get.path, PTR: parameter.get.pointer }), paletteBlock('wbs_api_value', { PATH: parameter.get.path, PTR: parameter.get.pointer }));
          const low = parameter.kind === 'number' ? parameter.min ?? 0 : 0, high = parameter.kind === 'number' ? parameter.max ?? 1 : 1;
          out.push({ kind: 'block', type: 'wbs_when_api', fields: { PATH: parameter.get.path, PTR: parameter.get.pointer }, next: { block: { type: 'wbs_midi_send', fields: { KIND: 'cc', NUM: 1, CH: 1, PORT: '*' },
            inputs: { V: { block: { type: 'wbs_scale', fields: { A: low, B: high, C: 0, D: 127 }, inputs: { X: { block: { type: 'wbs_api_value', fields: { PATH: parameter.get.path, PTR: parameter.get.pointer } } } } } } } } } });
        }
        if (parameter.set) out.push({ kind: 'block', type: 'wbs_when_midi', fields: { KIND: 'cc', NUM: 1, CH: 1, PORT: '*' }, next: { block: { type: 'wbs_post', fields: { PATH: parameter.set.path, BODY: parameter.set.body } } } });
      });
      if (list.length > 120) out.push(label(`…and ${list.length - 120} more: GET /api/params?module=${pick} lists them all.`));
      return out;
    }
    if (state.api) {
      const path = state.api;
      out.push({ kind: 'button', text: '◀ ALL PATHS', callbackkey: 'WBS_API:' });
      const values = inventory.params.get(path);
      if (!values) { out.push(label('Reading…')); return out; }
      out.push(label(`${path}: ${values.length} values. Each: its trigger, its value, MIDI out (CC 1 scaled), MIDI in (CC 1 → POST, edit the body):`));
      values.slice(0, 80).forEach(([pointer, found]) => {
        out.push(label(`${pointer} = ${JSON.stringify(found)}`));
        out.push(paletteBlock('wbs_when_api', { PATH: path, PTR: pointer }), paletteBlock('wbs_api_value', { PATH: path, PTR: pointer }));
        const low = typeof found === 'number' ? Math.min(0, Math.floor(found * 2)) : 0, high = typeof found === 'number' ? Math.max(1, Math.ceil(Math.abs(found) * 2)) : 1;
        out.push({ kind: 'block', type: 'wbs_when_api', fields: { PATH: path, PTR: pointer }, next: { block: { type: 'wbs_midi_send', fields: { KIND: 'cc', NUM: 1, CH: 1, PORT: '*' },
          inputs: { V: { block: { type: 'wbs_scale', fields: { A: low, B: high, C: 0, D: 127 }, inputs: { X: { block: { type: 'wbs_api_value', fields: { PATH: path, PTR: pointer } } } } } } } } } });
        out.push({ kind: 'block', type: 'wbs_when_midi', fields: { KIND: 'cc', NUM: 1, CH: 1, PORT: '*' }, next: { block: { type: 'wbs_post', fields: { PATH: path, BODY: '{"value": $v}' } } } });
      });
      if (values.length > 80) out.push(label(`…and ${values.length - 80} more: type the pointer in a block.`));
      return out;
    }
    out.push(label('Any value of the TAP’s API. Pick a path:'));
    for (const block of inventory.is12Blocks.filter((block) => block.get)) out.push({ kind: 'button', text: block.path, callbackkey: `WBS_API:${block.path}` });
    if (!inventory.is12Blocks.length) out.push(label(inventory.online ? 'Reading the TAP’s paths…' : 'NO TAP'));
    return out;
  });
  const refresh = () => { const tb = workspace.getToolbox(); tb?.refreshSelection(); };
  workspace.registerButtonCallback('WBS_GROUP:', () => { state.group = null; refresh(); });
  for (const [group] of tallyGroups()) workspace.registerButtonCallback(`WBS_GROUP:${group}`, () => { state.group = group; refresh(); });
  workspace.registerButtonCallback('WBS_IS12:', () => { state.is12 = null; refresh(); });
  workspace.registerButtonCallback('WBS_API:', () => { state.api = null; refresh(); });
  for (const block of inventory.is12Blocks.filter((block) => block.get)) workspace.registerButtonCallback(`WBS_API:${block.path}`, () => { state.api = block.path; openApi(block.path); refresh(); });
  for (const [module] of registryModules()) workspace.registerButtonCallback(`WBS_API:mod:${module}`, () => { state.api = `mod:${module}`; refresh(); });
  for (const endpoint of inventory.is12Endpoints) workspace.registerButtonCallback(`WBS_IS12:${endpoint.href}`, () => { state.is12 = endpoint.href; openIs12(endpoint.href); refresh(); });
}
