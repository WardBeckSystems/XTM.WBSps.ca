/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The DEMO of the placement map: an event that the browser pretends on each position, speaker and MASTER (talkers in
 * phrases, a band, the crowd, and a cheer that goes through the room from time to time). Nothing goes to the TAP.
 * The bottom screw of the M456 turns it on and off, and it is lit while it is on.
 *
 * Why: the user asked for it (user, 2026-12-09: "In the bottom screw of the placement, I would like a demo button that
 * pretends to feed signals to all the mters", "to simulate an event").
 *
 * Why a separate file: meter-column.ts draws the meters; this file only makes the pretended levels. meter-column.ts
 * re-exports all items of this file. Used by: set.ts, view.ts and PLACE.STAGE.WBSps.ca/web (through meter-column.ts).
 */

/** True while the DEMO runs. */
let on = false;
/** Returns true while the DEMO runs. Why: the meters use the pretended levels while it runs. */
export const demoOn = (): boolean => on;

/** Turns the DEMO on or off (for all placement maps, one at a time). Why: a push on the bottom screw. */
export function toggleDemo(): void {
  on = !on;
  document.documentElement.classList.toggle('xtm-place-demo', on);
  document.querySelectorAll('.vn-demo').forEach((b) => b.setAttribute('aria-pressed', String(on)));
}

/** True after installDemo has run. */
let installed = false;
/** Installs one click handler for all DEMO screws. Why: the M456s are drawn again, but the handler stays. */
export function installDemo(): void {
  if (installed) return;
  installed = true;
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('.vn-demo');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    toggleDemo();
  });
}

/** Gives the bottom screw of the M456 (the DEMO key). */
export const demoScrew = (): string =>
  `<button type="button" class="vn-demo" aria-pressed="${on}" title="DEMO: pretend an event on every meter (nothing is sent)"></button>`;

/** Gives a fixed pseudo-random value 0 … 1 for (i, s). */
const hash = (i: number, s: number): number => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
/** Gives smooth noise 0 … 1. The same (t, seed) always gives the same value. */
const noise = (t: number, s: number): number => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };

/** Gives the cheer, 0 … 1: approximately each 17 s, the room gets louder for approximately 3 s. */
const cheer = (t: number): number => {
  const k = Math.floor(t / 17), at = k * 17 + 4 + hash(k, 9) * 8, d = t - at;
  return d < 0 || d > 3.5 ? 0 : Math.sin((d / 3.5) * Math.PI) ** 0.7;
};

/** Gives the pretended level of position n in dBFS: a talker, a band or the crowd (from its number), with the cheer over all. Why: the columns show it while the DEMO runs. */
export function demoDb(n: number, now = performance.now()): number {
  const t = now / 1000, kind = n % 4;
  let db: number;
  if (kind === 1 || kind === 2) {
    // A talker: phrases of syllables, with pauses between them.
    const phrase = noise(t / (2.2 + (n % 3)), n) > 0.38;
    const syl = Math.abs(Math.sin(t * Math.PI * (3.6 + (n % 5) * 0.4) + n));
    db = phrase ? -34 + 22 * syl + 6 * noise(t * 3, n + 50) : -58 + 6 * noise(t, n + 70);
  } else if (kind === 3) {
    // The band: on the beat, with sustain.
    const beat = Math.exp(-(((t * 2.1 + n * 0.13) % 1) * 5));
    db = -26 + 9 * beat + 6 * noise(t / 3, n + 90);
  } else {
    // The crowd: a background level that rises and falls slowly.
    db = -38 + 10 * noise(t / 1.7, n + 30);
  }
  return Math.min(-2, db + 18 * cheer(t) * (0.6 + 0.4 * hash(n, 3)));
}

/** Gives the pretended level of a channel of the mix, in dBFS. Why: the speakers and the RETURN VU (Volume Unit) show it while the DEMO runs. */
export const demoOutDb = (ch: number, now = performance.now()): number => {
  const t = now / 1000;
  return Math.min(-3, -24 + 6 * noise(t * 1.3, ch + 200) + 14 * cheer(t) - (ch === 3 ? 10 : 0));
};
