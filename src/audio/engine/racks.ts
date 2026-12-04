/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The FILTERS and DYNAMICS racks, run by the Ward-Beck Audio Tap (apps/inserts racks.rs, /api/racks): every
 * module an MXL receiver → its DSP → an MXL transmitter, 1 … 64 channels, its output named after its source
 * (<source>.Filtered / .Equalized / .Compressed / .Gated). The faces (src/modules/insert-rack.ts) draw from here.
 *
 * Polled while a rack is on screen: the modules' state each second, their meters and peaks ten times a second.
 * A change from here is shown at once and sent; the next poll has the TAP's word on it.
 */

import { inserts } from './inserts';

const DAEMON = 'http://localhost:8467';

export interface RackFlow { id: string; label: string; channels: number; rate: number; domain: string }
export interface RackModule {
  id: string;
  module: string;
  on: boolean;
  source: string;
  source_label: string;
  /** a keyed module (the M467): its KEY flow, "" = itself */
  keyed?: boolean;
  key?: string;
  key_label?: string;
  key_dbfs?: number[];
  /** the KEY level, dB (−20 … +20): the module's, not its DSP's */
  key_db?: number;
  channels: number;
  rate: number;
  settings: Record<string, number | boolean | string>;
  meters: Record<string, number | boolean>;
  out_flow: string | null;
  out_label: string | null;
  in_dbfs: number[];
  out_dbfs: number[];
  error: string;
}

class Racks {
  /** rack id → its module, as the TAP last said */
  mods: Record<string, RackModule> = {};
  flows: RackFlow[] = [];
  /** the TAP answered the last poll */
  online = false;
  private listeners = new Set<() => void>();
  private shape = '';
  private timer = 0;
  private flowsAt = 0;
  private shown: (() => boolean)[] = [];

  onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }

  /** Poll while `visible()` (a rack tab on screen). */
  watch(visible: () => boolean): void {
    this.shown.push(visible);
    if (this.timer) return;
    let n = 0;
    this.timer = window.setInterval(() => {
      if (!this.shown.some((v) => v())) return;
      void this.poll(n++ % 10 === 0);
    }, 100);
  }

  private busy = false;
  private async poll(full: boolean): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const r = await fetch(`${DAEMON}/api/racks`, { cache: 'no-store' });
      const d = await r.json();
      this.mods = d.racks ?? {};
      if (!this.online) full = true;
      this.online = true;
      if (Date.now() - this.flowsAt > 5000) {
        this.flowsAt = Date.now();
        const f = await (await fetch(`${DAEMON}/api/racks/flows`, { cache: 'no-store' })).json();
        this.flows = f.flows ?? [];
        full = true;
      }
    } catch {
      if (this.online) { this.online = false; this.mods = {}; this.shape = ''; this.emit(); }
      return;
    } finally {
      this.busy = false;
    }
    // redraw only when something besides the meters changed (a knob being turned keeps its element)
    const shape = JSON.stringify(Object.values(this.mods).map((m) => [m.id, m.on, m.source, m.source_label, m.key, m.key_label, m.key_db, m.channels, m.out_label, m.error, m.settings]))
      + this.flows.map((f) => f.id + f.channels).join();
    if (full && shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /** The module receiving a flow (null: none, or no TAP). */
  live(id: string): RackModule | null {
    const m = this.mods[id];
    return m && m.source ? m : null;
  }

  /** Its settings, or the panel's defaults while it receives nothing. */
  settingsOf(id: string): Record<string, number | boolean | string> {
    const m = this.mods[id];
    if (!m) return inserts.defaultsOf(id);
    // a keyed module's KEY level sits beside its settings on the panel
    return m.keyed ? { ...m.settings, key_db: m.key_db ?? 0 } : m.settings;
  }

  meters(id: string): Record<string, number | boolean> | null {
    return this.live(id)?.meters ?? null;
  }

  private send(id: string, body: Record<string, unknown>): void {
    void fetch(`${DAEMON}/api/racks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...body }) })
      .then(async (r) => { if (r.ok) { this.mods[id] = await r.json(); } })
      .catch(() => {})
      .finally(() => { this.shape = ''; void this.poll(true); });
  }

  /** Receive `flow` (empty: stop). */
  receive(id: string, flow: string): void {
    this.send(id, { source: flow });
  }

  /** Key it from `flow` (empty: itself, the default). */
  key(id: string, flow: string): void {
    this.send(id, { key: flow });
  }

  /** Change some of its controls (shown at once). Null, or why not. */
  set(id: string, changes: Record<string, number | boolean | string>): string | null {
    const m = this.mods[id];
    if (!m) return 'no TAP';
    // the KEY level is the module's own (POST {id, key_db}), the rest its DSP's settings
    const { key_db, ...rest } = changes;
    if (key_db !== undefined) { m.key_db = +key_db; this.send(id, { key_db }); }
    if (Object.keys(rest).length) { Object.assign(m.settings, rest); this.send(id, { settings: rest }); }
    return null;
  }
}

export const racks = new Racks();
