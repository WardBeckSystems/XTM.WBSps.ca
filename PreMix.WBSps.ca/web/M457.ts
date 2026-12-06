/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * M457 4×2 Pre-Mixer (1975|8), set upright: the real one lies in a tray, four channels across, each a concentric
 * SENSITIVITY / MIXER LEVEL knob and the A and B assign switches (user, 2026-12-06: "4 plus a summing point so that's
 * 4 modules wide"). Here each channel a module's width, top to bottom:
 *
 *   INPUT n       a red input selector: the source, any MXL flow (user: "each needs a red input selector source")
 *   SENSITIVITY   the preamplifier's trim, −15 … +15 dB (the manual: a 30 dB range)
 *   MIXER LEVEL   OFF … +10 dB (the manual: normally with 10 dB "in hand")
 *   signal lamp   lit while the input has level
 *   A · B         assign the input to summing bus A, B or both
 *
 * The two buses go to the M457A's summing point; the TAP transmits each too (wbs-premix-m457-a …).
 */

import type { Panel, PanelItem, PanelKnob } from '../../src/modules/insert-rack';
import { panelHtml } from '../../src/modules/insert-rack';
import { racks } from '../../src/audio/engine/racks';
import { premix, OWN, type Mixer } from './premix';

export const STRIP = 40.64;
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const dB = (v: number) => (v <= -60 ? 'OFF' : `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`);

export const sensKnob = (n: number, cx: number): PanelKnob => ({
  kind: 'knob', key: `s${n}`, label: `SENSITIVITY ${n}`, at: [cx, 90], d: 10, min: -15, max: 15, step: 0.5, unit: 'dB',
  scale: [[-15, '-15'], [0, '0'], [15, '+15']], fmt: dB,
});
export const levelKnob = (n: number, cx: number): PanelKnob => ({
  kind: 'knob', key: `l${n}`, label: `MIXER LEVEL ${n}`, at: [cx, 58], d: 13, min: -60, max: 10, step: 0.5, unit: 'dB',
  scale: [[-60, 'OFF'], [-20, '-20'], [0, '0'], [10, '+10']], fmt: dB,
});

const strip = (n: number): PanelItem[] => {
  const cx = (n - 1) * STRIP + STRIP / 2;
  return [
    { kind: 'text', at: [cx, 122], s: `INPUT ${n}`, size: 2.3 },
    { kind: 'html', key: `in${n}`, at: [cx, 113], w: 34 },
    sensKnob(n, cx), { kind: 'text', at: [cx, 77.5], s: 'SENSITIVITY', size: 2.1 },
    levelKnob(n, cx), { kind: 'text', at: [cx, 42.5], s: 'MIXER LEVEL', size: 2.1 },
    { kind: 'led', label: `input ${n} has level`, at: [cx, 35], colour: 'green', meter: `sig${n}` },
    { kind: 'push', key: `a${n}`, label: `INPUT ${n} to bus A`, at: [cx - 8, 22], d: 8, colour: 'white' },
    { kind: 'push', key: `b${n}`, label: `INPUT ${n} to bus B`, at: [cx + 8, 22], d: 8, colour: 'white' },
    { kind: 'text', at: [cx - 8, 14.5], s: 'A', size: 2.4 }, { kind: 'text', at: [cx + 8, 14.5], s: 'B', size: 2.4 },
  ];
};
export const M457_PANEL: Panel = { w: STRIP * 4, top: 128, bottom: 8, items: [1, 2, 3, 4].flatMap(strip) };

/** A red input selector: any MXL flow but the rack's own outputs. */
export function pick(attrs: string, cur: string, label: string, name: string): string {
  const opts = racks.flows.filter((f) => !OWN.includes(f.id))
    .map((f) => `<option value="${esc(f.id)}"${f.id === cur ? ' selected' : ''} title="${esc(`${f.domain} · ${f.channels} ch`)}">${esc(f.label)} (${f.channels})</option>`).join('');
  const lost = cur && !racks.flows.some((f) => f.id === cur) ? `<option value="${esc(cur)}" selected>${esc(label || cur)}</option>` : '';
  return `<select class="ir-rx-pick" ${attrs} data-dm-cols="8" data-dm-rows="2" aria-label="${esc(`${name} source`)}"${premix.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it does the mixing"'}><option value="">${premix.online ? `${name} —` : 'no TAP'}</option>${lost}${opts}</select>`;
}

export function m457Html(id: string): string {
  const m: Mixer = premix.mixer(id);
  const s: Record<string, number | boolean> = {};
  const html: Record<string, string> = {};
  m.inputs.forEach((i, k) => {
    const n = k + 1;
    Object.assign(s, { [`s${n}`]: i.sens_db, [`l${n}`]: i.level_db, [`a${n}`]: i.a, [`b${n}`]: i.b });
    html[`in${n}`] = pick(`data-pm-mixer="${id}" data-pm-input="${n}"`, i.flow, i.label, `INPUT ${n}`);
  });
  const nr = id.split('.')[1];
  return `<div class="ir-slot pm-slot" data-rack-units="4" style="width:700px;min-width:700px">
    <section class="wbs-mod ir-mod pm-mod" data-pm="${id}" style="--rack-units:4" aria-label="${esc(`M457${nr ? ` #${nr}` : ''} 4x2 Pre-Mixer`)}" title="${esc(m.error || 'M457 4×2 Pre-Mixer (1975|8): four inputs onto summing buses A and B')}">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M457</span></div>
      <div class="wbs-mod-grp ir-panel-grp${premix.online ? '' : ' ir-idle'}">${panelHtml({ id }, M457_PANEL, s, html)}</div>
      <div class="wbs-mod-does">${m.error ? `<span class="pm-err">${esc(m.error)}</span>` : '4×2 Pre-Mixer'}</div>
    </section></div>`;
}
