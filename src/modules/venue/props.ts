/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What stands at a position. It is drawn on its mark in the place and moves with it, so what you see is what is mixed.
 * The user picks it on the M456B POSITION (its WHAT screen). This browser keeps it for each place, as the names.
 *
 * Why: the user asked for it (user, 2026-12-06: "gathering can be anything pupit", "three podium", "drum set",
 * "guitar", "WYSIWYG").
 * Why a separate file: the list and the drawings of the properties are one kit. Used by: set.ts, client.ts, faces.ts,
 * editor.ts, coms-gear.ts, view.ts, PLACE.CONCERTHALL and PLACE.STUDIOAUDIENCE.
 */

import type { Draw, V3 } from './set';
import { headsetIcon } from './coms-gear';

/** All properties, in the order of the WHAT list. */
export const PROPS = ['NONE', 'MIC', 'PODIUM', 'PULPIT', 'TABLE', 'DRUMS', 'GUITAR', 'BASS', 'KEYS', 'CHAIR', 'STAND', 'TIMPANI',
  // The backline (user, 2026-12-09: "i would like to be able to place" backline, instruments, stage monitoring).
  'COMBO', 'STACK', 'MODELER', 'BASS CAB', 'KEYS AMP', 'LESLIE', 'PEDALS',
  // The instruments: guitars and keys, percussion, mallets, winds, strings, the DJ.
  'ACOUSTIC', 'ELECTRIC', 'SYNTH', 'PIANO', 'GRAND', 'ORGAN',
  'CONGAS', 'BONGOS', 'CAJON', 'PERC', 'CHIMES', 'GONG',
  'XYLO', 'MARIMBA', 'VIBES', 'SNARE', 'BASSDRUM', 'CYMBALS',
  'SAX', 'TRUMPET', 'TROMBONE', 'FLUTE', 'CLARINET',
  'VIOLIN', 'VIOLA', 'CELLO', 'UPRIGHT', 'HARP',
  'DJ', 'CDJ', 'SAMPLER', 'LAPTOP',
  // Stage monitoring and audio hardware.
  'WEDGE', 'IEM', 'SIDEFILL', 'DRUMFILL', 'DI BOX', 'STAGEBOX', 'WIRELESS',
  // A talent that talks wears one (user, 2026-12-12: "the annoucers should always have a headset with them").
  'HEADSET'] as const;
/** One property. */
export type Prop = (typeof PROPS)[number];

/** Draws a box at (X, Z) on y0: the sides that the camera sees, then the top. Why: most properties and the intercom gear are boxes. */
export function box(d: Draw, X: number, Z: number, w: number, dz: number, y0: number, h: number, top: string, side: string, edge?: string): void {
  const [x0, x1, z0, z1, y1] = [X - w / 2, X + w / 2, Z - dz / 2, Z + dz / 2, y0 + h];
  const e = d.eye;
  const faces: [V3[], number][] = [
    [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], e[2] > z1 ? 1 : 0],
    [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], e[2] < z0 ? 1 : 0],
    [[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], e[0] < x0 ? 1 : 0],
    [[[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], e[0] > x1 ? 1 : 0],
  ];
  // Only the sides that the camera sees.
  for (const [f, seen] of faces) if (seen) d.poly(f, side, edge);
  if (e[1] > y1) d.poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top, edge);
}

/** Draws a flat circle (the head of a drum, a cymbal) at height y. */
function disc(d: Draw, X: number, y: number, Z: number, r: number, fill: string, stroke?: string): void {
  const pts: V3[] = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [X + Math.cos(a) * r, y, Z + Math.sin(a) * r]; });
  d.poly(pts, fill, stroke);
}

/** Draws a stand: a line from a to b. */
function rod(d: Draw, a: V3, b: V3, w = 1.5): void {
  const [ax, ay] = d.P(a), [bx, by] = d.P(b);
  d.g.strokeStyle = '#9aa0a8'; d.g.lineWidth = w * d.dpr;
  d.g.beginPath(); d.g.moveTo(ax, ay); d.g.lineTo(bx, by); d.g.stroke();
}

/** Draws a drum: its shell (discs up its side) and its head. */
function drum(d: Draw, X: number, y0: number, Z: number, r: number, h: number, shell: string): void {
  for (let i = 0; i < 4; i++) disc(d, X, y0 + (h * i) / 4, Z, r, shell);
  disc(d, X, y0 + h, Z, r, '#e8e4da', '#55595f');
}

/**
 * Draws the upright body of an instrument that faces the camera (a guitar, a cello): an ellipse w × h metres, its
 * centre `up` metres above the floor, and a neck `neck` metres above the body.
 */
function upright(d: Draw, X: number, y: number, Z: number, w: number, h: number, up: number, neck: number, fill: string): void {
  const [cx, cy] = d.P([X, y + up, Z]), m = d.ppm([X, y, Z]);
  if (neck) {
    const [nx, ny] = d.P([X, y + up + h / 2 + neck, Z]);
    d.g.strokeStyle = '#2b2118'; d.g.lineWidth = Math.max(d.dpr, 0.05 * m); d.g.beginPath(); d.g.moveTo(cx, cy); d.g.lineTo(nx, ny); d.g.stroke();
  }
  d.g.fillStyle = fill; d.g.beginPath(); d.g.ellipse(cx, cy, (w / 2) * m, (h / 2) * m, 0, 0, Math.PI * 2); d.g.fill();
  d.g.strokeStyle = '#000'; d.g.lineWidth = d.dpr; d.g.stroke();
}

/** Draws the chair of a player (the winds hold the instrument in front of it). */
function seated(d: Draw, X: number, y: number, Z: number): void {
  box(d, X, Z + 0.15, 0.45, 0.45, y, 0.45, '#1c1e22', '#1c1e22', '#333');
}

/** Draws a straight tube from a to b in a colour (a flute, the pipe of a trumpet). */
function tube(d: Draw, a: V3, b: V3, colour: string, w = 0.04): void {
  const [ax, ay] = d.P(a), [bx, by] = d.P(b), m = d.ppm(a);
  d.g.strokeStyle = colour; d.g.lineWidth = Math.max(d.dpr, w * m); d.g.lineCap = 'round';
  d.g.beginPath(); d.g.moveTo(ax, ay); d.g.lineTo(bx, by); d.g.stroke(); d.g.lineCap = 'butt';
}

/** Draws bars on a frame (the mallets): n bars from long to short, w wide, at height h. */
function bars(d: Draw, X: number, y: number, Z: number, w: number, n: number, h: number, bar: string): void {
  for (const sx of [-w / 2 + 0.05, w / 2 - 0.05]) rod(d, [X + sx, y, Z], [X + sx, y + h, Z]);
  for (let i = 0; i < n; i++) {
    const x = X - w / 2 + (w * (i + 0.5)) / n, len = 0.5 - (0.3 * i) / n;
    box(d, x, Z, (w / n) * 0.8, len, y + h, 0.025, bar, bar, '#00000055');
  }
}

/** Draws a loudspeaker box: its cabinet, with the grille on the side of the listener (−Z: the side of the camera). */
function cab(d: Draw, X: number, Z: number, w: number, dz: number, y0: number, h: number): void {
  box(d, X, Z, w, dz, y0, h, '#24262b', '#1a1b1f', '#3a3d44');
  const r = Math.min(w, h) * 0.32, [cx, cy] = d.P([X, y0 + h / 2, Z - dz / 2]), m = d.ppm([X, y0, Z - dz / 2]);
  d.g.fillStyle = '#0d0e10'; d.g.beginPath(); d.g.ellipse(cx, cy, r * m, r * m, 0, 0, Math.PI * 2); d.g.fill();
}

/** Draws a property at (X, Z) on the ground y, below its column. Why: the set draws the property of each position. */
export function drawProp(d: Draw, p: Prop, X: number, y: number, Z: number): void {
  const { c } = d, wood = '#5a3a22', dark = '#1c1e22', metal = '#c9a227';
  switch (p) {
    case 'HEADSET': {
      const [hx, hy] = d.P([X, y + 1.6, Z]), m = d.ppm([X, y + 1.6, Z]);
      headsetIcon(d.g, hx, hy, Math.max(10 * d.dpr, 0.5 * m), '#d8dde3');
      break;
    }
    case 'MIC':
      rod(d, [X, y, Z], [X, y + 1.55, Z]);
      disc(d, X, y, Z, 0.18, dark);
      disc(d, X, y + 1.58, Z, 0.05, '#bbb', '#333');
      break;
    case 'PODIUM':
      box(d, X, Z - 0.3, 0.6, 0.45, y, 1.1, '#3b3f46', c.seat, c.board);
      disc(d, X, y + 1.32, Z - 0.42, 0.03, '#bbb');
      rod(d, [X, y + 1.1, Z - 0.42], [X, y + 1.32, Z - 0.42], 1);
      break;
    case 'PULPIT':
      box(d, X, Z - 0.35, 1.0, 0.6, y, 0.25, wood, wood, c.board);
      box(d, X, Z - 0.35, 0.8, 0.5, y + 0.25, 1.0, '#6b4528', wood, c.board);
      break;
    case 'TABLE':
      box(d, X, Z - 0.4, 1.4, 0.7, y + 0.7, 0.06, c.seat, c.edge, c.board);
      for (const [sx, sz] of [[-0.62, -0.3], [0.62, -0.3], [-0.62, 0.3], [0.62, 0.3]]) rod(d, [X + sx, y, Z - 0.4 + sz], [X + sx, y + 0.7, Z - 0.4 + sz]);
      break;
    case 'DRUMS':
      drum(d, X, y, Z - 0.25, 0.28, 0.4, '#7a1f22');          // the kick
      drum(d, X - 0.42, y + 0.55, Z - 0.05, 0.17, 0.12, '#7a1f22'); // the snare
      drum(d, X + 0.42, y + 0.45, Z + 0.05, 0.2, 0.25, '#7a1f22');  // the floor tom
      drum(d, X - 0.15, y + 0.72, Z - 0.3, 0.12, 0.12, '#7a1f22');
      drum(d, X + 0.15, y + 0.72, Z - 0.3, 0.12, 0.12, '#7a1f22');
      for (const [sx, sz, h] of [[-0.6, -0.35, 1.05], [0.6, -0.4, 1.2], [-0.7, 0.05, 0.85]] as const) {
        rod(d, [X + sx, y, Z + sz], [X + sx, y + h, Z + sz], 1);
        disc(d, X + sx, y + h, Z + sz, 0.22, metal, '#7a6418');
      }
      break;
    case 'GUITAR':
    case 'BASS': {
      // The amplifier behind, the guitar on its stand.
      box(d, X, Z + 0.35, p === 'BASS' ? 0.6 : 0.55, 0.3, y, p === 'BASS' ? 0.8 : 0.5, dark, dark, '#444');
      const [gx, gy] = d.P([X, y + 0.35, Z - 0.2]), [nx, ny] = d.P([X + 0.1, y + (p === 'BASS' ? 1.3 : 1.05), Z - 0.2]), m = d.ppm([X, y, Z - 0.2]);
      d.g.strokeStyle = '#2b2b2b'; d.g.lineWidth = 0.05 * m; d.g.beginPath(); d.g.moveTo(gx, gy); d.g.lineTo(nx, ny); d.g.stroke();
      d.g.fillStyle = p === 'BASS' ? '#1d3b6b' : '#b5651d'; d.g.beginPath(); d.g.ellipse(gx, gy, 0.18 * m, 0.24 * m, 0, 0, Math.PI * 2); d.g.fill();
      d.g.strokeStyle = '#000'; d.g.lineWidth = d.dpr; d.g.stroke();
      break;
    }
    case 'KEYS':
      rod(d, [X - 0.5, y, Z], [X - 0.5, y + 0.85, Z]); rod(d, [X + 0.5, y, Z], [X + 0.5, y + 0.85, Z]);
      box(d, X, Z, 1.25, 0.35, y + 0.85, 0.1, '#f2f0ea', dark, '#333');
      break;
    case 'CHAIR':
      box(d, X, Z, 0.5, 0.5, y, 0.45, c.seat, c.edge);
      box(d, X, Z - 0.26, 0.5, 0.08, y, 0.9, c.seat, c.edge);
      break;
    case 'STAND':
      // An orchestra desk (the concert hall): the chair, and the music stand in front of it.
      box(d, X, Z + 0.15, 0.5, 0.5, y, 0.45, dark, dark, '#333');
      box(d, X, Z + 0.15 - 0.26, 0.5, 0.08, y, 0.9, dark, dark, '#333');
      rod(d, [X, y, Z - 0.45], [X, y + 1.05, Z - 0.45]);
      box(d, X, Z - 0.45, 0.5, 0.04, y + 1.05, 0.35, '#2b2b2b', '#2b2b2b', '#555');
      break;
    case 'TIMPANI':
      // A pair of copper kettles, with their heads up.
      for (const sx of [-0.4, 0.4]) {
        for (let i = 0; i < 5; i++) disc(d, X + sx, y + 0.16 * i, Z, 0.3 + 0.04 * Math.sin((i / 4) * Math.PI), '#9a5a2a');
        disc(d, X + sx, y + 0.8, Z, 0.34, '#e8e4da', '#55595f');
      }
      break;
    // ── the backline ──
    case 'COMBO': cab(d, X, Z + 0.3, 0.6, 0.28, y, 0.5); break;
    case 'STACK':
      cab(d, X, Z + 0.3, 0.75, 0.36, y, 0.75);
      box(d, X, Z + 0.3, 0.75, 0.3, y + 0.75, 0.28, '#24262b', '#1a1b1f', metal);
      break;
    case 'MODELER':
      box(d, X, Z - 0.2, 0.55, 0.3, y, 0.07, '#3b3f46', dark, '#555');
      for (let i = 0; i < 4; i++) disc(d, X - 0.2 + i * 0.13, y + 0.075, Z - 0.28, 0.025, '#ddd');
      cab(d, X, Z + 0.35, 0.5, 0.3, y, 0.45);
      break;
    case 'BASS CAB':
      cab(d, X, Z + 0.3, 0.6, 0.45, y, 1.2);
      box(d, X, Z + 0.3, 0.6, 0.4, y + 1.2, 0.2, '#24262b', '#1a1b1f', '#c0c0c0');
      break;
    case 'KEYS AMP': cab(d, X, Z + 0.3, 0.55, 0.35, y, 0.6); break;
    case 'LESLIE':
      box(d, X, Z + 0.3, 0.58, 0.55, y, 1.05, '#6b4528', wood, '#2b1a0d');
      box(d, X, Z + 0.3 - 0.28, 0.4, 0.02, y + 0.65, 0.25, '#2b2118', '#2b2118');
      break;
    case 'PEDALS':
      box(d, X, Z - 0.25, 0.7, 0.32, y, 0.05, '#2b2b2b', dark, '#555');
      for (let i = 0; i < 5; i++) box(d, X - 0.26 + i * 0.13, Z - 0.25, 0.1, 0.14, y + 0.05, 0.05, ['#c0392b', '#2e86de', '#f1c40f', '#27ae60', '#8e44ad'][i]!, dark);
      break;
    // ── guitars and keys ──
    case 'ACOUSTIC':
      rod(d, [X, y, Z - 0.15], [X, y + 0.3, Z - 0.15]);
      upright(d, X, y, Z - 0.2, 0.38, 0.48, 0.42, 0.45, '#c8964a');
      break;
    case 'ELECTRIC':
      rod(d, [X, y, Z - 0.15], [X, y + 0.3, Z - 0.15]);
      upright(d, X, y, Z - 0.2, 0.32, 0.4, 0.4, 0.5, '#9b1c1c');
      break;
    case 'SYNTH':
      rod(d, [X - 0.4, y, Z], [X + 0.4, y + 0.9, Z]); rod(d, [X + 0.4, y, Z], [X - 0.4, y + 0.9, Z]);
      box(d, X, Z, 1.0, 0.3, y + 0.9, 0.08, '#e8e4da', '#2b2b2b', '#333');
      for (let i = 0; i < 6; i++) disc(d, X - 0.4 + i * 0.16, y + 0.985, Z + 0.08, 0.02, '#f39c12');
      break;
    case 'PIANO':
      box(d, X, Z + 0.25, 1.5, 0.6, y, 1.25, dark, '#141518', '#333');
      box(d, X, Z - 0.12, 1.4, 0.25, y + 0.7, 0.06, '#f2f0ea', dark, '#333');
      break;
    case 'GRAND': {
      // The case seen from above (the curve of the bentside), with its lid up.
      const pts: V3[] = [[X - 0.75, y + 0.95, Z - 0.6], [X + 0.75, y + 0.95, Z - 0.6], [X + 0.75, y + 0.95, Z + 0.1], [X + 0.3, y + 0.95, Z + 0.6], [X - 0.2, y + 0.95, Z + 1.1], [X - 0.75, y + 0.95, Z + 1.1]];
      for (const [px, , pz] of [pts[0]!, pts[1]!, pts[4]!]) rod(d, [px, y, pz], [px, y + 0.95, pz], 2);
      d.poly(pts, dark, '#444');
      d.poly([[X - 0.75, y + 0.95, Z - 0.5], [X + 0.7, y + 0.95, Z + 0.05], [X - 0.15, y + 1.9, Z + 0.9]], '#0e0f11', '#444');
      box(d, X, Z - 0.68, 1.4, 0.16, y + 0.7, 0.06, '#f2f0ea', dark, '#333');
      break;
    }
    case 'ORGAN':
      box(d, X, Z + 0.25, 1.4, 0.55, y, 1.05, '#6b4528', wood, '#2b1a0d');
      box(d, X, Z - 0.1, 1.2, 0.2, y + 0.75, 0.05, '#f2f0ea', dark, '#333');
      box(d, X, Z - 0.1, 1.2, 0.2, y + 0.85, 0.05, '#f2f0ea', dark, '#333');
      box(d, X, Z - 0.35, 1.0, 0.35, y, 0.06, '#2b2118', wood);
      break;
    // ── percussion ──
    case 'CONGAS':
      for (const [sx, r, h] of [[-0.22, 0.14, 0.75], [0.0, 0.15, 0.78], [0.22, 0.16, 0.72]] as const) drum(d, X + sx, y, Z, r, h, '#8a5a2b');
      break;
    case 'BONGOS':
      rod(d, [X, y, Z], [X, y + 0.6, Z]);
      drum(d, X - 0.1, y + 0.6, Z, 0.1, 0.14, '#8a5a2b'); drum(d, X + 0.11, y + 0.6, Z, 0.12, 0.14, '#8a5a2b');
      break;
    case 'CAJON': box(d, X, Z, 0.3, 0.3, y, 0.48, '#c8964a', '#a87a3a', '#5a3a22'); break;
    case 'PERC':
      // A table of hand percussion (shakers, tambourine).
      box(d, X, Z, 0.8, 0.45, y + 0.8, 0.04, dark, dark, '#444');
      for (const [sx, sz] of [[-0.6, -0.2], [0.6, -0.2]]) rod(d, [X + sx / 1.6, y, Z + sz], [X + sx / 1.6, y + 0.8, Z + sz]);
      disc(d, X - 0.2, y + 0.85, Z, 0.11, '#c9a227', '#7a6418');
      tube(d, [X + 0.1, y + 0.86, Z], [X + 0.25, y + 0.86, Z + 0.1], '#e67e22', 0.05);
      break;
    case 'CHIMES':
      rod(d, [X - 0.35, y, Z], [X - 0.35, y + 1.8, Z]); rod(d, [X + 0.35, y, Z], [X + 0.35, y + 1.8, Z]); rod(d, [X - 0.35, y + 1.8, Z], [X + 0.35, y + 1.8, Z]);
      for (let i = 0; i < 9; i++) tube(d, [X - 0.3 + i * 0.075, y + 1.75, Z], [X - 0.3 + i * 0.075, y + 1.75 - (1.1 - i * 0.06), Z], '#d4c27a', 0.025);
      break;
    case 'GONG': {
      rod(d, [X - 0.55, y, Z], [X - 0.55, y + 1.6, Z]); rod(d, [X + 0.55, y, Z], [X + 0.55, y + 1.6, Z]); rod(d, [X - 0.55, y + 1.6, Z], [X + 0.55, y + 1.6, Z]);
      upright(d, X, y, Z, 0.9, 0.9, 0.95, 0, '#b8862b');
      break;
    }
    case 'XYLO': bars(d, X, y, Z, 1.3, 14, 0.85, '#a0522d'); break;
    case 'MARIMBA': bars(d, X, y, Z, 1.9, 16, 0.85, '#7b3f1d'); break;
    case 'VIBES': bars(d, X, y, Z, 1.3, 14, 0.85, '#b8bcc4'); break;
    case 'SNARE': rod(d, [X, y, Z], [X, y + 0.62, Z]); drum(d, X, y + 0.62, Z, 0.18, 0.15, '#c0c4cc'); break;
    case 'BASSDRUM':
      rod(d, [X - 0.3, y, Z], [X - 0.3, y + 0.5, Z]); rod(d, [X + 0.3, y, Z], [X + 0.3, y + 0.5, Z]);
      upright(d, X, y, Z, 0.85, 0.85, 0.75, 0, '#e8e4da');
      break;
    case 'CYMBALS':
      box(d, X, Z, 0.6, 0.35, y + 0.75, 0.04, dark, dark, '#444');
      disc(d, X - 0.15, y + 0.8, Z, 0.2, metal, '#7a6418'); disc(d, X + 0.17, y + 0.82, Z, 0.2, metal, '#7a6418');
      break;
    // ── winds, on a chair ──
    case 'SAX':
      seated(d, X, y, Z);
      tube(d, [X + 0.05, y + 1.15, Z - 0.15], [X + 0.05, y + 0.65, Z - 0.18], '#c9a227', 0.07);
      tube(d, [X + 0.05, y + 0.65, Z - 0.18], [X + 0.18, y + 0.8, Z - 0.2], '#c9a227', 0.12);
      break;
    case 'TRUMPET':
      seated(d, X, y, Z);
      tube(d, [X, y + 1.2, Z - 0.1], [X, y + 1.2, Z - 0.6], '#d4a92a', 0.05);
      disc(d, X, y + 1.2, Z - 0.62, 0.07, '#d4a92a', '#7a6418');
      break;
    case 'TROMBONE':
      seated(d, X, y, Z);
      tube(d, [X - 0.05, y + 1.2, Z - 0.1], [X - 0.05, y + 1.1, Z - 0.95], '#d4a92a', 0.03);
      tube(d, [X + 0.06, y + 1.22, Z - 0.1], [X + 0.06, y + 1.22, Z - 0.55], '#d4a92a', 0.04);
      disc(d, X + 0.06, y + 1.22, Z - 0.58, 0.11, '#d4a92a', '#7a6418');
      break;
    case 'FLUTE': seated(d, X, y, Z); tube(d, [X - 0.05, y + 1.2, Z - 0.1], [X + 0.55, y + 1.15, Z - 0.15], '#d8dbe0', 0.025); break;
    case 'CLARINET': seated(d, X, y, Z); tube(d, [X, y + 1.15, Z - 0.12], [X, y + 0.65, Z - 0.35], '#1c1e22', 0.04); break;
    // ── strings ──
    case 'VIOLIN': seated(d, X, y, Z); upright(d, X + 0.12, y, Z - 0.1, 0.18, 0.3, 1.1, 0.22, '#8a3b12'); break;
    case 'VIOLA': seated(d, X, y, Z); upright(d, X + 0.12, y, Z - 0.1, 0.21, 0.34, 1.1, 0.24, '#7a3410'); break;
    case 'CELLO': seated(d, X, y, Z); upright(d, X, y, Z - 0.3, 0.4, 0.7, 0.5, 0.5, '#7a3410'); break;
    case 'UPRIGHT': upright(d, X, y, Z - 0.1, 0.6, 1.05, 0.65, 0.75, '#6b2e0e'); break;
    case 'HARP': {
      const [bx, by] = d.P([X, y, Z]), [tx, ty] = d.P([X, y + 1.8, Z]), [fx, fy] = d.P([X + 0.7, y + 1.6, Z]), m = d.ppm([X, y, Z]);
      d.g.strokeStyle = '#c9a227'; d.g.lineWidth = 0.07 * m;
      d.g.beginPath(); d.g.moveTo(bx, by); d.g.lineTo(tx, ty); d.g.quadraticCurveTo(fx, fy - 0.3 * m, fx, fy); d.g.lineTo(bx + 0.1 * m, by); d.g.stroke();
      d.g.strokeStyle = 'rgba(240,230,200,0.7)'; d.g.lineWidth = d.dpr;
      for (let i = 1; i < 9; i++) { const t = i / 9; d.g.beginPath(); d.g.moveTo(bx + (fx - bx) * t * 0.15, by - (by - ty) * t); d.g.lineTo(bx + (fx - bx) * t, fy + (by - fy) * (1 - t) * 0.1); d.g.stroke(); }
      break;
    }
    // ── the DJ ──
    case 'DJ':
    case 'CDJ':
    case 'SAMPLER':
    case 'LAPTOP': {
      // The booth table, then what is on it.
      box(d, X, Z - 0.25, 1.4, 0.6, y, 0.95, dark, '#141518', '#3a3d44');
      const top = y + 0.95;
      if (p === 'DJ') { for (const sx of [-0.45, 0.45]) { box(d, X + sx, Z - 0.25, 0.42, 0.35, top, 0.08, '#2b2b2b', dark); disc(d, X + sx, top + 0.085, Z - 0.25, 0.15, '#111', '#666'); } box(d, X, Z - 0.25, 0.3, 0.35, top, 0.09, '#3b3f46', dark); }
      if (p === 'CDJ') { for (const sx of [-0.45, 0.45]) { box(d, X + sx, Z - 0.25, 0.32, 0.4, top, 0.1, '#2b2b2b', dark); disc(d, X + sx, top + 0.105, Z - 0.2, 0.1, '#444', '#999'); } box(d, X, Z - 0.25, 0.3, 0.38, top, 0.1, '#3b3f46', dark); }
      if (p === 'SAMPLER') { box(d, X, Z - 0.25, 0.4, 0.3, top, 0.06, '#3b3f46', dark); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(d, X - 0.12 + i * 0.08, Z - 0.34 + j * 0.06, 0.06, 0.045, top + 0.06, 0.01, ['#e74c3c', '#f39c12', '#2ecc71', '#3498db'][j]!, dark); }
      if (p === 'LAPTOP') { box(d, X, Z - 0.3, 0.36, 0.25, top, 0.02, '#b8bcc4', '#888'); d.poly([[X - 0.18, top + 0.02, Z - 0.18], [X + 0.18, top + 0.02, Z - 0.18], [X + 0.18, top + 0.26, Z - 0.13], [X - 0.18, top + 0.26, Z - 0.13]], '#2c3e50', '#888'); }
      break;
    }
    // ── stage monitoring and audio hardware ──
    case 'WEDGE': {
      // A floor wedge. Its face slopes up toward the performer (+Z from the camera: the far side).
      const [x0, x1] = [X - 0.3, X + 0.3], z0 = Z + 0.1, z1 = Z + 0.55;
      d.poly([[x0, y, z0], [x1, y, z0], [x1, y + 0.18, z0], [x0, y + 0.18, z0]], '#1a1b1f', '#3a3d44');
      d.poly([[x0, y + 0.18, z0], [x1, y + 0.18, z0], [x1, y + 0.42, z1], [x0, y + 0.42, z1]], '#0d0e10', '#3a3d44');
      break;
    }
    case 'IEM':
      box(d, X, Z + 0.3, 0.48, 0.4, y, 0.6, '#2b2b2b', dark, '#555');
      for (const sx of [-0.15, 0.15]) rod(d, [X + sx, y + 0.6, Z + 0.15], [X + sx, y + 0.85, Z + 0.15], 1);
      box(d, X + 0.4, Z - 0.1, 0.07, 0.03, y + 1.1, 0.1, '#1c1e22', dark);
      break;
    case 'SIDEFILL':
      cab(d, X, Z, 0.6, 0.6, y, 0.6);
      cab(d, X, Z, 0.5, 0.45, y + 0.6, 0.8);
      break;
    case 'DRUMFILL':
      cab(d, X, Z, 0.55, 0.55, y, 0.55);
      cab(d, X, Z, 0.4, 0.35, y + 0.55, 0.55);
      break;
    case 'DI BOX': box(d, X, Z - 0.2, 0.12, 0.18, y, 0.06, '#3b5a8a', '#2c4366', '#1a2a44'); break;
    case 'STAGEBOX':
      box(d, X, Z, 0.5, 0.35, y, 0.32, '#2b2b2b', dark, '#666');
      tube(d, [X, y + 0.1, Z + 0.18], [X + 0.6, y, Z + 0.9], '#111', 0.05);
      break;
    case 'WIRELESS':
      box(d, X, Z + 0.25, 0.6, 0.55, y, 1.0, '#1c1e22', '#141518', '#444');
      for (let i = 0; i < 4; i++) box(d, X, Z + 0.25 - 0.28, 0.48, 0.01, y + 0.2 + i * 0.18, 0.12, '#2c3e50', '#2c3e50', '#2ecc71');
      for (const sx of [-0.2, 0.2]) rod(d, [X + sx, y + 1.0, Z + 0.25], [X + sx * 1.3, y + 1.35, Z + 0.25], 1);
      break;
    default:
  }
}
