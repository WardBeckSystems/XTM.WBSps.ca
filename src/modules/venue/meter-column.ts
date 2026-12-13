/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The columns of the placement map as floating VU meters.
 *
 * Why: the user asked for it (user, 2026-12-09: "I would like the pillers to be a set of floating vu meters that light
 * up using the lini ams81 vu meter also", "I would like the towers to light up").
 *
 * A column has the sixteen segments of the AMS-81 (POD22.WBSps.ca pod22-micro WIDE_SEGS, with the colours of
 * pod22/colors.ts). They are floating rings up the height of the column (its level). They light to the level of the
 * position, with VU ballistics, and the peak stays 1.5 s.
 *
 * demo.ts holds the DEMO (the pretended event). This file re-exports it, so the old imports stay correct.
 * Used by: the venue kit (set.ts, view.ts, faces.ts) and the STAGE (PLACE.STAGE.WBSps.ca/web).
 */

import { segColor } from '../../../POD22.WBSps.ca/web/pod22/colors';
import { glowPic, reach, type Ctx } from './glow-pics';

/** The sixteen segments of the AMS-81, bottom first: [label, lit from (VU dB, 0 VU = −18 dBFS), POD-22 segment p (its colour)]. */
const SEGS: [string, number, number][] = [
  ['-36', -36, 1], ['-28', -28, 3], ['-20', -20, 7], ['-12', -12, 13], ['-10', -10, 15], ['-8', -8, 17], ['-6', -6, 19],
  ['-4', -4, 21], ['-2', -2, 23], ['0', 0, 25], ['+2', 2, 27], ['+4', 4, 29], ['+6', 6, 31], ['+8', 8, 33], ['+12', 12, 37], ['PK', 14.5, 40],
];
/** The dBFS to VU offset: 0 VU = −18 dBFS. */
const VU_REF = 18;

export { demoOn, toggleDemo, installDemo, demoScrew, demoDb, demoOutDb } from './demo';

// ── the meter ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The ballistic state of one meter. */
interface Ballistic { v: number; t: number; pk: number; pkT: number }
/** The ballistic state of each meter, by key. */
const ballistics = new Map<string, Ballistic>();

/** Gives the level of a meter in VU dB: it rises and falls as a VU (300 ms), and the peak stays 1.5 s. Why: each column and speaker uses it each frame. */
export function vuOf(key: string, dbfs: number): { vu: number; pk: number } {
  const now = performance.now(), want = Math.max(-60, dbfs + VU_REF);
  const o = ballistics.get(key) ?? { v: -60, t: now, pk: -60, pkT: now };
  o.v += (want - o.v) * (1 - Math.exp(-(now - o.t) / 300)); o.t = now;
  if (want >= o.pk || now - o.pkT > 1500) { o.pk = want; o.pkT = now; }
  ballistics.set(key, o);
  return { vu: o.v, pk: o.pk };
}

/** Where and how to draw one column. */
export interface ColumnAt {
  g: CanvasRenderingContext2D; dpr: number;
  /** Its foot and its top on the screen, its radius across and the depth of the rings. */
  bx: number; by: number; tx: number; ty: number; rx: number; ry: number;
  /** The VU dB now and the held peak (vuOf). −60: nothing. */
  vu: number; pk: number;
  /** The rim of an unlit ring (the off colour of the theme), and the colour of the top (picked, live, legend). */
  off: string; cap: string;
  /** The colour of its channel in the console (the tape of the fader strip, #rrggbb). The unlit rings are in this colour, not grey. */
  tint?: string;
  /** No source: the rings are faint. */
  dim?: boolean;
}

/** Gives an rgba() colour from #rrggbb and an alpha. */
const rgba = (hex: string, a: number): string => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? `rgba(${parseInt(m[1]!, 16)},${parseInt(m[2]!, 16)},${parseInt(m[3]!, 16)},${a})` : hex;
};

/** Makes the path of one ring: from its foot (x0, y0) to its top (x1, y1), r across and e deep. */
function ringPath(g: Ctx, x0: number, y0: number, x1: number, y1: number, r: number, e: number): void {
  g.beginPath(); g.moveTo(x0 - r, y0); g.lineTo(x1 - r, y1); g.ellipse(x1, y1, r, e, 0, Math.PI, 0, true); g.lineTo(x0 + r, y0); g.ellipse(x0, y0, r, e, 0, 0, Math.PI); g.closePath();
}

/**
 * Draws a column as the AMS-81: sixteen rings that float up its height. Each ring is lit in its colour when the level
 * (or the peak) reaches it. The top is a cap to lift it by.
 *
 * Why: the set of each place draws its positions with it.
 */
export function drawColumn(a: ColumnAt): void {
  const { g, dpr, bx, by, tx, ty, rx, ry } = a, n = SEGS.length;
  const slot = 1 / n, fill = 0.62;
  for (let i = 0; i < n; i++) {
    const [, from, p] = SEGS[i]!;
    const lit = a.vu >= from || (a.pk >= from && a.pk < (SEGS[i + 1]?.[1] ?? 99));
    const f0 = i * slot + slot * (1 - fill) / 2, f1 = f0 + slot * fill;
    const x0 = bx + (tx - bx) * f0, y0 = by + (ty - by) * f0, x1 = bx + (tx - bx) * f1, y1 = by + (ty - by) * f1;
    // A little narrower up the column, so it looks like a stack of rings.
    const r = rx * (1 - 0.18 * f0), e = ry * (1 - 0.18 * f0);
    // Each ring is a picture (glow-pics.ts, #115): made one time for its shape, its colour and lit or not, and copied
    // in each frame. A lit ring holds its glow (the old shadowBlur of 14 px), its colour and its shading; an unlit ring
    // its faint fill and its rim. Its shape is kept to half a pixel, and the picture sits on a whole pixel.
    const h2 = (v: number) => Math.round(v * 2) / 2;
    const ax = Math.floor(x0), ay = Math.floor(y0), fx = h2(x0 - ax), fy = h2(y0 - ay);
    const R = Math.max(0.5, h2(r)), E = Math.max(0.5, h2(e)), DX = h2(x1 - x0), DY = h2(y1 - y0);
    const mx = Math.floor(Math.min(0, DX) - R + fx), my = Math.floor(Math.min(0, DY) - E + fy);
    const W = Math.ceil(Math.max(0, DX) + R + fx) - mx + 1, H = Math.ceil(Math.max(0, DY) + E + fy) - my + 1;
    const ox = fx - mx, oy = fy - my, shape = (q: Ctx) => ringPath(q, ox, oy, ox + DX, oy + DY, R, E);
    let pic: CanvasImageSource, pad: number;
    if (lit) {
      const col = segColor(p, 40), b = Math.round(14 * dpr);
      pad = reach(b);
      pic = glowPic(`ring|${R}|${E}|${DX}|${DY}|${fx}|${fy}|${b}|${col}`, W, H, pad, col, b, (q) => {
        shape(q); q.fillStyle = col; q.fill();
        q.shadowBlur = 0; q.shadowColor = 'transparent';
        const side = q.createLinearGradient(ox - R, 0, ox + R, 0);
        side.addColorStop(0, 'rgba(0,0,0,0.35)'); side.addColorStop(0.35, 'rgba(255,255,255,0.28)'); side.addColorStop(1, 'rgba(0,0,0,0.45)');
        shape(q); q.fillStyle = side; q.fill();
      });
    } else {
      // In the colour of the console (user, 2026-12-10: "the piller of grey should be coloured to the console").
      const fillC = a.tint ? rgba(a.tint, a.dim ? 0.14 : 0.3) : a.dim ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.07)';
      const rim = a.tint ?? a.off, alpha = a.dim ? 0.3 : a.tint ? 0.75 : 0.5, lw = 0.8 * dpr;
      pad = Math.ceil(lw) + 1;
      pic = glowPic(`ring0|${R}|${E}|${DX}|${DY}|${fx}|${fy}|${fillC}|${rim}|${alpha}|${lw}`, W, H, pad, 'transparent', 0, (q) => {
        shape(q); q.fillStyle = fillC; q.fill();
        q.strokeStyle = rim; q.globalAlpha = alpha; q.lineWidth = lw; q.stroke();
      });
    }
    g.drawImage(pic, ax + mx - pad, ay + my - pad);
  }
  // The cap: where the user lifts the column.
  g.beginPath(); g.ellipse(tx, ty, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill(); g.strokeStyle = a.cap; g.lineWidth = 1.2 * dpr; g.stroke();
}
