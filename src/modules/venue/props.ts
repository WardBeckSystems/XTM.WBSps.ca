/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * What stands at a position (user, 2026-12-06: "gathering can be anything pupit", "three podium", "drum set",
 * "guitar", "WYSIWYG"): drawn on its mark in the place and moved with it, so what is seen is what is mixed. Picked on
 * the M456B POSITION (its WHAT screen); kept in this browser, per place, like the names.
 */

import type { Draw, V3 } from './set';

export const PROPS = ['NONE', 'MIC', 'PODIUM', 'PULPIT', 'TABLE', 'DRUMS', 'GUITAR', 'BASS', 'KEYS', 'CHAIR', 'STAND', 'TIMPANI'] as const;
export type Prop = (typeof PROPS)[number];

/** a box at (X, Z) standing on y0: its sides, far first, then its top */
export function box(d: Draw, X: number, Z: number, w: number, dz: number, y0: number, h: number, top: string, side: string, edge?: string): void {
  const [x0, x1, z0, z1, y1] = [X - w / 2, X + w / 2, Z - dz / 2, Z + dz / 2, y0 + h];
  const e = d.eye;
  const faces: [V3[], number][] = [
    [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], e[2] > z1 ? 1 : 0],
    [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], e[2] < z0 ? 1 : 0],
    [[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], e[0] < x0 ? 1 : 0],
    [[[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], e[0] > x1 ? 1 : 0],
  ];
  // the sides the camera sees, the hidden ones skipped
  for (const [f, seen] of faces) if (seen) d.poly(f, side, edge);
  if (e[1] > y1) d.poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top, edge);
}

/** a disc lying flat (a drum's head, a cymbal) at height y */
function disc(d: Draw, X: number, y: number, Z: number, r: number, fill: string, stroke?: string): void {
  const pts: V3[] = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [X + Math.cos(a) * r, y, Z + Math.sin(a) * r]; });
  d.poly(pts, fill, stroke);
}

/** a stand: a line from the floor up */
function rod(d: Draw, a: V3, b: V3, w = 1.5): void {
  const [ax, ay] = d.P(a), [bx, by] = d.P(b);
  d.g.strokeStyle = '#9aa0a8'; d.g.lineWidth = w * d.dpr;
  d.g.beginPath(); d.g.moveTo(ax, ay); d.g.lineTo(bx, by); d.g.stroke();
}

/** a drum: its shell (two discs and the side between them) */
function drum(d: Draw, X: number, y0: number, Z: number, r: number, h: number, shell: string): void {
  for (let i = 0; i < 4; i++) disc(d, X, y0 + (h * i) / 4, Z, r, shell);
  disc(d, X, y0 + h, Z, r, '#e8e4da', '#55595f');
}

/** What stands at (X, Z) on ground y: drawn under its column. */
export function drawProp(d: Draw, p: Prop, X: number, y: number, Z: number): void {
  const { c } = d, wood = '#5a3a22', dark = '#1c1e22', metal = '#c9a227';
  switch (p) {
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
      // the amp behind, the guitar on its stand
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
      // an orchestra desk (the concert hall): the chair, the music stand before it
      box(d, X, Z + 0.15, 0.5, 0.5, y, 0.45, dark, dark, '#333');
      box(d, X, Z + 0.15 - 0.26, 0.5, 0.08, y, 0.9, dark, dark, '#333');
      rod(d, [X, y, Z - 0.45], [X, y + 1.05, Z - 0.45]);
      box(d, X, Z - 0.45, 0.5, 0.04, y + 1.05, 0.35, '#2b2b2b', '#2b2b2b', '#555');
      break;
    case 'TIMPANI':
      // a pair of kettles, copper, their heads up
      for (const sx of [-0.4, 0.4]) {
        for (let i = 0; i < 5; i++) disc(d, X + sx, y + 0.16 * i, Z, 0.3 + 0.04 * Math.sin((i / 4) * Math.PI), '#9a5a2a');
        disc(d, X + sx, y + 0.8, Z, 0.34, '#e8e4da', '#55595f');
      }
      break;
    default:
  }
}
