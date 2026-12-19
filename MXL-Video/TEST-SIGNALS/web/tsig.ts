/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the TEST SIGNALS bucket: the poll of GET /api/tsig (the Tap's plugin `tsig`,
 * Ward-Beck-Audio-Tap/apps/x-tsig) and the POSTs of its keys, rings and knobs; the MXL video flows for ANALYZE.
 *
 * Why a separate file: the state is one job, apart from the drawing (index.ts). The Tap reads the MXL functions each
 * second whether a page looks or not (the lamps are IS-07 tallies); the face polls it only while the bucket shows.
 * The types mirror the crate's `State` (lib.rs); they move to a generated api-types.ts with the crate's schemas
 * (docs/MODULE-CONTRACT.md "Typed API") when the crate moves into its module repo.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { tapBase } from '../../../src/core/tap-base';
import type { DotChoice } from '../../../src/views/xtm/lib/dot-select';

/** One MXL function as the Tap sees it. */
export interface Link { url: string; online: boolean; error: string }
/** One pattern of the TSG ring (SPOG's catalogue). */
export interface PatternRef { id: string; label: string; group: 'SDR' | 'HDR'; screen: [string, string]; exact: boolean }
/** GET /api/tsig. */
export interface TsigState {
  links: { player: Link; avgen: Link; avana: Link };
  tsg: { output: number; pattern: string; label: string; exact: boolean; ident: string; on_air: boolean; format: string; flow_id: string; flow_label: string };
  player: { output: number; outputs: number; format: string; audio_channels: number; clip: string; playing: boolean; loop: boolean; transport: string; remaining_s: number; flow_id: string; clips: { id: string; name: string; kind: string }[] };
  avgen: { generate: boolean; format: string; offset_ms: number; muted: boolean; flow_id: string };
  avana: { source: string; source_label: string; offset_ms: number | null; latency_ms: number | null; grade: 'pass' | 'warn' | 'fail' | 'invalid' | 'off'; pass: boolean; sentence: string; input_state: string };
  patterns: PatternRef[];
  formats: string[];
  audio_channels: string[];
  av_formats: string[];
}
/** The POST body: one module's changes. */
export type TsigPost = { tsg?: Record<string, unknown>; player?: Record<string, unknown>; avgen?: Record<string, unknown>; avana?: Record<string, unknown> };

/** The client of /api/tsig. Why: one poll serves the four modules. */
class TsigClient {
  s: TsigState | null = null;
  /** The last refusal of the Tap or a function (shown in the module's title, cleared by the next success). */
  error = '';
  /** The MXL video flows of every domain (ANALYZE's list), from /api/mxl. */
  video: DotChoice[] = [];
  private listeners = new Set<() => void>();
  private timer = new ShownTimer(1000, () => void this.poll());
  private busy = false;

  onChange(cb: () => void): void { this.listeners.add(cb); }
  /** Polls while `el` shows ("lazy off screen"). */
  watch(el: Element): void { this.timer.watch(el); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }

  /** Reads GET once; no reply: the modules show NO TAP. */
  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.s = await (await fetch(`${tapBase()}/api/tsig`, { cache: 'no-store' })).json();
    } catch {
      this.s = null;
    } finally { this.busy = false; }
    this.emit();
  }

  /** Reads the MXL video flows for ANALYZE (the POOL MANAGER opens on them: values "mxl:<flow id>"). */
  async videoFlows(): Promise<DotChoice[]> {
    try {
      const mx = await (await fetch(`${tapBase()}/api/mxl`, { cache: 'no-store' })).json() as { domains?: Record<string, { label?: string; flows?: { flow_id?: string; media_type?: string; label?: string }[] }> };
      this.video = Object.entries(mx.domains ?? {}).flatMap(([name, d]) => (d.flows ?? [])
        .filter((f) => f.flow_id && /^video\//.test(f.media_type ?? ''))
        .map((f): DotChoice => ({ value: `mxl:${f.flow_id}`, label: (f.label || f.flow_id!).toUpperCase(), group: (d.label || name).toUpperCase(), title: f.flow_id })));
    } catch { /* keep the last list */ }
    return this.video;
  }

  /** Sends one change; the reply is the new state. A refusal keeps the state and names the cause. */
  set(body: TsigPost): void {
    if (!this.s) return;
    void fetch(`${tapBase()}/api/tsig`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => {
        const v = await r.json().catch(() => null);
        if (r.ok && v) { this.s = v; this.error = ''; } else this.error = (v && (v.error || v.detail)) || `refused (${r.status})`;
        this.emit();
      })
      .catch(() => { this.error = 'the Tap does not answer'; this.emit(); });
  }
}

/** The one client of the bucket. */
export const tsig = new TsigClient();
