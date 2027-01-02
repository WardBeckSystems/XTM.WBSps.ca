/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the ON AIR screen: its tiles, the sources that light its lamps and the alarms of its warning line.
 *
 * Why a separate file: these are the rules, with no drawing and no requests, so that a test can run them
 * (tools/check-onair.mjs). The one rule that matters: a lamp lights only when an answer of the Audio Tap says so. No
 * answer, or an item that is not there, is dark.
 *
 * The idea of a studio "on air" screen (a large clock with a ring of second lights, named lamps with timers, a
 * warning line) is known from many products, among them OnAirScreen (github.com/saschaludwig/OnAirScreen, licence
 * OASL 1.0: source-available, not an open source licence). No code, art or font of it is here.
 *
 * Used by: onair-feed.ts and ../onair-view.ts.
 */
import type { TallyState } from '../../../SUB MODULE - MXL-Video.WBSps.ca/TALLY/web/tally';
import type { TelephoneReply } from '../../../SUB MODULE - Telephone.WBSps.ca/web/telephone';
import type { Coms as IntercomState } from '../../../SUB MODULE - COMS.WBSps.ca/web/api-types';
import type { Faders } from '../../../SUB MODULE - Faders.WBSps.ca/web/api-types';
import { flowInUse, hearsMicrophone, labelInUse, type MicrophoneStrips } from '../../../SUB MODULE - Faders.WBSps.ca/web/input-in-use.ts';
import type { PresenceState } from '../../../SUB MODULE - Signal-Presence.WBSps.ca/web/presence';
import type { TapShows } from '../../core/shows';

/** What the Audio Tap answered. Null: it did not answer (or nothing on the screen asks for it). */
export interface Answers {
  tally: TallyState | null;
  telephone: TelephoneReply | null;
  intercom: IntercomState | null;
  faders: Faders | null;
  presence: PresenceState | null;
  /** The shows and the state of each venue (XTM (Ward-Beck XTM console) issue 450). */
  shows: TapShows | null;
}
export type Endpoint = keyof Answers;
/** The path of each answer. */
export const PATHS: Record<Endpoint, string> = {
  tally: '/api/tally', telephone: '/api/telephone', intercom: '/api/coms', faders: '/api/faders', presence: '/api/signal-presence', shows: '/api/shows',
};
export const noAnswers = (): Answers => ({ tally: null, telephone: null, intercom: null, faders: null, presence: null, shows: null });

/** A console fader at or under this level is closed, decibels. */
const FADER_CLOSED_DECIBELS = -80;

/** One lamp as the answers give it. */
export interface Reading {
  lit: boolean;
  /** False when nothing answered for this source, or the item is not there. */
  known: boolean;
  /** The words under the name. */
  words: string;
  blink: boolean;
  /** The level in dBFS (decibels relative to full scale), or null when the Tap gives none. */
  level: number | null;
  /** True when the lamp is lit for a rehearsal: it is amber then, whatever colour the tile has, and never red. */
  rehearse?: boolean;
}

/** One thing that is lit: its words and, when known, its level. */
interface Hit { words: string; level: number | null; blink?: boolean; rehearse?: boolean }

const reading = (known: boolean, hits: Hit[]): Reading => ({
  lit: hits.length > 0,
  known: known || hits.length > 0,
  words: hits.length ? hits.map((hit) => hit.words).join(' · ') : known ? '' : 'NO ANSWER',
  blink: hits.some((hit) => hit.blink),
  level: hits.reduce<number | null>((found, hit) => (hit.level === null ? found : Math.max(found ?? -Infinity, hit.level)), null),
  rehearse: hits.length > 0 && hits.every((hit) => hit.rehearse),
});

/** True when `number` names no item, or names this one. */
const wanted = (number: number | null, item: number): boolean => number === null || number === item;

function tallyHits(answers: Answers, number: number | null): Hit[] {
  return (answers.tally?.lamps ?? []).filter((lamp) => lamp.colour === 'red' && wanted(number, lamp.n)).map((lamp) => ({ words: lamp.name || `LAMP ${lamp.n}`, level: null }));
}

/** The announcer turrets for which `open` is true. */
function turretHits(answers: Answers, number: number | null, open: (station: IntercomState['stn'][number]) => boolean, words: string): Hit[] {
  return (answers.intercom?.stn ?? []).filter((station) => wanted(number, station.n) && open(station)).map((station) => ({ words: `${words} ${station.n}`, level: station.dbfs ?? null }));
}

/** The console channels with a microphone: the numbers of input 1 alone (as before the second input), or those of each input. */
export type Microphones = readonly number[] | MicrophoneStrips;
const bothInputs = (microphones: Microphones): MicrophoneStrips => ('first' in microphones ? microphones : { first: microphones, second: [] });

/**
 * True when a console channel is open. The Audio Tap works it out from the whole path (`on_air`: source, CHANNEL ON,
 * fader, assigns, sub-group, GCA (group control amplifier), solo in place; issue 401). An older Tap gives no `on_air`:
 * then the rule of before holds (the input in use has a source, the channel is ON and its fader is up).
 */
export function channelOpen(channel: Pick<Faders['channels'][number], 'on' | 'flow' | 'level_db'> & Partial<Pick<Faders['channels'][number], 'on_air' | 'input_in_use' | 'second' | 'replay' | 'replay_flow'>>): boolean {
  if (typeof channel.on_air === 'boolean') return channel.on_air;
  return channel.on && !!flowInUse(channel as Parameters<typeof flowInUse>[0]) && channel.level_db > FADER_CLOSED_DECIBELS;
}

/**
 * The console channels for which `wanted` is true and that are open (`channelOpen`). The words are the name of the
 * source in use (XTM (Ward-Beck XTM console) #429).
 */
function channelHits(answers: Answers, wanted: (channel: Faders['channels'][number]) => boolean): Hit[] {
  return (answers.faders?.channels ?? [])
    .filter((channel) => wanted(channel) && channelOpen(channel))
    .map((channel) => ({ words: labelInUse(channel) || `CHANNEL ${channel.ch}`, level: channel.dbfs.length ? Math.max(...channel.dbfs) : null }));
}

/** The words of one telephone line, or null when it is idle. */
function lineHit(line: TelephoneReply['lines'][number], index: number): Hit | null {
  const caller = line.caller ? ` ${line.caller}` : '';
  if (line.call === 'ringing') return { words: `RING ${index + 1}${caller}`, level: null, blink: true };
  if (line.call !== 'connected') return null;
  const where = line.held ? 'HELD' : line.on_air ? 'ON AIR' : 'OFF AIR';
  return { words: `${where} ${index + 1}${caller}`, level: line.caller_decibels };
}

function telephoneHits(answers: Answers, number: number | null, onAirOnly: boolean): Hit[] {
  return (answers.telephone?.lines ?? []).flatMap((line, index) => {
    if (!wanted(number, index + 1) || (onAirOnly && !(line.call === 'connected' && line.on_air && !line.held))) return [];
    return lineHit(line, index) ?? [];
  });
}

/** The alarms of the signal presence detectors (dead air, dead channel, clipping, phase, loudness). */
function detectorHits(answers: Answers, number: number | null): Hit[] {
  return (answers.presence?.detectors ?? []).flatMap((detector) => {
    if (!detector.flow || !wanted(number, detector.n)) return [];
    const faults = ([[detector.dead_air, 'DEAD AIR'], [detector.dead_channel, 'DEAD CHANNEL'], [detector.clip, 'CLIP'], [detector.phase, 'PHASE'], [detector.loudness, 'LOUDNESS']] as const)
      .filter(([raised]) => raised).map(([, name]) => name);
    if (!faults.length) return [];
    return { words: `${detector.label || detector.flow_label || `DETECTOR ${detector.n}`}: ${faults.join(', ')}`, level: detector.level_db, blink: true };
  });
}

/**
 * The venues that can have an ON AIR light, as the Audio Tap names them (its apps/shows/src/venues.rs, and
 * SUB MODULE - Timer.WBSps.ca/web/sports/profiles.ts VENUES; tools/check-onair.mjs checks that the lists are the same).
 */
export const VENUE_NAMES = ['stage', 'arena', 'stadium', 'studio', 'gathering', 'audience', 'concerthall', 'openfield'] as const;

/**
 * The ON AIR light of a venue: lit for the whole time that a show of the venue is ON AIR, also with every microphone
 * closed; amber in REHEARSE, never red; dark OFF AIR. The Tap works the state out from its shows.
 */
function venueHits(answers: Answers, name: string | null): Hit[] {
  const venue = answers.shows?.venue_states?.find((candidate) => candidate.name === name);
  if (venue?.state === 'on_air') return [{ words: 'ON AIR', level: null }];
  if (venue?.state === 'rehearse') return [{ words: 'REHEARSE', level: null, rehearse: true }];
  return [];
}

/** True when the answer holds the state of venue `name`. A Tap from before the venues has none: the lamp is not known. */
const venueKnown = (answers: Answers, name: string | null): boolean => !!answers.shows?.venue_states?.some((candidate) => candidate.name === name);

/** One kind of source: what it asks the Tap for, its name in the list and what is lit. */
interface Kind {
  group: string;
  label: string;
  needs: Endpoint[];
  /** How many numbered items it has (0: none, the kind is one source). */
  count: number;
  /** The names of its items, for a kind whose items have names and no numbers (`venue:arena`). */
  names?: readonly string[];
  hits: (answers: Answers, number: number | null, microphones: Microphones, name: string | null) => Hit[];
  /** For a kind that is not known just because the Tap answered: tells if its item is in the answer. */
  known?: (answers: Answers, name: string | null) => boolean;
}

const KINDS: Record<string, Kind> = {
  none: { group: '', label: 'NOTHING', needs: [], count: 0, hits: () => [] },
  air: {
    group: 'ON AIR', label: 'ANY ON AIR', needs: ['tally', 'intercom', 'telephone'], count: 0,
    hits: (answers) => [...tallyHits(answers, null), ...turretHits(answers, null, (station) => !!station.program, 'ANNOUNCER'), ...telephoneHits(answers, null, true)],
  },
  tally: { group: 'ON AIR', label: 'TALLY RED', needs: ['tally'], count: 0, hits: tallyHits },
  venue: { group: 'VENUE', label: 'VENUE', needs: ['shows'], count: 0, names: VENUE_NAMES, hits: (answers, _number, _microphones, name) => venueHits(answers, name), known: venueKnown },
  lamp: { group: 'TALLY LAMP', label: 'LAMP', needs: ['tally'], count: 16, hits: tallyHits },
  'phone-air': { group: 'ON AIR', label: 'CALLER ON AIR', needs: ['telephone'], count: 0, hits: (answers) => telephoneHits(answers, null, true) },
  mic: {
    group: 'MICROPHONE', label: 'ANY MICROPHONE OPEN', needs: ['intercom', 'faders'], count: 0,
    hits: (answers, _number, microphones) => [...turretHits(answers, null, (station) => station.mic, 'ANNOUNCER'), ...channelHits(answers, (channel) => hearsMicrophone(channel, bothInputs(microphones)))],
  },
  turret: { group: 'ANNOUNCER MICROPHONE', label: 'ANNOUNCER', needs: ['intercom'], count: 8, hits: (answers, number) => turretHits(answers, number, (station) => station.mic, 'ANNOUNCER') },
  talkback: { group: 'TALKBACK', label: 'ANY TALKBACK', needs: ['intercom'], count: 0, hits: (answers) => turretHits(answers, null, (station) => station.talkback, 'TALKBACK') },
  channel: { group: 'CONSOLE CHANNEL OPEN', label: 'CHANNEL', needs: ['faders'], count: 128, hits: (answers, number) => channelHits(answers, (channel) => channel.ch === number) },
  phone: { group: 'TELEPHONE', label: 'ANY LINE', needs: ['telephone'], count: 0, hits: (answers) => telephoneHits(answers, null, false) },
  line: { group: 'TELEPHONE', label: 'LINE', needs: ['telephone'], count: 4, hits: (answers, number) => telephoneHits(answers, number, false) },
  alarm: { group: 'ALARM', label: 'ANY ALARM', needs: ['presence'], count: 0, hits: detectorHits },
  detector: { group: 'ALARM', label: 'DETECTOR', needs: ['presence'], count: 8, hits: detectorHits },
};

/** A source key: `mic`, or a kind and its number (`turret:3`). */
function parsed(source: string): { kind: Kind; number: number | null; name: string | null } | null {
  const [kindName = '', item] = source.split(':');
  const kind = KINDS[kindName];
  if (!kind) return null;
  // a kind with named items takes one of its names after the colon
  if (kind.names) return item !== undefined && kind.names.includes(item) ? { kind, number: null, name: item } : null;
  const number = item === undefined ? null : Number(item);
  const fits = number === null ? kind.count === 0 : Number.isInteger(number) && number >= 1 && number <= kind.count;
  return fits ? { kind, number, name: null } : null;
}

export const isSource = (source: string): boolean => parsed(source) !== null;
export const endpointsOf = (source: string): Endpoint[] => parsed(source)?.kind.needs ?? [];

/** The name of a source, as the picker and its window say it. */
export function sourceLabel(source: string): string {
  const found = parsed(source);
  if (!found) return 'NOTHING';
  if (found.name !== null) return `${found.kind.label} ${found.name.toUpperCase()}`;
  return found.number === null ? found.kind.label : `${found.kind.label} ${found.number}`;
}

/** Every source that can be picked, with the heading of its group. */
export function sourceChoices(): { value: string; group: string; label: string; needs: Endpoint[] }[] {
  return Object.entries(KINDS).flatMap(([name, kind]) => {
    const keys = kind.names ? kind.names.map((item) => `${name}:${item}`) : kind.count ? Array.from({ length: kind.count }, (_, index) => `${name}:${index + 1}`) : [name];
    return keys.map((value) => ({ value, group: kind.group, label: sourceLabel(value), needs: kind.needs }));
  });
}

/**
 * What a source shows now. `microphones` are the console channels that have a microphone picked (on the input in use).
 * A source is known when each answer that it needs is there; a lit one is known in any case.
 */
export function readSource(source: string, answers: Answers, microphones: Microphones): Reading {
  const found = parsed(source);
  if (!found || !found.kind.needs.length) return { lit: false, known: false, words: '', blink: false, level: null };
  const known = found.kind.needs.every((endpoint) => answers[endpoint] !== null) && (found.kind.known?.(answers, found.name) ?? true);
  return reading(known, found.kind.hits(answers, found.number, microphones, found.name));
}

/** The warning line: the alarms that are up now, and the Tap when it does not answer. */
export function warnings(answers: Answers, asked: readonly Endpoint[]): { words: string; health: 'dead' | 'caution' | 'nominal' }[] {
  const silent = asked.filter((endpoint) => answers[endpoint] === null);
  const list: { words: string; health: 'dead' | 'caution' | 'nominal' }[] = [];
  if (silent.length) list.push({ words: silent.length === asked.length ? 'NO ANSWER FROM THE AUDIO TAP' : `NO ANSWER: ${silent.map((endpoint) => PATHS[endpoint]).join(' ')}`, health: 'dead' });
  list.push(...detectorHits(answers, null).map((hit) => ({ words: hit.words, health: 'dead' as const })));
  list.push(...(answers.telephone?.lines ?? []).flatMap((line, index) => (line.error ? [{ words: `LINE ${index + 1}: ${line.error}`, health: 'caution' as const }] : [])));
  return list;
}

/* ---------------------------------------------------------------- tiles */

/** The grid of the screen, in cells. */
export const COLUMNS = 12, ROWS = 9;
export type TileKind = 'clock' | 'lamp' | 'text' | 'warning';
export type Touch = 'nothing' | 'open' | 'timer' | 'toggle';
export const TOUCHES: Record<Touch, string> = { nothing: 'NOTHING', open: 'OPEN ITS VIEW', timer: 'RESTART TIMER', toggle: 'MICROPHONE OR CHANNEL ON / OFF' };
export type Ink = 'red' | 'amber' | 'green' | 'white';
export const INKS: Record<Ink, string> = { red: 'RED', amber: 'AMBER', green: 'GREEN', white: 'WHITE' };

export interface Tile {
  key: string;
  kind: TileKind;
  name: string;
  column: number;
  row: number;
  columns: number;
  rows: number;
  source: string;
  touch: Touch;
  ink: Ink;
}
export interface Layout { width: number; tiles: Tile[] }
/** The widths of the module, in module widths. */
export const WIDTHS = [4, 6, 10] as const;

/** Only one announcer microphone or one console channel can be switched by a touch: the target is then clear. */
export const canToggle = (source: string): boolean => /^(turret|channel):\d+$/.test(source);

const tile = (key: string, kind: TileKind, name: string, place: [column: number, row: number, columns: number, rows: number], source = 'none', ink: Ink = 'red'): Tile => {
  const [column, row, columns, rows] = place;
  return { key, kind, name, column, row, columns, rows, source, touch: 'nothing', ink };
};

export const defaultLayout = (): Layout => ({
  width: 6,
  tiles: [
    tile('station', 'text', 'STATION NAME', [0, 0, 12, 1], 'none', 'white'),
    tile('clock', 'clock', 'TIME', [0, 1, 6, 7]),
    tile('air', 'lamp', 'ON AIR', [6, 1, 6, 3], 'air'),
    tile('mic', 'lamp', 'MIC', [6, 4, 6, 2], 'mic', 'amber'),
    tile('phone', 'lamp', 'PHONE', [6, 6, 6, 2], 'phone', 'green'),
    tile('warning', 'warning', 'WARNING', [0, 8, 12, 1]),
  ],
});

const within = (value: number, lowest: number, highest: number): number => Math.min(highest, Math.max(lowest, Math.round(value) || 0));

/** Moves or sizes a tile; it stays on the grid and at least one cell. */
export function placed(of: Tile, change: Partial<Pick<Tile, 'column' | 'row' | 'columns' | 'rows'>>): Tile {
  const next = { ...of, ...change };
  const columns = within(next.columns, 1, COLUMNS), rows = within(next.rows, 1, ROWS);
  return { ...next, columns, rows, column: within(next.column, 0, COLUMNS - columns), row: within(next.row, 0, ROWS - rows) };
}

/** A new tile of `kind` with a key that no tile has. */
export function newTile(kind: TileKind, tiles: readonly Tile[]): Tile {
  let number = 1;
  while (tiles.some((other) => other.key === `${kind}-${number}`)) number++;
  const names: Record<TileKind, string> = { clock: 'TIME', lamp: `LAMP ${number}`, text: 'NOW', warning: 'WARNING' };
  return tile(`${kind}-${number}`, kind, names[kind], kind === 'clock' ? [0, 1, 4, 5] : [0, 0, kind === 'lamp' ? 4 : 12, kind === 'lamp' ? 2 : 1], 'none', kind === 'text' ? 'white' : 'red');
}

/** One stored tile made safe, or null. */
function safeTile(stored: unknown): Tile | null {
  const found = stored as Partial<Tile> | null;
  if (!found || typeof found.key !== 'string' || !['clock', 'lamp', 'text', 'warning'].includes(String(found.kind))) return null;
  const source = isSource(String(found.source)) ? String(found.source) : 'none';
  const touch = String(found.touch) in TOUCHES ? found.touch as Touch : 'nothing';
  return placed({
    key: found.key, kind: found.kind as TileKind, name: String(found.name ?? '').slice(0, 40), source,
    touch: touch === 'toggle' && !canToggle(source) ? 'nothing' : touch,
    ink: String(found.ink) in INKS ? found.ink as Ink : 'red',
    column: Number(found.column), row: Number(found.row), columns: Number(found.columns), rows: Number(found.rows),
  }, {});
}

/** The layout that a browser kept, made safe; the standard one when there is none. */
export function safeLayout(text: string | null): Layout {
  try {
    const stored = JSON.parse(text ?? '') as Partial<Layout>;
    if (!Array.isArray(stored.tiles)) return defaultLayout();
    const width = (WIDTHS as readonly number[]).includes(Number(stored.width)) ? Number(stored.width) : 6;
    return { width, tiles: stored.tiles.flatMap((entry) => safeTile(entry) ?? []) };
  } catch { return defaultLayout(); }
}
