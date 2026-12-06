/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * TC-R popped out (user, 2026-12-06: "a pop out for the TCR … so it can be displayed in a url with a large scalable
 * dot matrix"): `/tcr` (or `?tcr`) is the console's address with nothing but what TC-R reads, one dot-matrix screen as wide as the
 * window (an SVG: it scales to any size, a wall display or a corner of a monitor), green while it reads, red when
 * the timecode is lost; the rate and the source small under it. The skin from the address or the last one used.
 *
 * Polled from the TAP (/api/ltc) fifty times a second while the page shows; the TC-R module's POP OUT key opens it.
 */

import { dotNameSvg } from '../../src/views/xtm/lib/dot-name';
import { ltc, tcText } from './ltc';

/** a screen exactly as wide as its text (so the window's width is all letters) */
const face = (t: string, ink: 'green' | 'red') => dotNameSvg(t, Math.max(1, t.length), ink);

/** the address …/tcr (user, 2026-12-06: "should be https://ward-beck.ca/tcr"); ?tcr still works */
export const TCR_PAGE = /\/tcr\/?$/.test(location.pathname) || new URLSearchParams(location.search).has('tcr');

/** Take the whole page for the big reader (instead of the console). */
export function mountTcrPage(): void {
  document.title = 'TC-R · XTM';
  document.documentElement.classList.add('tcr-page-on');
  const el = document.createElement('main');
  el.className = 'tcr-page';
  el.innerHTML = `<div class="tcr-page-tc" aria-live="off"></div><div class="tcr-page-sub"></div>`;
  document.body.replaceChildren(el);
  ltc.watch(el);
  const tcEl = el.querySelector<HTMLElement>('.tcr-page-tc')!, subEl = el.querySelector<HTMLElement>('.tcr-page-sub')!;
  let shown = '', sub = '';
  const draw = () => {
    const r = ltc.state?.reader;
    const tc = !ltc.online ? 'NO TAP' : r?.locked && r.tc ? tcText(r.tc, parseFloat(r.rate ?? '') || 0, !!r.drop) : r?.source ? (r.tc ? tcText(r.tc, parseFloat(r.rate ?? '') || 0, !!r.drop) : 'NO LTC') : 'NO SOURCE';
    const ink = r?.locked ? 'green' : 'red';
    const key = `${tc}|${ink}`;
    if (key !== shown) { shown = key; tcEl.innerHTML = face(tc, ink); tcEl.title = tc; }
    const s = r?.label ? `${r.label}${r.rate ? ` · ${r.rate} fps` : ''}` : '';
    if (s !== sub) { sub = s; subEl.innerHTML = s ? face(s.toUpperCase(), ink) : ''; }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

/** Open the pop-out in its own window. */
export function popOutTcr(): void {
  const url = location.pathname.replace(/[^/]*$/, '') + 'tcr';
  const w = window.open(url, 'xtm-tcr', `popup,width=${Math.min(screen.availWidth, 1400)},height=420`);
  w?.focus();
}
