/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the VIDEO ROUTER bucket as the Tap gives it (Ward-Beck-Audio-Tap apps/x-vrouter: GET /api/vrouter and
 * /api/vrouter/fabric), and the one way to send a key (POST). The face (index.ts) paints from here.
 *
 * Why a file of its own: the faces draw; this file talks to the Tap, through tapBase() only.
 * The types are written by hand from the crate's lib.rs doc until the crate has its types.rs (XTM#22; see README).
 */
import { tapBase } from '../../../src/core/tap-base';

/** One destination: an MXL receiver of the facility, by room. */
export interface VrDest {
  id: string;
  label: string;
  /** the user's yellow name, or null */
  alias: string | null;
  /** the device's label (SPOG's rooms → monitors) */
  room: string;
  /** "video", "audio", "data" … ("" until read) */
  kind: string;
  /** its audio twin (FOLLOW), or null */
  twin: string | null;
  /** what it takes now, or null */
  routed: { flow_id: string; domain_id: string; label: string } | null;
}
/** One source: a video flow of an MXL domain on this machine. */
export interface VrSource { flow_id: string; domain_id: string; label: string; twin: string | null }
/** One stored salvo (null: empty). */
export interface VrSalvo { name: string; takes: number; stored_at: number }
/** GET /api/vrouter. */
export interface VrState {
  follow: boolean;
  schedule_s: number;
  dest: string;
  source: string;
  dests: VrDest[];
  sources: VrSource[];
  salvos: (VrSalvo | null)[];
  pending: { salvo: number; name: string; at: string; at_unix_ms: number } | null;
  last: Record<string, unknown> | null;
  reading: boolean;
  result?: unknown;
}
/** One row of the FABRIC MIRRORS: this host first, then each peer. */
export interface FabricRow {
  host_id: string;
  me: boolean;
  up: boolean;
  link_up: boolean;
  link_error: string;
  lag_ms: number | null;
  replications: number;
  /** "eager", "lazy" or "" (unknown) */
  mode: string;
  api: string;
}
/** GET /api/vrouter/fabric. */
export interface FabricState { agent: string; ok: boolean; error: string | null; rows: FabricRow[] }

/**
 * The STATEBASE key of the monitors' yellow names: { "<receiver id>": "NAME" } (XTM#196). The `.names` rule of
 * Statebase.WBSps.ca/web/statebase.ts shares it with every window and machine, and the whole-console .WBS carries it
 * (scribble). The Tap keeps a copy too (`alias`, vrouter.json) for its own salvo names and the API; STATEBASE wins here.
 */
export const NAMES_KEY = 'xtm.vrouter.names';

/** Gives the yellow names kept in STATEBASE ({} in a private window or with a bad value). */
export function names(): Record<string, string> {
  try {
    const m = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}');
    return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
  } catch { return {}; }
}

/** Gives the yellow name of receiver `d`: STATEBASE's, else the Tap's alias, else ''. */
export const nameOf = (d: VrDest): string => names()[d.id] || d.alias || '';

/** The shared state: the last answers, and whether the Tap answered. */
export const vr = {
  s: null as VrState | null,
  f: null as FabricState | null,
  /** null: not asked yet; false: no Tap */
  tap: null as boolean | null,
  /** the last refusal of the Tap ("" none) */
  error: '',
  /** called after each change */
  onChange: (() => {}) as () => void,

  /** Reads GET /api/vrouter. */
  async poll(): Promise<void> {
    try {
      const r = await fetch(`${tapBase()}/api/vrouter`, { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      vr.s = await r.json();
      vr.tap = true;
    } catch {
      vr.tap = false;
    }
    vr.onChange();
  },

  /** Reads GET /api/vrouter/fabric. */
  async pollFabric(): Promise<void> {
    try {
      const r = await fetch(`${tapBase()}/api/vrouter/fabric`, { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      vr.f = await r.json();
    } catch {
      vr.f = null;
    }
    vr.onChange();
  },

  /**
   * Names monitor `id` ("" = no name): into STATEBASE (the want goes to every window), then to the Tap's alias. The
   * name is what the Tap keeps: 8 characters, upper case.
   */
  async setName(id: string, name: string): Promise<void> {
    const v = name.trim().toUpperCase().slice(0, 8);
    const m = names();
    if (v) m[id] = v; else delete m[id];
    try { localStorage.setItem(NAMES_KEY, JSON.stringify(m)); } catch { /* this window only */ }
    await vr.send({ alias: { id, name: v } });
  },

  /** POSTs a key to /api/vrouter (or /fabric). Keeps the answer; a refusal goes to `error` (a dot alarm). */
  async send(body: Record<string, unknown>, fabric = false): Promise<void> {
    try {
      const r = await fetch(`${tapBase()}/api/vrouter${fabric ? '/fabric' : ''}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (!r.ok) { vr.error = String(j?.error ?? `HTTP ${r.status}`); vr.onChange(); return; }
      vr.error = '';
      if (fabric) vr.f = j; else vr.s = j;
    } catch {
      vr.tap = false;
    }
    vr.onChange();
  },
};
