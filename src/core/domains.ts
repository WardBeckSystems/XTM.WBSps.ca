/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The DOMAINS of the console (its buckets: INPUTS … LOGIC) and the SHAPE of each: an emblem built from simple parts, a
 * round centre and a ring of petals, the way a broadcast network's gem is built. No two are alike.
 *
 * Why: user, 2026-12-19: "make each domain declare a shape of itself", "I want the domains to look like the CBC (Canadian Broadcasting Corporation) logo",
 * "I want that SVG (Scalable Vector Graphics) in the sdp", "the applications on the machine should declare themselves", "it's sort of the top
 * level to other machines". The Tap holds the same table (Ward-Beck-Audio-Tap core/plugin/src/shape.rs: each application
 * declares its domain, and its flows' SDP (Session Description Protocol) carries the shape, a=x-wbs-shape); the two must stay alike
 * (tools/check-domains.mjs compares them).
 * Used by: src/app/lower-unit-switcher.ts (each bucket's key wears its shape).
 */

/** The part that a petal is. */
type Petal = 'half' | 'quarter' | 'bar' | 'diamond' | 'dot' | 'wedge';

/** Each domain: its petals (how many, which part) and its colour. Same as shape.rs Domain::shape. */
export const DOMAIN_SHAPES: Record<string, [number, Petal, string]> = {
  INPUTS: [4, 'half', '#2e9e5b'],
  OUTPUTS: [4, 'wedge', '#d0532f'],
  CONSOLE: [8, 'half', '#f2ead8'], // warm white, not the red of a bank off screen (user, 2026-12-26, #310)
  SUMMING: [6, 'quarter', '#f08a24'],
  PLACEMENT: [5, 'diamond', '#9a6ad8'],
  FILTERS: [6, 'bar', '#4a8fe0'],
  DYNAMICS: [7, 'wedge', '#c2456b'],
  MIXERS: [8, 'bar', '#f3b13a'],
  EFFECTS: [7, 'dot', '#c04fb8'],
  MONITORING: [3, 'half', '#3fb6c8'],
  INTERCOM: [6, 'half', '#4fbf4a'],
  TURRETS: [5, 'half', '#7bc043'],
  'KEY PANELS': [4, 'diamond', '#8d9095'],
  TIMING: [12, 'bar', '#d62c2c'],
  CLOCKS: [12, 'wedge', '#2b8a8a'],
  SYNCHRONIZATION: [10, 'bar', '#3949ab'],
  CAPTIONING: [9, 'quarter', '#d97706'],
  'LAB TEST BENCH': [12, 'diamond', '#64748b'],
  RECORDING: [3, 'wedge', '#b5472b'],
  PLAYOUT: [5, 'wedge', '#e07a1f'],
  MOIP: [8, 'dot', '#2f7fd0'],
  MXL: [8, 'quarter', '#1f5fa8'],
  NMOS: [6, 'diamond', '#3a6fb0'],
  CONTROL: [4, 'bar', '#6b7480'],
  TONES: [10, 'dot', '#cfa63c'],
  ANALYZERS: [12, 'dot', '#4ab0a0'],
  LOGIC: [3, 'diamond', '#7b4a24'],
  SCTE: [7, 'half', '#d4a017'],
  REMOTE: [5, 'bar', '#2f9e8f'],
};

/**
 * The footer bucket whose key says another word than its domain: SYNCH (the short word on the key, 2026-12-25) is the
 * SYNCHRONIZATION domain, and
 * TIMERS is the TIMING domain. Why: the Tap's SDP (Session Description Protocol) names the domain, so the shape is kept under
 * the domain's name (tools/check-domains.mjs). The CONTROL domain has no bucket of its own: the Tap's control
 * applications declare it, and their views are in the NMOS (Networked Media Open Specifications) bucket.
 */
const DOMAIN_OF_BUCKET: Record<string, string> = { SYNCH: 'SYNCHRONIZATION', TIMERS: 'TIMING' };

/** Gives the domain of a footer bucket (or of a domain's own name), in capitals. */
export const domainOfBucket = (bucket: string): string => DOMAIN_OF_BUCKET[bucket.toUpperCase()] ?? bucket.toUpperCase();

const PART: Record<Petal, string> = {
  half: '<path d="M-11 -22A11 11 0 0 1 11 -22Z" transform="translate(0 -8)"/>',
  quarter: '<path d="M-10 -20L-10 -38A18 18 0 0 1 8 -20Z"/>',
  bar: '<rect x="-4" y="-42" width="8" height="18" rx="4"/>',
  diamond: '<rect x="-7" y="-7" width="14" height="14" transform="translate(0 -31) rotate(45)"/>',
  dot: '<circle cy="-32" r="7"/>',
  wedge: '<path d="M-10 -21L0 -42L10 -21Z"/>',
};

/** Gives the SVG of domain `name`'s shape (as shape.rs Domain::svg), or '' for a name that is no domain. */
export function domainSvg(name: string): string {
  const shape = DOMAIN_SHAPES[domainOfBucket(name)];
  if (!shape) return '';
  const [petalCount, petal, colour] = shape;
  const parts = Array.from({ length: petalCount }, (_, petalIndex) => `<g transform="rotate(${(360 * petalIndex / petalCount).toFixed(1)})">${PART[petal]}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" aria-label="${name.toUpperCase()}"><g fill="${colour}"><circle r="12"/>${parts}</g></svg>`;
}
