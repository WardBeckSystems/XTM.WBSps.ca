/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The view of the Tap of the PTZ (Pan-Tilt-Zoom) bucket: GET /api/ptz while the bucket shows, and the POSTs its keys and knobs send.
 *
 * Why a separate file: the five modules share one poll and one picture of the cameras; index.ts draws, this reads and
 * sends. The Tap side is Ward-Beck-Audio-Tap apps/x-ptz (crate wbs-ptz).
 *
 * The camera names are the user's yellow labels: STATEBASE key `xtm.ptz.names` (the `.names` keys are shared through
 * the TAP, src/state/statebase.ts), and the same name is sent to the TAP so that the POOL MANAGER lists it.
 */

import { tapBase } from '../../../src/core/tap-base';

/** One camera, as GET /api/ptz gives it (apps/x-ptz/src/api.rs camera_json). */
export interface PtzCamera {
  'n': number;
  id: string;
  name: string;
  /** the head's model (apps/x-ptz/src/profile.rs) */
  model: string;
  protocol: 'visca' | 'pelco-d';
  address: string;
  flow_id: string | null;
  freed_id: number | null;
  place: { 'x': number; 'y': number; 'z': number; heading: number };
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
  'ped_mm': number | null;
  'dolly_mm': number | null;
  'ped': number;
  dolly: number;
  rate: number;
  'pgm': boolean;
  'pvw': boolean;
  presets: boolean[];
  going_to: number | null;
  flying: boolean;
  moving: boolean;
}

/** GET /api/ptz. */
export interface PtzStatus {
  selected: number;
  'fly_s': number;
  path: { camera: number; at: number | null } | null;
  path_on: boolean;
  freed_port: number | null;
  event: string | null;
  cameras: Record<string, PtzCamera>;
  /** the DMX (Digital Multiplex lighting control) output of the bucket; a Tap before it gives none */
  dmx?: { enabled: boolean; universe: number; address: number; destination: string };
  /** the camera models the Tap knows */
  models?: string[];
}

/** The STATEBASE key of the yellow labels: { "<n>": "NAME" }. */
const NAMES_KEY = 'xtm.ptz.names';
/** The poll period while the bucket shows (milliseconds). Why: the knobs follow the head's 200 millisecond read-back. */
export const POLL_MILLISECONDS = 250;

/** The shared state of the bucket. */
class Ptz {
  /** The last reply, or null before the first. */
  status: PtzStatus | null = null;
  /** True while the TAP answers; null before the first poll. */
  online: boolean | null = null;
  /** The painters of the modules. */
  private painters = new Set<() => void>();
  /** True while a poll is out. Why: a slow TAP must not pile polls up. */
  private busy = false;

  /** Adds a painter, run after each poll and each POST reply. */
  onChange(painter: () => void): void { this.painters.add(painter); }
  /** Runs the painters. */
  tell(): void { this.painters.forEach((painter) => painter()); }

  /** The camera numbered `n`, if the TAP has it. */
  cam(cameraNumber: number): PtzCamera | null { return this.status?.cameras[String(cameraNumber)] ?? null; }
  /** The camera the bucket drives now (CAMERA SELECT). */
  get selectedCamera(): PtzCamera | null { return this.status ? this.cam(this.status.selected) : null; }
  /** Every camera, in number order. */
  get cameras(): PtzCamera[] { return Object.values(this.status?.cameras ?? {}).sort((first, second) => first.n - second.n); }

  /** Reads the bucket. `watch=1` keeps the heads' read-back going while a face shows (lazy off screen). */
  poll(): void {
    if (this.busy) return;
    this.busy = true;
    fetch(`${tapBase()}/api/ptz?watch=1`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((status: PtzStatus) => { this.status = status; this.online = true; })
      .catch(() => { this.online = false; })
      .finally(() => { this.busy = false; this.tell(); });
  }

  /** POSTs to the TAP. Gives the reply, or rejects with its error text. */
  post(path: string, body: Record<string, unknown>): Promise<any> {
    return fetch(`${tapBase()}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (response) => { const reply = await response.json().catch(() => null); return response.ok ? reply : Promise.reject(reply?.error ?? `HTTP ${response.status}`); });
  }

  /** POSTs to /api/ptz and takes the reply (it is the whole bucket). */
  bucket(body: Record<string, unknown>): Promise<void> {
    return this.post('/api/ptz', body).then((status: PtzStatus) => { this.status = status; this.online = true; this.tell(); });
  }

  /** POSTs a move to the selected camera; nothing without one. */
  move(body: Record<string, unknown>): Promise<unknown> {
    const camera = this.selectedCamera;
    return camera ? this.post(`/api/ptz/${camera.n}/move`, body).catch(() => undefined) : Promise.resolve();
  }

  /** The user's yellow label of camera `n`, else the TAP's name. */
  name(cameraNumber: number): string {
    try {
      const labels = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}') as Record<string, string>;
      if (labels[String(cameraNumber)]) return labels[String(cameraNumber)]!;
    } catch { /* a private window, or a bad value: the TAP's name */ }
    return this.cam(cameraNumber)?.name ?? '';
  }

  /** Names camera `n` ("" = back to the TAP's). Why: the yellow label's keyboard. */
  setName(cameraNumber: number, name: string): void {
    let labels: Record<string, string> = {};
    try { labels = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}'); } catch { /* start again */ }
    if (name) labels[String(cameraNumber)] = name; else delete labels[String(cameraNumber)];
    try { localStorage.setItem(NAMES_KEY, JSON.stringify(labels)); } catch { /* this window only */ }
    if (name && this.cam(cameraNumber)) this.post('/api/ptz', { camera: cameraNumber, name }).catch(() => undefined);
    this.tell();
  }
}

/** The one state of the PTZ bucket. */
export const ptz = new Ptz();
