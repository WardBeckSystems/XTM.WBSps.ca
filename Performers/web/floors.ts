/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The venues of the building (each a place of the PLACEMENT maps), on floors one above the other and beside each other on
 * a floor, and the antennas in them. Kept in this browser. Where a group or a performer is on them is in the list of performers (./store.ts).
 * Why: user, 2027-01-02: "sections and zones can be on different floors", "the different floors are vertical venues",
 * "venues can be on floors vertically and spaced also horizontally", "another layer called Antenna".
 */
import { CHANGED, type PerformerGroup, type Spot } from './store';

/**
 * One venue of the building. `venue` is the key of its place (./venues.ts), `level` the floor it is on. `across` and `ahead`
 * are where it is on that floor, in widths of a venue: 1 is beside the venue at 0.
 */
export interface Floor { id: string; name: string; venue: string; level: number; across: number; ahead: number }
export const MOST_FLOORS = 24;
const KEY = 'xtm.performers.floors.v1';
export const FIRST_VENUE = 'places.blank';

const whole = (value: unknown, otherwise: number): number => (Number.isFinite(value) ? (value as number) : otherwise);

/** The venues, the lowest floor first. There is always one. */
export function floors(): Floor[] {
  let kept: Floor[] = [];
  try { kept = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { /* nothing kept that can be read */ }
  const good = Array.isArray(kept) ? kept.filter((floor) => typeof floor?.id === 'string' && typeof floor.name === 'string').slice(0, MOST_FLOORS) : [];
  const all = good.map((floor) => ({ ...floor, level: whole(floor.level, 1), across: whole(floor.across, 0), ahead: whole(floor.ahead, 0) }));
  return all.length ? all.sort((one, other) => one.level - other.level) : [{ id: '1', name: 'FLOOR 1', venue: FIRST_VENUE, level: 1, across: 0, ahead: 0 }];
}

export function saveFloors(all: Floor[]): void {
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent(CHANGED));
}

/** An identifier that no floor has. */
const freeId = (all: Floor[]): string => String(Math.max(0, ...all.map((floor) => Number(floor.id) || 0)) + 1);
/** A venue on the floor `level`; without a level, on a new floor at the top. */
export function newFloor(all: Floor[], level = Math.max(0, ...all.map((floor) => floor.level)) + 1): Floor {
  return { id: freeId(all), name: `FLOOR ${level}`, venue: all.at(-1)?.venue ?? FIRST_VENUE, level, across: 0, ahead: 0 };
}

/** An antenna of the receivers or the transmitters. With no spot, or one on a venue that is gone, it is not placed. */
export interface Antenna { name: string; spot?: Spot }
const ANTENNA_KEY = 'xtm.performers.antennas.v1';
export function antennas(): Antenna[] {
  try {
    const kept = JSON.parse(localStorage.getItem(ANTENNA_KEY) || '[]');
    return Array.isArray(kept) ? kept.filter((antenna) => typeof antenna?.name === 'string') : [];
  } catch { return []; }
}
export function saveAntennas(all: Antenna[]): void {
  localStorage.setItem(ANTENNA_KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent(CHANGED));
}

/** Puts a group or a performer on a floor, in its middle. '' takes it away from its own place. */
export function placeOn(placed: { spot?: Spot }, floor: string): void {
  if (!floor) delete placed.spot;
  else placed.spot = { across: placed.spot?.across ?? 0, ahead: placed.spot?.ahead ?? 0, floor };
}

/** The angle between two points that come after each other, so that no two points of a round are near each other. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Point `place` of `count` points in a round of `reach`. */
export const roundPoint = (place: number, count: number, reach: number): [number, number] => {
  const radius = reach * Math.sqrt((place + 0.5) / count), angle = place * GOLDEN_ANGLE;
  return [Math.sin(angle) * radius, Math.cos(angle) * radius];
};

/** The number of a floor at the start of a group name: 4 for "04.ST.53.FLOOR.B". */
const floorNumber = (groupName: string): number | null => { const found = /^(\d{1,2})[. ]/.exec(groupName); return found ? Number(found[1]) : null; };

/**
 * Puts each group that has no place on a floor. A name that starts with a number goes to the floor of that number, which is
 * made when it is not there. Every other group goes to the lowest floor.
 */
export function placeAll(all: PerformerGroup[], building: Floor[]): { all: PerformerGroup[]; floors: Floor[] } {
  const groups = structuredClone(all), made = structuredClone(building), ids = new Set(made.map((floor) => floor.id));
  const waiting = groups.filter((group) => !group.spot || !ids.has(group.spot.floor));
  const floorOf = (group: PerformerGroup): string => {
    const level = floorNumber(group.name) ?? made[0]!.level;
    let floor = made.find((other) => other.level === level);
    if (!floor && made.length < MOST_FLOORS) made.push(floor = newFloor(made, level));
    return (floor ?? made[0]!).id;
  };
  const chosen = waiting.map((group): [PerformerGroup, string] => [group, floorOf(group)]);
  for (const floor of made) {
    const here = chosen.filter(([, id]) => id === floor.id).map(([group]) => group);
    here.forEach((group, place) => { const [across, ahead] = here.length === 1 ? [0, 0] : roundPoint(place, here.length, 0.85); group.spot = { floor: floor.id, across, ahead }; });
  }
  return { all: groups, floors: made };
}

/** One performer in the venue. */
export interface Placed { group: string; name: string; frequency: string; spot: Spot; /** It has its own place, not the group's. */ own: boolean }

/** The performers that have a place, each with its point: its own, or one around the point of its group. */
export function placedPerformers(all: PerformerGroup[], building: Floor[]): Placed[] {
  const ids = new Set(building.map((floor) => floor.id));
  return all.flatMap((group) => group.performers.flatMap((performer, place): Placed[] => {
    const common = { group: group.name, name: performer.name, frequency: performer.microphoneFrequency || performer.earFrequency };
    if (performer.spot && ids.has(performer.spot.floor)) return [{ ...common, spot: performer.spot, own: true }];
    if (!group.spot || !ids.has(group.spot.floor)) return [];
    const count = group.performers.length, [across, ahead] = roundPoint(place, count, Math.min(0.3, 0.05 * Math.sqrt(count)));
    return [{ ...common, spot: { floor: group.spot.floor, across: group.spot.across + across, ahead: group.spot.ahead + ahead }, own: false }];
  }));
}

/** The frequencies that more than one performer has, each with who has it. */
export function repeatedFrequencies(all: PerformerGroup[]): Map<string, string[]> {
  const users = new Map<string, string[]>();
  for (const group of all) for (const performer of group.performers) {
    for (const frequency of new Set([performer.microphoneFrequency, performer.earFrequency].filter(Boolean))) users.set(frequency, [...(users.get(frequency) ?? []), `${performer.name} (${group.name})`]);
  }
  return new Map([...users].filter(([, names]) => names.length > 1).sort(([one], [other]) => Number(one) - Number(other)));
}
