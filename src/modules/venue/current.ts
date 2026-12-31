/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The placement on the map now, for the rest of the console. FADERS channel n is position n: its tape is the name of
 * the position, and its fader is the level of the position (in both directions).
 *
 * Why: the user asked for it (user, 2026-12-09: "these channels should reflect the placement names", "and the levels",
 * "so i think we need to make 16 mono channels and routers").
 *
 * Each place (the STAGE, each venue, the picked field of SPORTS and PLACES) registers itself here when it is built,
 * with the id of its view. The place on the map is the one of the PLACEMENT key (lower-unit-switcher.ts, localStorage
 * xtm.placement.v1).
 *
 * Why a separate file: FADERS and the places meet here without importing each other. Used by: view.ts,
 * intercom-show.ts, src/app/lower-unit-switcher.ts, and the faces of Faders and PLACE.STAGE.
 */

/** What a place gives to the console. Why: FADERS reads and sets the names, levels and positions through it. */
export interface PlaceLink {
  /** The name of position n, eight letters (the name of the user, of the field, else POSITION n). */
  name(position: number): string;
  /** The level of position n in decibels (−60 off … +10), and its setter. */
  level(position: number): number;
  setLevel(position: number, decibels: number): void;
  /** Position n on the floor: x −1 left … +1 right, y its depth (the range of the place), and its setter. */
  position(position: number): [number, number];
  setPosition(position: number, across: number, depth: number): void;
  /** The range of the depth: [far, near]. */
  depth: [number, number];
  /** PICK: the height of position n, −1 pulled down … +1 pulled up, and its setter (only a place with heights: the STAGE). */
  height?(position: number): number;
  setHeight?(position: number, height: number): void;
  /** True while the TAP answers for it. If not, its values are of this window only, and the faders keep their own. */
  online(): boolean;
  /** Its mix (the input of the M473 sub-group). */
  mix: string;
  /** Polls while `el` shows. Returns a stop. */
  watch(element: Element): () => void;
  onChange(callback: () => void): void;
}

/** The localStorage key of the place on the map. */
const PLACE_KEY = 'xtm.placement.v1';
/** The places, by the id of their view. */
const places = new Map<string, PlaceLink>();
/** The listeners for a change of the placement. */
const subscribers = new Set<() => void>();

/** Registers a place under the id of its view. Why: each place calls it when it is built. */
export function sayPlace(id: string, place: PlaceLink): void {
  places.set(id, place);
  place.onChange(() => { if (placement() === place) subscribers.forEach((callback) => callback()); });
  subscribers.forEach((callback) => callback());
}

/** Builds the view of a place that has not registered yet; false if `id` is no place. Set by lower-unit-switcher.ts. */
let build: ((id: string) => boolean) | null = null;
/** The places asked to build and when, so each is asked once; null is given for 5 s at most while one builds. */
const asked = new Map<string, number>();

/**
 * Sets how a place not built yet is built (its view, hidden). Why: a place registers only when its view is built, so a
 * window that never showed the picked place sent its faders to the STAGE (user, 2026-12-13: "when I adjust this here...
 * on the left the stage does not move the placement", "the place is the place this core is working on").
 */
export function onPlaceNeeded(builder: (id: string) => boolean): void { build = builder; }

/**
 * Gives the placement on the map now (the STAGE before the user picks one). While the picked place is being built it
 * gives null (the faders show the TAP's own values), never the STAGE in its place.
 */
export function placement(): PlaceLink | null {
  let id = 'stage';
  try { id = localStorage.getItem(PLACE_KEY) || id; } catch { /* None. */ }
  const place = places.get(id);
  if (place) return place;
  const askedAt = asked.get(id);
  if (askedAt === undefined && build?.(id)) { asked.set(id, performance.now()); return null; }
  if (askedAt !== undefined && performance.now() - askedAt < 5000) return null;
  return places.get('stage') ?? null;
}

/**
 * Gives the placement when its values come from the TAP, else null. Without it, the faders show the values of the TAP.
 *
 * Why: each window must show the same values (user, 2026-12-09: "say i have two windows... and one local core... they
 * should be mirrored no?").
 */
export function placementLive(): PlaceLink | null {
  const place = placement();
  return place?.online() ? place : null;
}

/** Listens for a change of the placement, or for a pick of a different placement (placementPicked). */
export function onPlacement(callback: () => void): void { subscribers.add(callback); }
/** Tells the listeners that the user picked a different placement. Why: the PLACEMENT key calls it. */
export function placementPicked(): void { subscribers.forEach((cb) => cb()); }
