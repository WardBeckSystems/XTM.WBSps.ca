/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The knobs of the CCU (Camera Control Unit): the barrel Elma over an invisible range (the drag law of src/modules/knob-drag.ts drives it through
 * installKnobLaw), the silkscreen scale round it, the label silk under it and its dot-matrix readout.
 *
 * Why: issue #185's rules: Elma double-wing for any gain (M.GAIN, R G B GAIN, SATURATION), orange for time (SHUTTER),
 * the plain barrel for the rest; the same markup as the CINEMA bucket's knobs (Cinema-Processor.WBSps.ca/web), so the
 * page-wide knob law, Control + click and the double tap all work on it.
 */
import { elmaKnobSvg } from '../../../src/modules/insert-rack';
import type { Cap } from '../../../src/modules/insert-face';
import { dotName } from '../../../src/views/xtm/lib/dot-name';

/** Escapes text for an attribute. */
export const escapeAttribute = (text: unknown): string => String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** A knob angle (−135° … +135°) of `value` in `low` … `high`. */
export const knobAngle = (value: number, low: number, high: number): number => ((Math.max(low, Math.min(high, value)) - low) / (high - low)) * 270 - 135;

/** The silkscreen scale: 11 lines over the 270° turn, a long one at 0 when the range holds it. */
function silk(low: number, high: number): string {
  const at = (degrees: number, radius: number) => { const radians = (degrees * Math.PI) / 180; return `${(radius * Math.sin(radians)).toFixed(2)} ${(-radius * Math.cos(radians)).toFixed(2)}`; };
  let pathData = '';
  for (let lineIndex = 0; lineIndex <= 10; lineIndex++) { const angle = -135 + 27 * lineIndex; pathData += `M${at(angle, 18)}L${at(angle, 20.5)}`; }
  if (low < 0 && high > 0) { const zeroAngle = knobAngle(0, low, high); pathData += `M${at(zeroAngle, 17)}L${at(zeroAngle, 22)}`; }
  return `<svg class="xv-silk" viewBox="-23 -23 46 46" aria-hidden="true"><path d="${pathData}"/></svg>`;
}

/** What one knob shows and sends. */
export interface KnobSpecification {
  /** the data attributes that name it for the click / input handlers, for example `data-ccu-k="iris" data-cam="1"` */
  attributes: string;
  label: string;
  value: number;
  minimum: number;
  maximum: number;
  step: number;
  /** its default (double tap) */
  defaultValue: number;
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

/** Gives the HTML (HyperText Markup Language) of a knob. */
export function knobHtml(knob: KnobSpecification): string {
  return `<div class="xv-knob${knob.held ? ' xv-held' : ''}" title="${escapeAttribute(knob.title)}"><div class="xv-dial">${silk(knob.minimum, knob.maximum)}`
    + `<div class="wr-pan" style="--rot:${knobAngle(knob.value, knob.minimum, knob.maximum)}deg"><span class="wr-elma ir-knob">${elmaKnobSvg(knob.cap, !!knob.wings)}</span>`
    + `<input type="range" class="wr-mix-pan" ${knob.attributes} data-def="${knob.defaultValue}" min="${knob.minimum}" max="${knob.maximum}" step="${knob.step}" value="${knob.value}" aria-label="${escapeAttribute(knob.label)}"${knob.off ? ' disabled' : ''}></div></div>`
    + `<span class="xv-lbl">${escapeAttribute(knob.label)}</span>${dotName(knob.readout, 6, 'xv-read')}</div>`;
}

/** Turns a knob's art to its range's value now. Why: the drag moves the range; the art follows at once. */
export function turnArt(range: HTMLInputElement): void {
  range.closest<HTMLElement>('.wr-pan')?.style.setProperty('--rot', `${knobAngle(+range.value, +range.min, +range.max)}deg`);
}

/** A signed whole number for a readout: +12, −4, 0. */
export const signed = (value: number): string => (value > 0.04 ? `+${Math.round(value)}` : value < -0.04 ? `-${Math.round(-value)}` : '0');
