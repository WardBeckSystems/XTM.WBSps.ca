/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The list of the SCHEMATIC sheets: each sheet, its URL on the TAP and the function that draws it.
 *
 * Why a separate file: the sheet list is data, and the view (schematic-view.ts) is the desk and the editor. A new
 * rack gets its sheet here, without a change to the view. schematic-view.ts uses it. The drawing functions are in
 * schematic-sheets.ts.
 */

import { mixer, fadersMixer, summingMixer, premixMixer, podsMixer, a566Mixer, placeMixer, insertsMixer, recorderMixer, intercom, intercomStations, signalMap, type Drawn } from './schematic-sheets';
import { catalogue, current, patchOf } from '../modules/venue/pick';
import { CHANNELS } from '../../Faders.WBSps.ca/web/faders';

/** A JSON answer of the TAP. */
export type Json = Record<string, any>;
/**
 * One sheet: its key, its name, its URL on the TAP and how it is drawn. `always`: draw it from its defaults when the
 * TAP has no answer. `kind`: the third line of the title block (else the view's own: MIXER · EXTERNAL CONTROL …).
 */
export interface SheetDef { key: string; name: string; api?: string; draw?: (d: Json) => Drawn; always?: boolean; kind?: string; /** A later section of a split rack (its I/O is on the first). */ more?: boolean }
/**
 * The SIGNAL MAP sheet: every flow of the Tap and what feeds it (schematic-signal-map.ts).
 *
 * Why: the user asked for it (user, 2026-12-13: "this signal map should be in the documentation AND should be a full
 * page experience like the schematics"). Drawn even with no Tap (always), so its PRELIMINARY stamp shows; no MOIP key
 * for now (user, 2026-12-17), only #signalmap (graph-view.ts) pins the desk to it.
 */
export const SIGNAL_MAP: SheetDef = { key: 'signalmap', name: 'SIGNAL MAP', api: '/api/graph', always: true, kind: 'EVERY FLOW · ORIGIN TO OUTPUT', draw: (d) => signalMap(d) };
/** The placement maps: the key and the sheet name. */
const PLACES: [string, string][] = [['stage', 'STAGE'], ['arena', 'ARENA'], ['stadium', 'STADIUM'], ['studio', 'STUDIO'], ['gathering', 'GATHERING'],
  ['audience', 'STUDIO AUDIENCE'], ['concerthall', 'CONCERT HALL'], ['openfield', 'OPEN FIELD'], ['bobsleigh', 'BOBSLEIGH'], ['tennis', 'TENNIS'],
  ['pingpong', 'PING PONG'], ['hockey', 'HOCKEY'], ['boxing', 'BOXING'], ['swimming', 'SWIMMING'], ['places', 'PLACES'], ['sports', 'SPORTS']];
/** Gives the picked placement map (lower-unit-switcher.ts PLACE_KEY), or the STAGE. */
const placeNow = (): [string, string] => {
  let k = '';
  try { k = localStorage.getItem('xtm.placement.v1') || ''; } catch { /* A private window has no localStorage. */ }
  return PLACES.find(([v]) => v === k) ?? PLACES[0];
};
/**
 * Gives a mixer sheet as wide as its strips need (150 each), beside its masters. A full insert rack is wider than 2560.
 *
 * Why: the user asked for wide sheets (user, 2026-12-10: "spread this out", "i love the ultra wide pages").
 */
const wide = (m: Parameters<typeof mixer>[0]) => {
  const busCtl = m.buses.reduce((k, b) => Math.max(k, b.ctls.length), 0);
  return mixer(m, Math.max(2560, 230 + m.strips.length * 150 + (m.buses.length ? 320 + busCtl * 96 : 0)));
};
/** The channels on one sheet. Why: no schematic is larger than 24 channels; a bigger rack goes in sections of 16 (user,
 * 2026-12-19: "the schematic for 128 channels console should be split into sections of 16", "no schematic larger than
 * 24 channels"). */
const PER_SHEET = 16, MAX_ON_SHEET = 24;
/**
 * Gives the sheets of a rack: one sheet when it has MAX_ON_SHEET channels or fewer, else one sheet for each PER_SHEET,
 * "FADERS 1-16", "FADERS 17-32" … `most`: the most channels the rack can have (the sheet list is fixed before the Tap
 * answers); a section the Tap does not fill says so. The first section keeps the rack's key (SHEET_OF opens it).
 */
const sections = (key: string, name: string, api: string, most: number, mk: (d: Json) => Parameters<typeof mixer>[0], always = false): SheetDef[] => {
  if (most <= MAX_ON_SHEET) return [{ key, name, api, always, draw: (d) => wide(mk(d)) }];
  return Array.from({ length: Math.ceil(most / PER_SHEET) }, (_, i) => {
    const from = i * PER_SHEET + 1, to = from + PER_SHEET - 1;
    return {
      key: i ? `${key}-${from}` : key, name: `${name} ${from}-${to}`, api, always, more: i > 0,
      draw: (d: Json) => {
        const m = mk(d);
        if (m.strips.length <= MAX_ON_SHEET && i === 0) return wide(m); // a small rack on this Tap: all on one sheet
        const strips = m.strips.slice(from - 1, to);
        if (!strips.length) return { W: 2560, H: 1400, body: '', notes: [`${name} ${from}-${to}: NO CHANNELS HERE ON THIS TAP (IT HAS ${m.strips.length}).`] };
        return wide({ ...m, strips });
      },
    };
  });
};
/** The sheets of the racks, each from its own URL on the TAP. */
export const RACKS: SheetDef[] = [
  ...sections('faders', 'FADERS', '/api/faders', CHANNELS, (d) => fadersMixer(d)),
  { key: 'summing', name: 'SUMMING', api: '/api/faders', draw: (d) => wide(summingMixer(d)) },
  { key: 'premix', name: 'PRE-MIX', api: '/api/premix', draw: (d) => wide(premixMixer(d)) },
  { key: 'pods', name: 'AUTOFADER', api: '/api/pods', draw: (d) => wide(podsMixer(d)) },
  { key: 'a566', name: 'A566', api: '/api/a566', draw: (d) => wide(a566Mixer(d)) },
  { key: 'coms', name: 'INTERCOM', api: '/api/coms', draw: (d) => intercom(d) },
  { key: 'coms-stations', name: 'STATIONS', api: '/api/coms', draw: (d) => intercomStations(d) },
  // The processing racks and the recorder (user, 2026-12-09: "there are no pages in the schematic of the dynamics and
  // filters and reverb", "the recorder is not on the schematic").
  ...sections('filters', 'FILTERS', '/api/racks', 48, (d) => insertsMixer('FILTERS', 'FILTERS', d), true),
  ...sections('dynamics', 'DYNAMICS', '/api/racks', 48, (d) => insertsMixer('DYNAMICS', 'DYNAMICS', d), true),
  { key: 'echo', name: 'ECHO', api: '/api/racks', always: true, draw: (d) => wide(insertsMixer('ECHO', 'ECHO · CROSSTALK', d)) },
  { key: 'reverb', name: 'REVERB', api: '/api/racks', always: true, draw: (d) => wide(insertsMixer('REVERB', 'REVERB · DELAY · DEFECTS', d)) },
  { key: 'recorder', name: 'RECORDER', api: '/api/sprockets', always: true, draw: (d) => wide(recorderMixer(d)) },
  // One placement sheet, for the picked map (user, 2026-12-09: "one schematic", "the selected venue gets draw[n]").
  {
    key: 'placement', always: true,
    get name() { return placeNow()[1]; },
    get api() { return `/api/${placeNow()[0]}`; },
    draw: (d) => {
      const [k, n] = placeNow();
      // After the positions: the talkers through their announcer turrets, and the athletes (Placements.WBSps.ca).
      const f = k === 'sports' || k === 'places' ? current(k, catalogue(k)) : null;
      const pat = f ? f.patch ?? [] : patchOf('venue', k);
      const m = placeMixer(n, `/api/${k}`, d);
      // The size of the field: the time from each position to the centre point on the plan.
      if (m.map && f) m.map.half = f.half;
      // The patch table: each channel and its patch point. The positions: their flow from the network into POS n.
      // The talent: their turret, then the console. The athletes: direct to the console.
      const pos = new Map((m.map?.pos ?? []).map((p) => [p.n, p]));
      const flowOf = new Map(m.strips.map((st, i) => [i + 1, st.flow ?? '']));
      const chans: { ch: number; name: string; mic: string; at?: string; box?: string; to?: string }[] = pat.length ? pat : (m.map?.pos ?? []).map((p) => ({ ch: p.n, name: p.name, mic: '' }));
      const patch = chans.map((r) => {
        const p = r.ch <= 16 ? pos.get(r.ch) : undefined;
        if (r.ch <= 16) return { ch: r.ch, name: p?.tape ? p.name : r.name, tape: p?.tape, mic: r.mic, source: flowOf.get(r.ch) || '—', point: `POS ${r.ch}` };
        return { ch: r.ch, name: r.name, mic: r.mic, source: r.at ?? '—', point: r.box ? `${r.box} → ${r.to ?? 'CONSOLE'}` : r.to ?? 'CONSOLE' };
      });
      return mixer({ ...m, talk: pat.filter((p) => p.box || p.ch > 16), patch });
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
  coms: 'coms', ifb: 'coms', filters: 'filters', compressor: 'dynamics', echo: 'echo', reverb: 'reverb', sprockets: 'recorder',
  routing: 'routing', monitoring: 'outputs', distribution: 'outputs', signalmap: 'signalmap',
  stage: 'placement', sports: 'placement', places: 'placement', arena: 'placement', stadium: 'placement', studio: 'placement',
  gathering: 'placement', audience: 'placement', concerthall: 'placement', openfield: 'placement', bobsleigh: 'placement',
  tennis: 'placement', pingpong: 'placement', hockey: 'placement', boxing: 'placement', swimming: 'placement',
};
/**
 * All the sheets, in order: the placement first (user, 2026-12-09: "the placement should be page 1"), then the signal
 * flow, the outputs, the routing, the racks, the I/O lists and the logic; the signal map (PRELIMINARY) the very last.
 */
export const SHEETS: SheetDef[] = [RACKS.find((r) => r.key === 'placement')!, { key: 'flow', name: 'SIGNAL FLOW' }, { key: 'outputs', name: 'OUTPUTS' }, { key: 'routing', name: 'MIXER ROUTING' }, ...RACKS.filter((r) => r.key !== 'placement'),
  // The last pages: each input and output, patched or not, and its patch path. Then the logic (user, 2026-12-11).
  { key: 'inputlist', name: 'INPUT LIST' }, { key: 'outputlist', name: 'OUTPUT LIST' }, { key: 'logic', name: 'LOGIC' },
  // The SIGNAL MAP the absolute last page, stamped PRELIMINARY (user, 2026-12-17: "signal map should be shut off for now
  // it should just be the absolute last page")
  SIGNAL_MAP];
/** The index of the signal flow sheet. Why: this view draws it, not one URL. */
export const FLOW_I = SHEETS.findIndex((x) => x.key === 'flow');
