/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the GATEWAYS bucket: the poll of GET /api/gateways (the Tap's plugin `gateways`,
 * Ward-Beck-Audio-Tap/apps/x-gateways), its POSTs, and the two lists a SOURCE picks from: the MXL video flows
 * (/api/mxl, values "mxl:<flow id>") and DISCOVERY's SDPs (/api/discovery, values "rxs:<tag>"). Both open the POOL
 * MANAGER (dot-select.ts: a list of flows).
 *
 * Why a separate file: the state is one job, apart from the drawing (index.ts). The types mirror the crate's `State`.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { tapBase } from '../../../src/core/tap-base';
import type { DotChoice } from '../../../src/views/xtm/lib/dot-select';

export interface Link { url: string; online: boolean; error: string }
export interface St2110 { n: number; uid: string; label: string; direction: string; enable: boolean; red: boolean; state: string; source: string; source_label: string; loss_p: boolean; loss_r: boolean; lost_p: number; lost_r: number; dropped: number; flow_id: string }
export interface Srt { n: number; id: string; exists: boolean; direction: string; mode: string; port: number; host: string; latency_ms: number; passphrase_set: boolean; enable: boolean; connected: boolean; bitrate_mbps: number; state: string; source: string; source_label: string; flow_id: string }
export interface Sdi { n: number; direction: string; format: string; active_format: string; enable: boolean; signal: boolean; state: string; source: string; source_label: string; flow_id: string }
export interface Intercom { talker: string; talker_label: string; talk: boolean; listen: boolean; tally: boolean; tally_pgm: boolean; talkers: { id: string; label: string }[] }
/** GET /api/gateways. */
export interface GwState {
  links: { st2110: Link; srt: Link; sdi: Link; intercom: Link };
  st2110: St2110[];
  srt: Srt[];
  sdi: Sdi[];
  intercom: Intercom;
  sdi_formats: string[];
  srt_ports: number[];
  srt_latencies: number[];
}
/** The POST body: one module's changes. */
export type GwPost = Record<string, Record<string, unknown>>;

/** Gives every object under `v` that carries an `sdp_url`. Why: DISCOVERY lists its sessions in a few places. */
function sdpObjects(v: unknown, out: Record<string, unknown>[] = [], depth = 0): Record<string, unknown>[] {
  if (depth > 6 || !v || typeof v !== 'object') return out;
  if (Array.isArray(v)) { for (const x of v) sdpObjects(x, out, depth + 1); return out; }
  const o = v as Record<string, unknown>;
  if (typeof o.sdp_url === 'string') out.push(o);
  else for (const x of Object.values(o)) sdpObjects(x, out, depth + 1);
  return out;
}

/** The client of /api/gateways. Why: one poll serves the seven modules. */
class GwClient {
  s: GwState | null = null;
  error = '';
  video: DotChoice[] = [];
  sdps: DotChoice[] = [];
  private listeners = new Set<() => void>();
  private timer = new ShownTimer(1000, () => void this.poll());
  private busy = false;

  onChange(cb: () => void): void { this.listeners.add(cb); }
  watch(el: Element): void { this.timer.watch(el); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }

  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try { this.s = await (await fetch(`${tapBase()}/api/gateways`, { cache: 'no-store' })).json(); } catch { this.s = null; } finally { this.busy = false; }
    this.emit();
  }

  /** Reads the MXL video flows of every domain (an OUT's SOURCE). */
  async videoFlows(): Promise<DotChoice[]> {
    try {
      const mx = await (await fetch(`${tapBase()}/api/mxl`, { cache: 'no-store' })).json() as { domains?: Record<string, { label?: string; flows?: { flow_id?: string; media_type?: string; label?: string }[] }> };
      this.video = Object.entries(mx.domains ?? {}).flatMap(([name, d]) => (d.flows ?? [])
        .filter((f) => f.flow_id && /^video\//.test(f.media_type ?? ''))
        .map((f): DotChoice => ({ value: `mxl:${f.flow_id}`, label: (f.label || f.flow_id!).toUpperCase(), group: (d.label || name).toUpperCase(), title: f.flow_id })));
    } catch { /* keep the last list */ }
    return this.video;
  }

  /** Reads DISCOVERY's sessions that have an SDP (an ST 2110 IN's SOURCE). */
  async sdpList(): Promise<DotChoice[]> {
    try {
      const d = await (await fetch(`${tapBase()}/api/discovery`, { cache: 'no-store' })).json();
      const seen = new Set<string>();
      this.sdps = sdpObjects(d).flatMap((o) => {
        const tag = /\/sdp\/(.+)\.sdp$/.exec(String(o.sdp_url))?.[1];
        if (!tag || seen.has(tag)) return [];
        seen.add(tag);
        const sdp = typeof o.sdp === 'string' ? o.sdp : '';
        const name = String(o.name ?? o.label ?? /^s=(.*)$/m.exec(sdp)?.[1] ?? tag).trim();
        return [{ value: `rxs:${tag}`, label: name.toUpperCase(), group: 'DISCOVERY', title: String(o.sdp_url) }];
      });
    } catch { /* keep the last list */ }
    return this.sdps;
  }

  set(body: GwPost): void {
    if (!this.s) return;
    void fetch(`${tapBase()}/api/gateways`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => {
        const v = await r.json().catch(() => null);
        if (r.ok && v) { this.s = v; this.error = ''; } else this.error = (v && (v.error || v.detail)) || `refused (${r.status})`;
        this.emit();
      })
      .catch(() => { this.error = 'the Tap does not answer'; this.emit(); });
  }
}

/** The one client of the bucket. */
export const gw = new GwClient();
