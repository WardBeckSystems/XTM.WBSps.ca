/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The STAGE's client: the TAP does the mixing (apps/stage, /api/stage). Sixteen positions on the set, each a receiver;
 * where it stands its pan (x across −1 … 1, y depth 0 downstage … 1 upstage), how tall its level (−60 off … +10 dB);
 * one mix, wbs-stage-mix, 2.0 / 4.0 / 5.1.
 *
 * Polled ten times a second while the stage shows; a change is shown at once and sent, the next poll has the TAP's
 * word. Without the TAP the set still stands (dim) and nothing moves.
 */

import { ShownTimer } from '../../src/modules/visible-loop';

const DAEMON = 'http://localhost:8467';

export interface Pos { n: number; flow: string; label: string; x: number; y: number; level_db: number; on: boolean; dbfs: number[] }
export type Format = '2.0' | '4.0' | '5.1';
export interface StageState { positions: Pos[]; format: Format; master_db: number; channels: number; out_flow: string; out_dbfs: number[]; error: string }

export const POSITIONS = 16;
export const LEVEL: [number, number] = [-60, 10];
export const FORMATS: Format[] = ['2.0', '4.0', '5.1'];
export const OUT = 'wbs-stage-mix';

/** The sixteen marks (the TAP's home()): four on the riser upstage, six mid-stage, six downstage. */
export function home(k: number): [number, number] {
  const rows: [number, number[]][] = [[0.85, [-0.6, -0.2, 0.2, 0.6]], [0.55, [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]], [0.25, [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]]];
  for (const [y, xs] of rows) { if (k < xs.length) return [xs[k], y]; k -= xs.length; }
  return [0, 0.5];
}

const freshPos = (k: number): Pos => { const [x, y] = home(k); return { n: k + 1, flow: '', label: '', x, y, level_db: 0, on: true, dbfs: [] }; };

class StageClient {
  s: StageState = { positions: Array.from({ length: POSITIONS }, (_, k) => freshPos(k)), format: '2.0', master_db: 0, channels: 2, out_flow: OUT, out_dbfs: [], error: '' };
  online = false;
  /** bumped on every word from the TAP and every change made here */
  stamp = 0;
  private listeners = new Set<() => void>();
  private shape = '';
  private timer = new ShownTimer(100, () => void this.poll());
  private busy = false;
  /** a position being dragged: its own word wins over the poll's until let go */
  held = 0;

  onChange(cb: () => void): void { this.listeners.add(cb); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }
  watch(el: Element): void { this.timer.watch(el); }

  pos(n: number): Pos { return this.s.positions[n - 1] ?? freshPos(n - 1); }

  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const d = await (await fetch(`${DAEMON}/api/stage`, { cache: 'no-store' })).json();
      const keep = this.held ? this.pos(this.held) : null;
      this.s = { ...this.s, ...d, positions: (d.positions ?? []).length ? d.positions : this.s.positions };
      if (keep) this.s.positions[keep.n - 1] = { ...this.s.positions[keep.n - 1], x: keep.x, y: keep.y, level_db: keep.level_db };
      this.online = true;
      this.stamp++;
    } catch {
      if (this.online) { this.online = false; this.stamp++; this.shape = ''; this.emit(); }
      else if (!this.shape) { this.shape = 'off'; this.emit(); }
      return;
    } finally {
      this.busy = false;
    }
    // the modules drawn again when anything but where they stand and the meters changed (the set draws every frame)
    const shape = JSON.stringify([this.s.positions.map((p) => [p.flow, p.label, p.on]), this.s.format, this.s.error]);
    if (shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /** A position's change ({x, y, level_db, on, flow}); shown at once, sent. */
  setPos(n: number, body: Partial<Pos>): void {
    if (!this.online) return;
    Object.assign(this.s.positions[n - 1], body);
    this.stamp++;
    this.send({ n, ...body });
  }

  /** The mix's change ({format, master_db}). */
  setMix(body: { format?: Format; master_db?: number }): void {
    if (!this.online) return;
    Object.assign(this.s, body);
    this.stamp++;
    this.send(body);
    if (body.format) { this.shape = ''; this.emit(); }
  }

  private send(body: Record<string, unknown>): void {
    void fetch(`${DAEMON}/api/stage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  }
}

export const stage = new StageClient();

/** The positions' names: the user's, on yellow, eight letters (dot keyboard); kept in this browser. */
const NAME_KEY = 'xtm.stage.names';
export const NAMES: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(NAME_KEY) || '{}'); } catch { return {}; } })();
/** A position's name: the user's, else what it receives, else its number. */
export const posName = (p: Pos): string => (NAMES[p.n] || p.label || `POS ${p.n}`).toUpperCase().slice(0, 8);
export const setPosName = (n: number, v: string): void => {
  if (v) NAMES[n] = v; else delete NAMES[n];
  try { localStorage.setItem(NAME_KEY, JSON.stringify(NAMES)); } catch {}
};

/** 0 … 1 of the height a position may stand: flat (OFF) … +10 dB. */
export const tall = (db: number): number => Math.max(0, Math.min(1, (db - LEVEL[0]) / (LEVEL[1] - LEVEL[0])));
export const dbOf = (t: number): number => Math.round((LEVEL[0] + Math.max(0, Math.min(1, t)) * (LEVEL[1] - LEVEL[0])) * 2) / 2;
export const fmtDb = (v: number): string => (v <= LEVEL[0] ? 'OFF' : `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`);
