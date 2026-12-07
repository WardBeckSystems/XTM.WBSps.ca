/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * The 5.1 strip (user, 2026-12-03: "extra 5.1 strip"), in the POD-22 right of its PK LEDs (2026-12-04: "skootch the
 * 5.1 thing … to the right of the pod 22"), as the AMS-81's meters ("think AMS81"): three micro POD-22s, L / R,
 * C / LFE, Ls / Rs. Reused, not redrawn (src/views/pod22-micro.ts).
 */
import { Pod22Micro, pairFrame, type ChannelLevels } from './pod22-micro';
import type { XtmModel } from '../models/xtm-model';

const PAIRS: [string, string][] = [['L', 'R'], ['C', 'LFE'], ['Ls', 'Rs']];

export class Surround51 {
  private host: HTMLElement;
  private pods: Pod22Micro[];

  constructor(private wrap: HTMLElement) {
    this.host = document.createElement('div');
    this.host.className = 'p22-51';
    this.host.title = '5.1: every channel of the TAP\'s meter tap (a stereo source on L / R)';
    wrap.appendChild(this.host);
    this.pods = PAIRS.map((labels) => {
      const cell = document.createElement('div');
      cell.className = 'p22m-pair';
      this.host.appendChild(cell);
      return new Pod22Micro(cell, labels, 26);
    });
  }

  get connected(): boolean { return this.host.isConnected; }

  /** Six channels in dBFS (the bars read them as RMS and peak alike). */
  render(model: XtmModel, db: number[], on: boolean): void {
    this.place();
    const lv: ChannelLevels | null = on ? { peak: db, rms: db } : null;
    this.pods.forEach((pod, k) => pod.render(model, pairFrame(lv, 2 * k, 2 * k + 1)));
  }

  /** Just right of the POD-22's last LED, however wide its range is set. */
  private placedFor = '';
  private place(): void {
    const svg = this.wrap.querySelector<SVGSVGElement>('#pod22Stage svg');
    const leds = svg?.querySelectorAll<SVGRectElement>('[id^="pod_led_0_"]');
    const last = leds?.[leds.length - 1];
    const vb = svg?.viewBox.baseVal;
    if (!last || !vb?.width) return;
    const key = `${last.id}|${vb.width}`;
    if (key === this.placedFor) return;
    this.placedFor = key;
    const x = +(last.getAttribute('x') ?? 0) + +(last.getAttribute('width') ?? 0) + 40;
    this.host.style.left = `${((x / vb.width) * 100).toFixed(2)}%`;
  }
}
