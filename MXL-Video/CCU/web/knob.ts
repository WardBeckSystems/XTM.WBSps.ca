/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CCU's knobs: the barrel Elma over an invisible range (the drag law of src/modules/knob-drag.ts drives it through
 * installKnobLaw), the silkscreen scale round it, the label silk under it and its dot-matrix readout.
 *
 * Why: issue #185's rules: Elma double-wing for any gain (M.GAIN, R G B GAIN, SATURATION), orange for time (SHUTTER),
 * the plain barrel for the rest; the same markup as the CINEMA bucket's knobs (Cinema-Processor.WBSps.ca/web), so the
 * page-wide knob law, CTRL + click and the double tap all work on it.
 */
import { elmaKnobSvg } from '../../../src/modules/insert-rack';
import type { Cap } from '../../../src/modules/insert-face';
import { dotName } from '../../../src/views/xtm/lib/dot-name';

/** Escapes text for an attribute. */
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** A knob angle (−135° … +135°) of `v` in lo … hi. */
export const rot = (v: number, lo: number, hi: number): number => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 270 - 135;

/** The silkscreen scale: 11 lines over the 270° turn, a long one at 0 when the range holds it. */
function silk(lo: number, hi: number): string {
  const at = (deg: number, r: number) => { const b = (deg * Math.PI) / 180; return `${(r * Math.sin(b)).toFixed(2)} ${(-r * Math.cos(b)).toFixed(2)}`; };
  let d = '';
  for (let i = 0; i <= 10; i++) { const a = -135 + 27 * i; d += `M${at(a, 18)}L${at(a, 20.5)}`; }
  if (lo < 0 && hi > 0) { const a = rot(0, lo, hi); d += `M${at(a, 17)}L${at(a, 22)}`; }
  return `<svg class="xv-silk" viewBox="-23 -23 46 46" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** What one knob shows and sends. */
export interface KnobSpec {
  /** the data attributes that name it for the click / input handlers, e.g. `data-ccu-k="iris" data-cam="1"` */
  attrs: string;
  label: string;
  v: number;
  min: number;
  max: number;
  step: number;
  /** its default (double tap) */
  def: number;
  cap: Cap;
  /** the Elma double wing: a gain */
  wings?: boolean;
  /** the readout (dot matrix, 6 cells) */
  readout: string;
  /** the tooltip */
  title: string;
  /** dim: nothing takes this control now (held) */
  held?: boolean;
  /** no Tap: the range does nothing */
  off?: boolean;
}

/** Gives the HTML of a knob. */
export function knobHtml(k: KnobSpec): string {
  return `<div class="xv-knob${k.held ? ' xv-held' : ''}" title="${esc(k.title)}"><div class="xv-dial">${silk(k.min, k.max)}`
    + `<div class="wr-pan" style="--rot:${rot(k.v, k.min, k.max)}deg"><span class="wr-elma ir-knob">${elmaKnobSvg(k.cap, !!k.wings)}</span>`
    + `<input type="range" class="wr-mix-pan" ${k.attrs} data-def="${k.def}" min="${k.min}" max="${k.max}" step="${k.step}" value="${k.v}" aria-label="${esc(k.label)}"${k.off ? ' disabled' : ''}></div></div>`
    + `<span class="xv-lbl">${esc(k.label)}</span>${dotName(k.readout, 6, 'xv-read')}</div>`;
}

/** Turns a knob's art to its range's value now. Why: the drag moves the range; the art follows at once. */
export function turnArt(r: HTMLInputElement): void {
  r.closest<HTMLElement>('.wr-pan')?.style.setProperty('--rot', `${rot(+r.value, +r.min, +r.max)}deg`);
}

/** A signed whole number for a readout: +12, −4, 0. */
export const signed = (v: number): string => (v > 0.04 ? `+${Math.round(v)}` : v < -0.04 ? `-${Math.round(-v)}` : '0');
