/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * A module's deep settings (user, 2026-12-04: "PRESSING and HOLDING the MODEL NUMBER should open up the deep deep
 * settings of the eq filter and compressor and pre amp with gain and overdrive … an over the rack … the module goes
 * to rack position 1, then the extended panel gets the rest of the screen").
 *
 *   PREAMP     GAIN into the module, DRIVE (a soft clip), OUTPUT after it: the stage every module has in front of
 *              it (Ward-Beck-Plugin-Core inserts `Pre`; pre_gain_db, pre_drive, out_db).
 *   the curve  measured, not drawn from a formula: the module's own DSP on a private copy (inserts.response /
 *              .transfer), its frequency response (FILTERS) or its in → out levels (DYNAMICS).
 *   SETTINGS   every control the module has, its exact value typed in.
 *
 * The panel is nine modules wide: with the module, a whole rack of ten (src/app/rack-ratio.ts).
 * Hold the model number again, press CLOSE or Escape: back to the rack.
 */
import { inserts, modelOf } from '../audio/engine/inserts';
import { racks } from '../audio/engine/racks';
import type { Ctl, InsertFace, KnobCtl, PanelItem, Setting } from './insert-rack';

const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The preamp's knobs (in front of every module). */
export const PRE_CTLS: KnobCtl[] = [
  { kind: 'knob', key: 'pre_gain_db', label: 'GAIN', min: -20, max: 40, step: 0.5, unit: 'dB', cap: 'red', fmt: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}` },
  { kind: 'knob', key: 'pre_drive', label: 'DRIVE', min: 0, max: 100, step: 1, unit: '%', cap: 'amber', fmt: (v) => `${Math.round(v)}%` },
  { kind: 'knob', key: 'out_db', label: 'OUTPUT', min: -20, max: 20, step: 0.5, unit: 'dB', cap: 'white', fmt: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}` },
];

/** Every control of a face, by its key (panel knobs and keys, or its groups). */
function controls(f: InsertFace): Map<string, { label: string; c?: Ctl; values?: string[] }> {
  const m = new Map<string, { label: string; c?: Ctl; values?: string[] }>();
  for (const i of f.panel?.items ?? [] as PanelItem[]) {
    if (i.kind === 'knob' && !m.has(i.key)) m.set(i.key, { label: i.label, c: i, values: i.values });
    if (i.kind === 'push' && !m.has(i.key)) m.set(i.key, { label: i.value === undefined ? i.label : i.label.replace(/\s*\S+$/, '') });
  }
  for (const g of f.groups) for (const c of g.ctls) if (!m.has(c.key)) m.set(c.key, { label: c.label, c });
  return m;
}

/** A setting's name from its key, as the panels engrave them: lf_gain_db → LF GAIN dB, comp_rls_s → COMP RLS s. */
const nameOf = (key: string) => key.split('_').map((w) => ({ hz: 'Hz', db: 'dB', q: 'Q', s: 's' }[w] ?? w.toUpperCase())).join(' ');

/** One setting as a row: its name, its exact value (typed), its range. */
function row(id: string, key: string, v: Setting | undefined, info: { label: string; c?: Ctl; values?: string[] } | undefined, live: boolean): string {
  const name = esc(nameOf(key));
  const dis = live ? '' : ' disabled';
  const data = `data-deep-mod="${id}" data-deep-key="${key}"`;
  let input: string, range = '';
  if (typeof v === 'boolean') {
    input = `<button type="button" class="wbs-key${v ? ' active' : ''}" ${data} data-deep-kind="flag" aria-pressed="${v}"${dis}>${v ? 'IN' : 'OUT'}</button>`;
  } else if (info?.values || typeof v === 'string') {
    const opts = info?.values ?? [String(v)];
    input = `<select ${data} data-deep-kind="word"${dis}>${opts.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  } else {
    const c = info?.c?.kind === 'knob' ? info.c : undefined;
    const steps = info?.c?.kind === 'steps' ? info.c : undefined;
    const min = c?.min ?? 0, max = c?.max ?? (steps ? steps.legends.length - 1 : undefined);
    input = `<input type="number" ${data} data-deep-kind="num" value="${typeof v === 'number' ? +v.toFixed(3) : ''}"${c || steps ? ` min="${min}" max="${max}"` : ''} step="${c?.step ?? (steps ? 1 : 'any')}"${dis}>`;
    if (c) range = `${c.min} … ${c.max}${c.unit ? ` ${c.unit}` : ''}`;
    else if (steps) range = steps.legends.join(' · ');
    if (c?.fmt && typeof v === 'number') range = `${c.fmt(v)} · ${range}`;
  }
  return `<tr title="${esc(`${info?.label ?? key} (${key})`)}"><th scope="row">${name}</th><td>${input}</td><td class="ir-deep-range">${esc(range)}</td></tr>`;
}

/** The extended panel for module `id` of face `f`; `knob` draws a knob as the rack does. */
export function deepHtml(f: InsertFace, knob: (c: KnobCtl, v: number) => string): string {
  const id = f.id, model = modelOf(id);
  const info = inserts.modules.find((x) => x.id === model);
  const s = racks.settingsOf(id);
  const live = !!racks.live(id);
  const ctls = controls(f);
  const pre = PRE_CTLS.map((c) => knob(c, typeof s[c.key] === 'number' ? (s[c.key] as number) : 0)).join('');
  const keys = Object.keys(s).filter((k) => !PRE_CTLS.some((c) => c.key === k));
  const dyn = info?.category === 'DYNAMICS';
  return `<section class="ir-deep wbs-mod" data-ir-deep="${id}" data-rack-units="9" style="--rack-units:9" aria-label="${esc(`${model} deep settings`)}">
    <header class="ir-deep-head"><b>${esc(model)}</b><span>${esc(info?.name ?? f.label)}${info ? ` · ${info.year}` : ''}</span>
      ${live ? '' : '<em>receiving nothing: pick its RECEIVER to set it</em>'}
      <button type="button" class="wbs-key" data-deep-close title="Back to the rack (Escape, or hold the model number again)">CLOSE</button></header>
    <div class="ir-deep-body">
      <div class="wbs-mod-grp ir-deep-pre${live ? '' : ' ir-idle'}" data-title="PREAMP"><div class="ir-knobs">${pre}</div>
        <p>GAIN into the module, DRIVE a soft clip (its peak kept), OUTPUT after it.</p></div>
      <div class="wbs-mod-grp ir-deep-curve" data-title="${dyn ? 'IN → OUT (1 kHz)' : 'FREQUENCY RESPONSE'}">
        <svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMid meet" data-deep-curve="${dyn ? 'transfer' : 'response'}">${grid(dyn)}<path class="ir-deep-line" d=""/></svg></div>
      <div class="wbs-mod-grp ir-deep-set" data-title="SETTINGS"><table>${keys.map((k) => row(id, k, s[k], ctls.get(k), live)).join('')}</table></div>
    </div>
  </section>`;
}

/** Response: 20 Hz … 20 kHz across (log), ±24 dB up; transfer: −60 … 0 dBFS in across and out up. */
const FREQS = Array.from({ length: 160 }, (_, i) => 20 * 1000 ** (i / 159));
const LEVELS = Array.from({ length: 21 }, (_, i) => -60 + i * 3);
const fx = (f: number) => (Math.log10(f / 20) / 3) * 600;
const ry = (db: number) => 150 - (db / 24) * 140;
const lx = (db: number) => ((db + 60) / 60) * 600;
const ly = (db: number) => 300 - ((db + 60) / 60) * 300;

function grid(dyn: boolean): string {
  if (dyn) {
    const t = [-60, -48, -36, -24, -12, 0];
    return `<g class="ir-deep-grid">${t.map((d) => `<line x1="${lx(d)}" y1="0" x2="${lx(d)}" y2="300"/><line x1="0" y1="${ly(d)}" x2="600" y2="${ly(d)}"/><text x="${lx(d) + 3}" y="296">${d}</text><text x="3" y="${ly(d) - 3}">${d}</text>`).join('')}`
      + `<line class="ir-deep-unity" x1="0" y1="300" x2="600" y2="0"/></g>`;
  }
  const f = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
  const d = [-24, -12, 0, 12, 24];
  return `<g class="ir-deep-grid">${f.map((v) => `<line x1="${fx(v)}" y1="0" x2="${fx(v)}" y2="300"/><text x="${fx(v) + 3}" y="296">${v >= 1000 ? `${v / 1000}k` : v}</text>`).join('')}`
    + `${d.map((v) => `<line x1="0" y1="${ry(v)}" x2="600" y2="${ry(v)}"${v === 0 ? ' class="ir-deep-unity"' : ''}/><text x="3" y="${ry(v) - 3}">${v > 0 ? '+' : ''}${v}</text>`).join('')}</g>`;
}

/** Measure and draw the curve (the latest settings win; one measurement at a time). */
let busy = false, again: (() => void) | null = null;
export function paintCurve(el: HTMLElement, id: string): void {
  const svg = el.querySelector<SVGSVGElement>('[data-deep-curve]');
  if (!svg) return;
  const go = async () => {
    busy = true;
    const s = racks.settingsOf(id), model = modelOf(id);
    const dyn = svg.dataset.deepCurve === 'transfer';
    const v = dyn ? await inserts.transfer(model, s, LEVELS) : await inserts.response(model, s, FREQS);
    const path = svg.querySelector('.ir-deep-line');
    if (path && v) {
      const pts = dyn ? v.map((o, i) => [lx(LEVELS[i]!), ly(Math.max(-60, Math.min(0, o)))]) : v.map((o, i) => [fx(FREQS[i]!), ry(Math.max(-24, Math.min(24, o)))]);
      path.setAttribute('d', pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x!.toFixed(1)} ${y!.toFixed(1)}`).join(''));
    }
    busy = false;
    const next = again;
    again = null;
    next?.();
  };
  if (busy) again = () => void go(); else void go();
}

/** A typed value back to the module: what it is, as the DSP wants it. */
export function deepValue(t: HTMLInputElement | HTMLSelectElement | HTMLButtonElement): [string, string, Setting] | null {
  const id = t.dataset.deepMod, key = t.dataset.deepKey, kind = t.dataset.deepKind;
  if (!id || !key) return null;
  if (kind === 'flag') return [id, key, !(racks.settingsOf(id)[key] as boolean)];
  if (kind === 'word') return [id, key, (t as HTMLSelectElement).value];
  const n = parseFloat((t as HTMLInputElement).value);
  return Number.isFinite(n) ? [id, key, n] : null;
}
