/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the MULTIVIEWER bucket as the Tap gives it (Ward-Beck-Audio-Tap apps/x-mv: GET /api/mv), the video
 * flows offered to a tile (GET /api/mxl: media_type video/* only), and the one way to send a key (POST /api/mv).
 *
 * Why a file of its own: the face draws; this file talks to the Tap, through tapBase() only.
 * The types are written by hand from the crate's lib.rs document until the crate has its types.rs (XTM (Ward-Beck XTM console)#22; see README).
 */
import { tapBase } from '../../../src/core/tap-base';

/** One tile: input n of the multiviewer. */
export interface MultiviewerTile {
  input: number;
  /** what its caption shows now (manual text, TSL (Television Systems Limited tally protocol) text or the IS-04 label) */
  umd: string;
  umd_text: string;
  /** "is04", "manual" or "tsl" */
  umd_source: string;
  bars: boolean;
  /** the input is on the layout of the head picked */
  shown: boolean;
  /** its video leg: state running / waiting / no_signal / not_routed … */
  video: { state: string; label: string; flow_id: string | null; domain_id: string | null } | null;
  /** TSL: 0 off, 1 red, 2 green, 3 amber */
  tally: number | null;
  'tsl_lh': number | null;
  tsl_rh: number | null;
  tsl_text: string | null;
  /** the first alarm on, in words ("FREEZE"), or null */
  alarm: string | null;
}
/** GET /api/mv. */
export interface MultiviewerState {
  url: string;
  nmos: string;
  ok: boolean;
  error: string | null;
  label: string | null;
  'max_inputs': number;
  outputs: number;
  head: number;
  tile: number;
  layouts: string[];
  layout: string;
  memories: boolean[];
  tiles: MultiviewerTile[];
  tsl: { enable: boolean; udp_port: number | null; tcp_port: number | null };
  restart: boolean;
  reading: boolean;
  result?: unknown;
}
/** One video flow offered to a tile. */
export interface MultiviewerFlow { flow_id: string; domain_id: string; label: string }

/** The shared state: the last answers, and whether the Tap answered. */
export const multiviewer = {
  s: null as MultiviewerState | null,
  flows: [] as MultiviewerFlow[],
  /** null: not asked yet; false: no Tap */
  tap: null as boolean | null,
  /** the last refusal ("" none) */
  error: '',
  /** called after each change */
  onChange: (() => {}) as () => void,

  /** Reads GET /api/mv. */
  async poll(): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/mv`, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      multiviewer.s = await response.json();
      multiviewer.tap = true;
    } catch {
      multiviewer.tap = false;
    }
    multiviewer.onChange();
  },

  /** Reads the video flows of every MXL (Media eXchange Layer) domain (GET /api/mxl). Why: a tile's source keys and the POOL MANAGER. */
  async pollFlows(): Promise<void> {
    try {
      const graph = await (await fetch(`${tapBase()}/api/mxl`, { cache: 'no-store' })).json();
      const out: MultiviewerFlow[] = [];
      for (const domain of Object.values((graph?.domains ?? {}) as Record<string, { id?: string; flows?: { flow_id?: string; domain_id?: string; label?: string; media_type?: string }[] }>))
        for (const flow of domain.flows ?? []) if (flow.flow_id && /^video\//.test(flow.media_type ?? '')) out.push({ flow_id: flow.flow_id, domain_id: flow.domain_id || domain.id || '', label: flow.label || flow.flow_id });
      out.sort((first, second) => first.label.localeCompare(second.label));
      multiviewer.flows = out;
    } catch { /* the Tap is away: poll says so */ }
    multiviewer.onChange();
  },

  /** POSTs a key to /api/mv. Keeps the answer; a refusal goes to `error` (a dot alarm). */
  async send(body: Record<string, unknown>): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/mv`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => null);
      if (!response.ok) { multiviewer.error = String(reply?.error ?? `HTTP ${response.status}`); multiviewer.onChange(); return; }
      multiviewer.error = '';
      multiviewer.s = reply;
    } catch {
      multiviewer.tap = false;
    }
    multiviewer.onChange();
  },
};
