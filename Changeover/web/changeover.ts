/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the M445 face: the poll of GET /api/changeover (and the VIDEO ROUTER's lists for video and ancillary
 * data) and the POSTs of its keys.
 *
 * Why a separate file: index.ts draws; this file talks to the Ward-Beck Audio Tap (apps/changeover). The changeover
 * runs in the Tap whether a page looks or not; the face polls only while it shows.
 */
import { ShownTimer } from '../../src/modules/visible-loop';
import { tapBase } from '../../src/core/tap-base';

/** The two sources. */
export const SIDES = ['primary', 'secondary'] as const;
export type Side = (typeof SIDES)[number];
/** The failure conditions, in the order of the lamps: [word of the API (Application Programming Interface), name on the face]. */
export const CONDITIONS = [['lost', 'LOST'], ['silence', 'SILENT'], ['frozen', 'FROZEN'], ['low_level', 'LOW'], ['clipping', 'CLIP'], ['phase', 'PHASE'], ['video_lost', 'V LOST'], ['black', 'BLACK'], ['video_frozen', 'V FROZE'], ['ancillary_lost', 'A LOST']] as const;

export interface SourceReply {
  audio: string; video: string; ancillary: string; label: string; channels: number; dbfs: number[];
  faults: Record<string, boolean>; severity: number; assigned: boolean;
  /** the mean luma of the picture, per cent; null or absent when no picture is probed */
  luma?: number | null;
}
export interface ConditionReply { on: boolean; 'hold_s': number; threshold?: number }
/** GET /api/changeover. */
export interface ChangeoverReply {
  sources: Record<Side, SourceReply>;
  conditions: Record<string, ConditionReply>;
  priority: string[];
  active: Side; automatic: boolean;
  return: string; 'return_hold_s': number; return_ready: boolean;
  transition: string; 'transition_s': number;
  video_destination: string; ancillary_destination: string;
  follow_error: string; error: string;
  flows: { id: string; label: string; channels: number }[];
}
/** The lists of GET /api/vrouter that the face uses. */
export interface RouterLists {
  'dests': { id: string; label: string; room: string; kind: string }[];
  sources: { flow_id: string; label: string }[];
}

const source = (): SourceReply => ({ audio: '', video: '', ancillary: '', label: '', channels: 0, dbfs: [], faults: {}, severity: 0, assigned: false });
/** The state with no Tap. Why: the face draws its modules before the Tap answers. */
const fresh = (): ChangeoverReply => ({
  sources: { primary: source(), secondary: source() }, conditions: {}, priority: CONDITIONS.map(([word]) => word),
  active: 'primary', automatic: false, return: 'manual', return_hold_s: 10, return_ready: false, transition: 'crossfade', transition_s: 0.5,
  video_destination: '', ancillary_destination: '', follow_error: '', error: '', flows: [],
});

/** The client of /api/changeover. Why: one poll serves both modules. */
class ChangeoverClient {
  reply: ChangeoverReply = fresh();
  router: RouterLists = { dests: [], sources: [] };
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
      this.reply = await (await fetch(`${tapBase()}/api/changeover`, { cache: 'no-store' })).json();
      this.online = true;
      this.changed();
    } catch {
      if (this.online) { this.online = false; this.reply = fresh(); this.changed(); }
    } finally { this.busy = false; }
  }

  /** Reads the VIDEO ROUTER's destinations and flows. Why: the lists of video and ancillary data. */
  async readRouter(): Promise<void> {
    try {
      const lists = await (await fetch(`${tapBase()}/api/vrouter`, { cache: 'no-store' })).json();
      this.router = { dests: lists.dests ?? [], sources: lists.sources ?? [] };
      this.changed();
    } catch { /* no VIDEO ROUTER: the lists stay */ }
  }

  /** Sends one change. Why: the reply repaints at once. */
  set(body: Record<string, unknown>): void {
    if (!this.online) return;
    void fetch(`${tapBase()}/api/changeover`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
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
export const changeover = new ChangeoverClient();
