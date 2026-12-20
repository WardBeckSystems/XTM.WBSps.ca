/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The last 15 s of a flow for the audio flux capacitors, and the clock that all eyes turn by.
 *
 * Why: the user wants each audio flux capacitor to be 15 s long, with its hand at the top at the top of the hour (user, 2026-12-16:
 * "make them 15 seconds and be sure that at the top of the clock is always where they point at the top of the hour").
 * The rings of the Tap are 2 to 10 s long, so the page keeps the min/max steps of each ring as they come.
 *
 * - 15 s and 60 s divide the hour, so a hand that turns by the UTC clock is at the top at each hour (and, for the 15 s
 *   eyes, at :00, :15, :30 and :45).
 * - Each step of a ring is taken one time, when its write head is past it. A step has the time of the clock: the offset
 *   between the ring and the clock is eased, so the drawing does not shake with the polls.
 *
 * Why a separate file: the eyes (flux-capacitor.ts, quad-flux.ts) draw; this file keeps the audio. It has no DOM.
 * Test: tools/check-flux.mjs.
 */

/** One turn of an audio flux capacitor, in s. */
export const FLUX_TURN_S = 15;
/** One turn of a swim-lane eye, in s: shared by its hands (15 s each for four pairs, 20 s for three). */
export const QUAD_TURN_S = 60;
/**
 * Gives the swim lanes of an eye for `channels` channels: the hands (each a lane of the clock with its share of the turn)
 * and the channels of each hand.
 *
 * Why: the rule of each eye (user, 2026-12-16: "anything more than 1 should be put into a swim lane until there are 2 per
 * swim lane … a rule of the eye and channel counts"). One pair has one hand. More go on as a pool's pace clock does: a
 * hand for each pair, two channels a hand, the turn shared out by the pairs: 6 channels three hands, a third (20 s)
 * each (user, 2026-12-17: "this should be 3rds because it's only 6 channels", "then 20 seconds per division now");
 * 8 channels four, 16 channels eight; more than that go deeper.
 */
export function fluxLanes(channels: number): { hands: number; used: number; per: number } {
  const hands = channels <= 2 ? 1 : Math.min(8, Math.ceil(channels / 2));
  const per = Math.max(2, 2 * Math.ceil(channels / (2 * hands)));
  return { hands, used: Math.ceil(channels / per), per };
}

/** The length of one kept step, in s, and how many are kept (15 s). */
const STEP_S = 0.025;
const STEPS = Math.ceil(FLUX_TURN_S / STEP_S);
const TAU = Math.PI * 2;

/** Gives the angle of the time `t` (unix s) on an eye with a turn of `turn` s: 0 of each turn at the top, clockwise. */
export const fluxAngle = (t: number, turn: number): number => (((t % turn) + turn) % turn) / turn * TAU - TAU / 4;

/** A flow in the shape of /api/mxl/rings. */
export interface FluxFlow {
  flow_id?: string; sample_rate?: number; buffer_length?: number; write_head: number; channel_count?: number;
  channels?: ({ max?: ArrayLike<number>; min?: ArrayLike<number> } | null)[];
}

/** The kept audio of one flow. */
export class FluxTrack {
  private max: Float32Array[];
  private min: Float32Array[];
  /** The number of the step that each place holds. Why: a place of an old turn is not drawn. */
  private holds = new Float64Array(STEPS).fill(-1);
  /** The samples that the write head has gone, counted on through the laps of the ring. */
  private head = 0;
  private lastHead = -1;
  private lastAt = 0;
  /** The next step of the ring to take. */
  private next = 0;
  /** The clock minus the ring's time, in s (eased). */
  private offset = 0;

  constructor(readonly channels: number) {
    this.max = Array.from({ length: channels }, () => new Float32Array(STEPS));
    this.min = Array.from({ length: channels }, () => new Float32Array(STEPS));
  }

  /** Takes what is new in `flow` at the time `now` (unix s). Why: the eyes call it at each drawing; the same ring does nothing. */
  take(flow: FluxFlow, now: number): void {
    const bins = flow.channels?.find((c) => c?.max)?.max?.length ?? 0;
    const sr = flow.sample_rate || 48000, len = flow.buffer_length || 480000;
    if (!bins || flow.write_head === this.lastHead) return;
    const per = len / bins;
    const gone = now - this.lastAt;
    let d = this.lastHead < 0 ? 0 : (((flow.write_head - this.lastHead) % len) + len) % len;
    // The laps between two looks (the tab was hidden).
    if (this.lastHead >= 0) d += Math.max(0, Math.round((gone * sr - d) / len)) * len;
    if (this.lastHead < 0 || Math.abs(d / sr - gone) > 1) {
      // The first look, or the ring began again: the whole ring is new.
      this.holds.fill(-1);
      this.head = len + flow.write_head;
      this.next = 0;
      this.offset = now - this.head / sr;
    } else {
      this.head += d;
      const e = now - this.head / sr - this.offset;
      this.offset += Math.abs(e) > 0.5 ? e : e * 0.05;
    }
    this.lastHead = flow.write_head;
    this.lastAt = now;
    const end = Math.floor(this.head / per);
    for (let b = Math.max(this.next, end - bins + 1); b < end; b++) {
      const s = Math.floor(((b + 0.5) * per) / sr / STEP_S), at = s % STEPS, from = b % bins;
      const fresh = this.holds[at] !== s;
      this.holds[at] = s;
      for (let c = 0; c < this.channels; c++) {
        const ch = flow.channels?.[c];
        const hi = Math.min(1, ch?.max?.[from] || 0), lo = Math.max(-1, ch?.min?.[from] || 0);
        this.max[c][at] = fresh ? hi : Math.max(this.max[c][at], hi);
        this.min[c][at] = fresh ? lo : Math.min(this.min[c][at], lo);
      }
    }
    this.next = Math.max(this.next, end);
  }

  /**
   * Calls `draw(time, low, high)` for the audio of channel `c` of the last `age` s, `group` steps in one. Silence is left out.
   *
   * Why: a small eye needs fewer ticks than steps.
   */
  each(c: number, now: number, age: number, group: number, draw: (t: number, lo: number, hi: number) => void): void {
    const mx = this.max[c], mn = this.min[c];
    if (!mx) return;
    const last = Math.floor((now - this.offset) / STEP_S);
    const first = Math.max(0, last - Math.min(STEPS - 1, Math.ceil(age / STEP_S)));
    for (let g = Math.floor(first / group); g * group <= last; g++) {
      let lo = 0, hi = 0;
      for (let s = g * group; s < (g + 1) * group; s++) {
        const at = s % STEPS;
        if (s < 0 || this.holds[at] !== s) continue;
        if (mx[at] > hi) hi = mx[at];
        if (mn[at] < lo) lo = mn[at];
      }
      if (hi !== 0 || lo !== 0) draw(this.offset + (g + 0.5) * group * STEP_S, lo, hi);
    }
  }
  /** Gives how many steps go into one tick, so that a tick is min. `px` wide on a circle of radius `r` with a turn of `turn` s. */
  static group(r: number, turn: number, px: number): number {
    return Math.max(1, Math.round(px / ((TAU * r * STEP_S) / turn)));
  }
}

/** The kept audio of each flow that an eye draws. */
const tracks = new Map<string, { t: FluxTrack; at: number }>();
/** Gives the kept audio of `flow`, with what is new in it. A flow that no eye drew for 30 s is let go. */
export function fluxTrack(flow: FluxFlow, now: number): FluxTrack {
  const n = Math.max(1, flow.channel_count || flow.channels?.length || 1);
  const key = `${flow.flow_id ?? ''}|${flow.sample_rate}|${flow.buffer_length}|${n}`;
  let k = tracks.get(key);
  if (!k) {
    for (const [id, v] of tracks) if (now - v.at > 30) tracks.delete(id);
    tracks.set(key, (k = { t: new FluxTrack(n), at: now }));
  }
  k.at = now;
  k.t.take(flow, now);
  return k.t;
}

/**
 * Gives `text` cut to at most `width` px, with … at its end when it is cut.
 *
 * Why: it counts the kept letters down, so it always ends. The loop before it put the … back on at each turn: in a page
 * without a charset the … is three letters, the text grew for ever and took all the memory (2026-12-16).
 */
export function fitText(ctx: { measureText(t: string): { width: number } }, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let n = text.length - 1;
  while (n > 2 && ctx.measureText(text.slice(0, n) + '…').width > width) n--;
  return text.slice(0, Math.max(0, n)) + '…';
}

/** Draws ticks that fade with age: one path for each of `steps` ages. Why: one stroke for each age is fast. */
export function fadeTicks(ctx: CanvasRenderingContext2D, steps: number, add: (path: (age01: number) => Path2D | null) => void): void {
  const paths = Array.from({ length: steps }, () => new Path2D());
  add((a) => (a >= 1 ? null : paths[Math.max(0, Math.floor(a * steps))]));
  paths.forEach((p, i) => { ctx.globalAlpha = 1 - i / steps; ctx.stroke(p); });
  ctx.globalAlpha = 1;
}
