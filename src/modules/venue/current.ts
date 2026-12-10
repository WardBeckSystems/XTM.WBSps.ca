/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The placement on the map now, for the rest of the console (user, 2026-12-09: "these channels should reflect the
 * placement names", "and the levels", "so i think we need to make 16 mono channels and routers"): FADERS channel n is
 * position n, its tape the position's name, its fader the position's level (both ways).
 *
 * Every place (the STAGE, each venue, SPORTS and PLACES' picked field) says itself here as it is built, under its
 * view's id; the one on the map is the PLACEMENT key's (lower-unit-switcher.ts, localStorage xtm.placement.v1).
 */

export interface PlaceLink {
  /** position n's name, eight letters (the user's, the field's, else POS n) */
  name(n: number): string;
  /** position n's level, dB (−60 off … +10), and setting it */
  level(n: number): number;
  setLevel(n: number, db: number): void;
  /** position n on the floor, x −1 left … +1 right, y its depth (the place's own range), and moving it */
  xy(n: number): [number, number];
  setXY(n: number, x: number, y: number): void;
  /** the depth's range: [far, near] */
  depth: [number, number];
  /** PICK: position n's height, −1 pulled down … +1 pulled up, and setting it (a place that has heights: the STAGE) */
  z?(n: number): number;
  setZ?(n: number, z: number): void;
  /** the TAP answering for it (else its values are this window's own, not shared: the faders keep theirs) */
  online(): boolean;
  /** its mix (the M473 sub-group's input) */
  mix: string;
  /** keep polling while `el` shows; returns a stop */
  watch(el: Element): () => void;
  onChange(cb: () => void): void;
}

const PLACE_KEY = 'xtm.placement.v1';
const places = new Map<string, PlaceLink>();
const subs = new Set<() => void>();

export function sayPlace(id: string, p: PlaceLink): void {
  places.set(id, p);
  p.onChange(() => { if (placement() === p) subs.forEach((cb) => cb()); });
  subs.forEach((cb) => cb());
}

/** the placement on the map now (the STAGE before one was picked) */
export function placement(): PlaceLink | null {
  let id = 'stage';
  try { id = localStorage.getItem(PLACE_KEY) || id; } catch { /* none */ }
  return places.get(id) ?? places.get('stage') ?? null;
}

/** the placement whose values come from the TAP, so every window shows the same (user, 2026-12-09: "say i have two
 *  windows... and one local core... they should be mirrored no?"): without it the faders show the TAP's own */
export function placementLive(): PlaceLink | null {
  const p = placement();
  return p?.online() ? p : null;
}

/** a word from the placement, or another placement picked (placementPicked) */
export function onPlacement(cb: () => void): void { subs.add(cb); }
export function placementPicked(): void { subs.forEach((cb) => cb()); }
