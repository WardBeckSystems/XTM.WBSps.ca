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

/** One position: its seat ("main.front.1"), its mnemonic, and its title. */
export interface CrewPosition { seat: string; mnemonic: string; title: string }
/** One row of one room: the intercom group. */
export interface CrewGroup { name: string; room: 'main' | 'replay' | 'acquisitions'; row: 'front' | 'middle' | 'back'; positions: CrewPosition[] }

const group = (name: string, room: CrewGroup['room'], row: CrewGroup['row'], positions: [string, string][]): CrewGroup => ({ name, room, row,
  positions: positions.map(([mnemonic, title], placeNumber) => ({ seat: `${room}.${row}.${placeNumber + 1}`, mnemonic, title })) });
/** A spare seat. */
const SPARE: [string, string] = ['', ''];

export const CREW_GROUPS: CrewGroup[] = [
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

/** The named positions, in the order of their intercom ports (port 35 and on). */
export const CREW_PORTS: CrewPosition[] = CREW_GROUPS.flatMap((row) => row.positions.filter((position) => position.title));

/** The places that have crew rooms (the productions of the venues' matrix whose names are written in the CREW rack). */
export const CREW_PLACES: [string, string][] = [['stage', 'STAGE'], ['arena', 'ARENA'], ['stadium', 'STADIUM'], ['studio', 'STUDIO'],
  ['gathering', 'GATHERING'], ['audience', 'STUDIO AUDIENCE'], ['concerthall', 'CONCERT HALL'], ['openfield', 'OPEN FIELD']];

/** The names written on the tapes of a place, by seat, as the CREW rack keeps them in this browser. */
export function crewNames(place: string): Record<string, string> {
  try { return JSON.parse(localStorage.getItem('xtm.sports.v1') ?? 'null')?.rooms?.[place]?.seats ?? {}; } catch { return {}; }
}

/**
 * The crews as entries of the pool manager, under INTERCOM: each place that has a name on a tape (with none, the
 * ARENA), a circle for each row. A position has no audio flow yet, so it can be looked at and not picked.
 */
export function crewChoices(): { value: string; label: string; group: string; disabled: boolean; title: string }[] {
  const named = CREW_PLACES.filter(([place]) => Object.keys(crewNames(place)).length);
  return (named.length ? named : CREW_PLACES.filter(([place]) => place === 'arena')).flatMap(([place, placeName]) => {
    const names = crewNames(place);
    return CREW_GROUPS.flatMap((row) => row.positions.filter((position) => position.title).map((position) => ({
      value: `wbs-crew-${place}-${position.seat}`, label: `${position.mnemonic} ${names[position.seat] ?? position.title}`,
      group: `CREW ${placeName} ${row.name}`, disabled: true, title: `${placeName} · ${row.name} · ${position.title}: a crew position, with no audio flow` })));
  });
}
