/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the Tap's VISION MIXER (Ward-Beck-Audio-Tap apps/x-vmix): GET / POST /api/vmix.
 *
 * Why a separate file: the face (index.ts) draws; this file talks to the Tap and holds the last answer. The Tap does
 * the work: it drives the FlowXer vision mixer over FlowXer's HTTP (HyperText Transfer Protocol) API (Application Programming Interface) and keeps the IS-07 tallies of `PGM` / `PVW`.
 */

import { tapBase } from '../../../src/core/tap-base';

/** One source on the buses (1 … 24 live, 25-26 STILL, 27-28 CLIP). */
export interface VisionMixerSource { 'n': number; id: string; name: string; sender: string; program: boolean; preview: boolean }
/** One keyer of the M/E, or a DSK (Downstream Keyer). */
export interface VisionMixerKeyer { 'n': number; on: boolean; tie: boolean; mode: 'linear' | 'luma' | 'pip'; fill: number; clip: number; gain: number; rate: number }
/** One GPI (General Purpose Interface) input of the AUDIO FOLLOW (apps/x-vmix/src/follow.rs `json`). */
export interface VisionMixerAudioFollow {
  'n': number; on: boolean; source: string; label: string; 'threshold_db': number; 'attack_ms': number; 'release_ms': number;
  'hold_off_s': number; camera_a: number; 'camera_b': number; preset: number; 'level_db': number | null;
}
/** The AUDIO FOLLOW (X737): the GPIs of the announcers and the cameras they cut to. */
export interface VisionMixerFollow {
  auto_follow: boolean; set: 'A' | 'B'; take: 'cut' | 'auto'; wide: number; 'wide_after_s': number; followed: number;
  detectors: [string, string][]; gpis: VisionMixerAudioFollow[];
}
/** The GET /api/vmix reply (apps/x-vmix/src/lib.rs `reply`). */
export interface VisionMixerState {
  online: boolean; error: string; enabled: boolean; base: string; token_set: boolean; panel: string; fps: number;
  sources: VisionMixerSource[]; 'pgm': number; 'pvw': number;
  trans: { kind: 'mix' | 'wipe' | 'sting'; rate: number; pattern: number; reverse: boolean; flip_flop: boolean; bkgd: boolean; lever: number; from_top: boolean; progress: number };
  keyers: VisionMixerKeyer[]; dsks: VisionMixerKeyer[];
  auxes: { 'n': number; name: string; receiver: string; source: number; routed: boolean }[];
  store: boolean; last_preset: number; presets: { 'n': number; stored: boolean }[];
  scene: number; scenes: number;
  macros: { 'n': number; steps: number }[]; recording: number; playing: number;
  player: number; players: { 'n': number; source: number; name: string; playing: boolean; looped: boolean }[];
  patterns: [number, string][];
  /** absent from a Tap older than the AUDIO FOLLOW */
  follow?: VisionMixerFollow;
}

/** The Tap's address (the page's own origin when a Tap served it). */
const TAP = tapBase();

/** The state and the Tap's presence, shared by the face. */
export const visionMixer = {
  s: null as VisionMixerState | null,
  /** null: not asked yet; false: no Tap */
  tap: null as boolean | null,
  listeners: [] as (() => void)[],
  /** Calls `fn` after each new answer. */
  onChange(listener: () => void): void { this.listeners.push(listener); },
  /** Keeps an answer and tells the face. */
  take(state: VisionMixerState | null, tap: boolean): void { this.s = state; this.tap = tap; this.listeners.forEach((listener) => listener()); },
  /** Reads GET /api/vmix. Why: the face polls it while it shows. */
  poll(): void {
    fetch(`${TAP}/api/vmix`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((state: VisionMixerState) => this.take(state, true))
      .catch(() => this.take(null, false));
  },
  /** POSTs one body of keys; the reply is the new state. Gives the error text, or '' on success. */
  async set(body: Record<string, unknown>): Promise<string> {
    try {
      const response = await fetch(`${TAP}/api/vmix`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => null);
      if (!response.ok) return String(reply?.error ?? `HTTP ${response.status}`);
      this.take(reply as VisionMixerState, true);
      return '';
    } catch (failure) {
      this.take(null, false);
      return String(failure);
    }
  },
};
