/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The routing of a channel on its circuit board: the current assignment, presets, bus contribution, mix-minus, pan,
 * main, auxiliary, group and track (multitrack out) routing.
 *
 * Why: the user asked that the M470F and the M460 show all of these in circuit mode (user, 2026-12-31). A bus or a
 * function that the console does not have stands dashed and dead, and says why: it must not look as if it works.
 *
 * Why a separate file: both modules show the same items. Each module gives its own keys (the wink key of the M470F, the
 * rectangular key of the M460) and its own state; this file only lays them out. It holds no state of the console.
 *
 * Used by: SUB MODULE - Faders.WBSps.ca/web/routing-circuit.ts, SUB MODULE - M460-Router.WBSps.ca/web/m460-circuit.ts.
 */
import '../../css/components/routing-board.css';
import { escapeMarkup } from '../core/escape-markup';

/** One key that works: `action` comes back on a press. */
export interface RoutingKey { action: string; text: string; lit: boolean; title: string; disabled?: boolean; send?: boolean }
/** Draws one working key in the style of its module. `attributes` carry the action. */
export type KeyDrawer = (attributes: string, key: RoutingKey) => string;

/** What the CIRCUIT board shows of one channel. */
export interface Routing {
  key: KeyDrawer;
  fader: string;
  /** MONO or STEREO; '' when the module does not know the width. */
  width: string;
  source: string;
  /** What stands under PRESETS. */
  presets: RoutingKey[];
  /** The buses that the channel feeds and how much each takes, when VIEW BUS CONTRIBUTION is on. */
  contribution: { open: boolean; rows: [string, string][] };
  /** PAN TO TRACK, or why there is none. */
  trackPan: RoutingKey | string;
  /** PAN TO MAIN AND GROUP (−1 … +1), or why there is none. */
  mainPan: { position: number; disabled: boolean } | string;
  main: RoutingKey[];
  auxiliary: RoutingKey[];
  /** More sends of the module (foldback): real, under their own heading. */
  other?: { heading: string; keys: RoutingKey[] };
  group: RoutingKey[];
  /** A line of state: NO TAP and the like. */
  note: string;
}

/** What the SETTINGS board shows of the track busses (multitrack outputs). */
export interface Tracks {
  key: KeyDrawer;
  /** '' when the tracks work, else why they do not. */
  missing: string;
  /** The tracks of the channel, 1 … 32. */
  assigned: number[];
  /** The other channels on each track, by track number. */
  others: Map<number, string>;
  /** The output of each track: its level in decibels, and false when it is cut. */
  outputs: { track: number; level: number; on: boolean }[];
}

/** The tracks that the console has (one bank), and those that the board shows. */
const TRACKS = 32, SHOWN = 96;
/** The track whose output the level and the CUT key change. */
let outputTrack = 1;

/** Gives a key of something that the console does not have: dashed and dead, with the reason. */
export const missingKey = (text: string, why: string): string =>
  `<button type="button" class="rb-missing" disabled aria-label="${escapeMarkup(`${text}: not available`)}" title="${escapeMarkup(`Not available: ${why}`)}">${escapeMarkup(text)}</button>`;

/** Gives the keys that work, then dead ones up to `count`. */
function bank(draw: KeyDrawer, keys: RoutingKey[], count: number, why: string): string {
  return keys.map((key) => draw(`data-rb="${escapeMarkup(key.action)}"`, key)).join('')
    + Array.from({ length: Math.max(0, count - keys.length) }, (_, index) => missingKey(String(keys.length + index + 1), why)).join('');
}

/** Gives a section with its heading. */
const section = (heading: string, body: string, className = ''): string => `<div class="rb-section ${className}"><h4>${escapeMarkup(heading)}</h4>${body}</div>`;

/** Gives the three pan places: to track, to main and group, and surround. */
function panRow(routing: Routing): string {
  const track = typeof routing.trackPan === 'string' ? missingKey('PAN', routing.trackPan) : routing.key(`data-rb="${escapeMarkup(routing.trackPan.action)}"`, routing.trackPan);
  const main = typeof routing.mainPan === 'string'
    ? missingKey('STEREO', routing.mainPan)
    : `<input type="range" data-rb-pan min="-1" max="1" step="0.05" value="${escapeMarkup(routing.mainPan.position)}" aria-label="pan to main and group, stereo" title="PAN, left to right: to MAIN and to the pairs of GROUPS"${routing.mainPan.disabled ? ' disabled' : ''}>`;
  return `<div class="rb-row">${section('PAN TO TRACK', `<div class="rb-keys">${track}</div>`)}${section('PAN TO MAIN / GROUP', `<div class="rb-keys">${main}</div>`, 'rb-wide')}${
    section('SURROUND', `<div class="rb-keys">${missingKey('5.1', 'a channel has no surround pan to the main or group buses')}</div>`)}</div>`;
}

/** Gives the CIRCUIT part: all of the routing of the channel but the tracks. */
export function routingHtml(routing: Routing): string {
  const head = `<div class="rb-head"><dl>
      <div><dt>FADER</dt><dd>${escapeMarkup(routing.fader)}</dd></div>
      <div><dt>LAYER</dt><dd class="rb-none" title="Not available: the console has no layers">—</dd></div>
      <div><dt>WIDTH</dt><dd${routing.width ? '' : ' class="rb-none" title="Not available: the router does not tell the width of the flow"'}>${escapeMarkup(routing.width || '—')}</dd></div>
      <div class="rb-source"><dt>SOURCE</dt><dd title="${escapeMarkup(routing.source)}">${escapeMarkup(routing.source)}</dd></div>
    </dl>
    <button type="button" class="wbs-key" data-rb="contribution" aria-pressed="${routing.contribution.open}" title="VIEW BUS CONTRIBUTION: what each bus takes from this channel">BUS CONTRIBUTION</button></div>`;
  const presets = section('PRESETS', `<div class="rb-keys rb-presets">${routing.presets.map((key) => routing.key(`data-rb="${escapeMarkup(key.action)}"`, key)).join('')}</div>`);
  const note = routing.note ? `<p class="rb-note">${escapeMarkup(routing.note)}</p>` : '';
  if (routing.contribution.open) {
    const rows = routing.contribution.rows.map(([bus, much]) => `<tr><th scope="row">${escapeMarkup(bus)}</th><td>${escapeMarkup(much)}</td></tr>`).join('');
    return `<div class="rb">${head}${section('BUS CONTRIBUTION', rows ? `<div class="rb-list"><table>${rows}</table></div>` : '<p class="rb-note">THIS CHANNEL FEEDS NO BUS</p>')}${note}</div>`;
  }
  const mixMinus = 'the console has no mix-minus bus';
  return `<div class="rb">${head}${presets}
    <div class="rb-row">${section('SOURCE TO MIX-MINUS', `<div class="rb-keys">${['PRE EQ', 'PRE FDR', 'POST', 'ON'].map((text) => missingKey(text, mixMinus)).join('')}</div>`, 'rb-wide')}${
    section('MAIN 1 · 2 · 3', `<div class="rb-keys">${bank(routing.key, routing.main, 0, '')}${missingKey('2', 'the console has one main bus (MASTER)')}${missingKey('3', 'the console has one main bus (MASTER)')}</div>`, 'rb-wide')}</div>
    ${panRow(routing)}
    ${section('AUX ROUTING 1-16', `<div class="rb-grid">${bank(routing.key, routing.auxiliary, 16, 'the console has no auxiliary bus with this number')}</div>`)}
    ${routing.other ? section(routing.other.heading, `<div class="rb-grid">${bank(routing.key, routing.other.keys, 0, '')}</div>`) : ''}
    ${section('GROUP ROUTING 1-16', `<div class="rb-grid">${bank(routing.key, routing.group, 16, 'the console has no group bus with this number')}</div>`)}
    ${note}</div>`;
}

/** Gives the SETTINGS part: the track routing and the track outputs. */
export function tracksHtml(tracks: Tracks): string {
  const assigned = new Set(tracks.assigned), works = !tracks.missing;
  const overview = Array.from({ length: SHOWN }, (_, index) => {
    const track = index + 1, others = tracks.others.get(track);
    if (track > TRACKS || !works) return `<li class="rb-missing" title="TRACK ${track}: not available">${track}</li>`;
    return `<li class="${assigned.has(track) ? 'rb-on' : others ? 'rb-used' : ''}" title="${escapeMarkup(`TRACK ${track}${assigned.has(track) ? ': this channel' : ''}${others ? ` · ${others}` : ''}`)}">${track}</li>`;
  }).join('');
  const keys = Array.from({ length: TRACKS }, (_, index) => {
    const track = index + 1, others = tracks.others.get(track);
    if (!works) return missingKey(String(track), tracks.missing);
    return tracks.key(`data-rb="track:${track}"`, { action: `track:${track}`, text: String(track), lit: assigned.has(track), title: `Multitrack out TRACK ${track}${others ? ` (also on it: ${others})` : ''}` });
  }).join('');
  const output = tracks.outputs.find((candidate) => candidate.track === outputTrack);
  const outputRow = works && output ? `<div class="rb-output"><label>TRACK <select data-rb-output aria-label="track output">${tracks.outputs.map((candidate) => `<option${candidate.track === outputTrack ? ' selected' : ''}>${candidate.track}</option>`).join('')}</select></label>
      <label>LEVEL dB <input type="number" data-rb-level min="-60" max="10" step="0.5" value="${escapeMarkup(output.level)}" aria-label="track output level, decibels"></label>
      <button type="button" class="wbs-key${output.on ? '' : ' active'}" data-rb="cut" aria-pressed="${!output.on}" title="CUT the output of TRACK ${outputTrack}, for every channel on it">CUT</button></div>` : '';
  const banks = ['1-32', '33-64', '65-96'].map((range, index) => (index === 0 && works
    ? `<button type="button" class="wbs-key active" aria-pressed="true">TRACKS ${range}</button>`
    : missingKey(`TRACKS ${range}`, index ? 'the console has 32 track busses' : tracks.missing))).join('');
  return `<div class="rb rb-tracks">${section('MULTITRACK OUTS · TRACK ROUTING', `<ol class="rb-overview">${overview}</ol>`)}
    <div class="rb-grid">${keys}</div>
    <div class="rb-keys rb-banks">${banks}${missingKey('SPLIT SEND', 'no split send is defined for the track busses')}</div>
    ${outputRow}
    ${works ? '' : `<p class="rb-note">${escapeMarkup(`TRACKS NOT AVAILABLE: ${tracks.missing}`)}</p>`}</div>`;
}

/** What the routing tells its module. */
export interface RoutingHandlers {
  /** A key was pushed. */
  press(action: string): void;
  pan(position: number): void;
  /** The output of a track changed. */
  output(track: number, change: { 'level_db'?: number; on?: boolean }): void;
  /** The track of the output row changed: draw again. */
  redraw(): void;
  /** Tells if the output of a track is on. */
  isOn(track: number): boolean;
}

/** Starts the listeners of the routing on the element that holds the boards, one time for each opening. */
export function wireRouting(root: HTMLElement, handlers: RoutingHandlers): void {
  root.addEventListener('click', (clickEvent) => {
    const action = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-rb]')?.dataset.rb;
    if (action === 'cut') handlers.output(outputTrack, { on: !handlers.isOn(outputTrack) });
    else if (action) handlers.press(action);
  });
  root.addEventListener('change', (changeEvent) => {
    const field = changeEvent.target as HTMLInputElement;
    if (field.matches('[data-rb-output]')) { outputTrack = +field.value; field.blur(); handlers.redraw(); }
    else if (field.matches('[data-rb-level]') && Number.isFinite(parseFloat(field.value))) { field.blur(); handlers.output(outputTrack, { level_db: parseFloat(field.value) }); }
    else if (field.matches('[data-rb-pan]')) { field.blur(); handlers.pan(+field.value); }
  });
}
