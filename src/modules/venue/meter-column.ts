/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The placement map's columns as floating VU meters, and its DEMO (user, 2026-12-09: "I would like the pillers to be a
 * set of floating vu meters that light up using the lini ams81 vu meter also", "I would like the towers to light up",
 * "In the bottom screw of the placement, I would like a demo button that pretends to feed signals to all the mters",
 * "to simulate an event").
 *
 *   a column   the AMS-81's sixteen segments (POD22.WBSps.ca pod22-micro WIDE_SEGS, its colours: pod22/colors.ts),
 *              stacked up the column's height (its level) as floating rings, lit to the position's level, VU-slow,
 *              the peak held 1.5 s
 *   DEMO       the M456's bottom screw: an event pretended (talkers in phrases, a band, the crowd, a cheer that sweeps
 *              the room every so often) on every position, speaker and MASTER; nothing sent to the TAP. Lit while on.
 *
 * Used by the venue kit (set.ts, view.ts) and the STAGE (PLACE.STAGE.WBSps.ca/web).
 */

import { segColor } from '../../../POD22.WBSps.ca/web/pod22/colors';

/** the AMS-81's sixteen, bottom first: [label, lit from (VU dB, 0 VU = −18 dBFS), POD-22 segment p (its colour)] */
const SEGS: [string, number, number][] = [
  ['-36', -36, 1], ['-28', -28, 3], ['-20', -20, 7], ['-12', -12, 13], ['-10', -10, 15], ['-8', -8, 17], ['-6', -6, 19],
  ['-4', -4, 21], ['-2', -2, 23], ['0', 0, 25], ['+2', 2, 27], ['+4', 4, 29], ['+6', 6, 31], ['+8', 8, 33], ['+12', 12, 37], ['PK', 14.5, 40],
];
const VU_REF = 18;

// ── DEMO ───────────────────────────────────────────────────────────────────────────────────────────────────────────

let on = false;
export const demoOn = (): boolean => on;

/** the bottom screw pushed: DEMO on or off (every placement map: one at a time) */
export function toggleDemo(): void {
  on = !on;
  document.documentElement.classList.toggle('xtm-place-demo', on);
  document.querySelectorAll('.vn-demo').forEach((b) => b.setAttribute('aria-pressed', String(on)));
}

let installed = false;
/** the screws' one click handler (the M456s are drawn again; the handler stays) */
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

/** the M456's bottom screw */
export const demoScrew = (): string =>
  `<button type="button" class="vn-demo" aria-pressed="${on}" title="DEMO: pretend an event on every meter (nothing is sent)"></button>`;

// smooth noise in 0 … 1, the same for the same (seed, t)
const hash = (i: number, s: number): number => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const noise = (t: number, s: number): number => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };

/** the cheer: every 17 s or so the room swells for three seconds, 0 … 1 */
const cheer = (t: number): number => {
  const k = Math.floor(t / 17), at = k * 17 + 4 + hash(k, 9) * 8, d = t - at;
  return d < 0 || d > 3.5 ? 0 : Math.sin((d / 3.5) * Math.PI) ** 0.7;
};

/** position n's pretended level, dBFS: talkers, a band, the crowd (by its number), and the cheer over all */
export function demoDb(n: number, now = performance.now()): number {
  const t = now / 1000, kind = n % 4;
  let db: number;
  if (kind === 1 || kind === 2) {
    // a talker: phrases of syllables, pauses between
    const phrase = noise(t / (2.2 + (n % 3)), n) > 0.38;
    const syl = Math.abs(Math.sin(t * Math.PI * (3.6 + (n % 5) * 0.4) + n));
    db = phrase ? -34 + 22 * syl + 6 * noise(t * 3, n + 50) : -58 + 6 * noise(t, n + 70);
  } else if (kind === 3) {
    // the band: on the beat, held up
    const beat = Math.exp(-(((t * 2.1 + n * 0.13) % 1) * 5));
    db = -26 + 9 * beat + 6 * noise(t / 3, n + 90);
  } else {
    // the crowd: a bed that breathes
    db = -38 + 10 * noise(t / 1.7, n + 30);
  }
  return Math.min(-2, db + 18 * cheer(t) * (0.6 + 0.4 * hash(n, 3)));
}

/** the mix's channel ch, dBFS, while pretending */
export const demoOutDb = (ch: number, now = performance.now()): number => {
  const t = now / 1000;
  return Math.min(-3, -24 + 6 * noise(t * 1.3, ch + 200) + 14 * cheer(t) - (ch === 3 ? 10 : 0));
};

// ── the meter ──────────────────────────────────────────────────────────────────────────────────────────────────────

interface Ballistic { v: number; t: number; pk: number; pkT: number }
const ballistics = new Map<string, Ballistic>();

/** a meter's level, VU dB: rises and falls like a VU (300 ms), its peak held 1.5 s */
export function vuOf(key: string, dbfs: number): { vu: number; pk: number } {
  const now = performance.now(), want = Math.max(-60, dbfs + VU_REF);
  const o = ballistics.get(key) ?? { v: -60, t: now, pk: -60, pkT: now };
  o.v += (want - o.v) * (1 - Math.exp(-(now - o.t) / 300)); o.t = now;
  if (want >= o.pk || now - o.pkT > 1500) { o.pk = want; o.pkT = now; }
  ballistics.set(key, o);
  return { vu: o.v, pk: o.pk };
}

export interface ColumnAt {
  g: CanvasRenderingContext2D; dpr: number;
  /** its foot and its top on the screen, its radius across and the rings' depth */
  bx: number; by: number; tx: number; ty: number; rx: number; ry: number;
  /** VU dB now and the peak held (vuOf); −60: nothing */
  vu: number; pk: number;
  /** the rim of an unlit ring (the theme's off colour); the top's colour (picked, live, legend) */
  off: string; cap: string;
  /** the console's colour for its channel (the fader strip's tape, #rrggbb): the unlit rings in it, not grey */
  tint?: string;
  /** no source: the rings faint */
  dim?: boolean;
}

/**
 * A column as the AMS-81: sixteen rings floating up its height, each lit in its colour when the level reaches it
 * (the peak's ring too); its top a cap to lift it by.
 */
const rgba = (hex: string, a: number): string => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? `rgba(${parseInt(m[1]!, 16)},${parseInt(m[2]!, 16)},${parseInt(m[3]!, 16)},${a})` : hex;
};

export function drawColumn(a: ColumnAt): void {
  const { g, dpr, bx, by, tx, ty, rx, ry } = a, n = SEGS.length;
  const slot = 1 / n, fill = 0.62;
  for (let i = 0; i < n; i++) {
    const [, from, p] = SEGS[i]!;
    const lit = a.vu >= from || (a.pk >= from && a.pk < (SEGS[i + 1]?.[1] ?? 99));
    const f0 = i * slot + slot * (1 - fill) / 2, f1 = f0 + slot * fill;
    const x0 = bx + (tx - bx) * f0, y0 = by + (ty - by) * f0, x1 = bx + (tx - bx) * f1, y1 = by + (ty - by) * f1;
    // a little narrower up the column, so it reads as a stack of rings
    const r = rx * (1 - 0.18 * f0), e = ry * (1 - 0.18 * f0);
    const shape = () => { g.beginPath(); g.moveTo(x0 - r, y0); g.lineTo(x1 - r, y1); g.ellipse(x1, y1, r, e, 0, Math.PI, 0, true); g.lineTo(x0 + r, y0); g.ellipse(x0, y0, r, e, 0, 0, Math.PI); g.closePath(); };
    if (lit) {
      const col = segColor(p, 40);
      g.save(); g.shadowColor = col; g.shadowBlur = 14 * dpr;
      shape(); g.fillStyle = col; g.fill();
      g.restore();
      const side = g.createLinearGradient(x0 - r, 0, x0 + r, 0);
      side.addColorStop(0, 'rgba(0,0,0,0.35)'); side.addColorStop(0.35, 'rgba(255,255,255,0.28)'); side.addColorStop(1, 'rgba(0,0,0,0.45)');
      shape(); g.fillStyle = side; g.fill();
    } else {
      // coloured to the console (user, 2026-12-10: "the piller of grey should be coloured to the console")
      shape(); g.fillStyle = a.tint ? rgba(a.tint, a.dim ? 0.14 : 0.3) : a.dim ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.07)'; g.fill();
      g.strokeStyle = a.tint ?? a.off; g.globalAlpha = a.dim ? 0.3 : a.tint ? 0.75 : 0.5; g.lineWidth = 0.8 * dpr; g.stroke(); g.globalAlpha = 1;
    }
  }
  // the cap: where the column is lifted
  g.beginPath(); g.ellipse(tx, ty, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill(); g.strokeStyle = a.cap; g.lineWidth = 1.2 * dpr; g.stroke();
}
