/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A place's client (ARENA, STADIUM, STUDIO, GATHERING, STUDIO AUDIENCE, CONCERT HALL, OPEN FIELD; the TAP's PLACE.STAGE.WBSps.ca/rust/venues, /api/<place>): sixteen positions, each a receiver;
 * where it stands its pan, how tall its level (−60 off … +10 dB); one M477 MASTER, 2.0 / 4.0 / 5.1.
 *
 * Polled ten times a second while the place shows; a change is shown at once and sent, the next poll has the TAP's
 * word. Without the TAP the place still stands (dim); its positions still move and stand, here only.
 */

import { ShownTimer } from '../visible-loop';
import { PROPS, type Prop } from './props';
import { inputOf, setInput, shareInputs } from './inputs';
import { onState } from '../../state/statebase';
import { refill } from '../masking-tape';

const DAEMON = 'http://localhost:8467';

export interface Pos { n: number; flow: string; label: string; x: number; y: number; /** PICK: −1 down … +1 up */ z?: number; level_db: number; on: boolean; dbfs: number[]; delay_ms: number }
export type Format = '2.0' | '4.0' | '5.1';
export interface Master { format: Format; master_db: number; channels: number; out_flow: string; out_label: string; out_dbfs: number[] }
/** a PA zone, as the floor shows it (the TAP's zones.rs; its M495 in LOUDSPEAKERS) */
export interface ZoneDot { n: number; name: string; x: number; y: number; mute: boolean; talk: boolean; keyed?: boolean; out_dbfs: number[] }
export interface PlaceState { positions: Pos[]; master: Master; error: string; zones?: ZoneDot[] }

export const POSITIONS = 16;
export const LEVEL: [number, number] = [-60, 10];
export const FORMATS: Format[] = ['2.0', '4.0', '5.1'];
/** every place's own mix (and the STAGE's): a position may not take them */
export const OWN_MIXES = /^wbs-(arena|stadium|studio|gathering|audience|concerthall|openfield|bobsleigh|tennis|pingpong|hockey|boxing|swimming|sports|places)-mix$|^wbs-stage-mix/;

export class PlaceClient {
  s: PlaceState;
  online = false;
  stamp = 0;
  held = 0;
  private listeners = new Set<() => void>();
  private shape = '';
  private timer = new ShownTimer(100, () => void this.poll());
  private busy = false;
  /** the shared inputs asked of this mix (inputs.ts) */
  private sent = new Map<number, string>();

  constructor(readonly key: string, private home: (k: number) => [number, number], format0: Format) {
    this.s = {
      positions: Array.from({ length: POSITIONS }, (_, k) => this.fresh(k)),
      master: { format: format0, master_db: 0, channels: 2, out_flow: `wbs-${key}-mix`, out_label: '', out_dbfs: [] },
      error: '',
    };
  }

  private fresh(k: number): Pos { const [x, y] = this.home(k); return { n: k + 1, flow: inputOf(k + 1, this.key) ?? '', label: '', x, y, level_db: 0, on: true, dbfs: [], delay_ms: 0 }; }
  onChange(cb: () => void): void { this.listeners.add(cb); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }
  watch(el: Element): () => void { return this.timer.watch(el); }
  pos(n: number): Pos { return this.s.positions[n - 1] ?? this.fresh(n - 1); }

  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const d = await (await fetch(`${DAEMON}/api/${this.key}`, { cache: 'no-store' })).json();
      const keep = this.held ? this.pos(this.held) : null;
      this.s = { positions: (d.positions ?? []).length ? d.positions : this.s.positions, master: d.master ?? this.s.master, error: d.error ?? '', zones: Array.isArray(d.zones) ? d.zones : [] };
      if (keep) this.s.positions[keep.n - 1] = { ...this.s.positions[keep.n - 1], x: keep.x, y: keep.y, z: keep.z, level_db: keep.level_db };
      shareInputs(this.s.positions, this.sent, (n, flow) => this.send({ n, flow }), this.key);
      this.online = true;
      this.stamp++;
    } catch {
      if (this.online) { this.online = false; this.stamp++; this.shape = ''; this.emit(); }
      else if (!this.shape) { this.shape = 'off'; this.emit(); }
      return;
    } finally {
      this.busy = false;
    }
    const shape = JSON.stringify([this.s.positions.map((p) => [p.flow, p.label, p.on]), this.s.master.format, this.s.error]);
    if (shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /** shown at once; without the TAP the place keeps it here (the TAP's word wins when it comes back) */
  setPos(n: number, body: Partial<Pos>): void {
    if (body.flow !== undefined) setInput(n, body.flow, this.key);
    Object.assign(this.s.positions[n - 1], body);
    this.stamp++;
    if (this.online) this.send({ n, ...body });
  }

  setMix(body: { format?: Format; master_db?: number }): void {
    if (!this.online) return;
    Object.assign(this.s.master, body);
    this.stamp++;
    this.send({ master: 1, ...body });
    if (body.format) { this.shape = ''; this.emit(); }
  }

  private send(body: Record<string, unknown>): void {
    void fetch(`${DAEMON}/api/${this.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  }
}

/** What stands at each position (props.ts): the user's pick, else the place's own; kept in this browser, per place. */
export class PlaceProps {
  readonly props: Record<string, Prop>;
  constructor(private storeKey: string, private dflt: (n: number) => Prop) {
    this.props = (() => { try { return JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch { return {}; } })();
  }
  of(n: number): Prop { const p = this.props[n]; return p && PROPS.includes(p) ? p : this.dflt(n); }
  set(n: number, v: Prop): void {
    this.props[n] = v;
    try { localStorage.setItem(this.storeKey, JSON.stringify(this.props)); } catch {}
  }
}

/** The positions' names: the user's, on yellow, eight letters (dot keyboard); kept in this browser, per place. */
export class PlaceNames {
  readonly names: Record<string, string>;
  /** who (a picked field's own names for its marks: SERVER, REF …) */
  constructor(private storeKey: string, private who?: (n: number) => string) {
    this.names = (() => { try { return JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch { return {}; } })();
    onState((k) => k === storeKey, () => refill(this.names, storeKey));
  }
  of(p: Pos): string { return (this.names[p.n] || this.who?.(p.n) || p.label || `POS ${p.n}`).toUpperCase().slice(0, 8); }
  set(n: number, v: string): void {
    if (v) this.names[n] = v; else delete this.names[n];
    try { localStorage.setItem(this.storeKey, JSON.stringify(this.names)); } catch {}
  }
}

export const tall = (db: number): number => Math.max(0, Math.min(1, (db - LEVEL[0]) / (LEVEL[1] - LEVEL[0])));
export const dbOf = (t: number): number => Math.round((LEVEL[0] + Math.max(0, Math.min(1, t)) * (LEVEL[1] - LEVEL[0])) * 2) / 2;
export const fmtDb = (v: number): string => (v <= LEVEL[0] ? 'OFF' : `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`);
