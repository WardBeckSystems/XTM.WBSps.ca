/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The drawing of a picked field: it makes the Place that the set draws, from the data of the field (its size, its
 * sound and its floor shapes). Nothing is drawn by hand.
 *
 * Why: a field is data, so one function must draw each shape kind.
 * Why a separate file: pick.ts is the rack and the drop-up; this file is the floor. pick.ts re-exports placeOf.
 * Used by: pick.ts.
 */

import type { Place, Draw, V3, Colours } from './set';
import { sport, line, listener, smooth, stands, boxStands, type Size } from './sport';
import type { Field, Paint, Shape, FloorPoint } from './pick-field';
import { textPic } from './glow-pics';

/** The size of the drawing: each field fits a floor of approximately this many metres across. */
const SPAN = 12;

/** Gives the Place that the set draws for a field. Why: PickView makes the rack of a field with it. */
export function placeOf(key: 'sports' | 'places', f: Field): Place {
  const k = SPAN / Math.max(f.half[0], f.half[1]);
  // How far the floor goes (stands, hills, a chart), in metres.
  const pts: FloorPoint[] = [];
  for (const s of f.floor) {
    if ('pts' in s) pts.push(...s.pts);
    if ('at' in s && 'size' in s && s.t !== 'text') pts.push([s.at[0] - s.size[0] / 2, s.at[1] - s.size[1] / 2], [s.at[0] + s.size[0] / 2, s.at[1] + s.size[1] / 2]);
    if (s.t === 'circle') pts.push([s.at[0] - s.r, s.at[1] - (s.rz ?? s.r)], [s.at[0] + s.r, s.at[1] + (s.rz ?? s.r)]);
    if (s.t === 'track') { const a = s.straight / 2 + s.r + s.width, b = s.r + s.width; pts.push(s.along === 'z' ? [s.at[0] - b, s.at[1] - a] : [s.at[0] - a, s.at[1] - b], s.along === 'z' ? [s.at[0] + b, s.at[1] + a] : [s.at[0] + a, s.at[1] + b]); }
    if (s.t === 'stands') pts.push([-f.half[0] * s.to, -f.half[1] * s.to], [f.half[0] * s.to, f.half[1] * s.to]);
  }
  pts.push([-f.half[0], -f.half[1]], [f.half[0], f.half[1]]);
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
  const z0 = Math.min(...pts.map((p) => p[1])), z1 = Math.max(...pts.map((p) => p[1]));
  // A floor much bigger than the field (a map around its microphones) is limited to three times the field.
  const cap = (v: number, h: number) => Math.max(-3 * h, Math.min(3 * h, v));
  const S: Size = { A: f.half[0] * k, B: f.half[1] * k, ZC: 14 + Math.max(0, -cap(z0, f.half[1]) * k - 13), real: [f.half[0], f.half[1]], near: f.near || undefined };
  const W = (x: number, z: number, y = 0): V3 => [x * k, y * k, S.ZC + z * k];
  const tall = Math.max(...f.floor.map((s) => ('h' in s ? s.h + (s.y ?? 0) : 0)), 0) * k;
  return sport(S, {
    key, name: f.name, store: `${key}.${f.key}`,
    camY: 13 * (f.cam ?? 1), z0: 12, hmax: 3, r: 0.4,
    // A field that is two times longer than its width (a course, a range, a nave) is seen from its side. Its length
    // goes across the screen (FRONT to the right), so it is not a thin line in the distance.
    yaw0: f.half[1] >= 2 * f.half[0] ? -Math.PI / 2 : 0,
    fit: [W(cap(x0, f.half[0]), 0), W(cap(x1, f.half[0]), 0), [0, Math.min(tall, 8), S.ZC + cap(z1, f.half[1]) * k], W(0, cap(z0, f.half[1]))],
    home: (n) => { const m = f.home[n % 16]; return m ? [m[0], m[1]] : [0, 0]; },
    who: (n) => f.home[(n - 1) % 16]?.[2] ?? '',
    spot: (n) => { const r = f.patch?.find((p) => p.ch === n); return r ? [r.x, r.y] : null; },
    drawFloor: (d) => { for (const s of f.floor) shape(d, s, S, W, k); listener(d, 0, S.ZC, S.ZC + S.B * 1.06); },
  });
}

/** Gives the colour of a Paint: a theme colour for @name, else the Paint. */
const paint = (c: Colours, p: Paint | undefined): string => (p?.startsWith('@') ? (c as unknown as Record<string, string>)[p.slice(1)] ?? p : p ?? '');

/** Gives a ribbon `w` wide through points (the left edge out, the right edge back). */
function ribbon(pts: V3[], w: number): V3[] {
  const L: V3[] = [], R: V3[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz) || 1;
    const nx = (-dz / n) * w / 2, nz = (dx / n) * w / 2;
    L.push([p[0] + nx, p[1], p[2] + nz]); R.push([p[0] - nx, p[1], p[2] - nz]);
  });
  return [...L, ...R.reverse()];
}

/** Gives a stadium shape (two straights, two bends) around (centre x, cz): a is half the straight, r the radius, n the points of a bend. */
function stadium(W: (x: number, z: number, y?: number) => V3, cx: number, cz: number, a: number, r: number, along: 'x' | 'z', n = 24): V3[] {
  const out: V3[] = [];
  for (const [ox, a0] of [[a, -Math.PI / 2], [-a, Math.PI / 2]] as const) {
    for (let i = 0; i <= n; i++) {
      const t = a0 + (i / n) * Math.PI, x = ox + Math.cos(t) * r, z = Math.sin(t) * r;
      out.push(along === 'z' ? W(cx + z, cz + x) : W(cx + x, cz + z));
    }
  }
  return out;
}

/** Draws one shape of a floor. */
function shape(d: Draw, s: Shape, S: Size, W: (x: number, z: number, y?: number) => V3, k: number): void {
  const { c, poly } = d;
  const y = 'y' in s ? s.y ?? 0 : 0;
  const lw = 'w' in s ? s.w ?? 1 : 1;
  const fillStroke = (pts: V3[], fill?: Paint, stroke?: Paint) => {
    if (fill) poly(pts, paint(c, fill), stroke ? paint(c, stroke) : undefined);
    else if (stroke) line(d, pts, paint(c, stroke), lw, true);
  };
  switch (s.t) {
    case 'rect': {
      const [x, z] = s.at, [w, dd] = s.size;
      fillStroke([W(x - w / 2, z - dd / 2, y), W(x + w / 2, z - dd / 2, y), W(x + w / 2, z + dd / 2, y), W(x - w / 2, z + dd / 2, y)], s.fill, s.stroke);
      break;
    }
    case 'poly': fillStroke(s.pts.map(([x, z]) => W(x, z, y)), s.fill, s.stroke); break;
    case 'line': {
      let pts = s.pts.map(([x, z]) => W(x, z, y));
      if (s.smooth) pts = smooth(pts);
      line(d, pts, paint(c, s.stroke), lw, !!s.close);
      break;
    }
    case 'circle': {
      const n = 48, pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return W(s.at[0] + Math.sin(a) * s.r, s.at[1] + Math.cos(a) * (s.rz ?? s.r), y); });
      fillStroke(pts, s.fill, s.stroke);
      break;
    }
    case 'track': {
      const along = s.along ?? 'x', a = s.straight / 2;
      poly(stadium(W, s.at[0], s.at[1], a, s.r + s.width, along), paint(c, s.fill));
      if (s.lanes && s.stroke) for (let i = 1; i < s.lanes; i++) line(d, stadium(W, s.at[0], s.at[1], a, s.r + (s.width * i) / s.lanes, along), paint(c, s.stroke), 0.6, true);
      poly(stadium(W, s.at[0], s.at[1], a, s.r, along), paint(c, s.infield ?? '@field'), s.stroke ? paint(c, s.stroke) : undefined);
      break;
    }
    case 'box': {
      const [x, z] = s.at, [w, dd] = s.size, h = s.h, x0 = x - w / 2, x1 = x + w / 2, z0 = z - dd / 2, z1 = z + dd / 2;
      const f = paint(c, s.fill), st = s.stroke ? paint(c, s.stroke) : undefined;
      // The far face, the sides, the near face, the top (the camera is in front of the field).
      poly([W(x0, z1, y), W(x1, z1, y), W(x1, z1, y + h), W(x0, z1, y + h)], f, st);
      poly([W(x0, z0, y), W(x0, z1, y), W(x0, z1, y + h), W(x0, z0, y + h)], f, st);
      poly([W(x1, z0, y), W(x1, z1, y), W(x1, z1, y + h), W(x1, z0, y + h)], f, st);
      poly([W(x0, z0, y), W(x1, z0, y), W(x1, z0, y + h), W(x0, z0, y + h)], f, st);
      poly([W(x0, z0, y + h), W(x1, z0, y + h), W(x1, z1, y + h), W(x0, z1, y + h)], paint(c, s.top ?? s.fill), st);
      break;
    }
    case 'wall': {
      const f = paint(c, s.fill), st = s.stroke ? paint(c, s.stroke) : undefined;
      for (let i = 0; i < s.pts.length - 1; i++) {
        const [a, b] = [s.pts[i], s.pts[i + 1]];
        poly([W(a[0], a[1], y), W(b[0], b[1], y), W(b[0], b[1], y + s.h), W(a[0], a[1], y + s.h)], f, st);
      }
      break;
    }
    case 'path': {
      const pts = s.pts.map(([x, z]) => W(x, z));
      const sm = smooth(s.close ? [...pts, pts[0]] : pts, 8);
      poly(ribbon(sm, s.width * k), paint(c, s.fill), s.stroke ? paint(c, s.stroke) : undefined);
      break;
    }
    case 'lanes': {
      const [x, z] = s.at, [w, dd] = s.size;
      for (let i = 1; i < s.n; i++) {
        if (s.along === 'x') { const zz = z - dd / 2 + (dd * i) / s.n; line(d, [W(x - w / 2, zz), W(x + w / 2, zz)], paint(c, s.stroke), lw); }
        else { const xx = x - w / 2 + (w * i) / s.n; line(d, [W(xx, z - dd / 2), W(xx, z + dd / 2)], paint(c, s.stroke), lw); }
      }
      break;
    }
    case 'grid': {
      const [x, z] = s.at, [w, dd] = s.size;
      for (let v = -w / 2; v <= w / 2 + 1e-6; v += s.step) line(d, [W(x + v, z - dd / 2), W(x + v, z + dd / 2)], paint(c, s.stroke), lw);
      for (let v = -dd / 2; v <= dd / 2 + 1e-6; v += s.step) line(d, [W(x - w / 2, z + v), W(x + w / 2, z + v)], paint(c, s.stroke), lw);
      break;
    }
    case 'stands':
      if (s.shape === 'box') boxStands(d, S, s.from, s.to, s.tiers, s.rise * k); else stands(d, S, s.from, s.to, s.tiers, s.rise * k);
      break;
    case 'text': {
      const [px, py] = d.P(W(s.at[0], s.at[1], y));
      // A picture (#106): while the camera moves the floor is drawn on the set's canvas, where a text restyles the page.
      textPic(d.g, s.s, px, py, d.font(Math.min(22 * d.dpr, s.size * k * d.ppm(W(s.at[0], s.at[1])))), paint(c, s.fill ?? '@ink'), 'middle');
      break;
    }
  }
}
