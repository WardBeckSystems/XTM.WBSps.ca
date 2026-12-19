/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PTZ bucket's view of the Tap: GET /api/ptz while the bucket shows, and the POSTs its keys and knobs send.
 *
 * Why a separate file: the five modules share one poll and one picture of the cameras; index.ts draws, this reads and
 * sends. The Tap side is Ward-Beck-Audio-Tap apps/x-ptz (crate wbs-ptz).
 *
 * The camera names are the user's yellow labels: STATEBASE key `xtm.ptz.names` (the `.names` keys are shared through
 * the TAP, src/state/statebase.ts), and the same name is sent to the TAP so that the POOL MANAGER lists it.
 */

import { tapBase } from '../../../src/core/tap-base';

/** One camera, as GET /api/ptz gives it (apps/x-ptz/src/api.rs camera_json). */
export interface PtzCam {
  n: number;
  id: string;
  name: string;
  protocol: 'visca' | 'pelco-d';
  address: string;
  flow_id: string | null;
  freed_id: number | null;
  place: { x: number; y: number; z: number; heading: number };
  online: boolean;
  error: string;
  pan: number | null;
  tilt: number | null;
  zoom: number | null;
  focus: number | null;
  iris: number | null;
  autofocus: boolean | null;
  autoiris: boolean | null;
  /** null: not known yet; false: the head has no pedestal / track */
  axes: boolean | null;
  ped_mm: number | null;
  dolly_mm: number | null;
  ped: number;
  dolly: number;
  rate: number;
  pgm: boolean;
  pvw: boolean;
  presets: boolean[];
  going_to: number | null;
  flying: boolean;
  moving: boolean;
}

/** GET /api/ptz. */
export interface PtzStatus {
  selected: number;
  fly_s: number;
  path: { camera: number; at: number | null } | null;
  path_on: boolean;
  freed_port: number | null;
  event: string | null;
  cameras: Record<string, PtzCam>;
}

/** The STATEBASE key of the yellow labels: { "<n>": "NAME" }. */
const NAMES_KEY = 'xtm.ptz.names';
/** The poll period while the bucket shows (ms). Why: the knobs follow the head's 200 ms read-back. */
export const POLL_MS = 250;

/** The shared state of the bucket. */
class Ptz {
  /** The last reply, or null before the first. */
  s: PtzStatus | null = null;
  /** True while the TAP answers; null before the first poll. */
  online: boolean | null = null;
  /** The painters of the modules. */
  private subs = new Set<() => void>();
  /** True while a poll is out. Why: a slow TAP must not pile polls up. */
  private busy = false;

  /** Adds a painter, run after each poll and each POST reply. */
  onChange(f: () => void): void { this.subs.add(f); }
  /** Runs the painters. */
  tell(): void { this.subs.forEach((f) => f()); }

  /** The camera numbered `n`, if the TAP has it. */
  cam(n: number): PtzCam | null { return this.s?.cameras[String(n)] ?? null; }
  /** The camera the bucket drives now (CAMERA SELECT). */
  get sel(): PtzCam | null { return this.s ? this.cam(this.s.selected) : null; }
  /** Every camera, in number order. */
  get cams(): PtzCam[] { return Object.values(this.s?.cameras ?? {}).sort((a, b) => a.n - b.n); }

  /** Reads the bucket. `watch=1` keeps the heads' read-back going while a face shows (lazy off screen). */
  poll(): void {
    if (this.busy) return;
    this.busy = true;
    fetch(`${tapBase()}/api/ptz?watch=1`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: PtzStatus) => { this.s = d; this.online = true; })
      .catch(() => { this.online = false; })
      .finally(() => { this.busy = false; this.tell(); });
  }

  /** POSTs to the TAP. Gives the reply, or rejects with its error text. */
  post(path: string, body: Record<string, unknown>): Promise<any> {
    return fetch(`${tapBase()}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => { const j = await r.json().catch(() => null); return r.ok ? j : Promise.reject(j?.error ?? `HTTP ${r.status}`); });
  }

  /** POSTs to /api/ptz and takes the reply (it is the whole bucket). */
  bucket(body: Record<string, unknown>): Promise<void> {
    return this.post('/api/ptz', body).then((d: PtzStatus) => { this.s = d; this.online = true; this.tell(); });
  }

  /** POSTs a move to the selected camera; nothing without one. */
  move(body: Record<string, unknown>): Promise<unknown> {
    const c = this.sel;
    return c ? this.post(`/api/ptz/${c.n}/move`, body).catch(() => undefined) : Promise.resolve();
  }

  /** The user's yellow label of camera `n`, else the TAP's name. */
  name(n: number): string {
    try {
      const m = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}') as Record<string, string>;
      if (m[String(n)]) return m[String(n)]!;
    } catch { /* a private window, or a bad value: the TAP's name */ }
    return this.cam(n)?.name ?? '';
  }

  /** Names camera `n` ("" = back to the TAP's). Why: the yellow label's keyboard. */
  setName(n: number, name: string): void {
    let m: Record<string, string> = {};
    try { m = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}'); } catch { /* start again */ }
    if (name) m[String(n)] = name; else delete m[String(n)];
    try { localStorage.setItem(NAMES_KEY, JSON.stringify(m)); } catch { /* this window only */ }
    if (name && this.cam(n)) this.post('/api/ptz', { camera: n, name }).catch(() => undefined);
    this.tell();
  }
}

/** The one state of the PTZ bucket. */
export const ptz = new Ptz();
