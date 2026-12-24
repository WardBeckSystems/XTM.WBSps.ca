/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The faces of the rack of a place: ten modules (as on the STAGE, PLACE.STAGE.WBSps.ca/web/faces.ts, with one master).
 *
 *   M456   The place, eight units wide. The set (set.ts) fills the face, and its name is at the foot.
 *   M456B  POSITION: the picked position. Its yellow name, a red input selector, a red WHAT (what stands there,
 *          props.ts), BACK / NEXT, LEVEL, a signal lamp, ON.
 *   M477   RETURN: FORMAT 2.0 / 4.0 / 5.1, its VU (Volume Unit), RETURN LEVEL. The mix of the place, wbs-<place>-mix: the return from
 *          the PA (Public Address) system (user, 2026-12-10: "this really isnt a master level... its actually a return... from the pa system",
 *          "the console creates the master"). The ids and the API (Application Programming Interface) keys stay MASTER / mlv.
 *
 * Why a separate file: view.ts controls the rack; this file only draws the faces. Used by: view.ts, editor.ts and
 * the faces of PLACE.STAGE.
 */

import { wallHtml } from './wall-clock';
import { demoScrew } from './meter-column';
import type { Panel, PanelKnob } from '../insert-rack';
import { panelHtml, vuSize } from '../insert-rack';
import { racks } from '../../audio/engine/racks';
import { flowOptions } from '../flow-options';
import { sharedOptions } from '../../views/xtm/lib/lazy-options';
import { FORMATS, LEVEL, OWN_MIXES, formatDecibels, type PlaceClient, type PlaceProperties } from './client';
import { PROPERTIES } from './props';
import { layersHtml, banksHtml } from './layers';
import type { Place } from './set';
import { PAN_LAW, PUSH_LAW, PICK_LAW, pushRot } from '../elma-knob';

/** The width of one module panel in millimetres. */
export const STRIP = 40.64;
/** Escapes text for HTML (HyperText Markup Language). Why: names and flow labels go into the markup; editor.ts uses it too. */
export const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** Gives the LEVEL knob of a position. */
export const levelKnob = (): PanelKnob => ({
  kind: 'knob', key: 'lv', label: 'LEVEL (how tall it stands)', at: [STRIP / 2, 66], d: 14, min: LEVEL[0], max: LEVEL[1], step: 0.5, unit: 'dB',
  scale: [[-60, 'OFF'], [-20, '-20'], [0, '0'], [10, '+10']], fmt: formatDecibels,
});
/** Gives the RETURN LEVEL knob of the M477. */
export const masterKnob = (): PanelKnob => ({
  kind: 'knob', key: 'mlv', label: 'RETURN LEVEL', at: [STRIP / 2, 30], d: 12, min: LEVEL[0], max: LEVEL[1], step: 0.5, unit: 'dB',
  scale: [[-60, 'OFF'], [-20, '-20'], [0, '0'], [10, '+10']], fmt: formatDecibels,
});

/**
 * Gives one of PAN / PUSH / PICK, the three knobs of the M470F (user, 2026-12-09: "this needs the pan push pull
 * controls"; PICK was PULL: user, 2026-12-10 "pan push and PICK not pull"). They set the x, the depth (closer … away)
 * and the height of the position, each −1 … +1, with the knob centred at 0.
 */
const three = (key: 'pan' | 'push' | 'pull', across: number, label: string): PanelKnob => ({
  kind: 'knob', key, label, at: [across, 41], d: 7, min: -1, max: 1, step: 0.02, unit: '', scale: [], fmt: (value: number) => value.toFixed(2),
  arc: key === 'pan' ? [-135, 135] : [pushRot(-1), pushRot(1)],
});
/** The PAN / PUSH / PICK knobs of the position panel. */
export const PAN_PUSH_PICK = {
  pan: three('pan', STRIP / 2 - 12, 'PAN: left … right'),
  push: three('push', STRIP / 2, 'PUSH: F front, closer … B back, away'),
  pull: three('pull', STRIP / 2 + 12, 'PICK: C ceiling … F floor'),
};
/** Gives the PUSH of a position from its depth y (the [far, near] of the place). depthOfPush is the inverse (as pushOf / depthOf on the M470F). */
export const pushOfDepth = (depth: number, [far, near]: [number, number]) => Math.max(-1, Math.min(1, 1 - (2 * (depth - far)) / (near - far)));
export const depthOfPush = (push: number, [far, near]: [number, number]) => far + ((1 - push) / 2) * (near - far);

/** The centre of the panel. */
const cx = STRIP / 2;
/** The panel of the M456B POSITION. */
const positionPanel: Panel = {
  w: STRIP, top: 128, bottom: 8, items: [
    { kind: 'html', key: 'name', at: [cx, 121], w: 38 },
    { kind: 'html', key: 'in', at: [cx, 110], w: 38 },
    { kind: 'html', key: 'what', at: [cx, 99.5], w: 38 },
    { kind: 'push', key: 'prev', label: 'the position before', at: [cx - 9, 89], d: 7, colour: 'black' },
    { kind: 'text', at: [cx - 9, 82.5], s: 'BACK', size: 2.1 },
    { kind: 'push', key: 'next', label: 'the next position', at: [cx + 9, 89], d: 7, colour: 'black' },
    { kind: 'text', at: [cx + 9, 82.5], s: 'NEXT', size: 2.1 },
    { ...levelKnob(), at: [cx, 67] }, { kind: 'text', at: [cx, 52.5], s: 'LEVEL', size: 2.1 },
    { kind: 'html', key: 'panlaw', at: [cx - 12, 41], w: 9 }, { kind: 'html', key: 'pushlaw', at: [cx, 41], w: 9 }, { kind: 'html', key: 'picklaw', at: [cx + 12, 41], w: 9 },
    PAN_PUSH_PICK.pan, PAN_PUSH_PICK.push, PAN_PUSH_PICK.pull,
    { kind: 'text', at: [cx - 12, 31.5], s: 'PAN', size: 1.9 }, { kind: 'text', at: [cx, 31.5], s: 'PUSH', size: 1.9 }, { kind: 'text', at: [cx + 12, 31.5], s: 'PICK', size: 1.9 },
    { kind: 'led', label: 'the position has signal', at: [cx - 11, 24], colour: 'green', meter: 'sig' },
    { kind: 'push', key: 'on', label: 'the position ON (off: it stands but is not heard)', at: [cx, 24], d: 8, colour: 'white' },
    { kind: 'text', at: [cx, 16.5], s: 'ON', size: 2.1 },
  ],
};

/** The size of the VU on this panel. */
const [VU_WIDTH, VU_HEIGHT] = vuSize(STRIP);
/** The panel of the M477 RETURN. */
const masterPanel: Panel = {
  w: STRIP, top: 128, bottom: 8, items: [
    { kind: 'vu', at: [cx - 7, 118 - VU_HEIGHT / 2], w: VU_WIDTH, h: VU_HEIGHT, meter: 'out' },
    ...FORMATS.flatMap((format, index) => [
      { kind: 'push' as const, key: 'fmt', label: `FORMAT ${format}`, at: [cx + 11, 112 - index * 15] as [number, number], d: 7, colour: 'black' as const, value: index },
      { kind: 'text' as const, at: [cx + 11, 105.8 - index * 15] as [number, number], s: format, size: 2.2 },
    ]),
    masterKnob(), { kind: 'text', at: [cx, 14.5], s: 'RETURN LEVEL', size: 2.1 },
  ],
};

/** Gives a red input selector: any MXL (Media eXchange Layer) flow except the mix of a place. */
function pick(client: PlaceClient, position: number, current: string, label: string): string {
  const { attribute: attributes, options: options } = flowOptions('venue', (flow) => OWN_MIXES.test(flow.id), current);
  const lost = current && !racks.flows.some((flow) => flow.id === current) ? `<option value="${escapeHtml(current)}" selected>${escapeHtml(label || current)}</option>` : '';
  return `<select class="ir-rx-pick"${attributes} data-vn-input="${position}" data-dm-cols="8" data-dm-rows="2" aria-label="${escapeHtml(`POSITION ${position} source`)}"${client.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it does the mixing"'}><option value="">${client.online ? `POS ${position} —` : 'no TAP'}</option>${lost}${options}</select>`;
}

/** Gives the M456 module with the canvas of the set. Why: view.ts draws it first in the rack. */
export const setHtml = (place: Place, title: string): string => `<section class="wbs-mod vn-mod vn-set vn-${place.key}" data-rack-units="8" aria-label="M456 ${place.name}" title="${escapeHtml(title)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M456</span></div>
    <div class="vn-screen"><canvas></canvas>${wallHtml()}</div>
    ${layersHtml()}${banksHtml()}<div class="wbs-mod-does">${place.name}</div>${demoScrew()}
  </section>`;

/**
 * Gives a red WHAT selector: what stands at the position, drawn on its mark.
 * Why: the list of PROPERTIES is shared (lazy-options.ts, #38). A closed picker holds only its picked thing, not ~60 options.
 */
const what = (placeProperties: PlaceProperties, position: number): string => {
  const { attribute: attributes, options: options } = sharedOptions('vn-what', () => PROPERTIES.map((property) => ({ value: property, html: `<option value="${property}">${property}</option>` })), 'props', placeProperties.of(position));
  return `<select class="ir-rx-pick" data-vn-what="${position}" data-dm-cols="8"${attributes} aria-label="${escapeHtml(`POSITION ${position}: what stands there`)}">${options}</select>`;
};

/** Gives the M456B POSITION module for position n. Why: view.ts draws it for the picked position. */
export function positionHtml(client: PlaceClient, placeProperties: PlaceProperties, position: number, depth: [number, number] = [1, -1]): string {
  const positionState = client.position(position);
  const state = { lv: positionState.level_db, on: positionState.on, prev: false, next: false, pan: positionState.x, push: pushOfDepth(positionState.y, depth), pull: -(positionState.z ?? 0) };
  const html = {
    name: `<span class="vn-name" data-vn-name="${position}" role="button" tabindex="0" title="Name position ${position}"></span>`,
    in: pick(client, position, positionState.flow, positionState.label),
    what: what(placeProperties, position),
    panlaw: PAN_LAW, pushlaw: PUSH_LAW, picklaw: PICK_LAW,
  };
  return `<div class="ir-slot vn-slot" data-rack-units="1" data-vn-slot="pos">
    <section class="wbs-mod ir-mod vn-mod" data-vn="POS" aria-label="M456B POSITION ${position}" title="${escapeHtml(client.state.error || `M456B POSITION ${position}: the one picked`)}">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M456B</span></div>
      <div class="wbs-mod-grp ir-panel-grp${client.online ? '' : ' ir-idle'}">${panelHtml({ id: 'POS' }, positionPanel, state, html)}</div>
      <div class="wbs-mod-does">POSITION</div>
    </section></div>`;
}

/** Gives the M477 RETURN module. Why: view.ts draws it at the end of the rack. */
export function masterHtml(client: PlaceClient, place: Place): string {
  const master = client.state.master;
  const state = { fmt: Math.max(0, FORMATS.indexOf(master.format)), mlv: master.master_db };
  return `<div class="ir-slot vn-slot" data-rack-units="1" data-vn-slot="master">
    <section class="wbs-mod ir-mod vn-mod" data-vn="MASTER" aria-label="M477 RETURN" title="${escapeHtml(`M477 Return: what leaves the ${place.name}'s speakers, a ${master.format} mix, transmitted as ${master.out_flow}`)}">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M477</span></div>
      <div class="wbs-mod-grp ir-panel-grp${client.online ? '' : ' ir-idle'}">${panelHtml({ id: 'MASTER' }, masterPanel, state)}</div>
      <div class="wbs-mod-does">RETURN</div>
    </section></div>`;
}
