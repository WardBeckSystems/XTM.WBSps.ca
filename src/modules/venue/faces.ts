/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A place's rack, ten modules (the STAGE's, PLACE.STAGE.WBSps.ca/web/faces.ts, with one master):
 *
 *   M456   the place, eight wide: the set (set.ts) fills the face, its name at the foot
 *   M456B  POSITION  the one picked: its yellow name, a red input selector, a red WHAT (what stands there, props.ts),
 *                    BACK / NEXT, LEVEL, a signal lamp, ON
 *   M477   RETURN    FORMAT 2.0 / 4.0 / 5.1, its VU, RETURN LEVEL; the place's mix, wbs-<place>-mix: the return from the PA (user, 2026-12-10: "this really isnt a master level... its actually a return... from the pa system", "the console creates the master"); ids and
 *                    API keys stay MASTER / mlv
 */

import { demoScrew } from './meter-column';
import type { Panel, PanelKnob } from '../insert-rack';
import { panelHtml, vuSize } from '../insert-rack';
import { racks } from '../../audio/engine/racks';
import { FORMATS, LEVEL, OWN_MIXES, fmtDb, type PlaceClient, type PlaceProps } from './client';
import { PROPS } from './props';
import type { Place } from './set';

export const STRIP = 40.64;
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export const levelKnob = (): PanelKnob => ({
  kind: 'knob', key: 'lv', label: 'LEVEL (how tall it stands)', at: [STRIP / 2, 66], d: 14, min: LEVEL[0], max: LEVEL[1], step: 0.5, unit: 'dB',
  scale: [[-60, 'OFF'], [-20, '-20'], [0, '0'], [10, '+10']], fmt: fmtDb,
});
export const masterKnob = (): PanelKnob => ({
  kind: 'knob', key: 'mlv', label: 'RETURN LEVEL', at: [STRIP / 2, 30], d: 12, min: LEVEL[0], max: LEVEL[1], step: 0.5, unit: 'dB',
  scale: [[-60, 'OFF'], [-20, '-20'], [0, '0'], [10, '+10']], fmt: fmtDb,
});

/** PAN / PUSH / PICK (was PULL: user, 2026-12-10 "pan push and PICK not pull"), the M470F's three (user, 2026-12-09: "this needs the pan push pull controls"): the position's x,
 *  its depth (closer … away) and its height, each −1 … +1, the knob centred at 0 */
const three = (key: 'pan' | 'push' | 'pull', x: number, label: string): PanelKnob => ({
  kind: 'knob', key, label, at: [x, 41], d: 7, min: -1, max: 1, step: 0.02, unit: '', scale: [], fmt: (v: number) => v.toFixed(2),
});
export const PPP = {
  pan: three('pan', STRIP / 2 - 12, 'PAN: left … right'),
  push: three('push', STRIP / 2, 'PUSH: closer … away'),
  pull: three('pull', STRIP / 2 + 12, 'PICK: up off the floor (left) … down (right)'),
};
/** a position's PUSH from its depth y (the place's [far, near]), and back (the M470F's pushOf / depthOf) */
export const pushOfY = (y: number, [far, near]: [number, number]) => Math.max(-1, Math.min(1, 1 - (2 * (y - far)) / (near - far)));
export const yOfPush = (v: number, [far, near]: [number, number]) => far + ((1 - v) / 2) * (near - far);

const cx = STRIP / 2;
const positionPanel: Panel = {
  w: STRIP, top: 128, bottom: 8, items: [
    { kind: 'html', key: 'name', at: [cx, 121], w: 34 },
    { kind: 'html', key: 'in', at: [cx, 110], w: 34 },
    { kind: 'html', key: 'what', at: [cx, 99.5], w: 34 },
    { kind: 'push', key: 'prev', label: 'the position before', at: [cx - 9, 89], d: 7, colour: 'black' },
    { kind: 'text', at: [cx - 9, 82.5], s: 'BACK', size: 2.1 },
    { kind: 'push', key: 'next', label: 'the next position', at: [cx + 9, 89], d: 7, colour: 'black' },
    { kind: 'text', at: [cx + 9, 82.5], s: 'NEXT', size: 2.1 },
    { ...levelKnob(), at: [cx, 67] }, { kind: 'text', at: [cx, 52.5], s: 'LEVEL', size: 2.1 },
    PPP.pan, PPP.push, PPP.pull,
    { kind: 'text', at: [cx - 12, 35], s: 'PAN', size: 1.9 }, { kind: 'text', at: [cx, 35], s: 'PUSH', size: 1.9 }, { kind: 'text', at: [cx + 12, 35], s: 'PICK', size: 1.9 },
    { kind: 'led', label: 'the position has signal', at: [cx - 11, 24], colour: 'green', meter: 'sig' },
    { kind: 'push', key: 'on', label: 'the position ON (off: it stands but is not heard)', at: [cx, 24], d: 8, colour: 'white' },
    { kind: 'text', at: [cx, 16.5], s: 'ON', size: 2.1 },
  ],
};

const [VW, VH] = vuSize(STRIP);
const masterPanel: Panel = {
  w: STRIP, top: 128, bottom: 8, items: [
    { kind: 'vu', at: [cx - 7, 118 - VH / 2], w: VW, h: VH, meter: 'out' },
    ...FORMATS.flatMap((f, i) => [
      { kind: 'push' as const, key: 'fmt', label: `FORMAT ${f}`, at: [cx + 11, 112 - i * 15] as [number, number], d: 7, colour: 'black' as const, value: i },
      { kind: 'text' as const, at: [cx + 11, 105.8 - i * 15] as [number, number], s: f, size: 2.2 },
    ]),
    masterKnob(), { kind: 'text', at: [cx, 14.5], s: 'RETURN LEVEL', size: 2.1 },
  ],
};

/** A red input selector: any MXL flow but a place's own mix. */
function pick(c: PlaceClient, n: number, cur: string, label: string): string {
  const opts = racks.flows.filter((f) => !OWN_MIXES.test(f.id))
    .map((f) => `<option value="${esc(f.id)}"${f.id === cur ? ' selected' : ''} title="${esc(`${f.domain} · ${f.channels} ch`)}">${esc(f.label)} (${f.channels})</option>`).join('');
  const lost = cur && !racks.flows.some((f) => f.id === cur) ? `<option value="${esc(cur)}" selected>${esc(label || cur)}</option>` : '';
  return `<select class="ir-rx-pick" data-vn-input="${n}" data-dm-cols="8" data-dm-rows="2" aria-label="${esc(`POSITION ${n} source`)}"${c.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it does the mixing"'}><option value="">${c.online ? `POS ${n} —` : 'no TAP'}</option>${lost}${opts}</select>`;
}

export const setHtml = (pl: Place, title: string): string => `<section class="wbs-mod vn-mod vn-set vn-${pl.key}" data-rack-units="8" aria-label="M456 ${pl.name}" title="${esc(title)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M456</span></div>
    <div class="vn-screen"><canvas></canvas></div>
    <div class="wbs-mod-does">${pl.name}</div>${demoScrew()}
  </section>`;

/** A red WHAT selector: what stands at the position, drawn on its mark. */
const what = (props: PlaceProps, n: number): string => {
  const cur = props.of(n);
  return `<select class="ir-rx-pick" data-vn-what="${n}" data-dm-cols="8" aria-label="${esc(`POSITION ${n}: what stands there`)}">${PROPS.map((p) => `<option value="${p}"${p === cur ? ' selected' : ''}>${p}</option>`).join('')}</select>`;
};

export function positionHtml(c: PlaceClient, props: PlaceProps, n: number, depth: [number, number] = [1, -1]): string {
  const p = c.pos(n);
  const s = { lv: p.level_db, on: p.on, prev: false, next: false, pan: p.x, push: pushOfY(p.y, depth), pull: -(p.z ?? 0) };
  const html = {
    name: `<span class="vn-name" data-vn-name="${n}" role="button" tabindex="0" title="Name position ${n}"></span>`,
    in: pick(c, n, p.flow, p.label),
    what: what(props, n),
  };
  return `<div class="ir-slot vn-slot" data-rack-units="1" data-vn-slot="pos">
    <section class="wbs-mod ir-mod vn-mod" data-vn="POS" aria-label="M456B POSITION ${n}" title="${esc(c.s.error || `M456B POSITION ${n}: the one picked`)}">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M456B</span></div>
      <div class="wbs-mod-grp ir-panel-grp${c.online ? '' : ' ir-idle'}">${panelHtml({ id: 'POS' }, positionPanel, s, html)}</div>
      <div class="wbs-mod-does">POSITION</div>
    </section></div>`;
}

export function masterHtml(c: PlaceClient, pl: Place): string {
  const x = c.s.master;
  const s = { fmt: Math.max(0, FORMATS.indexOf(x.format)), mlv: x.master_db };
  return `<div class="ir-slot vn-slot" data-rack-units="1" data-vn-slot="master">
    <section class="wbs-mod ir-mod vn-mod" data-vn="MASTER" aria-label="M477 RETURN" title="${esc(`M477 Return: what leaves the ${pl.name}'s speakers, a ${x.format} mix, transmitted as ${x.out_flow}`)}">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M477</span></div>
      <div class="wbs-mod-grp ir-panel-grp${c.online ? '' : ' ir-idle'}">${panelHtml({ id: 'MASTER' }, masterPanel, s)}</div>
      <div class="wbs-mod-does">RETURN</div>
    </section></div>`;
}
