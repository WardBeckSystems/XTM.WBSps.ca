/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the M447 faces: the poll of GET /api/telephone and the POSTs of its keys.
 *
 * Why a separate file: index.ts draws; this file talks to the Ward-Beck Audio Tap (apps/telephone). The lines run in
 * the Tap whether a page looks or not; the face polls only while it shows.
 */
import { ShownTimer } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';

/** The lines of the module. */
export const LINES = 4;

export interface LineReply {
  label: string; exchange: string; user: string; password_set: boolean; answer_by_itself: boolean;
  send: string[]; left_out: string[]; receive_flow: string;
  registration: string; call: string; caller: string; on_air: boolean; held: boolean; error: string; last_end: string;
  caller_decibels: number; send_decibels: number;
  /** the codec of the connected call, the callers who ring behind it, and the preset keys that hold something
   * (all missing from an Audio Tap of before them) */
  codec?: string | null; waiting?: string[]; presets?: string[];
  /** the line is encrypted (signalling and audio), and the Tap has a file of certificate authorities of its own to trust
   * (both missing from an Audio Tap of before the secure lines) */
  secure?: boolean; trusted_certificates?: boolean;
}
export interface InsertReply { module: string; on: boolean }
/** GET /api/telephone. */
export interface TelephoneReply {
  lines: LineReply[];
  chains: { chains?: Record<string, InsertReply[]> };
  flows: { id: string; label: string }[];
}

const line = (): LineReply => ({
  label: '', exchange: '', user: '', password_set: false, answer_by_itself: false, send: [], left_out: [], receive_flow: '',
  registration: 'off', call: 'idle', caller: '', on_air: false, held: false, error: '', last_end: '', caller_decibels: -120, send_decibels: -120,
});
/** The state with no Tap. Why: the face draws its modules before the Tap answers. */
const fresh = (): TelephoneReply => ({ lines: Array.from({ length: LINES }, line), chains: {}, flows: [] });

/** The client of /api/telephone. Why: one poll serves the four modules. */
class TelephoneClient {
  reply: TelephoneReply = fresh();
  online = false;
  /** the last refusal of the Tap ("" none) */
  refused = '';
  private listeners = new Set<() => void>();
  private timer = new ShownTimer(250, () => void this.poll());
  private busy = false;

  onChange(listener: () => void): void { this.listeners.add(listener); }
  watch(element: Element): void { this.timer.watch(element); }
  private changed(): void { this.listeners.forEach((listener) => listener()); }

  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const response = await fetch(`${tapBase()}/api/telephone`, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      this.reply = await response.json();
      this.online = true;
      this.changed();
    } catch {
      if (this.online) { this.online = false; this.reply = fresh(); this.changed(); }
    } finally { this.busy = false; }
  }

  /** Sends one change. Why: the reply repaints at once. */
  set(body: Record<string, unknown>): void {
    if (!this.online) return;
    void fetch(`${tapBase()}/api/telephone`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (response) => {
        const answer = await response.json();
        this.refused = response.ok ? '' : String(answer.error ?? response.status);
        if (response.ok) this.reply = answer;
        this.changed();
      })
      .catch(() => {});
  }
}

/** The one client of the face. */
export const telephone = new TelephoneClient();
