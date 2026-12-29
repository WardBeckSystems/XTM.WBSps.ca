/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the VIDEO ROUTER bucket as the Tap gives it (Ward-Beck-Audio-Tap apps/x-vrouter: GET /api/vrouter and
 * /api/vrouter/fabric), and the one way to send a key (POST). The face (index.ts) paints from here.
 *
 * Why a file of its own: the faces draw; this file talks to the Tap, through tapBase() only.
 * The types are written by hand from the crate's lib.rs document until the crate has its types.rs (XTM (Ward-Beck XTM console)#22; see README).
 */
import { tapBase } from '../../../src/core/tap-base';

/** One destination: an MXL (Media eXchange Layer) receiver of the facility, by room. */
export interface VideoRouterDestination {
  id: string;
  label: string;
  /** the user's yellow name, or null */
  alias: string | null;
  /** the device's label (SPOG (Like.audio SPOG)'s rooms → monitors) */
  room: string;
  /** "video", "audio", "data" … ("" until read) */
  kind: string;
  /** its audio twin (FOLLOW), or null */
  twin: string | null;
  /** what it takes now, or null */
  routed: { flow_id: string; domain_id: string; label: string } | null;
}
/** One source: a video flow of an MXL domain on this machine. */
export interface VideoRouterSource { flow_id: string; domain_id: string; label: string; twin: string | null }
/** One stored salvo (null: empty). */
export interface VideoRouterSalvo { name: string; takes: number; stored_at: number }
/** GET /api/vrouter. */
export interface VideoRouterState {
  follow: boolean;
  'schedule_s': number;
  'dest': string;
  source: string;
  'dests': VideoRouterDestination[];
  sources: VideoRouterSource[];
  salvos: (VideoRouterSalvo | null)[];
  pending: { salvo: number; name: string; at: string; 'at_unix_ms': number } | null;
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
  'lag_ms': number | null;
  replications: number;
  /** "eager", "lazy" or "" (unknown) */
  mode: string;
  api: string;
}
/** GET /api/vrouter/fabric. */
export interface FabricState { agent: string; ok: boolean; error: string | null; rows: FabricRow[] }

/**
 * The STATEBASE key of the monitors' yellow names: { "<receiver id>": "NAME" } (XTM#196). The `.names` rule of
 * SUB MODULE - Statebase.WBSps.ca/web/statebase.ts shares it with every window and machine, and the whole-console .WBS carries it
 * (scribble). The Tap keeps a copy too (`alias`, vrouter.json) for its own salvo names and the API (Application Programming Interface); STATEBASE wins here.
 */
export const NAMES_KEY = 'xtm.vrouter.names';

/** Gives the yellow names kept in STATEBASE ({} in a private window or with a bad value). */
export function names(): Record<string, string> {
  try {
    const map = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}');
    return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
  } catch { return {}; }
}

/** Gives the yellow name of receiver `d`: STATEBASE's, else the Tap's alias, else ''. */
export const nameOf = (destination: VideoRouterDestination): string => names()[destination.id] || destination.alias || '';

/** The shared state: the last answers, and whether the Tap answered. */
export const videoRouter = {
  s: null as VideoRouterState | null,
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
      const response = await fetch(`${tapBase()}/api/vrouter`, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      videoRouter.s = await response.json();
      videoRouter.tap = true;
    } catch {
      videoRouter.tap = false;
    }
    videoRouter.onChange();
  },

  /** Reads GET /api/vrouter/fabric. */
  async pollFabric(): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/vrouter/fabric`, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      videoRouter.f = await response.json();
    } catch {
      videoRouter.f = null;
    }
    videoRouter.onChange();
  },

  /**
   * Names monitor `id` ("" = no name): into STATEBASE (the want goes to every window), then to the Tap's alias. The
   * name is what the Tap keeps: 8 characters, upper case.
   */
  async setName(id: string, name: string): Promise<void> {
    const value = name.trim().toUpperCase().slice(0, 8);
    const map = names();
    if (value) map[id] = value; else delete map[id];
    try { localStorage.setItem(NAMES_KEY, JSON.stringify(map)); } catch { /* this window only */ }
    await videoRouter.send({ alias: { id, name: value } });
  },

  /** POSTs a key to /api/vrouter (or /fabric). Keeps the answer; a refusal goes to `error` (a dot alarm). */
  async send(body: Record<string, unknown>, fabric = false): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/vrouter${fabric ? '/fabric' : ''}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => null);
      if (!response.ok) { videoRouter.error = String(reply?.error ?? `HTTP ${response.status}`); videoRouter.onChange(); return; }
      videoRouter.error = '';
      if (fabric) videoRouter.f = reply; else videoRouter.s = reply;
    } catch {
      videoRouter.tap = false;
    }
    videoRouter.onChange();
  },
};
