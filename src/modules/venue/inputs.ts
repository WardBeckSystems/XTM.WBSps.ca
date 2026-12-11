/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One set of inputs for every placement map (user, 2026-12-09: "and this only one set of inputs"): POSITION 1 … 16's
 * sources are the same on the STAGE, the ARENA, TENNIS, every sport and place; the map picked only says where they
 * stand. Kept in this browser; a map shown takes them (its TAP mix told of any it had otherwise).
 */

const KEY = 'xtm.placement.inputs';

/**
 * A map with its own sources (a patch row's `src`; TEST METERS: every position one voice of the arpeggiator, user
 * 2026-12-10: "the channels all subscribe to the arpegiator"): while it shows, its mix (`place`, the client's key)
 * takes those, and a pick there is kept for that map alone (xtm.placement.inputs.<map>), not the shared set.
 */
const own = new Map<string, { store: string; src: Record<string, string> }>();
export function ownInputs(place: string, map: string, src: Record<number, string> | null): void {
  if (!src) { own.delete(place); return; }
  own.set(place, { store: `${KEY}.${map}`, src: Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v])) });
}

const storeOf = (place?: string) => (place && own.get(place)?.store) || KEY;
const read = (place?: string): Record<string, string> => {
  let kept: Record<string, string> = {};
  try { kept = JSON.parse(localStorage.getItem(storeOf(place)) || '{}'); } catch {}
  const o = place ? own.get(place) : undefined;
  return o ? { ...o.src, ...kept } : kept;
};

/** position n's source ('' none), undefined when never picked */
export const inputOf = (n: number, place?: string): string | undefined => read(place)[n];

/** position n's source picked, on every map (a map with its own sources: on that map) */
export function setInput(n: number, flow: string, place?: string): void {
  const o = place ? own.get(place) : undefined;
  let all: Record<string, string> = {};
  try { all = JSON.parse(localStorage.getItem(storeOf(place)) || '{}'); } catch {}
  if (o && o.src[n] === flow) delete all[n]; else all[n] = flow;
  try { localStorage.setItem(storeOf(place), JSON.stringify(all)); } catch {}
}

/**
 * The TAP's positions brought to the one set: each whose source is not the shared one is set (here, at once) and
 * sent. `sent` keeps what was asked of this mix, so a TAP that will not take a source is not asked every poll.
 */
export function shareInputs(positions: { n: number; flow: string }[], sent: Map<number, string>, send: (n: number, flow: string) => void, place?: string): void {
  const all = read(place);
  for (const p of positions) {
    const want = all[p.n];
    if (want === undefined || p.flow === want) { sent.delete(p.n); continue; }
    p.flow = want;
    if (sent.get(p.n) === want) continue;
    sent.set(p.n, want);
    send(p.n, want);
  }
}
