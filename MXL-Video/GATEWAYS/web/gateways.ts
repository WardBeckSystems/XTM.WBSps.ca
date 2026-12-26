/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the GATEWAYS bucket: the poll of GET /api/gateways (the Tap's plugin `gateways`,
 * Ward-Beck-Audio-Tap/apps/x-gateways), its POSTs, and the two lists a SOURCE picks from: the MXL (Media eXchange Layer) video flows
 * (/api/mxl, values "mxl:<flow id>") and DISCOVERY's SDPs (/api/discovery, values "rxs:<tag>"). Both open the POOL
 * MANAGER (dot-select.ts: a list of flows).
 *
 * Why a separate file: the state is one job, apart from the drawing (index.ts). The types mirror the crate's `State`.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { tapBase } from '../../../src/core/tap-base';
import type { DotChoice } from '../../../src/views/xtm/lib/dot-select';

export interface Link { url: string; online: boolean; error: string }
export interface St2110 { 'n': number; 'uid': string; label: string; direction: string; enable: boolean; red: boolean; state: string; source: string; source_label: string; 'loss_p': boolean; 'loss_r': boolean; 'lost_p': number; 'lost_r': number; dropped: number; flow_id: string }
export interface Srt { 'n': number; id: string; exists: boolean; direction: string; mode: string; port: number; host: string; 'latency_ms': number; passphrase_set: boolean; enable: boolean; connected: boolean; 'bitrate_mbps': number; state: string; source: string; source_label: string; flow_id: string }
export interface Sdi { 'n': number; direction: string; format: string; active_format: string; enable: boolean; signal: boolean; state: string; source: string; source_label: string; flow_id: string }
export interface Intercom { talker: string; talker_label: string; talk: boolean; listen: boolean; tally: boolean; 'tally_index': number | null; 'tally_pgm': boolean; talkers: { id: string; label: string }[] }
/** GET /api/gateways. */
export interface GatewayState {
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
export type GatewayPost = Record<string, Record<string, unknown>>;

/** Gives every object under `v` that carries an `sdp_url`. Why: DISCOVERY lists its sessions in a few places. */
function sdpObjects(value: unknown, out: Record<string, unknown>[] = [], depth = 0): Record<string, unknown>[] {
  if (depth > 6 || !value || typeof value !== 'object') return out;
  if (Array.isArray(value)) { for (const item of value) sdpObjects(item, out, depth + 1); return out; }
  const record = value as Record<string, unknown>;
  if (typeof record.sdp_url === 'string') out.push(record);
  else for (const item of Object.values(record)) sdpObjects(item, out, depth + 1);
  return out;
}

/** The client of /api/gateways. Why: one poll serves the seven modules. */
class GatewayClient {
  state: GatewayState | null = null;
  error = '';
  video: DotChoice[] = [];
  sdps: DotChoice[] = [];
  private listeners = new Set<() => void>();
  private timer = new ShownTimer(1000, () => void this.poll());
  private busy = false;

  onChange(listener: () => void): void { this.listeners.add(listener); }
  watch(element: Element): void { this.timer.watch(element); }
  private emit(): void { this.listeners.forEach((listener) => listener()); }

  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try { this.state = await (await fetch(`${tapBase()}/api/gateways`, { cache: 'no-store' })).json(); } catch { this.state = null; } finally { this.busy = false; }
    this.emit();
  }

  /** Reads the MXL video flows of every domain (an OUT's SOURCE). */
  async videoFlows(): Promise<DotChoice[]> {
    try {
      const graph = await (await fetch(`${tapBase()}/api/mxl`, { cache: 'no-store' })).json() as { domains?: Record<string, { label?: string; flows?: { flow_id?: string; media_type?: string; label?: string }[] }> };
      this.video = Object.entries(graph.domains ?? {}).flatMap(([name, domain]) => (domain.flows ?? [])
        .filter((flow) => flow.flow_id && /^video\//.test(flow.media_type ?? ''))
        .map((flow): DotChoice => ({ value: `mxl:${flow.flow_id}`, label: (flow.label || flow.flow_id!).toUpperCase(), group: (domain.label || name).toUpperCase(), title: flow.flow_id })));
    } catch { /* keep the last list */ }
    return this.video;
  }

  /** Reads DISCOVERY's sessions that have an SDP (Session Description Protocol) (an ST 2110 IN's SOURCE). */
  async sdpList(): Promise<DotChoice[]> {
    try {
      const reply = await (await fetch(`${tapBase()}/api/discovery`, { cache: 'no-store' })).json();
      const seen = new Set<string>();
      this.sdps = sdpObjects(reply).flatMap((domain) => {
        const tag = /\/sdp\/(.+)\.sdp$/.exec(String(domain.sdp_url))?.[1];
        if (!tag || seen.has(tag)) return [];
        seen.add(tag);
        const sdp = typeof domain.sdp === 'string' ? domain.sdp : '';
        const name = String(domain.name ?? domain.label ?? /^s=(.*)$/m.exec(sdp)?.[1] ?? tag).trim();
        return [{ value: `rxs:${tag}`, label: name.toUpperCase(), group: 'DISCOVERY', title: String(domain.sdp_url) }];
      });
    } catch { /* keep the last list */ }
    return this.sdps;
  }

  set(body: GatewayPost): void {
    if (!this.state) return;
    void fetch(`${tapBase()}/api/gateways`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (response) => {
        const value = await response.json().catch(() => null);
        if (response.ok && value) { this.state = value; this.error = ''; } else this.error = (value && (value.error || value.detail)) || `refused (${response.status})`;
        this.emit();
      })
      .catch(() => { this.error = 'the Tap does not answer'; this.emit(); });
  }
}

/** The one client of the bucket. */
export const gateways = new GatewayClient();
