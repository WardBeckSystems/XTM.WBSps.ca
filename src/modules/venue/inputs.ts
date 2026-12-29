/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One set of inputs for all placement maps. The sources of POSITION 1 … 16 are the same on the STAGE, the ARENA,
 * TENNIS, and each sport and place. The picked map tells only where they stand. This browser keeps them. A map that
 * shows takes them (and tells its TAP mix when the mix has different sources).
 *
 * Why: the user asked for it (user, 2026-12-09: "and this only one set of inputs").
 * Why a separate file: the client of each place and the pickers share the set. Used by: client.ts, pick.ts and
 * SUB MODULE - PLACE.STAGE.WBSps.ca/web/stage.ts.
 */

/** The localStorage key of the shared set. */
const KEY = 'xtm.placement.inputs';

/**
 * The maps with their own sources (the `src` of a patch row; TEST METERS: each position is one voice of the
 * arpeggiator, user 2026-12-10: "the channels all subscribe to the arpegiator"). While such a map shows, its mix
 * (`place`, the key of the client) takes these sources. A pick there is kept for that map only
 * (xtm.placement.inputs.<map>), not in the shared set.
 */
const own = new Map<string, { store: string; sources: Record<string, string> }>();
/** Sets (or with null, clears) the own sources of the mix `place` on map `map`. Why: the client calls it when a map with own sources shows. */
export function ownInputs(place: string, map: string, sources: Record<number, string> | null): void {
  if (!sources) { own.delete(place); return; }
  own.set(place, { store: `${KEY}.${map}`, sources: Object.fromEntries(Object.entries(sources).map(([position, flow]) => [position, flow])) });
}

/** Gives the localStorage key for the mix `place`: its own, or the shared set. */
const storeOf = (place?: string) => (place && own.get(place)?.store) || KEY;
/** Reads the sources for the mix `place`: its own sources, then the picks. */
const read = (place?: string): Record<string, string> => {
  let kept: Record<string, string> = {};
  try { kept = JSON.parse(localStorage.getItem(storeOf(place)) || '{}'); } catch {}
  const owned = place ? own.get(place) : undefined;
  return owned ? { ...owned.sources, ...kept } : kept;
};

/** Gives the source of position n ('' = none). Undefined when it was never picked. */
export const inputOf = (position: number, place?: string): string | undefined => read(place)[position];

/** Picks the source of position n for all maps (for a map with own sources: for that map only). Why: the input pickers call it. */
export function setInput(position: number, flow: string, place?: string): void {
  const owned = place ? own.get(place) : undefined;
  let all: Record<string, string> = {};
  try { all = JSON.parse(localStorage.getItem(storeOf(place)) || '{}'); } catch {}
  if (owned && owned.sources[position] === flow) delete all[position]; else all[position] = flow;
  try { localStorage.setItem(storeOf(place), JSON.stringify(all)); } catch {}
}

/**
 * Makes the positions of the TAP agree with the one set. Each position whose source is not the shared source is set
 * here at once and sent. `sent` keeps what was asked of this mix, so a TAP that does not take a source is not asked at
 * each poll.
 *
 * Why: the client calls it after each poll.
 */
export function shareInputs(positions: { n: number; flow: string }[], sent: Map<number, string>, send: (positionNumber: number, flow: string) => void, place?: string): void {
  const all = read(place);
  for (const position of positions) {
    const want = all[position.n];
    if (want === undefined || position.flow === want) { sent.delete(position.n); continue; }
    position.flow = want;
    if (sent.get(position.n) === want) continue;
    sent.set(position.n, want);
    send(position.n, want);
  }
}
