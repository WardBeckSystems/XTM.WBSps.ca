/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the M448 face: the poll of GET /api/transport-stream and the POSTs of its keys.
 *
 * Why a separate file: index.ts draws; this file talks to the Ward-Beck Audio Tap (apps/transport-stream-receiver).
 * The receiver runs in the Tap whether a page looks or not; the face polls only while it shows.
 */
import { ShownTimer } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';

/** One decoded stream. */
export interface StreamReply {
  packet_identifier: number; coding: string; language: string | null; channels: number; flow: string; error: string;
  peak_decibels: number; true_peak_decibels: number; momentary: number; short_term: number; integrated: number;
}
/** One programme of the tables. */
export interface ProgramReply { number: number; streams: { packet_identifier: number; coding: string | null; language: string | null }[] }
/** One splice cue of SCTE (Society of Cable Telecommunications Engineers) 35 that came in. */
export interface CueReply { summary: string; error: string; splice_time_text: string | null; seconds_to_splice: number | null; time_of_day: string }
/** The settings, as POST takes them. */
export interface SettingsReply {
  enabled: boolean; address: string; second_address: string; real_time_protocol: boolean; forward_error_correction: boolean;
  interface: string; buffer_milliseconds: number; offset_milliseconds: number; program: number; packet_identifiers: number[] | null; video_output: string;
}
/** GET /api/transport-stream. */
export interface TransportStreamReply {
  online: boolean; locked: boolean; error: string; settings: SettingsReply; programs: ProgramReply[]; streams: StreamReply[];
  counters: Record<string, number>; protection: Record<string, number>;
  /** absent: a Tap from before the cues */
  cues?: { cues: number; damaged: number; heartbeats: number; last: string; recent: CueReply[] };
}

/** The state with no Tap. Why: the face draws before the Tap answers. */
const fresh = (): TransportStreamReply => ({
  online: false, locked: false, error: '', programs: [], streams: [], counters: {}, protection: {},
  settings: { enabled: false, address: '', second_address: '', real_time_protocol: true, forward_error_correction: false, interface: '', buffer_milliseconds: 500, offset_milliseconds: 500, program: 0, packet_identifiers: null, video_output: '' },
});

/** The client of /api/transport-stream. */
class TransportStreamClient {
  reply: TransportStreamReply = fresh();
  online = false;
  /** the last refusal of the Tap ("" none) */
  refused = '';
  private listeners = new Set<() => void>();
  private timer = new ShownTimer(200, () => void this.poll());
  private busy = false;

  onChange(listener: () => void): void { this.listeners.add(listener); }
  watch(element: Element): void { this.timer.watch(element); }
  private changed(): void { this.listeners.forEach((listener) => listener()); }

  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const response = await fetch(`${tapBase()}/api/transport-stream`, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      this.reply = await response.json();
      this.online = true;
    } catch {
      this.online = false;
      this.reply = fresh();
    }
    this.busy = false;
    this.changed();
  }

  /** POSTs one body; a refusal is kept for the screen. */
  async set(body: Record<string, unknown>): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/transport-stream`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => null);
      this.refused = response.ok ? '' : String(reply?.error ?? `HTTP ${response.status}`);
      if (response.ok) this.reply = reply;
    } catch {
      this.online = false;
    }
    this.changed();
  }
}

export const transportStream = new TransportStreamClient();
