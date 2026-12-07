/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * Micro stereo POD-22: the POD-22 stood on end, drawn small like the AMS-81's bar meters
 * (AMS8-1A front panel: two bars per pair, the scale beside them, CH numbers at the foot).
 * Only the shell is new; scale, colours, ballistics, peak hold and the DOM updater are the POD-22's.
 *
 * Rack8 lays four of them side by side (stereo spacing) for an 8-channel flow; or, when its host holds
 * `[data-meter-ch]` slots (the AMS-81's channel strips), one bar per channel right beside each fader.
 */

import { Pod22View } from './pod22-view';
import type { MeterFrameTelemetry } from '../types/telemetry';
import type { XtmModel } from '../models/xtm-model';

/** Geometry (SVG units = px at 1:1): segment pitch, bar width, the scale column. */
const PITCH = 5;
const SEG_H = 4;
/** Wide bars, the scale small beside each pair (user, 2026-12-04: "should be wider … more like this with some
 *  numbers small ones": an 8-channel LED meter, two bars a pair, small numbers between the pairs). */
const BAR_W = 13;
const BAR_GAP = 4;
const SCALE_W = 14;
const TOP = 3;
/** Scale marks shown beside the bars: every other step, small. */
const MARKS = new Set(['PK', '+14', '+12', '+10', '+8', '+6', '+4', '+2', '0', '-2', '-4', '-6', '-8', '-10', '-12', '-14', '-16', '-20', '-24', '-28', '-36']);
const MARK_FONT = 4.2;
/** Wide bars (the 5.1 strip) stand in a short space: bigger type, fewer numbers, room between them, the numbers on both
 *  sides of the pair (user, 2026-12-05: "the number can be on both sides of the meter and less digits … the 32ME and
 *  AMS81 is smaller number of elements"): 16 segments, not the POD-22's 41 (the others are not drawn, so never lit). */
const WIDE_MARKS = new Set(['PK', '+6', '0', '-6', '-12', '-36']);
const WIDE_SEGS = new Set(['PK', '+12', '+8', '+6', '+4', '+2', '0', '-2', '-4', '-6', '-8', '-10', '-12', '-20', '-28', '-36']);
const WIDE_FONT = 9, WIDE_SCALE_W = 20, WIDE_PITCH = 8, WIDE_SEG_H = 6;

export class Pod22Micro extends Pod22View {
  /** labels: a stereo pair (two bars, the scale beside them), or one channel: a lone bar, no scale and
   *  no legend (the strip it stands in says which channel; the segment colours say how loud). */
  /** `barW`: the bars' width (the 5.1 strip's are wider, user 2026-12-04: "each needs to be wider"). */
  constructor(container: HTMLElement | null, readonly labels: [string, string] | [string], private barW = BAR_W) {
    super(container);
    this.extendedLed22 = false;
    this.scaleMode = 'vu';
  }

  private get mono(): boolean { return this.labels.length === 1; }
  private get wide(): boolean { return this.barW > BAR_W; }
  get W(): number { return this.mono ? this.barW : 2 * this.barW + BAR_GAP + (this.wide ? 2 * WIDE_SCALE_W : SCALE_W); }
  get H(): number { return TOP + this.segs.length * this.pitch + (this.mono ? TOP : this.wide ? 16 : 12); }
  private get pitch(): number { return this.wide ? WIDE_PITCH : PITCH; }
  private get segH(): number { return this.wide ? WIDE_SEG_H : SEG_H; }
  /** the segments drawn, top (PK) first: all of them, or the wide strip's sixteen */
  private _segs: number[] | null = null;
  private get segs(): number[] {
    if (this._segs) return this._segs;
    const all: number[] = [];
    for (let p = this.maxP; p >= this.minP; p--) if (!this.wide || WIDE_SEGS.has(this.SCALE[p - this.minP] ?? '')) all.push(p);
    return (this._segs = all);
  }

  /** Centre y of segment p: 0 VU high on the bar, PK at the top. */
  private segY(p: number): number { return TOP + this.segs.indexOf(p) * this.pitch + this.segH / 2; }

  override buildShell(): string {
    const h = this.H, BAR_W = this.barW, SEG_H = this.segH;
    const x0 = this.wide ? WIDE_SCALE_W : 0; // the wide strip's left scale
    let s = `<svg class="p22m" viewBox="0 0 ${this.W} ${h}" width="${this.W}" height="${h}" role="img" aria-label="POD-22 ${this.labels.join(' / ')}" style="display:block">
      <rect class="p22-bg" width="${this.W}" height="${h}" fill="#08090b"/>`;
    for (let row = 0; row < this.labels.length; row++) {
      const x = x0 + row * (BAR_W + BAR_GAP);
      for (const p of this.segs) {
        const y = this.segY(p) - SEG_H / 2;
        s += `<rect x="${x}" y="${y}" width="${BAR_W}" height="${SEG_H}" rx="0.6" fill="#06080a"/>
          <rect id="pod_led_${row}_${p}" x="${x + 0.5}" y="${y + 0.5}" width="${BAR_W - 1}" height="${SEG_H - 1}" rx="0.5" fill="#111317" opacity="0.15"><title>${this.labels[row]} ${this.SCALE[p - this.minP] ?? ''}</title></rect>`;
      }
      if (!this.mono) s += `<text class="p22-legend" x="${x + BAR_W / 2}" y="${h - 3}" text-anchor="middle" font-size="${this.wide ? WIDE_FONT : 5.5}" font-weight="700" fill="#cfd5db" font-family="Helvetica, Arial, sans-serif">${this.labels[row]}</text>`;
    }
    if (this.mono) return s + '</svg>';
    const marks = this.wide ? WIDE_MARKS : MARKS;
    // the scale right of the pair, and in the wide strip left of it too
    const xs = this.wide ? [WIDE_SCALE_W / 2, x0 + 2 * BAR_W + BAR_GAP + WIDE_SCALE_W / 2] : [2 * BAR_W + BAR_GAP + SCALE_W / 2];
    this.SCALE.forEach((lb, i) => {
      const p = this.minP + i;
      if (!marks.has(lb) || !this.segs.includes(p)) return;
      for (const sx of xs) s += `<text class="p22-legend" x="${sx}" y="${this.segY(p)}" dominant-baseline="central" text-anchor="middle" font-size="${this.wide ? WIDE_FONT : MARK_FONT}" font-weight="700" fill="${this.scaleNumColor(p)}" font-family="ui-monospace, monospace">${lb}</text>`;
    });
    return s + '</svg>';
  }
}

/** Per-channel levels in dBFS (peak and RMS), as the TAP's rings report them. */
export interface ChannelLevels { peak: number[]; rms: number[] }

const POWERED = { power: true } as unknown as XtmModel;

/** One stereo pair's frame: RMS drives the bar (0 VU = -18 dBFS), peak the hold dot and PK. */
export function pairFrame(lv: ChannelLevels | null, a: number, b: number): MeterFrameTelemetry {
  const r = (c: number) => (lv && Number.isFinite(lv.rms[c]) ? lv.rms[c]! : -120);
  const p = (c: number) => (lv && Number.isFinite(lv.peak[c]) ? lv.peak[c]! : -120);
  return {
    vu: [0, 0], ppm: [0, 0], vuDb: [r(a) + 18, r(b) + 18], ppmDb: [p(a) + 18, p(b) + 18],
    dbfs: [r(a), r(b), -120, -120], lufs: { m: -70, s: -70, i: -70, lra: 0 }, rmsDb: [r(a), r(b)],
    phaseCorrelation: 0, phaseLed: 0, peak: [p(a) >= -0.1, p(b) >= -0.1], hasAudio: !!lv,
  };
}

/** Four micro POD-22s side by side for CH1-CH8 (stereo spacing between pairs), or one bar in each
 *  `[data-meter-ch]` slot of the host (the AMS-81: a meter beside every fader). With `pairs` the slots are taken two
 *  at a time as the 5.1 strip draws them: wide bars, PK +6 0 -6 -12 -36 on both sides of each pair (user, 2026-12-06,
 *  of the ABS-1s: "the meters … should be more like the lower number on the other"). */
export class Pod22Rack8 {
  private pods: Pod22Micro[] = [];
  private chans: number[] = [];
  /** with `pairs`: each pod's two channels */
  private duo: [number, number][] = [];

  constructor(host: HTMLElement, channels = 8, pairs = false) {
    const slots = [...host.querySelectorAll<HTMLElement>('[data-meter-ch]')];
    if (slots.length && pairs) {
      const ch = slots.map((c) => +c.dataset.meterCh!);
      host.innerHTML = '';
      host.classList.add('p22m-wide');
      for (let k = 0; k < ch.length; k += 2) {
        const a = ch[k]!, b = ch[k + 1] ?? a;
        const cell = document.createElement('div');
        cell.className = 'p22m-pair';
        host.appendChild(cell);
        this.duo.push([a, b]);
        this.pods.push(new Pod22Micro(cell, b === a ? [`CH${a + 1}`, `CH${a + 1}`] : [`CH${a + 1}`, `CH${b + 1}`], 26));
      }
      return;
    }
    if (slots.length) {
      for (const cell of slots) {
        const c = +cell.dataset.meterCh!;
        cell.innerHTML = '';
        this.chans.push(c);
        this.pods.push(new Pod22Micro(cell, [`CH${c + 1}`]));
      }
      return;
    }
    host.classList.add('p22m-rack');
    host.innerHTML = '';
    for (let k = 0; k < Math.ceil(channels / 2); k++) {
      const cell = document.createElement('div');
      cell.className = 'p22m-pair';
      host.appendChild(cell);
      this.pods.push(new Pod22Micro(cell, [`CH${2 * k + 1}`, `CH${2 * k + 2}`]));
    }
  }

  render(lv: ChannelLevels | null): void {
    if (this.duo.length) { this.pods.forEach((pod, k) => pod.render(POWERED, pairFrame(lv, this.duo[k]![0], this.duo[k]![1]))); return; }
    if (this.chans.length) { this.pods.forEach((pod, k) => pod.render(POWERED, pairFrame(lv, this.chans[k]!, this.chans[k]!))); return; }
    this.pods.forEach((pod, k) => pod.render(POWERED, pairFrame(lv, 2 * k, 2 * k + 1)));
  }
}
