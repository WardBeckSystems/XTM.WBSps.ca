/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The deep settings of an insert module.
 *
 * Why: the user asked for it (user, 2026-12-04: "PRESSING and HOLDING the MODEL NUMBER should open up the deep deep
 * settings of the eq filter and compressor and pre amp with gain and overdrive … an over the rack … the module goes
 * to rack position 1, then the extended panel gets the rest of the screen").
 *
 *   IN / OUT   The preamp around each module, on its VU modules (user, 2026-12-06: "the gain should be on the VU
 *              module", "two drives, input drive and output drive", "the drive and out on the output module").
 *              IN = its VU, GAIN and DRIVE IN (a soft clip), before the module. OUT = its VU, DRIVE OUT and OUTPUT,
 *              after the module (Ward-Beck-Plugin-Core inserts `Pre`; pre_gain_db, pre_drive, out_drive, out_db).
 *   the curve  A measurement, not a formula. The DSP of the module runs on a private copy (inserts.response /
 *              .transfer). It shows the frequency response (FILTERS) or the in → out levels (DYNAMICS).
 *   SETTINGS   Each control of the module, with its exact value. The user can type the value.
 *
 * The layout is in modules (user: "this is 2 modules", "one module", "a VU module should always be added", "a
 * vertical meter for input and output … left and right most"):
 * the module, then IN (a VU + GAIN + DRIVE, 1 unit), the curve (4), SETTINGS (3, 1.5× its old 2: user, 2026-12-05),
 * OUT (a VU + DRIVE + OUTPUT, 1). Together they fill a rack of ten (src/app/rack-ratio.ts).
 * Each part is a circuit board (user: "the compressor insides are like a PCB … each these will have a shade of
 * green"): solder-mask green, with a different shade for each model (--pcb).
 * To go back to the rack: hold the model number again, push CLOSE, or push Escape.
 *
 * Why a separate file: insert-rack.ts draws the rack; this file draws the deep view only.
 * Used by: insert-rack.ts, module-page.ts (pcbOf) and Faders.WBSps.ca/web/mic-panel.ts.
 */
import { inserts, modelOf } from '../audio/engine/inserts';
import { racks } from '../audio/engine/racks';
import type { Ctl, InsertFace, KnobCtl, PanelItem, Setting } from './insert-face';
import { DM_GREEN, DM_GREEN_OFF, DM_RED, DM_RED_OFF, dotNameSvg } from '../views/xtm/lib/dot-name';
import { renderDotMatrix } from '../views/xtm/lib/dot-matrix';

/** Escapes text for HTML. Why: names and values go into the markup. */
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The knobs of the preamp IN (before the module). */
const IN_CTLS: KnobCtl[] = [
  { kind: 'knob', key: 'pre_gain_db', label: 'GAIN', min: -20, max: 40, step: 0.5, unit: 'dB', cap: 'red', fmt: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}` },
  { kind: 'knob', key: 'pre_drive', label: 'DRIVE', min: 0, max: 100, step: 1, unit: '%', cap: 'amber', fmt: (v) => `${Math.round(v)}%` },
];
/** The knobs of the preamp OUT (after the module). */
const OUT_CTLS: KnobCtl[] = [
  { kind: 'knob', key: 'out_drive', label: 'DRIVE', min: 0, max: 100, step: 1, unit: '%', cap: 'amber', fmt: (v) => `${Math.round(v)}%` },
  { kind: 'knob', key: 'out_db', label: 'OUTPUT', min: -20, max: 20, step: 0.5, unit: 'dB', cap: 'white', fmt: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}` },
];
/** All knobs of the preamp. Why: the SETTINGS list leaves them out, and insert-rack.ts reads them. */
export const PRE_CTLS: KnobCtl[] = [...IN_CTLS, ...OUT_CTLS];

/** Gives each control of a face, by its key (the knobs and keys of the panel, or its groups). Why: a SETTINGS row shows the range and label of its control. */
function controls(f: InsertFace): Map<string, { label: string; c?: Ctl; values?: string[] }> {
  const m = new Map<string, { label: string; c?: Ctl; values?: string[] }>();
  for (const i of f.panel?.items ?? [] as PanelItem[]) {
    if (i.kind === 'knob' && !m.has(i.key)) m.set(i.key, { label: i.label, c: i, values: i.values });
    if (i.kind === 'push' && !m.has(i.key)) m.set(i.key, { label: i.value === undefined ? i.label : i.label.replace(/\s*\S+$/, '') });
  }
  for (const g of f.groups) for (const c of g.ctls) if (!m.has(c.key)) m.set(c.key, { label: c.label, c });
  return m;
}

/** Gives the name of a setting from its key, as the panels engrave it: lf_gain_db → LF GAIN dB, comp_rls_s → COMP RLS s. */
const nameOf = (key: string) => key.split('_').map((w) => ({ hz: 'Hz', db: 'dB', q: 'Q', s: 's' }[w] ?? w.toUpperCase())).join(' ');

/** Gives the shade of PCB green of a model: hue 125 … 165, a darker or lighter board. Why: each model has its own shade, always the same. */
export function pcbOf(model: string): string {
  let h = 0;
  for (const c of model) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${125 + (h % 41)} ${48 + ((h >> 6) % 22)}% ${17 + ((h >> 11) % 9)}%)`;
}

/** The width of a value screen, in characters. */
const SCREEN_COLS = 6;
/**
 * Gives a value on a dot-matrix screen. It is green when the user can set it, and red when the module is not live.
 * The input field is on top of the screen. It does not show until the user types (or opens its list), so a click on
 * the screen sets the value.
 *
 * Why: the user asked for it (user, 2026-12-05: "use the dot matrix here with red"; then "if the number is editable
 * it should be GREEN").
 */
const screen = (text: string, field: string, editable: boolean) => {
  const t = text.toUpperCase();
  const [on, off] = editable ? [DM_GREEN, DM_GREEN_OFF] : [DM_RED, DM_RED_OFF];
  // Align to the right, as a number. A longer word uses the scrolling screen.
  const svg = t.length > SCREEN_COLS ? dotNameSvg(t, SCREEN_COLS, editable ? 'green' : 'red')
    : `<svg viewBox="-0.8 -0.8 ${(SCREEN_COLS * 6.2 + 0.4).toFixed(1)} 7.6" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">${renderDotMatrix(t.padStart(SCREEN_COLS), 0, 0, 1, on, off)}</svg>`;
  return `<span class="ir-deep-scr${editable ? ' ir-deep-edit' : ''}"><span class="dm-name" style="--dm-cols:${SCREEN_COLS}" title="${esc(text)}">${svg}</span>${field}</span>`;
};

/** Gives one setting as a table row: its name, its exact value (the user can type it) and its range. */
function row(id: string, key: string, v: Setting | undefined, info: { label: string; c?: Ctl; values?: string[] } | undefined, live: boolean): string {
  const name = esc(nameOf(key));
  const dis = live ? '' : ' disabled';
  const data = `data-deep-mod="${id}" data-deep-key="${key}"`;
  let input: string, range = '';
  if (typeof v === 'boolean') {
    input = `<button type="button" class="wbs-key${v ? ' active' : ''}" ${data} data-deep-kind="flag" aria-pressed="${v}"${dis}>${v ? 'IN' : 'OUT'}</button>`;
  } else if (info?.values || typeof v === 'string') {
    const opts = info?.values ?? [String(v)];
    input = screen(String(v ?? ''), `<select ${data} data-deep-kind="word"${dis}>${opts.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`, live);
  } else {
    const c = info?.c?.kind === 'knob' ? info.c : undefined;
    const steps = info?.c?.kind === 'steps' ? info.c : undefined;
    const min = c?.min ?? 0, max = c?.max ?? (steps ? steps.legends.length - 1 : undefined);
    const shown = typeof v === 'number' ? String(+v.toFixed(3)) : '';
    input = screen(shown, `<input type="number" ${data} data-deep-kind="num" value="${shown}"${c || steps ? ` min="${min}" max="${max}"` : ''} step="${c?.step ?? (steps ? 1 : 'any')}"${dis}>`, live);
    if (c) range = `${c.min} … ${c.max}${c.unit ? ` ${c.unit}` : ''}`;
    else if (steps) range = steps.legends.join(' · ');
    if (c?.fmt && typeof v === 'number') range = `${c.fmt(v)} · ${range}`;
  }
  return `<tr title="${esc(`${info?.label ?? key} (${key})`)}"><th scope="row">${name}${range ? `<small>${esc(range)}</small>` : ''}</th><td>${input}</td></tr>`;
}

/**
 * Gives the deep view of face `f`: the modules that come after it. `knob` draws a knob as the rack does. `vu` draws
 * the vane VU.
 *
 * Why: insert-rack.ts calls it when the user holds the model number of a module.
 */
export function deepHtml(f: InsertFace, knob: (c: KnobCtl, v: number) => string, vu: () => string, rx = ''): string {
  const id = f.id, model = modelOf(id);
  const info = inserts.modules.find((x) => x.id === model);
  const s = racks.settingsOf(id);
  const live = !!racks.live(id);
  const ctls = controls(f);
  const knobs = (cs: KnobCtl[]) => cs.map((c) => knob(c, typeof s[c.key] === 'number' ? (s[c.key] as number) : 0)).join('');
  const keys = Object.keys(s).filter((k) => !PRE_CTLS.some((c) => c.key === k));
  const dyn = info?.category === 'DYNAMICS';
  const board = (units: number, cls: string, label: string, body: string, foot: string) =>
    `<section class="ir-deep ir-pcb wbs-mod ${cls}" data-ir-deep="${id}" data-rack-units="${units}" style="--rack-units:${units};--pcb:${pcbOf(model)}" aria-label="${esc(`${model} ${label}`)}">
      <div class="wbs-mod-top"><span>${esc(model)}</span><span>${esc(label)}</span></div>${body}<div class="ir-pcb-foot">${esc(foot)}</div></section>`;
  const meter = (io: 'in' | 'out') => board(1, 'ir-deep-vu', io.toUpperCase(),
    `<div class="ir-deep-vane" data-deep-vu="${id}" data-io="${io}">${vu()}</div>
     <div class="ir-knobs ir-deep-pre${live ? '' : ' ir-idle'}">${knobs(io === 'in' ? IN_CTLS : OUT_CTLS)}</div>${io === 'in' && rx ? `<div class="ir-deep-rx">${rx}</div>` : ''}`, io === 'in' ? 'INPUT' : 'OUTPUT');
  return meter('in')
    + board(4, 'ir-deep-curve', info ? `${info.name} · ${info.year}` : f.label,
      `<div class="ir-deep-graph"><b>${dyn ? 'IN → OUT (1 kHz)' : 'FREQUENCY RESPONSE'}</b>${live ? '' : '<em>receiving nothing: pick its RECEIVER to set it</em>'}
        <button type="button" class="wbs-key" data-module-page="${esc(model)}" title="The module's back end, its repo and the consoles it came from">BACK END</button>
        <button type="button" class="wbs-key" data-deep-close title="Back to the bucket (Escape, or hold the model number again)">CLOSE</button></div>
        <svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMid meet" data-deep-curve="${dyn ? 'transfer' : 'response'}">${grid(dyn)}<path class="ir-deep-line" d=""/></svg>`, dyn ? 'TRANSFER' : 'RESPONSE')
    + board(3, 'ir-deep-set', 'SET', `<table>${keys.map((k) => row(id, k, s[k], ctls.get(k), live)).join('')}</table>`, 'SETTINGS')
    + meter('out');
}

/**
 * The axes of the curve. Response: 20 Hz … 20 kHz across (log), ±24 dB up. Transfer: −60 … 0 dBFS, in across and
 * out up.
 */
const FREQS = Array.from({ length: 160 }, (_, i) => 20 * 1000 ** (i / 159));
const LEVELS = Array.from({ length: 21 }, (_, i) => -60 + i * 3);
const fx = (f: number) => (Math.log10(f / 20) / 3) * 600;
const ry = (db: number) => 150 - (db / 24) * 140;
const lx = (db: number) => ((db + 60) / 60) * 600;
const ly = (db: number) => 300 - ((db + 60) / 60) * 300;

/** Gives the grid of the curve: transfer (DYNAMICS) or response. */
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

/** True while a measurement runs; `again` is the next measurement that waits. */
let busy = false, again: (() => void) | null = null;
/**
 * Measures and draws the curve. Only one measurement runs at a time. The latest settings win.
 *
 * Why: insert-rack.ts calls it at each change of a setting. A measurement takes time, so changes must not queue up.
 */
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

/**
 * Changes a typed value into the value that the DSP wants: [module id, key, value]. Returns null when it is not a value.
 *
 * Why: insert-rack.ts sends the value of a SETTINGS row to the module with it.
 */
export function deepValue(t: HTMLInputElement | HTMLSelectElement | HTMLButtonElement): [string, string, Setting] | null {
  const id = t.dataset.deepMod, key = t.dataset.deepKey, kind = t.dataset.deepKind;
  if (!id || !key) return null;
  if (kind === 'flag') return [id, key, !(racks.settingsOf(id)[key] as boolean)];
  if (kind === 'word') return [id, key, (t as HTMLSelectElement).value];
  const n = parseFloat((t as HTMLInputElement).value);
  return Number.isFinite(n) ? [id, key, n] : null;
}
