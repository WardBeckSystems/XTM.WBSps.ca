/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * M470F fader module (user, 2026-12-06: "a rack of faders from the AMS81 … those should be called M470F for fader",
 * "each should have two pages", "input routing this should be the auxes from the M470A and the sub masters of the
 * M470C and the stereo faders"). The M470 input modules of 1977|10 carried no fader of their own: the P&G fader sat in
 * the console's fader panel. Here a module each, two pages:
 *
 *   FADER   the red input selector (the source, any MXL flow), PAN, the AMS-81's P&G fader with the channel's meter
 *           bar beside it, CH ON
 *   ROUTE   the M470C's assigns: MASTER 1 · 2 and SUB 1 … 6 (the pan between the pairs), and the M470A's four AUX
 *           sends, each a PRE key (lit: before the fader) and its level
 *
 * The key at the foot turns the page. 9 … 12 are stereo (ST): a pair, the pan their balance.
 */

import { PG_PLATE, ELMA_KNOB } from '../../WebRouter/src/ams81';
import { racks } from '../../src/audio/engine/racks';
import { maskingTape, tapeStore } from '../../src/modules/masking-tape';
import { faders, OWN, FADER_OFF, FADER_MAX, AUX_OFF, AUX_MAX, type FaderCh, SUBS, SENS_MIN, SENS_MAX, filtId, compId } from './faders';

export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export const pgPos = (v: number) => (Math.max(FADER_OFF, Math.min(FADER_MAX, v)) - FADER_OFF) / (FADER_MAX - FADER_OFF);
/** an AUX level → the knob's turn, −135° … +135° */
export const sensRot = (v: number) => ((Math.max(SENS_MIN, Math.min(SENS_MAX, v)) - SENS_MIN) / (SENS_MAX - SENS_MIN)) * 270 - 135;
export const auxRot = (v: number) => ((Math.max(AUX_OFF, Math.min(AUX_MAX, v)) - AUX_OFF) / (AUX_MAX - AUX_OFF)) * 270 - 135;
const dB = (v: number, off: number) => (v <= off ? 'OFF' : `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`);

/** A red input selector: any MXL flow but the rack's own outputs. */
function pick(c: FaderCh): string {
  // never the rack's own outputs (MASTER, SUB, AUX, each SUB / AUX summing output, the insert sends)
  const opts = racks.flows.filter((f) => !OWN.includes(f.id) && !f.id.startsWith('wbs-faders-'))
    .map((f) => `<option value="${esc(f.id)}"${f.id === c.flow ? ' selected' : ''} title="${esc(`${f.domain} · ${f.channels} ch`)}">${esc(f.label)} (${f.channels})</option>`).join('');
  const lost = c.flow && !racks.flows.some((f) => f.id === c.flow) ? `<option value="${esc(c.flow)}" selected>${esc(c.label || c.flow)}</option>` : '';
  const name = `${c.stereo ? 'ST' : 'CH'} ${c.ch}`;
  return `<select class="ir-rx-pick mf-pick" data-mf-ch="${c.ch}" data-dm-cols="8" data-dm-rows="2" aria-label="${esc(`${name} source`)}"${faders.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it does the mixing"'}><option value="">${faders.online ? `${name} —` : 'no TAP'}</option>${lost}${opts}</select>`;
}

const key = (attrs: string, lit: boolean, colour: string, label: string, title: string) =>
  `<button type="button" class="mf-key ir-led ir-led-sq ir-led-${colour}${lit ? ' lit' : ''}" ${attrs} aria-pressed="${lit}" title="${esc(title)}"${faders.online ? '' : ' disabled'}><b>${label}</b></button>`;

function faderPage(c: FaderCh): string {
  const bars = (c.stereo ? [0, 1] : [0]).map((i) => `<i class="mf-bar" data-mf-bar="${i}"><i></i></i>`).join('');
  return `<div class="mf-page mf-fader-page">
    ${pick(c)}
    <div class="wr-pan mf-pan" style="--rot:${c.pan * 135}deg">${ELMA_KNOB}
      <input type="range" class="wr-mix-pan" data-mf="pan" min="-1" max="1" step="0.05" value="${c.pan}" aria-label="${esc(`${c.ch} ${c.stereo ? 'balance' : 'pan'}`)}" title="${c.stereo ? 'BALANCE' : 'PAN'} (double-click: centre)"${faders.online ? '' : ' disabled'}></div>
    <span class="mf-lbl">${c.stereo ? 'BAL' : 'PAN'}</span>
    <div class="mf-fm">
      <div class="wr-pg mf-pg" style="--pos:${pgPos(c.level_db)}">${PG_PLATE}<span class="wr-pg-cap" aria-hidden="true"></span>
        <input type="range" class="wr-mix-fader" data-mf="lvl" min="${FADER_OFF}" max="${FADER_MAX}" step="0.5" value="${c.level_db}" aria-label="${esc(`${c.ch} level`)}" title="${esc(`Level ${dB(c.level_db, FADER_OFF)} (bottom = off; double-click: 0 dB)`)}"${faders.online ? '' : ' disabled'}></div>
      <div class="mf-bars">${bars}</div>
    </div>
  </div>`;
}

/** A wink key (the XTM-4's INPUT SELECTOR keys): shuttered dark, open green with its name when on */
/* As the M470A's (user, 2026-12-06: "look again at the M470A", "rectangle buttons", "M1 M2 are silk screen outside",
   "S1 2 3 4 5 are yellow tall and they wink left to right"): tall keys, their names silkscreened beside them, odd on
   the left, even on the right; the shutter's two halves part left and right, yellow under them */
const wink = (attrs: string, lit: boolean, title: string, red: boolean | 'green' = false) =>
  `<button type="button" class="mf-wink${red === 'green' ? ' mf-wink-green' : red ? ' mf-wink-red' : ''}${lit ? ' lit' : ''}" ${attrs} aria-pressed="${lit}" title="${esc(title)}"${faders.online ? '' : ' disabled'}></button>`;
const winkRow = (l: string, a: string, b: string, r: string) => `<span class="mf-silk">${l}</span>${a}${b}<span class="mf-silk">${r}</span>`;

/* The ROUTE page, laid out as the M520's (user, 2026-12-06: "look at the M470A", "the WINK buttons are needed",
   "for the pre and the On button look at the M520 how the aux is done", "master is M1 and M2", "make 8 subs"):
   M1 · M2 and SUB 1-8 as butted wink keys, then AUX 4 down to AUX 1, each an ON key over a PRE / PST key left of
   its level knob. */
function routePage(c: FaderCh): string {
  const sub = Array.from({ length: SUBS }, (_, i) => !!c.subs[i]);
  const sw = (i: number) => wink(`data-mf-key="sub${i + 1}"`, sub[i], `SUB ${i + 1}`);
  // the highest pair on top, as the M470A's 3 · 4 over 1 · 2
  const subs = Array.from({ length: SUBS / 2 }, (_, p) => SUBS / 2 - 1 - p).map((p) => winkRow(String(2 * p + 1), sw(2 * p), sw(2 * p + 1), String(2 * p + 2))).join('');
  const aux = c.aux.map((a, i) => `<div class="mf-aux">
      ${key(`data-mf-key="aon${i + 1}"`, a.on !== false, 'green', 'ON', `AUX ${i + 1} ON`)}
      ${key(`data-mf-key="pre${i + 1}"`, a.pre, 'amber', a.pre ? 'PRE' : 'PST', `AUX ${i + 1}: PRE (lit) before the fader, PST after it`)}
      <div class="wr-pan mf-auxknob" style="--rot:${auxRot(a.level_db)}deg">${ELMA_KNOB}
        <input type="range" class="wr-mix-pan" data-mf="aux${i + 1}" min="${AUX_OFF}" max="${AUX_MAX}" step="0.5" value="${a.level_db}" aria-label="${esc(`AUX ${i + 1} send`)}" title="${esc(`AUX ${i + 1} ${dB(a.level_db, AUX_OFF)}`)}"${faders.online ? '' : ' disabled'}></div>
      <span class="mf-lbl">AUX ${i + 1}</span>
    </div>`).reverse().join('');
  return `<div class="mf-page mf-route-page">
    <div class="mf-winks">${winkRow('M1', wink('data-mf-key="m1"', c.m1, 'MASTER 1 (left)', true), wink('data-mf-key="m2"', c.m2, 'MASTER 2 (right)', 'green'), 'M2')}</div>
    <div class="mf-winks mf-subs">${subs}</div>
    <!-- SENS, the input trim (user, 2026-12-06: "we need a sensitivity knob here"; the M470A's SENS) -->
    <div class="mf-sens">
      <div class="wr-pan mf-auxknob" style="--rot:${sensRot(c.sens_db ?? 0)}deg">${ELMA_KNOB}
        <input type="range" class="wr-mix-pan" data-mf="sens" min="${SENS_MIN}" max="${SENS_MAX}" step="0.5" value="${c.sens_db ?? 0}" aria-label="${esc(`${c.ch} sensitivity`)}" title="${esc(`SENS ${(c.sens_db ?? 0) > 0 ? '+' : ''}${(c.sens_db ?? 0).toFixed(1)} dB (double-click: 0)`)}"${faders.online ? '' : ' disabled'}></div>
      <span class="mf-lbl">SENS</span>
    </div>
    <div class="mf-auxes">${aux}</div>
  </div>`;
}

/** One M470F; `route`: the ROUTE page showing. */
/** The channels' names on their tapes, kept in this browser (both FADERS racks share them); the names given before
 *  the tape (xtm.faders.names) carried over. */
export const names = (() => {
  const t = tapeStore('xtm.faders');
  if (!Object.keys(t.text).length) {
    try { Object.assign(t.text, JSON.parse(localStorage.getItem('xtm.faders.names') || '{}')); } catch { /* none */ }
  }
  return t;
})();

export function m470fHtml(n: number, route: boolean): string {
  const c = faders.ch(n);
  const name = `${c.stereo ? 'ST' : 'CH'} ${n}`;
  return `<section class="wbs-mod mf-mod${route ? ' mf-route' : ''}${faders.online ? '' : ' ir-idle'}" data-mf-mod="${n}" aria-label="${esc(`${route ? 'M470R router' : 'M470F fader'} ${name}`)}">
    <!-- M470F the fader, M470R its routing page (user, 2026-12-06: "M470F … f Fader", "then the M470R") -->
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${route ? 'M470R' : 'M470F'}</span></div>
    ${route ? routePage(c) : faderPage(c)}
    <!-- the inserts and their enables (user, 2026-12-06: "these should have inserts and enable switches for the
         inserts", hard-wired over MXL: the FILTERS rack's filter, then the COMPRESSOR rack's compressor) -->
    <div class="mf-inserts">
      ${key('data-mf-key="filt"', !!c.filt, 'green', 'FLT', `FILTER insert: ${filtId(n)} (FILTERS rack)`)}
      ${key('data-mf-key="comp"', !!c.comp, 'green', 'COMP', `COMPRESSOR insert: ${compId(n)} (COMPRESSOR rack), after the filter`)}
    </div>
    <!-- the channel's name, the user's to give (user, 2026-12-06: "yellow channel name here"; 2026-12-07: "this yellow
         should be a masking tape"): written, coloured or drawn on (src/modules/masking-tape.ts) -->
    ${maskingTape(names, String(n), name, { cls: 'mf-name', attrs: ` data-mf-name="${n}"` })}
    <div class="mf-foot-keys">
      <!-- SOLO bottom left, CH ON bottom right (user, 2026-12-06: "the other side of the CH ON should be SOLO") -->
      ${key('data-mf-key="solo"', !!c.solo, 'amber', 'SOLO', 'SOLO: while any channel is soloed, the masters and subs carry only the soloed ones')}
      <button type="button" class="mf-turn" data-mf-key="page" title="${route ? 'FADER page' : 'ROUTE page: MASTER, SUB, AUX'}">${route ? 'FADER' : 'ROUTE'}</button>
      <!-- CH ON at the bottom right, on both pages (user, 2026-12-06: "the CH on should be on the bottom right") -->
      <button type="button" class="wr-chon${c.on ? ' lit' : ''}" data-mf-key="on" aria-pressed="${c.on}" title="CH ON"${faders.online ? '' : ' disabled'}><span>CH ON</span></button>
    </div>
    <div class="wbs-mod-does">${route ? 'ROUTER' : 'FADER'}</div>
  </section>`;
}
