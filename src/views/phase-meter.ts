/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * The phase correlation meter: the console's own VU meter (bezel, glass, lamp-lit face, housing, needle:
 * whatever the theme and the meter style are) with its scale reprinted -1 … 0 … +1. A copy of the live
 * meter, so it follows every theme, lamp and movement; rebuilt whenever the console rebuilds its meter.
 */
import type { MeterArt } from '../../WebRouter/src';
import { makePolar, makeArc, tickLine } from './xtm/lib/svg';
import { R } from './xtm/layout/wbs-layout';
import { VU_RED } from './xtm/faces/vu/vu-scale';
import { isShown } from '../modules/visible-loop';

const NS = 'http://www.w3.org/2000/svg';

/** -1 … +1 printed in the face's own ink: red where the two sides fight (below 0), ink from 0 to mono. */
function phaseScale(px: number, py: number, span: number, ink: string, turn = 0): string {
  const P = makePolar(px, py, turn);
  const arc = makeArc(P);
  const a = (v: number) => v * span;
  const col = (v: number) => (v < 0 ? VU_RED : ink);
  let s = arc(a(0), a(1), R, 3.8, ink) + arc(a(-1), a(0), R + 3, 10, VU_RED);
  for (let i = -10; i <= 10; i++) {
    const v = i / 10;
    if (i % 5 === 0) {
      const [tx, ty] = P(a(v), R + 46);
      const label = v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v) === 1 ? '1' : '.5'}`;
      s += tickLine(P, a(v), R, R + 24, col(v), '4.2')
        + `<text x="${tx.toFixed(1)}" y="${(ty + 8).toFixed(1)}" font-size="26" font-weight="700" text-anchor="middle" fill="${col(v)}">${label}</text>`;
    } else s += tickLine(P, a(v), R, R + 13, col(v), '2.6');
  }
  // what the two ends mean, inside the arc like the VU's percentage scale
  const [ox, oy] = P(a(-0.82), R - 30), [mx, my] = P(a(0.82), R - 30), [lx, ly] = P(0, R - 52);
  s += `<text x="${ox.toFixed(1)}" y="${(oy + 6).toFixed(1)}" font-size="16" font-weight="800" text-anchor="middle" fill="${VU_RED}">OUT</text>
    <text x="${mx.toFixed(1)}" y="${(my + 6).toFixed(1)}" font-size="16" font-weight="800" text-anchor="middle" fill="${ink}">MONO</text>
    <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="20" font-weight="800" text-anchor="middle" letter-spacing="5" fill="${ink}">PHASE</text>`;
  return s;
}

export class PhaseMeter {
  readonly el: HTMLElement;
  private svg: SVGSVGElement;
  private src: Element | null = null;
  private needle: SVGGElement | null = null;
  private span = 45;
  private val = 1;

  constructor(private art: () => MeterArt | null) {
    this.el = document.createElement('div');
    this.el.className = 'wbs-mod-meter rc-phase-meter';
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('role', 'img');
    this.svg.setAttribute('aria-label', 'Phase correlation: −1 out of phase … +1 mono');
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    this.el.appendChild(this.svg);
  }

  /** Copy the console's meter again when it has been rebuilt (theme, lamp, movement). */
  private sync(): void {
    // APK.audio draws no console meters (user, 2026-12-06: "the BG should be no bezel … but white on the BG"): the scale
    // and the needle alone, white, printed on the module's own face
    if (document.body.classList.contains('theme-apk')) { this.bare(); return; }
    this.isBare = false;
    const art = this.art();
    const src = art ? document.getElementById(art.href) : null;
    if (!art || !src || src === this.src) return;
    this.src = src;
    const [px, py] = art.pivot;
    const meter = src.cloneNode(true) as Element;
    const scale = meter.querySelector('.xt-scale');
    const ink = scale?.getAttribute('data-ink') || '#141008';
    // an MXL round or DIN housing sweeps wider than the +-45 deg law (data-gain)
    this.span = (/meter-style-(fisam|sifam)\b/.test(src.getAttribute('class') ?? '') ? 50 : 45) * (Number(src.getAttribute('data-gain')) || 1);
    if (scale) {
      // a turned movement (the MXL square meter) prints about its corner pivot, in the scale's own frame
      const turn = Number(src.getAttribute('data-turn')) || 0;
      const g = document.createElementNS(NS, 'g');
      g.innerHTML = phaseScale(px, py, this.span, ink, turn);
      const tf = scale.getAttribute('transform');
      if (tf) g.setAttribute('transform', tf);
      scale.replaceWith(g);
    }
    meter.querySelectorAll('.xtm-phase-needle').forEach((n) => n.remove()); // the VU's own % needle
    // The console's needle, in its place (under the glass and the bezel), turned by the correlation
    const oldNeedle = meter.querySelector(`#${CSS.escape(art.needle)}`);
    this.needle = document.createElementNS(NS, 'g');
    // turned about the needle group's own pivot (inside a turned movement's frame, not the dial's)
    const own = /rotate\(\s*[-\d.]+[ ,]+([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(oldNeedle?.getAttribute('transform') ?? '');
    this.needlePivot = own ? [Number(own[1]), Number(own[2])] : [px, py];
    if (oldNeedle) {
      this.needle.innerHTML = oldNeedle.innerHTML;
      oldNeedle.replaceWith(this.needle);
    }
    const housing = art.under ? document.getElementById(art.under)?.cloneNode(true) as Element | undefined : undefined;
    const root = document.createElementNS(NS, 'g');
    if (housing) root.appendChild(housing);
    root.appendChild(meter);
    root.querySelectorAll('title').forEach((t) => t.remove());
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      el.removeAttribute('id'); // clip paths and gradients then resolve to the console's own (same geometry)
      el.removeAttribute('data-btn');
      el.classList.remove('xtm-btn');
    }
    root.setAttribute('pointer-events', 'none');
    this.svg.setAttribute('viewBox', art.box.join(' ')); // cropped just below the glass, as on the strips
    this.svg.replaceChildren(root);
    this.draw();
  }

  private needlePivot: [number, number] = [0, 0];
  private isBare = false;

  /** No housing, glass or bezel: the −1 … +1 scale and a needle in white on the module face. */
  private bare(): void {
    if (this.isBare) return;
    this.isBare = true;
    this.src = null;
    this.span = 45;
    const px = 0, py = 0, ink = '#ffffff';
    const root = document.createElementNS(NS, 'g');
    root.innerHTML = phaseScale(px, py, this.span, ink);
    this.needle = document.createElementNS(NS, 'g');
    this.needle.innerHTML = `<line x1="0" y1="-60" x2="0" y2="${-(R + 20)}" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`;
    this.needlePivot = [px, py];
    root.appendChild(this.needle);
    root.setAttribute('pointer-events', 'none');
    const w = (R + 70) * Math.sin((55 * Math.PI) / 180);
    this.svg.setAttribute('viewBox', `${-w} ${-(R + 80)} ${2 * w} ${(R + 80) - 40}`);
    this.svg.replaceChildren(root);
    this.draw();
  }

  private draw(): void {
    this.needle?.setAttribute('transform', `rotate(${(this.val * this.span).toFixed(2)} ${this.needlePivot[0]} ${this.needlePivot[1]})`);
  }

  /** Correlation -1 … +1, with a movement's damping. */
  set(corr: number): void {
    // off screen: nothing (isShown is the observer's word; offsetParent forced a layout of the page every frame)
    if (!isShown(this.el)) return;
    this.sync();
    const target = Math.max(-1, Math.min(1, Number.isFinite(corr) ? corr : 0));
    this.val += (target - this.val) * 0.2;
    this.draw();
  }
}
