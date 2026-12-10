/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One set of inputs for every placement map (user, 2026-12-09: "and this only one set of inputs"): POSITION 1 … 16's
 * sources are the same on the STAGE, the ARENA, TENNIS, every sport and place; the map picked only says where they
 * stand. Kept in this browser; a map shown takes them (its TAP mix told of any it had otherwise).
 */

const KEY = 'xtm.placement.inputs';

const read = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };

/** position n's source ('' none), undefined when never picked */
export const inputOf = (n: number): string | undefined => read()[n];

/** position n's source picked, on every map */
export function setInput(n: number, flow: string): void {
  const all = read();
  all[n] = flow;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
}

/**
 * The TAP's positions brought to the one set: each whose source is not the shared one is set (here, at once) and
 * sent. `sent` keeps what was asked of this mix, so a TAP that will not take a source is not asked every poll.
 */
export function shareInputs(positions: { n: number; flow: string }[], sent: Map<number, string>, send: (n: number, flow: string) => void): void {
  const all = read();
  for (const p of positions) {
    const want = all[p.n];
    if (want === undefined || p.flow === want) { sent.delete(p.n); continue; }
    p.flow = want;
    if (sent.get(p.n) === want) continue;
    sent.set(p.n, want);
    send(p.n, want);
  }
}
