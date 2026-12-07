/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * A place in perspective, the same rules as the STAGE's set (Stage.WBSps.ca/web/set.ts): where a position stands is
 * its pan, how tall it stands its level. Each place (Arena.WBSps.ca, Stadium.WBSps.ca, Studio.WBSps.ca) gives its
 * geometry and draws its own floor; this draws the speakers, the columns and handles the hand.
 *
 *   a position   a column on its mark; flat = OFF, the top = +10 dB. Green while it plays (if it glows it goes), the
 *                theme's legend colour while assigned and quiet, a ring on the floor while it has no source, grey
 *                while switched off; the one picked ringed yellow (the POSITION module beside is it).
 *
 * Drag a column to move it (its pan); drag its top, or turn the wheel over it, for its level. A click picks it.
 */

import { tall, dbOf, fmtDb, type Pos, type Format, type PlaceClient, type PlaceNames } from './client';

export type V3 = [number, number, number];

export interface Colours {
  screen: string; floor: string; board: string; edge: string; drop: string; ink: string; legend: string; live: string;
  pick: string; off: string; spk: string; field: string; seat: string; glass: string;
}

/** What a place's floor painter gets. */
export interface Draw {
  g: CanvasRenderingContext2D;
  P: (v: V3) => [number, number];
  ppm: (Z: number) => number;
  poly: (pts: V3[], fill: string | CanvasGradient, stroke?: string) => void;
  font: (px: number, weight?: number) => string;
  dpr: number;
  c: Colours;
}

/** A place: its geometry in metres, how its floor maps to the pan, and how it is drawn. */
export interface Place {
  key: 'arena' | 'stadium' | 'studio';
  name: string;
  /** the camera: its height and how far in front of Z = 0 */
  camY: number;
  z0: number;
  /** the tallest column (+10 dB) and a column's radius, metres */
  hmax: number;
  r: number;
  /** what must show (fitted to the screen) */
  fit: V3[];
  home: (k: number) => [number, number];
  clamp: (x: number, y: number) => [number, number];
  /** the pan's (x, y) → the floor (X, Z), and back */
  toWorld: (x: number, y: number) => [number, number];
  fromWorld: (X: number, Z: number) => [number, number];
  /** under the columns: the floor, its walls or stands */
  drawFloor: (d: Draw) => void;
  /** over everything (the studio's glass) */
  drawOver?: (d: Draw, w: number, h: number) => void;
  /** the speakers of a format: name, where (metres), which channel of the mix lights it */
  speakers: (f: Format) => [string, number, number, number, number][];
  /** what a position's place says while it is moved (the stadium: how late) */
  moving?: (p: Pos) => string;
  format0: Format;
}

const LIVE_DB = -50;
const peak = (d: number[]) => (d.length ? Math.max(...d) : -120);
interface Hit { n: number; bx: number; by: number; tx: number; ty: number; rx: number; ry: number; ppm: number }

export class PlaceSet {
  picked = 1;
  private g: CanvasRenderingContext2D;
  private k = 1; private ox = 0; private oy = 0; private dpr = 1;
  private hits: Hit[] = [];
  private drag: { n: number; mode: 'move' | 'lift'; x0: number; y0: number; t0: number; moved: boolean; sent: number } | null = null;

  constructor(private cv: HTMLCanvasElement, private place: Place, private c: PlaceClient, private names: PlaceNames, private onPick: (n: number) => void) {
    this.g = cv.getContext('2d')!;
    cv.addEventListener('pointerdown', (e) => this.down(e));
    cv.addEventListener('pointermove', (e) => this.move(e));
    cv.addEventListener('pointerup', (e) => this.up(e));
    cv.addEventListener('pointercancel', (e) => this.up(e));
    cv.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
  }

  private raw([X, Y, Z]: V3): [number, number] { const zc = Z + this.place.z0; return [X / zc, (this.place.camY - Y) / zc]; }
  private P = (v: V3): [number, number] => { const [u, w] = this.raw(v); return [this.ox + u * this.k, this.oy + w * this.k]; };
  private ppm = (Z: number): number => this.k / (Z + this.place.z0);

  private fit(w: number, h: number): void {
    const uv = this.place.fit.map((p) => this.raw(p));
    const [u0, u1] = [Math.min(...uv.map((p) => p[0])), Math.max(...uv.map((p) => p[0]))];
    const [w0, w1] = [Math.min(...uv.map((p) => p[1])), Math.max(...uv.map((p) => p[1]))];
    const m = 0.04;
    this.k = Math.min((w * (1 - 2 * m)) / (u1 - u0), (h * (1 - 2 * m)) / (w1 - w0));
    this.ox = w / 2 - ((u0 + u1) / 2) * this.k;
    this.oy = h * m - w0 * this.k + (h * (1 - 2 * m) - (w1 - w0) * this.k) / 2;
  }

  /** a point on the screen → where on the floor it lands, as the pan's (x, y) */
  private floorAt(sx: number, sy: number): [number, number] {
    const u = (sx - this.ox) / this.k, v = (sy - this.oy) / this.k;
    const zc = v > 1e-4 ? this.place.camY / v : 1e4;
    const [x, y] = this.place.fromWorld(u * zc, zc - this.place.z0);
    return this.place.clamp(x, y);
  }

  draw(): void {
    const cv = this.cv, dpr = (this.dpr = window.devicePixelRatio || 1);
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = this.g, cs = getComputedStyle(cv);
    const col = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
    const c: Colours = {
      screen: col('--stage-screen', '#050608'), floor: col('--stage-floor', '#3b2a1d'), board: col('--stage-board', 'rgba(0,0,0,0.35)'),
      edge: col('--stage-edge', '#1b130c'), drop: col('--stage-drop', '#20120f'), ink: col('--stage-ink', 'rgba(236,230,214,0.9)'),
      legend: col('--wbs-legend', '#ea580c'), live: col('--stage-live', '#22c55e'), pick: col('--stage-pick', '#facc15'),
      off: col('--stage-off', '#6b7280'), spk: col('--stage-speaker', '#16181b'), field: col('--venue-field', '#1f5130'),
      seat: col('--venue-seat', '#2a2f38'), glass: col('--venue-glass', 'rgba(150,190,220,0.08)'),
    };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = c.screen; g.fillRect(0, 0, W, H);
    this.fit(W, H);
    const poly = (pts: V3[], fill: string | CanvasGradient, stroke?: string) => {
      g.beginPath(); pts.forEach((p, i) => { const [x, y] = this.P(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath();
      g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = dpr; g.stroke(); }
    };
    const font = (px: number, wgt = 800) => `${wgt} ${Math.max(9 * dpr, px).toFixed(0)}px 'Helvetica Neue', Helvetica, Arial, sans-serif`;
    const d: Draw = { g, P: this.P, ppm: this.ppm, poly, font, dpr, c };
    this.place.drawFloor(d);

    // the speakers of the format, lit by their channel of the mix
    const mm = this.c.s.master;
    for (const [name, X, Y, Z, ch] of this.place.speakers(mm.format)) {
      const m = this.ppm(Z), [px, py] = this.P([X, Y, Z]), bw = 0.7 * m, bh = 1.0 * m;
      const lvl = this.c.online ? mm.out_dbfs[ch] ?? -120 : -120, glow = Math.max(0, Math.min(1, (lvl + 50) / 50));
      g.fillStyle = c.spk; g.strokeStyle = glow > 0 ? c.live : c.off; g.lineWidth = 1.5 * dpr;
      g.shadowColor = c.live; g.shadowBlur = glow * 18 * dpr;
      g.fillRect(px - bw / 2, py - bh / 2, bw, bh); g.strokeRect(px - bw / 2, py - bh / 2, bw, bh);
      g.shadowBlur = 0;
      g.beginPath(); g.arc(px, py + bh * 0.12, bw * 0.3, 0, Math.PI * 2); g.stroke();
      g.fillStyle = c.ink; g.font = font(bw * 0.42); g.textAlign = 'center'; g.textBaseline = 'bottom';
      g.fillText(name, px, py - bh / 2 - 2 * dpr);
    }

    // the positions, far to near so the near stand in front
    const R = this.place.r, HMAX = this.place.hmax;
    const order = [...this.c.s.positions].map((p) => ({ p, w: this.place.toWorld(p.x, p.y) })).sort((a, b) => b.w[1] - a.w[1] || a.w[0] - b.w[0]);
    this.hits = [];
    for (const { p, w: [X, Z] } of order) {
      const m = this.ppm(Z), hgt = tall(p.level_db) * HMAX;
      const [bx, by] = this.P([X, 0, Z]), [tx, ty] = this.P([X, hgt, Z]);
      const rx = R * m, ry = rx * Math.max(0.25, Math.min(0.6, this.place.camY / (Z + this.place.z0)));
      this.hits.push({ n: p.n, bx, by, tx, ty, rx, ry, ppm: m });
      const has = !!p.flow, sig = peak(p.dbfs), live = this.c.online && has && p.on && sig > LIVE_DB && p.level_db > -60;
      const body = !has ? '' : !p.on ? c.off : live ? c.live : c.legend;
      g.beginPath(); g.ellipse(bx, by, rx * 1.35, ry * 1.35, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
      g.lineWidth = (p.n === this.picked ? 2.5 : 1.2) * dpr; g.strokeStyle = p.n === this.picked ? c.pick : body || c.off; g.stroke();
      if (has && hgt > 0) {
        const glow = live ? Math.max(0.15, Math.min(1, (sig - LIVE_DB) / -LIVE_DB)) : 0;
        const side = g.createLinearGradient(bx - rx, 0, bx + rx, 0);
        side.addColorStop(0, 'rgba(0,0,0,0.55)'); side.addColorStop(0.35, 'rgba(255,255,255,0.12)'); side.addColorStop(1, 'rgba(0,0,0,0.65)');
        const shape = () => { g.beginPath(); g.moveTo(bx - rx, by); g.lineTo(tx - rx, ty); g.ellipse(tx, ty, rx, ry, 0, Math.PI, 0, true); g.lineTo(bx + rx, by); g.ellipse(bx, by, rx, ry, 0, 0, Math.PI); g.closePath(); };
        g.save();
        g.shadowColor = body; g.shadowBlur = glow * 22 * dpr;
        shape(); g.globalAlpha = 0.55 + 0.45 * Math.max(glow, live ? 0 : 0.5); g.fillStyle = body; g.fill();
        g.restore();
        shape(); g.fillStyle = side; g.fill();
        g.beginPath(); g.ellipse(tx, ty, rx, ry, 0, 0, Math.PI * 2);
        g.fillStyle = body; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = dpr; g.stroke();
      }
      g.textAlign = 'center'; g.textBaseline = 'bottom';
      g.font = font(rx * 0.85);
      g.fillStyle = p.n === this.picked ? c.pick : has ? c.ink : c.off;
      g.fillText(has ? this.names.of(p) : String(p.n), tx, (has && hgt > 0 ? ty - ry : by - ry) - 3 * dpr);
    }
    if (this.drag?.moved) {
      const h = this.hits.find((x) => x.n === this.drag!.n), p = this.c.pos(this.drag.n);
      const say = this.drag.mode === 'lift' ? fmtDb(p.level_db) : this.place.moving?.(p) ?? '';
      if (h && say) { g.fillStyle = c.pick; g.font = font(h.rx * 0.8); g.textBaseline = 'top'; g.fillText(say, h.bx, h.by + h.ry + 3 * dpr); }
    }
    this.place.drawOver?.(d, W, H);
  }

  private at(e: PointerEvent | WheelEvent): [number, number] {
    const r = this.cv.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * this.cv.width, ((e.clientY - r.top) / r.height) * this.cv.height];
  }

  private hitAt(x: number, y: number): { n: number; mode: 'move' | 'lift' } | null {
    const near = [...this.hits].reverse(), pad = 4 * this.dpr;
    for (const h of near) if (Math.hypot((x - h.tx) / (h.rx + pad), (y - h.ty) / (h.ry + pad)) <= 1.25 && this.c.pos(h.n).flow) return { n: h.n, mode: 'lift' };
    for (const h of near) {
      const inBody = Math.abs(x - h.bx) <= h.rx + pad && y >= h.ty && y <= h.by + h.ry;
      const onMark = Math.hypot((x - h.bx) / (h.rx * 1.35 + pad), (y - h.by) / (h.ry * 1.35 + pad)) <= 1;
      if (inBody || onMark) return { n: h.n, mode: 'move' };
    }
    return null;
  }

  private down(e: PointerEvent): void {
    const [x, y] = this.at(e), hit = this.hitAt(x, y);
    if (!hit) return;
    e.preventDefault();
    this.cv.setPointerCapture(e.pointerId);
    this.drag = { ...hit, x0: x, y0: y, t0: tall(this.c.pos(hit.n).level_db), moved: false, sent: 0 };
    this.c.held = hit.n;
    this.pick(hit.n);
  }

  private move(e: PointerEvent): void {
    const [x, y] = this.at(e);
    if (!this.drag) {
      const h = this.hitAt(x, y);
      this.cv.style.cursor = !h ? 'default' : h.mode === 'lift' ? 'ns-resize' : 'grab';
      return;
    }
    const d = this.drag, p = this.c.pos(d.n);
    if (!d.moved && Math.hypot(x - d.x0, y - d.y0) < 3 * this.dpr) return;
    d.moved = true;
    if (!this.c.online) return;
    if (d.mode === 'lift') {
      const h = this.hits.find((k) => k.n === d.n)!;
      p.level_db = dbOf(d.t0 + (d.y0 - y) / (h.ppm * this.place.hmax));
    } else {
      [p.x, p.y] = this.floorAt(x, y);
    }
    this.c.stamp++;
    const now = performance.now();
    if (now - d.sent > 40) { d.sent = now; this.send(d.n, d.mode); }
  }

  private send(n: number, mode: 'move' | 'lift'): void {
    const p = this.c.pos(n);
    this.c.setPos(n, mode === 'lift' ? { level_db: p.level_db } : { x: +p.x.toFixed(3), y: +p.y.toFixed(3) });
  }

  private up(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.c.held = 0;
    try { this.cv.releasePointerCapture(e.pointerId); } catch {}
    if (d.moved) this.send(d.n, d.mode);
  }

  private wheel(e: WheelEvent): void {
    const [x, y] = this.at(e), hit = this.hitAt(x, y);
    if (!hit || !this.c.online || !this.c.pos(hit.n).flow) return;
    e.preventDefault();
    const p = this.c.pos(hit.n);
    this.c.setPos(hit.n, { level_db: Math.max(-60, Math.min(10, p.level_db + (e.deltaY < 0 ? 1 : -1))) });
    this.pick(hit.n);
  }

  pick(n: number): void {
    if (this.picked === n) return;
    this.picked = n;
    this.onPick(n);
  }
}
