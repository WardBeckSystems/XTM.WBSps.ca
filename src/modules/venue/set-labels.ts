/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layout of the names on the set: no name covers a different name.
 *
 * floorNames writes the words of the floor (FRONT, FINISH …), labelsOut the names of the columns, labelsNear all others
 * (the speakers, the zones, the intercom gear). The last two take the boxes of the names that are written already, and
 * add their own to them.
 *
 * Why: the user asked for it (user, 2026-12-12: "the text here should turn into arrows outside the area with arrows").
 * Why a separate file: it is a layout of text on a canvas, not part of the camera or the hand of the set.
 * Used by: set.ts.
 */
import { measure, textPic, type HeldText } from './glow-pics';

/** The name of a column to write: its usual location (centred, its foot at y) and the top of the column that it names. */
export interface Label {
  s: string; x: number; y: number; ax: number; ay: number; font: string; fill: string; first: boolean;
  /** The same name from long to short. Why: names too wide for their row are made shorter, all in the same way. */
  kinds?: readonly string[];
  /** True for a name below its item: y is then its head. */
  under?: boolean;
}
/** The box of a name: left, top, right, bottom. */
export type Box = [number, number, number, number];
const over = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** The widths of the names as measured, by font and text. Why: the names are laid out in each frame. */
const widths = new Map<string, number>();
/** Gives the width and the height that a name needs. Measured off the page (#106): a font set on the set's canvas restyles the page. */
function sizeOf(s: string, font: string, dpr: number): [number, number] {
  const key = `${font}|${s}`;
  let w = widths.get(key);
  if (w === undefined) {
    w = measure(s, font, 'bottom')?.width ?? s.length * 8 * dpr;
    if (widths.size > 2000) widths.clear();
    widths.set(key, w);
  }
  return [w + 4 * dpr, parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '12') * 1.1];
}

/** Draws the arrow from a name that moved to its item, and a dark plate under the name, so that you can read it over the floor. */
function arrow(g: CanvasRenderingContext2D, b: Box, l: Label, dpr: number): void {
  const ex = Math.max(b[0], Math.min(b[2], l.ax)), ey = Math.max(b[1], Math.min(b[3], l.ay));
  const ang = Math.atan2(l.ay - ey, l.ax - ex), hl = 6 * dpr;
  g.strokeStyle = l.fill; g.fillStyle = l.fill; g.lineWidth = dpr;
  g.beginPath(); g.moveTo(ex, ey); g.lineTo(l.ax, l.ay); g.stroke();
  g.beginPath(); g.moveTo(l.ax, l.ay);
  g.lineTo(l.ax - hl * Math.cos(ang - 0.4), l.ay - hl * Math.sin(ang - 0.4));
  g.lineTo(l.ax - hl * Math.cos(ang + 0.4), l.ay - hl * Math.sin(ang + 0.4));
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
}

/** Gives the free place for a w × h name that is the nearest to the middle (x, y), or null when the set is full. */
function nearest(x: number, y: number, w: number, h: number, free: (b: Box) => boolean, far: number): Box | null {
  for (let r = h * 0.5; r < far; r += h * 0.5) {
    const n = Math.max(8, Math.ceil(r / h) * 8);
    for (let i = 0; i < n; i++) {
      // Straight up first, then to each side in turn.
      const a = -Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * ((2 * Math.PI) / n);
      const cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r, b: Box = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
      if (free(b)) return b;
    }
  }
  return null;
}

/**
 * Writes the words of a floor. A word that is only a part in the picture moves in (one that is all outside is not
 * written), and a word that would cover an earlier one goes to the nearest free place.
 */
export function floorNames(g: CanvasRenderingContext2D, ts: HeldText[], W: number, H: number): void {
  const taken: Box[] = [];
  for (const t of ts) {
    if (t.x1 <= 0 || t.y1 <= 0 || t.x0 >= W || t.y0 >= H) continue;
    const w = t.x1 - t.x0, h = t.y1 - t.y0, x0 = Math.max(0, Math.min(W - w, t.x0)), y0 = Math.max(0, Math.min(H - h, t.y0));
    const free = (b: Box) => b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H && !taken.some((o) => over(b, o));
    let b: Box = [x0, y0, x0 + w, y0 + h];
    if (!free(b)) b = nearest(x0 + w / 2, y0 + h / 2, w + 2, h + 2, free, Math.max(W, H)) ?? b;
    taken.push(b);
    textPic(g, t.s, t.x + (b[0] + b[2]) / 2 - (t.x0 + t.x1) / 2, t.y + (b[1] + b[3]) / 2 - (t.y0 + t.y1) / 2, t.font, t.fill, t.baseline, t.blur);
  }
}

/** The last layout of each list of names. Why: most frames have the same names at the same places as the frame before. */
const kept = new WeakMap<CanvasRenderingContext2D, Map<string, { sig: string; at: { b: Box; s: string; moved: boolean }[] }>>();

/**
 * Writes names at their usual places, each clear of `boxes` and of the others, and adds them to `boxes`. `list` is the
 * name of the list (its layout is kept).
 * - Names with `kinds`: when two of them would touch, all of them take the next shorter kind.
 * - A name past the edge of the set moves in. A name that still touches goes to the nearest free place, with an arrow to its item.
 *
 * Why: the names of the announcers along the front of a set ran into each other (a fault report, 2026-12-17).
 */
export function labelsNear(g: CanvasRenderingContext2D, list: string, ls: Label[], dpr: number, W: number, H: number, boxes: Box[]): void {
  if (!ls.length) return;
  const sig = JSON.stringify([W, H, ls.map((l) => [l.kinds ?? l.s, Math.round(l.x), Math.round(l.y), l.font]), boxes.map((b) => b.map(Math.round))]);
  let mine = kept.get(g);
  if (!mine) kept.set(g, (mine = new Map()));
  let was = mine.get(list);
  if (was?.sig !== sig) {
    const usual = (l: Label, s: string): Box => {
      const [w, h] = sizeOf(s, l.font, dpr), x = Math.max(w / 2, Math.min(W - w / 2, l.x)), y = Math.max(0, Math.min(H - h, l.under ? l.y : l.y - h));
      return [x - w / 2, y, x + w / 2, y + h];
    };
    const row = ls.filter((l) => l.kinds), say = (l: Label, k: number) => l.kinds?.[k] ?? l.s;
    let k = 0;
    for (const last = Math.max(0, ...row.map((l) => l.kinds!.length - 1)); k < last; k++) {
      const bs = row.map((l) => usual(l, say(l, k)));
      if (!bs.some((a, i) => bs.some((b, j) => j > i && over(a, b)))) break;
    }
    const taken = [...boxes], free = (b: Box) => b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H && !taken.some((o) => over(b, o));
    was = { sig, at: ls.map((l) => {
      const s = say(l, k), u = usual(l, s), w = u[2] - u[0], h = u[3] - u[1];
      const b = free(u) ? u : nearest((u[0] + u[2]) / 2, (u[1] + u[3]) / 2, w, h, free, Math.max(W, H)) ?? u;
      taken.push(b);
      return { b, s, moved: Math.hypot(b[0] - u[0], b[1] - u[1]) > h * 1.2 };
    }) };
    mine.set(list, was);
  }
  was.at.forEach(({ b, s, moved }, i) => {
    const l = ls[i]!;
    if (moved) arrow(g, b, l, dpr);
    textPic(g, s, (b[0] + b[2]) / 2, b[3], l.font, l.fill, 'bottom');
    boxes.push(b);
  });
}

/**
 * Writes the names of the columns, with no name over a different name. Each name stays at its usual location if it
 * fits. A name that would cover a different name moves out, away from the middle of the crowd, as far as necessary,
 * and an arrow from it points at its column. The picked name goes first, then near to far.
 *
 * Why: the set calls it after it draws all columns.
 */
export function labelsOut(g: CanvasRenderingContext2D, ls: Label[], dpr: number, W: number, H: number, boxes: Box[] = []): void {
  if (!ls.length) return;
  const tight = ls.filter((l) => ls.some((o) => o !== l && Math.hypot(o.ax - l.ax, o.ay - l.ay) < 80 * dpr));
  const mid = tight.length ? tight : ls;
  const cx = mid.reduce((a, l) => a + l.ax, 0) / mid.length, cy = mid.reduce((a, l) => a + l.ay, 0) / mid.length;
  // The reach of the crowd: the columns that are less than two name widths from a different column. Columns that are alone stay where they are.
  const near = (l: Label) => ls.some((o) => o !== l && Math.hypot(o.ax - l.ax, o.ay - l.ay) < 80 * dpr);
  const crowd = ls.filter(near);
  const reach = crowd.length ? Math.max(...crowd.map((l) => Math.hypot(l.ax - cx, l.ay - cy))) : 0;
  const hit = (b: Box) => b[0] < 0 || b[2] > W || b[1] < 0 || b[3] > H || boxes.some((o) => over(b, o));
  // The picked name first, then the nearest (the last drawn: the far columns are drawn first).
  const order = [...ls].reverse().sort((a, b) => Number(b.first) - Number(a.first));
  for (const l of order) {
    const [w, h] = sizeOf(l.s, l.font, dpr);
    const at = (x: number, y: number): Box => [x - w / 2, y - h, x + w / 2, y];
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
    if (!moved && hit(at(x, y))) {
      // No free place out there: the nearest free one.
      const b = nearest(x, y - h / 2, w, h, (o) => !hit(o), Math.max(W, H));
      if (b) { x = (b[0] + b[2]) / 2; y = b[3]; moved = true; }
    }
    boxes.push(at(x, y));
    if (moved) arrow(g, at(x, y), l, dpr);
    textPic(g, l.s, x, y, l.font, l.fill, 'bottom');
  }
}
