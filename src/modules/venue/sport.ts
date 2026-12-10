/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SPORTS (the footer's SPORTS drop-up; user, 2026-12-08: "I would like a bob slaigh run", "I would like tennis",
 * "I would like ping pong", "a gaggle of sports venues"): BOBSLEIGH, TENNIS, PING PONG, HOCKEY, BOXING, SWIMMING, each
 * its own repo PLACE.<NAME>.WBSps.ca drawing its floor. What they share is here: every one is panned as the ARENA round
 * its listener (the angle is the direction, the distance how much only there), heard late by how far away a position
 * stands across the venue's own size (343 m/s, shown while it is moved), the outdoor ones quieter by distance, the
 * indoor ones in their room. The TAP's half of it: PLACE.STAGE.WBSps.ca/rust/venues pan.rs Sport (the same sizes).
 */

import type { Place, V3, Draw } from './set';
import type { Format } from './client';

export const SOUND = 343;
export const AZ: Record<Format, [string, number, number][]> = {
  '2.0': [['L', -90, 0], ['R', 90, 1]],
  '4.0': [['L', -45, 0], ['R', 45, 1], ['Ls', -135, 2], ['Rs', 135, 3]],
  '5.1': [['L', -30, 0], ['R', 30, 1], ['C', 0, 2], ['Ls', -110, 4], ['Rs', 110, 5]],
};

/** A sport's floor in drawing metres: half across (A), half into the screen (B), its centre (ZC); the real venue
 *  (the TAP's Sport: half across and into it, metres) and the distance its level is measured at (0: never quieter). */
export interface Size { A: number; B: number; ZC: number; real: [number, number]; near?: number }

/** the pan's (x, y) on a sport's floor */
export const at = (s: Size, x: number, y: number): V3 => [x * s.A, 0, s.ZC + y * s.B];
/** an oval k of the floor's size at height y */
export const oval = (s: Size, k: number, y: number, n = 90): V3[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return [Math.sin(a) * s.A * k, y, s.ZC + Math.cos(a) * s.B * k];
});
/** a rectangle on the floor (or at height y), centred at (X, Z), w across, d into the screen */
export const rect = (X: number, Z: number, w: number, d: number, y = 0): V3[] =>
  [[X - w / 2, y, Z - d / 2], [X + w / 2, y, Z - d / 2], [X + w / 2, y, Z + d / 2], [X - w / 2, y, Z + d / 2]];

/** a line through points on the floor */
export function line(d: Draw, pts: V3[], colour: string, width = 1, close = false): void {
  const { g, P, dpr } = d;
  g.strokeStyle = colour; g.lineWidth = width * dpr;
  g.beginPath();
  pts.forEach((p, i) => { const [x, y] = P(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  if (close) g.closePath();
  g.stroke();
}

/** a ring on the floor, radius r metres round (X, Z) */
export const circle = (X: number, Z: number, r: number, y = 0, n = 40): V3[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [X + Math.sin(a) * r, y, Z + Math.cos(a) * r]; });

/** the listener (the head, its nose to FRONT) at (X, Z), and FRONT written at frontZ */
export function listener(d: Draw, X: number, Z: number, frontZ: number, y = 0): void {
  const { g, P, c, font, ppm } = d;
  const [hx, hy] = P([X, y, Z]), m = ppm(Z), hr = 0.45 * m;
  g.fillStyle = c.ink; g.beginPath(); g.ellipse(hx, hy, hr, hr * 0.5, 0, 0, Math.PI * 2); g.fill();
  const [nx, ny] = P([X, y, Z + 0.8]);
  g.beginPath(); g.moveTo(nx, ny); g.lineTo(hx - hr * 0.5, hy - hr * 0.1); g.lineTo(hx + hr * 0.5, hy - hr * 0.1); g.closePath(); g.fill();
  const [fx, fy] = P([0, 0.4, frontZ]);
  g.font = font(0.7 * ppm(frontZ)); g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText('FRONT', fx, fy);
}

/** tiers of seats round the floor, k0 out to k1 of its size, rising (the far side drawn first: top tier down) */
export function stands(d: Draw, s: Size, k0: number, k1: number, tiers: number, rise: number): void {
  for (let i = tiers; i >= 1; i--) d.poly(oval(s, k0 + ((k1 - k0) * i) / tiers, rise * i), i % 2 ? d.c.seat : d.c.edge);
}

/** how far away (m), how late (ms), how much quieter (dB) a position is: the TAP's delay_s and distance_gain */
const metres = (s: Size, x: number, y: number) => { const r = Math.hypot(x, y), k = r > 1 ? 1 / r : 1; return Math.hypot(x * k * s.real[0], y * k * s.real[1]); };
export const lateMs = (s: Size, x: number, y: number) => (metres(s, x, y) / SOUND) * 1000;
export const downDb = (s: Size, x: number, y: number) => (s.near ? 20 * Math.log10(Math.max(metres(s, x, y), s.near) / s.near) : 0);

/** A sport's Place: the ARENA's round pan over its oval floor, its speakers round the edge at `spk` of its size. */
export function sport(s: Size, p: Pick<Place, 'key' | 'name' | 'camY' | 'z0' | 'hmax' | 'r' | 'fit' | 'home' | 'drawFloor'> & Partial<Place>, spk = 1.15, spkY = 3): Place {
  return {
    format0: '5.1',
    clamp: (x, y) => { const r = Math.hypot(x, y); return r > 1 ? [x / r, y / r] : [x, y]; },
    toWorld: (x, y) => [x * s.A, s.ZC + y * s.B],
    fromWorld: (X, Z) => [X / s.A, (Z - s.ZC) / s.B],
    speakers: (f) => AZ[f].map(([n, az, ch]) => { const a = (az * Math.PI) / 180; return [n, Math.sin(a) * s.A * spk, spkY, s.ZC + Math.cos(a) * s.B * spk, ch]; }),
    moving: (q) => (s.near ? `${Math.round(lateMs(s, q.x, q.y))} ms −${downDb(s, q.x, q.y).toFixed(0)} dB` : `${Math.round(lateMs(s, q.x, q.y))} ms`),
    ...p,
  };
}

/** tiers of seats round a rectangular floor (the court, the pool), k0 out to k1 of its size, rising */
export function boxStands(d: Draw, s: Size, k0: number, k1: number, tiers: number, rise: number): void {
  for (let i = tiers; i >= 1; i--) {
    const k = k0 + ((k1 - k0) * i) / tiers;
    d.poly(rect(0, s.ZC, 2 * s.A * k, 2 * s.B * k, rise * i), i % 2 ? d.c.seat : d.c.edge);
  }
}

/** smooth points through marks (Catmull-Rom), `per` a span */
export function smooth(pts: V3[], per = 10): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)) as V3);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
