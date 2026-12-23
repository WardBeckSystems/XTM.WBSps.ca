/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the TEST SIGNALS bucket: the poll of GET /api/tsig (the Tap's plugin `tsig`,
 * Ward-Beck-Audio-Tap/apps/x-tsig) and the POSTs of its keys, rings and knobs; the MXL (Media eXchange Layer) video flows for ANALYZE.
 *
 * Why a separate file: the state is one job, apart from the drawing (index.ts). The Tap reads the MXL functions each
 * second whether a page looks or not (the lamps are IS-07 tallies); the face polls it only while the bucket shows.
 * The types mirror the crate's `State` (lib.rs); they move to a generated api-types.ts with the crate's schemas
 * (docs/MODULE-CONTRACT.md "Typed API (Application Programming Interface)") when the crate moves into its module repository.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { tapBase } from '../../../src/core/tap-base';
import type { DotChoice } from '../../../src/views/xtm/lib/dot-select';

/** One MXL function as the Tap sees it. */
export interface Link { url: string; online: boolean; error: string }
/** One pattern of the TSG (Test Signal Generator) ring (SPOG (Like.audio SPOG)'s catalogue). */
export interface PatternReference { id: string; label: string; group: 'SDR' | 'HDR'; screen: [string, string]; exact: boolean }
/** GET /api/tsig. */
export interface TsigState {
  links: { player: Link; avgen: Link; avana: Link };
  tsg: { output: number; pattern: string; label: string; exact: boolean; ident: string; on_air: boolean; format: string; flow_id: string; flow_label: string };
  player: { output: number; outputs: number; format: string; audio_channels: number; clip: string; playing: boolean; loop: boolean; transport: string; 'remaining_s': number; flow_id: string; clips: { id: string; name: string; kind: string }[] };
  avgen: { generate: boolean; format: string; 'offset_ms': number; muted: boolean; flow_id: string };
  avana: { source: string; source_label: string; 'offset_ms': number | null; 'latency_ms': number | null; grade: 'pass' | 'warn' | 'fail' | 'invalid' | 'off'; pass: boolean; sentence: string; input_state: string };
  patterns: PatternReference[];
  formats: string[];
  audio_channels: string[];
  av_formats: string[];
}
/** The POST body: one module's changes. */
export type TsigPost = { tsg?: Record<string, unknown>; player?: Record<string, unknown>; avgen?: Record<string, unknown>; avana?: Record<string, unknown> };

/** The client of /api/tsig. Why: one poll serves the four modules. */
class TsigClient {
  state: TsigState | null = null;
  /** The last refusal of the Tap or a function (shown in the module's title, cleared by the next success). */
  error = '';
  /** The MXL video flows of every domain (ANALYZE's list), from /api/mxl. */
  video: DotChoice[] = [];
  private listeners = new Set<() => void>();
  private timer = new ShownTimer(1000, () => void this.poll());
  private busy = false;

  onChange(listener: () => void): void { this.listeners.add(listener); }
  /** Polls while `el` shows ("lazy off screen"). */
  watch(element: Element): void { this.timer.watch(element); }
  private emit(): void { this.listeners.forEach((listener) => listener()); }

  /** Reads GET once; no reply: the modules show NO TAP. */
  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.state = await (await fetch(`${tapBase()}/api/tsig`, { cache: 'no-store' })).json();
    } catch {
      this.state = null;
    } finally { this.busy = false; }
    this.emit();
  }

  /** Reads the MXL video flows for ANALYZE (the POOL MANAGER opens on them: values "mxl:<flow id>"). */
  async videoFlows(): Promise<DotChoice[]> {
    try {
      const graph = await (await fetch(`${tapBase()}/api/mxl`, { cache: 'no-store' })).json() as { domains?: Record<string, { label?: string; flows?: { flow_id?: string; media_type?: string; label?: string }[] }> };
      this.video = Object.entries(graph.domains ?? {}).flatMap(([name, domain]) => (domain.flows ?? [])
        .filter((flow) => flow.flow_id && /^video\//.test(flow.media_type ?? ''))
        .map((flow): DotChoice => ({ value: `mxl:${flow.flow_id}`, label: (flow.label || flow.flow_id!).toUpperCase(), group: (domain.label || name).toUpperCase(), title: flow.flow_id })));
    } catch { /* keep the last list */ }
    return this.video;
  }

  /** Sends one change; the reply is the new state. A refusal keeps the state and names the cause. */
  set(body: TsigPost): void {
    if (!this.state) return;
    void fetch(`${tapBase()}/api/tsig`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (response) => {
        const reply = await response.json().catch(() => null);
        if (response.ok && reply) { this.state = reply; this.error = ''; } else this.error = (reply && (reply.error || reply.detail)) || `refused (${response.status})`;
        this.emit();
      })
      .catch(() => { this.error = 'the Tap does not answer'; this.emit(); });
  }
}

/** The one client of the bucket. */
export const tsig = new TsigClient();
