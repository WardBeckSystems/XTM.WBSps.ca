/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the Tap's VISION MIXER (Ward-Beck-Audio-Tap apps/x-vmix): GET / POST /api/vmix.
 *
 * Why a separate file: the face (index.ts) draws; this file talks to the Tap and holds the last answer. The Tap does
 * the work: it drives the FlowXer vision mixer over FlowXer's HTTP (HyperText Transfer Protocol) API (Application Programming Interface) and keeps the IS-07 tallies of `PGM` / `PVW`.
 */

import { tapBase } from '../../../src/core/tap-base';

/** One source on the buses (1 … 24 live, 25-26 STILL, 27-28 CLIP, 29 … 64 live, 65-67 the programme of M/E 2-4). */
export interface VisionMixerSource { 'n': number; id: string; name: string; sender: string; program: boolean; preview: boolean }
/** One keyer of the M/E, or a DSK (Downstream Keyer). `box` and `fly`: absent from a Tap with one M/E. */
export interface VisionMixerKeyer {
  'n': number; on: boolean; tie: boolean; mode: 'linear' | 'luma' | 'pip'; fill: number; clip: number; gain: number; rate: number;
  box?: { on: boolean; 'x': number; 'y': number; size: number }; fly?: boolean;
}
/** One row of the VIDEO FOLLOW table (apps/x-vmix/src/video_follow.rs). */
export interface VisionMixerFollowRule {
  source: number; channel: number; 'on_db': number; 'off_db': number; 'attack_ms': number; 'release_ms': number; 'delay_ms': number;
  'over_run_ms': number; lock_out: boolean;
}
/** The VIDEO FOLLOW (X744): the programme M/Es, the followed keys of each, and the table. */
export interface VisionMixerVideoFollow { enabled: boolean; mix_effects: boolean[]; keys: boolean[][]; dsks: boolean[][]; sources: VisionMixerFollowRule[] }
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
/** One chroma key of the outside keyer (apps/x-vmix/src/chroma.rs `Keyer`). */
export interface VisionMixerChromaKeyer {
  'n': number; configured: boolean; on: boolean; confirmed: boolean; channel: number; layer: number; show_mask: boolean;
  hue: number; range: number; saturation: number; brightness: number; softness: number; spill: number; spill_saturation: number;
  matte_left: number; matte_top: number; matte_right: number; matte_bottom: number;
}
/** The CHROMA KEYER (X743): the link to the CasparCG server and its four keys. */
export interface VisionMixerChroma {
  enabled: boolean; online: boolean; error: string; address: string; 'latency_milliseconds': number; 'alignment_milliseconds': number;
  keyers: VisionMixerChromaKeyer[];
}
/** The GET /api/vmix reply (apps/x-vmix/src/lib.rs `reply`). */
export interface VisionMixerState {
  online: boolean; error: string; enabled: boolean; base: string; token_set: boolean; panel: string; fps: number;
  sources: VisionMixerSource[]; 'pgm': number; 'pvw': number;
  /** the M/E the panel is on (1 … 4) and the buses of each; absent from a Tap with one M/E, as is `video_follow` */
  me?: number; mix_effects?: { 'n': number; 'pgm': number; 'pvw': number; on_air: boolean }[];
  video_follow?: VisionMixerVideoFollow;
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
  /** absent from a Tap older than the CHROMA KEYER */
  chroma?: VisionMixerChroma;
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
