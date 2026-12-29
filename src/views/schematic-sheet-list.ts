/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The list of the SCHEMATIC sheets: each sheet, its URL (Uniform Resource Locator) on the TAP and the function that draws it.
 *
 * Why a separate file: the sheet list is data, and the view (schematic-view.ts) is the desk and the editor. A new
 * rack gets its sheet here, without a change to the view. schematic-view.ts uses it. The drawing functions are in
 * schematic-sheets.ts.
 */

import { mixer, fadersMixer, summingMixer, premixMixer, podsMixer, a566Mixer, placeMixer, insertsMixer, recorderMixer, intercom, intercomStations, signalMap, type Drawn } from './schematic-sheets';
import { blockDiagramSvg, DIAGRAM_WIDTH, TITLE_BLOCK_ROOM, SYSTEM_BLOCKS, INTERCOM_BLOCKS, type BlockDiagram } from './xtm/lib/flow-blocks';
import { panelSheet, crewSheet } from './schematic-crew';
import { catalogue, current, patchOf } from '../modules/venue/pick';
import { CHANNELS } from '../../SUB MODULE - Faders.WBSps.ca/web/faders';

/** A JSON (JavaScript Object Notation) answer of the TAP. */
export type Json = Record<string, any>;
/**
 * One sheet: its key, its name, its URL on the TAP and how it is drawn. `always`: draw it from its defaults when the
 * TAP has no answer. `kind`: the third line of the title block (else the view's own: MIXER · EXTERNAL CONTROL …).
 */
export interface SheetDefinition { key: string; name: string; api?: string; draw?: (answer: Json) => Drawn; always?: boolean; kind?: string; /** A later section of a split rack (its I/O is on the first). */ more?: boolean }
/**
 * The SIGNAL MAP sheet: every flow of the Tap and what feeds it (schematic-signal-map.ts).
 *
 * Why: the user asked for it (user, 2026-12-13: "this signal map should be in the documentation AND should be a full
 * page experience like the schematics"). Drawn even with no Tap (always), so its PRELIMINARY stamp shows; no MOIP (Media over Internet Protocol) key
 * for now (user, 2026-12-17), only #signalmap (graph-view.ts) pins the desk to it.
 */
export const SIGNAL_MAP: SheetDefinition = { key: 'signalmap', name: 'SIGNAL MAP', api: '/api/graph', always: true, kind: 'EVERY FLOW · ORIGIN TO OUTPUT', draw: (answer) => signalMap(answer) };
/** The placement maps: the key and the sheet name. */
const PLACES: [string, string][] = [['stage', 'STAGE'], ['arena', 'ARENA'], ['stadium', 'STADIUM'], ['studio', 'STUDIO'], ['gathering', 'GATHERING'],
  ['audience', 'STUDIO AUDIENCE'], ['concerthall', 'CONCERT HALL'], ['openfield', 'OPEN FIELD'], ['bobsleigh', 'BOBSLEIGH'], ['tennis', 'TENNIS'],
  ['pingpong', 'PING PONG'], ['hockey', 'HOCKEY'], ['boxing', 'BOXING'], ['swimming', 'SWIMMING'], ['places', 'PLACES'], ['sports', 'SPORTS']];
/** Gives the picked placement map (lower-unit-switcher.ts PLACE_KEY), or the STAGE. */
const placeNow = (): [string, string] => {
  let pickedKey = '';
  try { pickedKey = localStorage.getItem('xtm.placement.v1') || ''; } catch { /* A private window has no localStorage. */ }
  return PLACES.find(([placeKey]) => placeKey === pickedKey) ?? PLACES[0];
};
/**
 * Gives a mixer sheet as wide as its strips need (150 each), beside its masters. A full insert rack is wider than 2560.
 *
 * Why: the user asked for wide sheets (user, 2026-12-10: "spread this out", "i love the ultra wide pages").
 */
const wide = (mixerSpecification: Parameters<typeof mixer>[0]) => {
  const busControlCount = mixerSpecification.buses.reduce((widest, bus) => Math.max(widest, bus.controls.length), 0);
  return mixer(mixerSpecification, Math.max(2560, 230 + mixerSpecification.strips.length * 150 + (mixerSpecification.buses.length ? 320 + busControlCount * 96 : 0)));
};
/** The channels on one sheet. Why: no schematic is larger than 24 channels; a bigger rack goes in sections of 16 (user,
 * 2026-12-19: "the schematic for 128 channels console should be split into sections of 16", "no schematic larger than
 * 24 channels"). */
const PER_SHEET = 16, MOST_ON_ONE_SHEET = 24;
/**
 * Gives the sheets of a rack: one sheet when it has MAX_ON_SHEET channels or fewer, else one sheet for each PER_SHEET,
 * "FADERS 1-16", "FADERS 17-32" … `most`: the most channels the rack can have (the sheet list is fixed before the Tap
 * answers); a section the Tap does not fill says so. The first section keeps the rack's key (SHEET_OF opens it).
 */
const sections = (key: string, name: string, api: string, most: number, makeMixer: (answer: Json) => Parameters<typeof mixer>[0], always = false): SheetDefinition[] => {
  if (most <= MOST_ON_ONE_SHEET) return [{ key, name, api, always, draw: (answer) => wide(makeMixer(answer)) }];
  return Array.from({ length: Math.ceil(most / PER_SHEET) }, (_, sheetIndex) => {
    const from = sheetIndex * PER_SHEET + 1, to = from + PER_SHEET - 1;
    return {
      key: sheetIndex ? `${key}-${from}` : key, name: `${name} ${from}-${to}`, api, always, more: sheetIndex > 0,
      draw: (answer: Json) => {
        const mixerSpecification = makeMixer(answer);
        if (mixerSpecification.strips.length <= MOST_ON_ONE_SHEET && sheetIndex === 0) return wide(mixerSpecification); // a small rack on this Tap: all on one sheet
        const strips = mixerSpecification.strips.slice(from - 1, to);
        if (!strips.length) return { width: 2560, height: 1400, body: '', notes: [`${name} ${from}-${to}: NO CHANNELS HERE ON THIS TAP (IT HAS ${mixerSpecification.strips.length}).`] };
        return wide({ ...mixerSpecification, strips });
      },
    };
  });
};
/** The sheets of the racks, each from its own URL on the TAP. */
export const RACKS: SheetDefinition[] = [
  ...sections('faders', 'FADERS', '/api/faders', CHANNELS, (answer) => fadersMixer(answer)),
  { key: 'summing', name: 'SUMMING', api: '/api/faders', draw: (answer) => wide(summingMixer(answer)) },
  { key: 'premix', name: 'PRE-MIX', api: '/api/premix', draw: (answer) => wide(premixMixer(answer)) },
  { key: 'pods', name: 'AUTOFADER', api: '/api/pods', draw: (answer) => wide(podsMixer(answer)) },
  { key: 'a566', name: 'A566', api: '/api/a566', draw: (answer) => wide(a566Mixer(answer)) },
  { key: 'coms', name: 'INTERCOM', api: '/api/coms', draw: (answer) => intercom(answer) },
  { key: 'coms-stations', name: 'STATIONS', api: '/api/coms', draw: (answer) => intercomStations(answer) },
  // what each panel has, and the crew and its groups (user, 2026-12-25: "the crew and panel definitions shall be a part of the documentation")
  { key: 'panels', name: 'PANELS', api: '/api/coms', always: true, kind: 'KEY ASSIGNMENTS', draw: () => panelSheet() },
  { key: 'crew', name: 'CREW', api: '/api/coms', always: true, kind: 'GROUPS · POSITIONS', draw: () => crewSheet() },
  // The processing racks and the recorder (user, 2026-12-09: "there are no pages in the schematic of the dynamics and
  // filters and reverb", "the recorder is not on the schematic").
  ...sections('filters', 'FILTERS', '/api/racks', 48, (answer) => insertsMixer('FILTERS', 'FILTERS', answer), true),
  ...sections('dynamics', 'DYNAMICS', '/api/racks', 48, (answer) => insertsMixer('DYNAMICS', 'DYNAMICS', answer), true),
  { key: 'echo', name: 'ECHO', api: '/api/racks', always: true, draw: (answer) => wide(insertsMixer('ECHO', 'ECHO · CROSSTALK', answer)) },
  { key: 'reverb', name: 'REVERB', api: '/api/racks', always: true, draw: (answer) => wide(insertsMixer('REVERB', 'REVERB · DELAY · DEFECTS', answer)) },
  { key: 'recorder', name: 'RECORDER', api: '/api/sprockets', always: true, draw: (answer) => wide(recorderMixer(answer)) },
  // One placement sheet, for the picked map (user, 2026-12-09: "one schematic", "the selected venue gets draw[n]").
  {
    key: 'placement', always: true,
    get name() { return placeNow()[1]; },
    get api() { return `/api/${placeNow()[0]}`; },
    draw: (answer) => {
      const [placeKey, placeName] = placeNow();
      // After the positions: the talkers through their announcer turrets, and the athletes (Placements.WBSps.ca).
      const placement = placeKey === 'sports' || placeKey === 'places' ? current(placeKey, catalogue(placeKey)) : null;
      const pat = placement ? placement.patch ?? [] : patchOf('venue', placeKey);
      const mixerSpecification = placeMixer(placeName, `/api/${placeKey}`, answer);
      // The size of the field: the time from each position to the centre point on the plan.
      if (mixerSpecification.map && placement) mixerSpecification.map.half = placement.half;
      // The patch table: each channel and its patch point. The positions: their flow from the network into `POS` n.
      // The talent: their turret, then the console. The athletes: direct to the console.
      const positionByNumber = new Map((mixerSpecification.map?.positions ?? []).map((position) => [position.positionNumber, position]));
      const flowOf = new Map(mixerSpecification.strips.map((strip, stripIndex) => [stripIndex + 1, strip.flow ?? '']));
      const channelRows: { ch: number; name: string; mic: string; at?: string; box?: string; to?: string }[] = pat.length ? pat : (mixerSpecification.map?.positions ?? []).map((position) => ({ ch: position.positionNumber, name: position.name, mic: '' }));
      const patch = channelRows.map((channelRow) => {
        const position = channelRow.ch <= 16 ? positionByNumber.get(channelRow.ch) : undefined;
        if (channelRow.ch <= 16) return { channel: channelRow.ch, name: position?.tape ? position.name : channelRow.name, tape: position?.tape, microphone: channelRow.mic, source: flowOf.get(channelRow.ch) || '—', point: `POS ${channelRow.ch}` };
        return { channel: channelRow.ch, name: channelRow.name, microphone: channelRow.mic, source: channelRow.at ?? '—', point: channelRow.box ? `${channelRow.box} → ${channelRow.to ?? 'CONSOLE'}` : channelRow.to ?? 'CONSOLE' };
      });
      return mixer({ ...mixerSpecification, talk: pat.filter((talker) => talker.box || talker.ch > 16).map((talker) => ({ ...talker, channel: talker.ch, microphone: talker.mic })), patch });
    },
  },
];
/**
 * The sheet that opens from the view of a rack: the view → the key of its sheet. All other views open the signal flow.
 *
 * Why: the user asked for it (user, 2026-12-09: "if I am in a rack and press the schematic button the schematics of it
 * should open up").
 */
export const SHEET_OF: Record<string, string> = {
  faders: 'faders', fadersroute: 'faders', summing: 'summing', premix: 'premix', p160: 'pods', a566: 'a566',
  coms: 'coms', ifb: 'coms', crew: 'crew', filters: 'filters', compressor: 'dynamics', echo: 'echo', reverb: 'reverb', sprockets: 'recorder',
  routing: 'routing', monitoring: 'outputs', distribution: 'outputs', signalmap: 'signalmap',
  stage: 'placement', sports: 'placement', places: 'placement', arena: 'placement', stadium: 'placement', studio: 'placement',
  gathering: 'placement', audience: 'placement', concerthall: 'placement', openfield: 'placement', bobsleigh: 'placement',
  tennis: 'placement', pingpong: 'placement', hockey: 'placement', boxing: 'placement', swimming: 'placement',
};
/**
 * A block diagram sheet (xtm/lib/flow-blocks.ts): high level, left to right. Drawn with or with no Tap.
 */
const blocks = (key: string, name: string, diagram: BlockDiagram): SheetDefinition => ({ key, name, api: '/api/faders', always: true, kind: 'BLOCK DIAGRAM',
  draw: () => { const drawn = blockDiagramSvg(diagram); return { width: DIAGRAM_WIDTH, height: drawn.height + TITLE_BLOCK_ROOM, body: drawn.body, notes: [] }; } });
/**
 * All the sheets, in order: the placement first (user, 2026-12-09: "the placement should be page 1"), then the signal
 * flow, the outputs, the routing, the racks, the I/O lists and the logic; the signal map (PRELIMINARY) the very last.
 */
export const SHEETS: SheetDefinition[] = [
  // pages 1 and 2 (user, 2026-12-24: "the first 2 pages of the documentation shall be" the system, then the intercom)
  blocks('system', 'SYSTEM', SYSTEM_BLOCKS), blocks('intercom-blocks', 'INTERCOM FLOW', INTERCOM_BLOCKS),
  RACKS.find((sheet) => sheet.key === 'placement')!, { key: 'flow', name: 'SIGNAL FLOW' }, { key: 'outputs', name: 'OUTPUTS' }, { key: 'routing', name: 'MIXER ROUTING' }, ...RACKS.filter((sheet) => sheet.key !== 'placement'),
  // The last pages: each input and output, patched or not, and its patch path. Then the logic (user, 2026-12-11).
  { key: 'inputlist', name: 'INPUT LIST' }, { key: 'outputlist', name: 'OUTPUT LIST' }, { key: 'logic', name: 'LOGIC' },
  // The SIGNAL MAP the absolute last page, stamped PRELIMINARY (user, 2026-12-17: "signal map should be shut off for now
  // it should just be the absolute last page")
  SIGNAL_MAP];
/** The index of the signal flow sheet. Why: this view draws it, not one URL. */
export const FLOW_SHEET_INDEX = SHEETS.findIndex((sheet) => sheet.key === 'flow');
