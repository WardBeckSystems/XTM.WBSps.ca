/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The data of the picked places: the shapes of a floor, a field, its patch list, and the catalogue of each rack that
 * is read from the placement files (SUB MODULE - Placements.WBSps.ca/Places/<KEY>/*.json, index.json, shows/*.json).
 *
 * Why: the user asked for it (user, 2026-12-09: "each of these placements is a `JSON` file", "in their own repository",
 * "a single file that explains the `mic` types and the channel names like a patch list").
 * Why a separate file: the data has no drawing and no DOM (Document Object Model). pick.ts re-exports it, so the old imports stay correct.
 * Used by: pick.ts, pick-floor.ts (and through pick.ts: coms-gear.ts, intercom-show.ts, src/views/schematic-sheet-list.ts,
 * PLACE.SPORTS and PLACE.PLACES).
 */

import type { IntercomShow } from '../../../SUB MODULE - COMS.WBSps.ca/web/mc3';
import INDEX from '../../../SUB MODULE - Placements.WBSps.ca/index.json';

/** A point on the floor in metres: across (+ right), ahead (+ away from the camera, the front of the listener). */
export type FloorPoint = [number, number];
/** A colour, or a colour of the theme (@seat, @edge, @board, @ink, @field, @glass, @floor, @legend …). */
export type Paint = string;

/** One shape of a floor, in the metres of the field. Why: a field is data, so its floor is a list of shapes. */
export type Shape =
  | { t: 'rect'; at: FloorPoint; size: FloorPoint; fill?: Paint; stroke?: Paint; w?: number; y?: number }
  | { t: 'poly'; pts: FloorPoint[]; fill?: Paint; stroke?: Paint; w?: number; y?: number }
  | { t: 'line'; pts: FloorPoint[]; stroke: Paint; w?: number; close?: boolean; smooth?: boolean; y?: number }
  | { t: 'circle'; at: FloorPoint; r: number; rz?: number; fill?: Paint; stroke?: Paint; w?: number; y?: number }
  /** A running track: two straights along x, `r` is the inside radius of the bends, `width` is across the lanes. */
  | { t: 'track'; at: FloorPoint; straight: number; r: number; width: number; fill: Paint; infield?: Paint; lanes?: number; stroke?: Paint; along?: 'x' | 'z' }
  /** A block on the floor (a table, a platform, a building, a seat). */
  | { t: 'box'; at: FloorPoint; size: FloorPoint; h: number; fill: Paint; top?: Paint; stroke?: Paint; y?: number }
  /** Upright faces along a line of points (a net, a wall, glass, a hillside): h high from y. */
  | { t: 'wall'; pts: FloorPoint[]; h: number; fill: Paint; stroke?: Paint; y?: number }
  /** A road, a run, a river: a smooth ribbon, `width` wide, through points. */
  | { t: 'path'; pts: FloorPoint[]; width: number; fill: Paint; stroke?: Paint; close?: boolean }
  /** n lanes in a rectangle (dividing lines along x or z). */
  | { t: 'lanes'; at: FloorPoint; size: FloorPoint; n: number; along: 'x' | 'z'; stroke: Paint; w?: number }
  /** A street grid or the lines of a chart: each `step` metres across a rectangle. */
  | { t: 'grid'; at: FloorPoint; size: FloorPoint; step: number; stroke: Paint; w?: number }
  /** Seats around the field (the stands of the sport kit): from … to of its size, each tier `rise` metres higher. */
  | { t: 'stands'; shape: 'oval' | 'box'; from: number; to: number; tiers: number; rise: number }
  | { t: 'text'; at: FloorPoint; s: string; size: number; fill?: Paint; y?: number };

/** One field (the field of play of a sport, or a place). */
export interface Field {
  key: string;
  /** The name on its key in the drop-up and on the M456, at most 12 letters. */
  name: string;
  /** Its column in the drop-up. */
  col: string;
  /** What it is, and where the listener is (the title of the M456). */
  what: string;
  /** Half its size across and ahead, in metres: the reach of the pan (the edge of the circle). */
  half: FloorPoint;
  /** Quieter with distance from this many metres (0: never). */
  near?: number;
  /** How much room sound at the listener and at the edge (none: outdoors). */
  room?: FloorPoint | null;
  /** The room is a long hall (a barn, a nave, a natatorium). */
  hall?: boolean;
  /** Late by distance (false: the microphones come in by wire or radio, so the field is only a map of them). */
  late?: boolean;
  /** The height of the camera above the floor, as a part of the size of the field (0.5 … 2; 1 when not given). */
  cam?: number;
  /** The shapes of the floor. */
  floor: Shape[];
  /** Sixteen marks: the pan (x, y) −1 … 1 in the circle, and who stands there (8 letters). */
  home: [number, number, string][];
  /** The full patch list: the sixteen positions, then (sports) the talent and the athletes (Placements.WBSps.ca). */
  patch?: PatchRow[];
}

/** The catalogue of one rack: its drop-up columns and its fields. */
export interface Catalogue { columns: string[]; fields: Field[] }

/** One row of the patch list in a placement file (Placements.WBSps.ca Places/<KEY>/<rack>.<key>.json). */
export interface PatchRow {
  ch: number; name: string; mic: string; pattern: string; x: number; y: number;
  /** Its own source on this map (a flow, or `flow#n` for channel n), not the shared set (inputs.ts). */
  src?: string;
  /** After the sixteen positions: where the talent is (ANNOUNCER BOOTH, FIELD LEVEL), FIELD OF PLAY (an athlete), or where a timer or scoreboard hangs (ON THE WALL, ON A STAND, OVER THE FAR END). */
  at?: string; role?: string;
  /** The sport rack's module this position is: the game clock M752S-C, the scoreboard M752S (user, 2026-12-22: a place with each timer and scoreboard). */
  unit?: string;
  /** A talent that talks: its announcer turret, M7886 n, THEN the console (user, 2026-12-09). */
  box?: string; to?: string;
}
/** One placement file: a field with its rack and its patch list. */
type PlacementFile = Omit<Field, 'home' | 'patch'> & { rack: string; patch: PatchRow[] };
/** All placement files, read at build time. */
const FILES = import.meta.glob<PlacementFile>('../../../SUB MODULE - Placements.WBSps.ca/Places/*/{venue,sports,places}.*.json', { eager: true, import: 'default' });
/** Gives the catalogue of a rack from the placement files, in the order of index.json. Why: the drop-up and the rack list the fields from it. */
export function catalogue(rack: 'sports' | 'places'): Catalogue {
  const ix = (INDEX as unknown as Record<string, { columns: string[]; order: string[] }>)[rack]!;
  const byKey = new Map(Object.values(FILES).filter((file) => file.rack === rack).map((file) => [file.key, file]));
  const fields = ix.order.map((key) => byKey.get(key)).filter((field): field is PlacementFile => !!field).map(({ patch, rack: _rack, ...placementData }) => ({
    ...placementData, home: patch.slice(0, 16).map((patchRow) => [patchRow.x, patchRow.y, patchRow.name] as [number, number, string]), patch,
  }));
  return { columns: ix.columns, fields };
}

/** The show files of the sports that have their own racks (SUB MODULE - Placements.WBSps.ca/shows). */
const SHOWS = import.meta.glob<{ key: string; intercom: IntercomShow }>('../../../SUB MODULE - Placements.WBSps.ca/shows/*.json', { eager: true, import: 'default' });
/** Gives the intercom show of a placement by its rack and key (tools/intercom-shows.mjs in Placements.WBSps.ca), or null. */
export function showOf(rack: string, key: string): IntercomShow | null {
  return (Object.values(FILES).find((f) => f.rack === rack && f.key === key) as { intercom?: IntercomShow } | undefined)?.intercom
    // The sports with their own racks (HOCKEY, TENNIS …): only their show (SUB MODULE - Placements.WBSps.ca/shows).
    ?? Object.values(SHOWS).find((f) => f.key === key)?.intercom ?? null;
}

/** Gives the full patch list of a placement by its rack and key (venue.<key> for the PLACE.* venues). Why: the schematic and the intercom gear read it. */
export function patchOf(rack: string, key: string): PatchRow[] {
  return Object.values(FILES).find((f) => f.rack === rack && f.key === key)?.patch ?? [];
}
