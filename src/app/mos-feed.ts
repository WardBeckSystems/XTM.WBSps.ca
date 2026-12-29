/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MOS (Media Object Server protocol) events from the Ward-Beck Audio Tap (GET /api/mos/timeline, MOS.WBSps.ca's
 * rust/): each message in or out that means something (a running order made or changed, a cue, PLAY, STOP, a status,
 * an object, a refusal), not the heartbeats or the plain ACKs (acknowledgements).
 *
 * Why: the user asked for it (user, 2026-12-20: "mos events should show up on the timeline"). The loudness chart draws
 * them (SUB MODULE - Loudness.WBSps.ca/web/dbfs/mos-marks.ts); a module does not import another module, so the feed is here.
 */

import { isShown } from '../modules/visible-loop';
import { tapAt } from '../core/tap-base';

/** One mark, as the Tap sends it. `at_ms` is on the Tap clock. */
export interface MosMark {
  'at_ms': number;
  'dir': 'in' | 'out';
  peer: string;
  kind: string;
  'roID': string;
  'storyID': string;
  'itemID': string;
  text: string;
  did: string;
  refused: boolean;
}

/** The poll interval, in milliseconds. */
const POLL_MILLISECONDS = 1000;
/** The poll interval while the Tap does not answer (or has no MOS), in milliseconds. */
const OFFLINE_MILLISECONDS = 15000;
/** The number of marks to keep. */
const KEEP = 1000;

/** The feed of the page. Why: one object polls the Tap for every chart that shows the marks. */
class MosFeed {
  port = 8467;
  marks: MosMark[] = [];
  online = false;
  /** The Tap clock minus the browser clock, in milliseconds. Why: the marks show at the time when the Tap saw them. */
  skewMilliseconds = 0;
  private since = 0;
  private timer: number | null = null;
  private shownBy: Element[] = [];

  /** Polls while `element` (one that shows this feed) is on the screen. */
  start(element: Element): void {
    if (!this.shownBy.includes(element)) this.shownBy.push(element);
    if (this.timer !== null) return;
    const tick = () => {
      const wanted = this.shownBy.some((shownElement) => isShown(shownElement));
      (wanted ? this.poll() : Promise.resolve()).finally(() => { this.timer = window.setTimeout(tick, wanted && !this.online ? OFFLINE_MILLISECONDS : POLL_MILLISECONDS); });
    };
    tick();
  }

  /** Reads the new marks and the clock skew. */
  async poll(): Promise<void> {
    try {
      const response = await fetch(`${tapAt(this.port)}/api/mos/timeline?since=${this.since}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      const reply = await response.json();
      this.online = true;
      if (typeof reply.now_ms === 'number') this.skewMilliseconds = reply.now_ms - Date.now();
      const fresh: MosMark[] = Array.isArray(reply.marks) ? reply.marks : [];
      if (fresh.length) {
        this.marks.push(...fresh);
        if (this.marks.length > KEEP) this.marks.splice(0, this.marks.length - KEEP);
        this.since = Math.max(this.since, ...fresh.map((mark) => mark.at_ms));
      }
    } catch {
      this.online = false;
    }
  }

  /** Gives the marks of the last `spanMilliseconds`. */
  recent(spanMilliseconds: number): MosMark[] {
    const cut = Date.now() + this.skewMilliseconds - spanMilliseconds;
    return this.marks.filter((mark) => mark.at_ms >= cut);
  }

  /** Gives the time of a mark on the browser clock. */
  localMilliseconds(mark: MosMark): number {
    return mark.at_ms - this.skewMilliseconds;
  }
}

/** The one feed of the page. */
export const mosFeed = new MosFeed();

/** The words of a mark: what it is, what it said, and where (story / item). Why: the chart's label and tooltip. */
export function mosMarkText(mark: MosMark): string {
  const place = [mark.roID, mark.storyID, mark.itemID].filter(Boolean).join(' / ');
  return `${mark.dir === 'in' ? '◂' : '▸'} ${mark.kind}${mark.text ? ` ${mark.text}` : ''}${place ? `  ${place}` : ''}${mark.refused ? '  REFUSED' : ''}  · ${mark.peer}`;
}
