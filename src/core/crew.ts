/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The crew of a production: who sits in the control, replay and acquisitions rooms, row by row. One table for the CREW
 * rack (Timer.WBSps.ca sports), the intercom matrix (COMS.WBSps.ca) and the pool manager.
 *
 * Why (user, 2026-12-25): "the crew rows need to be declared as the groups in the intercom production. The crew position
 * should be the mnemonic then the tape is the label. each production gets a full intercom. the panels and turrets talk
 * to the front row only".
 *
 * A group is one row of one room. A position has a mnemonic of at most four characters (the intercom's), its title, and
 * a label: the name on its tape. A position with no title is a spare seat and has no port.
 */

import { placeNow } from '../modules/venue/intercom-show';

/** One position: its seat ("main.front.1"), its mnemonic, and its title. */
export interface CrewPosition { seat: string; mnemonic: string; title: string }
/** One row of one room: the intercom group. */
export interface CrewGroup { name: string; room: 'main' | 'replay' | 'acquisitions'; row: 'front' | 'middle' | 'back'; positions: CrewPosition[] }

const group = (name: string, room: CrewGroup['room'], row: CrewGroup['row'], positions: [string, string][]): CrewGroup => ({ name, room, row,
  positions: positions.map(([mnemonic, title], placeNumber) => ({ seat: `${room}.${row}.${placeNumber + 1}`, mnemonic, title })) });
/** A spare seat. */
const SPARE: [string, string] = ['', ''];

const BUILT_IN_GROUPS: CrewGroup[] = [
  group('CONTROL FRONT', 'main', 'front', [['CDIR', 'DIRECTOR'], ['SWIT', 'SWITCHER'], ['CGFX', 'GRAPHICS'], ['SHAD', 'CAMERA SHADING']]),
  group('CONTROL MIDDLE', 'main', 'middle', [['CPRD', 'PRODUCER'], ['MGFX', 'GRAPHICS'], SPARE, SPARE]),
  group('CONTROL BACK', 'main', 'back', [['SPRD', 'PRODUCER'], ['EXEC', 'EXECUTIVE'], ['SDIR', 'DIRECTOR'], SPARE]),
  group('REPLAY FRONT', 'replay', 'front', [['RPL1', 'REPLAY OPERATOR 1'], ['RPL2', 'REPLAY OPERATOR 2'], ['RPL3', 'REPLAY OPERATOR 3'], ['RPL4', 'REPLAY OPERATOR 4']]),
  group('REPLAY MIDDLE', 'replay', 'middle', [['PLY1', 'PLAYOUT 1'], ['PLY2', 'PLAYOUT 2'], ['PLY3', 'PLAYOUT 3'], ['PLY4', 'PLAYOUT 4']]),
  group('REPLAY BACK', 'replay', 'back', [['RPRD', 'PRODUCER'], ['RDIR', 'DIRECTOR'], SPARE, SPARE]),
  group('ACQUISITIONS FRONT', 'acquisitions', 'front', [['ING1', 'INGEST 1'], ['ING2', 'INGEST 2'], ['ING3', 'INGEST 3'], ['ING4', 'INGEST 4']]),
  group('ACQUISITIONS MIDDLE', 'acquisitions', 'middle', [['FED1', 'REMOTE FEED 1'], ['FED2', 'REMOTE FEED 2'], ['SAT1', 'SATELLITE FEED 1'], ['SAT2', 'SATELLITE FEED 2']]),
  group('ACQUISITIONS BACK', 'acquisitions', 'back', [['APRD', 'PRODUCER'], ['AENG', 'ENGINEER'], SPARE, SPARE]),
];

/** Where the edited rows are kept in this browser. */
const GROUPS_KEY = 'xtm.crew.groups.v1';

/**
 * The crew rows: as edited in the CREW EDITOR, else the built-in ones. The intercom matrix (COMS.WBSps.ca) that runs in the page takes the edits
 * on its ports 35 to 64 (30 positions); the Audio Tap's matrix keeps its built-in list.
 */
export function crewGroups(): CrewGroup[] {
  try {
    const kept = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? 'null');
    if (Array.isArray(kept)) return kept;
  } catch { /* unreadable: the built-in rows */ }
  return structuredClone(BUILT_IN_GROUPS);
}

/** Says whether the rows differ from the built-in ones. */
export const crewEdited = (): boolean => JSON.stringify(crewGroups()) !== JSON.stringify(BUILT_IN_GROUPS);

/** Keeps edited rows. */
function keepGroups(groups: CrewGroup[]): void {
  try { localStorage.setItem(GROUPS_KEY, JSON.stringify(groups)); } catch { /* a private window */ }
  window.dispatchEvent(new Event('xtm-crew')); // the intercom matrix of this page takes the new rows
}

/** Renames a row or moves it to another room. */
export function setCrewGroup(groupNumber: number, field: 'name' | 'room', value: string): void {
  const groups = crewGroups(), edited = groups[groupNumber];
  if (!edited) return;
  if (field === 'name') edited.name = value.toUpperCase().trim() || edited.name;
  else edited.room = value as CrewGroup['room'];
  keepGroups(groups);
}

/** Writes the mnemonic (four characters, as the intercom's) or the title of one seat. No title: the seat is spare. */
export function setCrewPosition(groupNumber: number, place: number, field: 'mnemonic' | 'title', value: string): void {
  const groups = crewGroups(), position = groups[groupNumber]?.positions[place];
  if (!position) return;
  position[field] = value.toUpperCase().trim().slice(0, field === 'mnemonic' ? 4 : 24);
  keepGroups(groups);
}

/** Swaps a seat with its neighbour in the row: mnemonic, title and tape name move together. */
export function moveCrewPosition(groupNumber: number, place: number, step: number): void {
  const groups = crewGroups(), positions = groups[groupNumber]?.positions;
  const from = positions?.[place], to = positions?.[place + step];
  if (!from || !to) return;
  [from.mnemonic, to.mnemonic] = [to.mnemonic, from.mnemonic];
  [from.title, to.title] = [to.title, from.title];
  const names = crewNames(), fromName = names[from.seat] ?? '', toName = names[to.seat] ?? '';
  setCrewName(from.seat, toName);
  setCrewName(to.seat, fromName);
  keepGroups(groups);
}

/** Adds an empty row of four seats at the end. */
export function addCrewGroup(): void {
  const groups = crewGroups(), stamp = Date.now().toString(36);
  groups.push(group(`NEW ROW ${groups.length + 1}`, 'main', 'back', [SPARE, SPARE, SPARE, SPARE]));
  groups[groups.length - 1]!.positions.forEach((position, place) => { position.seat = `added.${stamp}.${place + 1}`; });
  keepGroups(groups);
}

/** Takes a row away, with the names on its tapes. */
export function removeCrewGroup(groupNumber: number): void {
  const groups = crewGroups();
  groups.splice(groupNumber, 1)[0]?.positions.forEach((position) => setCrewName(position.seat, ''));
  keepGroups(groups);
}

/** Puts the built-in rows back; the names on the tapes stay. */
export function resetCrewGroups(): void {
  try { localStorage.removeItem(GROUPS_KEY); } catch { /* a private window */ }
  window.dispatchEvent(new Event('xtm-crew'));
}

/** The places that have crew rooms (the productions of the venues' matrix whose names are written in the CREW rack). */
export const CREW_PLACES: [string, string][] = [['stage', 'STAGE'], ['arena', 'ARENA'], ['stadium', 'STADIUM'], ['studio', 'STUDIO'],
  ['gathering', 'GATHERING'], ['audience', 'STUDIO AUDIENCE'], ['concerthall', 'CONCERT HALL'], ['openfield', 'OPEN FIELD']];

/** Where the one crew's names are kept in this browser. */
const CREW_KEY = 'xtm.crew.v1';

/**
 * The names on the tapes, by seat. There is one crew, the same at every venue (user, 2026-12-25: "always the same crew
 * different venue"). Names that were written for one place before are gathered up the first time.
 */
export function crewNames(): Record<string, string> {
  try {
    const kept = localStorage.getItem(CREW_KEY);
    if (kept) return JSON.parse(kept) ?? {};
    const rooms: Record<string, { seats?: Record<string, string> }> = JSON.parse(localStorage.getItem('xtm.sports.v1') ?? 'null')?.rooms ?? {};
    return Object.assign({}, ...Object.values(rooms).map((room) => room.seats ?? {}));
  } catch { return {}; }
}

/** Writes (or, empty, takes off) the name on a seat's tape. */
export function setCrewName(seat: string, name: string): void {
  const names = crewNames();
  if (name) names[seat] = name; else delete names[seat];
  try { localStorage.setItem(CREW_KEY, JSON.stringify(names)); } catch { /* a private window */ }
}

/** A production: the venue that is chosen in PLACEMENT. Its key is the venue's, its name is what the screens say. */
export interface Production { key: string; name: string }

/** Gives the production of a venue's key. */
export const productionNamed = (key: string): Production => ({ key, name: CREW_PLACES.find(([place]) => place === key)?.[1] ?? key.toUpperCase() });

/** Gives the production now: the place on the PLACEMENT map (a venue, or the field picked in SPORTS or PLACES). */
export const productionNow = (): Production => productionNamed(placeNow()[1]);

/**
 * The crew as entries of the pool manager, under INTERCOM: a circle for each row, in the production that is chosen.
 * A position has no audio flow yet, so it can be looked at and not picked.
 */
export function crewChoices(): { value: string; label: string; group: string; disabled: boolean; title: string }[] {
  const production = productionNow(), names = crewNames();
  return crewGroups().flatMap((row) => row.positions.filter((position) => position.title).map((position) => ({
    value: `wbs-crew-${production.key}-${position.seat}`, label: `${position.mnemonic} ${names[position.seat] ?? position.title}`,
    group: `${production.name} CREW ${row.name}`, disabled: true, title: `${production.name} · ${row.name} · ${position.title}: a crew position, with no audio flow` })));
}
