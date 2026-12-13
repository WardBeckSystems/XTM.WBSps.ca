/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layout of the column names on the set: no name covers a different name.
 *
 * Why: the user asked for it (user, 2026-12-12: "the text here should turn into arrows outside the area with arrows").
 * Why a separate file: it is a layout of text on a canvas, not part of the camera or the hand of the set.
 * Used by: set.ts.
 */
import { measure, textPic } from './glow-pics';

/** The name of a column to write: its usual location (centred, its foot at y) and the top of the column that it names. */
export interface Label { s: string; x: number; y: number; ax: number; ay: number; font: string; fill: string; first: boolean }

/**
 * Writes the names of the columns, with no name over a different name. Each name stays at its usual location if it
 * fits. A name that would cover a different name moves out, away from the middle of the crowd, as far as necessary,
 * and an arrow from it points at its column. The picked name goes first, then near to far.
 *
 * Why: the set calls it after it draws all columns.
 */
export function labelsOut(g: CanvasRenderingContext2D, ls: Label[], dpr: number, W: number, H: number): void {
  if (!ls.length) return;
  const tight = ls.filter((l) => ls.some((o) => o !== l && Math.hypot(o.ax - l.ax, o.ay - l.ay) < 80 * dpr));
  const mid = tight.length ? tight : ls;
  const cx = mid.reduce((a, l) => a + l.ax, 0) / mid.length, cy = mid.reduce((a, l) => a + l.ay, 0) / mid.length;
  const boxes: [number, number, number, number][] = [];
  // The reach of the crowd: the columns that are less than two name widths from a different column. Columns that are alone stay where they are.
  const near = (l: Label) => ls.some((o) => o !== l && Math.hypot(o.ax - l.ax, o.ay - l.ay) < 80 * dpr);
  const crowd = ls.filter(near);
  const reach = crowd.length ? Math.max(...crowd.map((l) => Math.hypot(l.ax - cx, l.ay - cy))) : 0;
  const hit = (b: [number, number, number, number]) => b[0] < 0 || b[2] > W || b[1] < 0 || b[3] > H || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  // The picked name first, then the nearest (the last drawn: the far columns are drawn first).
  const order = [...ls].reverse().sort((a, b) => Number(b.first) - Number(a.first));
  for (const l of order) {
    // Measured off the page and written as a picture (#106): a font set or a text on the set's canvas restyles the page.
    const w = (measure(l.s, l.font, 'bottom')?.width ?? l.s.length * 8 * dpr) + 4 * dpr, h = parseFloat(/(\d+(?:\.\d+)?)px/.exec(l.font)?.[1] ?? '12') * 1.1;
    const at = (x: number, y: number): [number, number, number, number] => [x - w / 2, y - h, x + w / 2, y];
    let x = l.x, y = l.y, moved = false;
    if (hit(at(x, y))) {
      // Out from the middle of the crowd, one step at a time, and a little to each side of straight out.
      // Start past the farthest column of the crowd, then go out until the name fits.
      const a0 = Math.atan2(l.ay - cy, l.ax - cx) || -Math.PI / 2;
      search: for (let r = reach + h; r < Math.max(W, H); r += h * 0.9) {
        for (const da of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5]) {
          const nx = cx + Math.cos(a0 + da) * r, ny = cy + Math.sin(a0 + da) * r;
          if (!hit(at(nx, ny))) { x = nx; y = ny; moved = true; break search; }
        }
      }
    }
    boxes.push(at(x, y));
    if (moved) {
      // The arrow: from the nearest edge of the name to the top of the column, with its head at the column.
      const ex = Math.max(x - w / 2, Math.min(x + w / 2, l.ax)), ey = Math.max(y - h, Math.min(y, l.ay));
      const ang = Math.atan2(l.ay - ey, l.ax - ex), hl = 6 * dpr;
      g.strokeStyle = l.fill; g.fillStyle = l.fill; g.lineWidth = dpr;
      g.beginPath(); g.moveTo(ex, ey); g.lineTo(l.ax, l.ay); g.stroke();
      g.beginPath(); g.moveTo(l.ax, l.ay);
      g.lineTo(l.ax - hl * Math.cos(ang - 0.4), l.ay - hl * Math.sin(ang - 0.4));
      g.lineTo(l.ax - hl * Math.cos(ang + 0.4), l.ay - hl * Math.sin(ang + 0.4));
      g.closePath(); g.fill();
      // A dark plate under the name, so that you can read it over the floor.
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x - w / 2, y - h, w, h);
    }
    textPic(g, l.s, x, y, l.font, l.fill, 'bottom');
  }
}
