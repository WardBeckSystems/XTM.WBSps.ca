/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the M449 face: the poll of GET /api/transport-stream-output and the POSTs of its keys.
 *
 * Why a separate file: output.ts draws; this file talks to the Ward-Beck Audio Tap (apps/transport-stream-sender).
 */
import { ShownTimer } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';

/** One stream as it is set. */
export interface OutputStreamSetting { flow: string; first_channel: number; channels: number; coding: string; kilobits: number; language: string; gain_decibels: number }
/** One stream as it runs. */
export interface OutputStreamReply { packet_identifier: number; present: boolean; error: string; true_peak_decibels: number; peak_decibels: number; short_term: number }
/** GET /api/transport-stream-output. */
export interface OutputReply {
  on_air: boolean; error: string; sdp: string; bits_per_second: number; streams: OutputStreamReply[];
  flows: { id: string; label: string; channels: number }[]; counters: Record<string, number>; video?: { datagrams: number };
  settings: {
    enabled: boolean; address: string; real_time_protocol: boolean; forward_error_correction: boolean; program_number: number;
    delay_milliseconds: number; bits_per_second: number; video_input: string; streams: OutputStreamSetting[];
  };
}

/** The state with no Tap. Why: the face draws before the Tap answers. */
const fresh = (): OutputReply => ({
  on_air: false, error: '', sdp: '', bits_per_second: 0, streams: [], flows: [], counters: {},
  settings: { enabled: false, address: '', real_time_protocol: true, forward_error_correction: false, program_number: 1, delay_milliseconds: 500, bits_per_second: 0, video_input: '', streams: [] },
});

/** The client of /api/transport-stream-output. */
class OutputClient {
  reply: OutputReply = fresh();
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
      const response = await fetch(`${tapBase()}/api/transport-stream-output`, { cache: 'no-store' });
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
      const response = await fetch(`${tapBase()}/api/transport-stream-output`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json().catch(() => null);
      this.refused = response.ok ? '' : String(reply?.error ?? `HTTP ${response.status}`);
      if (response.ok) this.reply = reply;
    } catch {
      this.online = false;
    }
    this.changed();
  }
}

export const transportStreamOutput = new OutputClient();
