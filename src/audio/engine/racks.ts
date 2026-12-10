/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The FILTERS and DYNAMICS racks, run by the Ward-Beck Audio Tap (apps/inserts racks.rs, /api/racks): every
 * module an MXL receiver → its DSP → an MXL transmitter, 1 … 64 channels, its output named after its source
 * (<source>.Filtered / .Equalized / .Compressed / .Gated). The faces (src/modules/insert-rack.ts) draw from here.
 *
 * Polled while a rack is on screen: the modules' state each second, their meters and peaks ten times a second.
 * A change from here is shown at once and sent; the next poll has the TAP's word on it.
 */

import { inserts } from './inserts';
import { ShownTimer } from '../../modules/visible-loop';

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
  private raw: RackFlow[] = [];
  /** every MXL flow; the router's outputs named by their POD02 and what is routed into them (user, 2026-12-09: "the
   *  outputs of these POD 22 should show up in the list", "since they are a decision they generate something") */
  get flows(): RackFlow[] {
    const wr = (window as unknown as { xtmWebRouter?: { routerOutLabel?: (n: number) => string } }).xtmWebRouter;
    if (!wr?.routerOutLabel) return this.raw;
    return this.raw.map((f) => { const r = /^wbs-router-out-(\d+)$/.exec(f.id); return r ? { ...f, label: wr.routerOutLabel!(+r[1]) } : f; });
  }
  /** the TAP answered the last poll */
  online = false;
  /** counts the TAP's answers (a view draws its meters again only when this moved) */
  stamp = 0;
  private listeners = new Set<() => void>();
  private shape = '';
  /** ten times a second while a rack watching shows (lazy: nothing while none does); the flows each tenth */
  private n = 0;
  private timer = new ShownTimer(100, () => void this.poll(this.n++ % 10 === 0));
  private flowsAt = 0;

  onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }

  /** Poll while el (a rack's view) is on screen; every rack watching counts. */
  watch(el: Element): () => void { return this.timer.watch(el); }

  private busy = false;
  private async poll(full: boolean): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const r = await fetch(`${DAEMON}/api/racks`, { cache: 'no-store' });
      const d = await r.json();
      this.mods = d.racks ?? {};
      this.stamp++;
      if (!this.online) full = true;
      this.online = true;
      if (Date.now() - this.flowsAt > 5000) {
        this.flowsAt = Date.now();
        const f = await (await fetch(`${DAEMON}/api/racks/flows`, { cache: 'no-store' })).json();
        this.raw = f.flows ?? [];
        full = true;
      }
    } catch {
      if (this.online) { this.online = false; this.mods = {}; this.stamp++; this.shape = ''; this.emit(); }
      return;
    } finally {
      this.busy = false;
    }
    // redraw only when something besides the meters changed (a knob being turned keeps its element)
    const shape = JSON.stringify(Object.values(this.mods).map((m) => [m.id, m.on, m.source, m.source_label, m.key, m.key_label, m.key_db, m.channels, m.out_label, m.error, m.settings]))
      + this.raw.map((f) => f.id + f.channels).join();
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
      .then(async (r) => { if (r.ok) { this.mods[id] = await r.json(); this.stamp++; } })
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
    this.stamp++; // shown at once
    return null;
  }
}

export const racks = new Racks();
