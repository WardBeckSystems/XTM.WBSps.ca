/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What an insert module adds to its circuit board (module-board.ts).
 *
 * Why: the user asked for it (user, 2026-12-04: "PRESSING and HOLDING the MODEL NUMBER should open up the deep deep
 * settings of the equaliser filter and compressor and preamplifier with gain and overdrive … an over the rack … the module goes
 * to rack position 1, then the extended panel gets the rest of the screen").
 *
 *   IN / OUT   The preamp around each module, on its meter boards (user, 2026-12-06: "the gain should be on the VU (Volume Unit)
 *              module", "two drives, input drive and output drive", "the drive and out on the output module").
 *              IN = GAIN and DRIVE IN (a soft clip), before the module. OUT = DRIVE OUT and OUTPUT, after the module
 *              (Ward-Beck-Plugin-Core inserts `Pre`; pre_gain_db, pre_drive, out_drive, out_db). The RECEIVER is on IN.
 *   the curve  A measurement, not a formula. The DSP (Digital Signal Processing) of the module runs on a private copy (inserts.response /
 *              .transfer). It shows the frequency response (FILTERS) or the in → out levels (DYNAMICS).
 *   SETTINGS   Each control of the module, with its exact value. The user can type the value.
 *
 * Why a separate file: insert-rack.ts draws the bucket; this file draws the parts of the board, and loads with it.
 * Used by: insert-rack.ts (on the first hold), module-board.ts (screen, pcbOf) and Faders.WBSps.ca/web (pcbOf).
 */
import { inserts, modelOf } from '../audio/engine/inserts';
import { racks } from '../audio/engine/racks';
import { boardChanged, type Extra } from './board-parts';
import type { Ctl, InsertFace, KnobCtl, PanelItem, Setting } from './insert-face';
import { DM_GREEN, DM_GREEN_OFF, DM_RED, DM_RED_OFF, dotNameSvg } from '../views/xtm/lib/dot-name';
import { renderDotMatrix } from '../views/xtm/lib/dot-matrix';

/** Escapes text for HTML (HyperText Markup Language). Why: names and values go into the markup. */
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Gives a year as the archive writes it: YYYY|n, n = YYYY - 1967. */
export const yearMark = (y: number): string => `${y}|${y - 1967}`;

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
/**
 * What CIRCUIT measures of a module: its frequency response when it shapes the frequency, its levels in → out when it
 * shapes the level, else nothing: the signal path has the room (a flat line says nothing; user, 2026-12-17). The
 * category of the DSP is that of its bucket, so the modules of other buckets have their name here.
 */
const curveOf = (model: string): 'response' | 'transfer' | null => {
  const c = inserts.modules.find((x) => x.id === model)?.category;
  if (c === 'DYNAMICS' || model === 'M467E' || model === 'M466R') return 'transfer'; // the expander, the RMS (Root Mean Square) limiter
  return (c === 'FILTERS' && model !== 'M466S') || model === 'M418' || model === 'M401F' ? 'response' : null; // not the noise reduction; the crossover, the notches of the feedback suppressor
};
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

/** Gives the name of a setting from its key, as the panels engrave it: `lf_gain_db` → `LF GAIN dB`, `comp_rls_s` → `COMP RLS s`. */
const nameOf = (key: string) => key.split('_').map((w) => ({ hz: 'Hz', db: 'dB', q: 'Q', s: 's' }[w] ?? w.toUpperCase())).join(' ');

/** Gives the shade of PCB (Printed Circuit Board) green of a model: hue 125 … 165, a darker or lighter board. Why: each model has its own shade, always the same. */
export function pcbOf(model: string): string {
  let h = 0;
  for (const c of model) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${125 + (h % 41)} ${48 + ((h >> 6) % 22)}% ${17 + ((h >> 11) % 9)}%)`;
}

/** The width of a value screen, in characters. */
const SCREEN_COLS = 6;
/** The most characters on one line of a screen that has the whole width of its row. */
const WIDE_COLS = 20;
/**
 * Gives a value on a dot-matrix screen. It is green when the user can set it, and red when the module is not live.
 * The input field is on top of the screen. It does not show until the user types (or opens its list), so a click on
 * the screen sets the value.
 *
 * Why: the user asked for it (user, 2026-12-05: "use the dot matrix here with red"; then "if the number is editable
 * it should be GREEN").
 */
export const screen = (text: string, field: string, editable: boolean) => {
  const t = text.toUpperCase();
  const [on, off] = editable ? [DM_GREEN, DM_GREEN_OFF] : [DM_RED, DM_RED_OFF];
  const cls = `ir-deep-scr${editable ? ' ir-deep-edit' : ''}`;
  // A longer text has the whole width of its row, on as many lines as it needs: it is never cut.
  if (t.length > SCREEN_COLS) {
    const lines = t.match(new RegExp(`.{1,${WIDE_COLS}}$|.{1,${WIDE_COLS}}(?<=[-_/. ])|.{1,${WIDE_COLS}}`, 'g'))!, cols = Math.max(12, ...lines.map((l) => l.length));
    return `<span class="${cls} ir-deep-wide" title="${esc(text)}">${lines.map((l) => `<span class="dm-name" style="--dm-cols:${cols}">${dotNameSvg(l, cols, editable ? 'green' : 'red')}</span>`).join('')}${field}</span>`;
  }
  // Align to the right, as a number.
  const svg = `<svg viewBox="-0.8 -0.8 ${(SCREEN_COLS * 6.2 + 0.4).toFixed(1)} 7.6" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">${renderDotMatrix(t.padStart(SCREEN_COLS), 0, 0, 1, on, off)}</svg>`;
  return `<span class="${cls}"><span class="dm-name" style="--dm-cols:${SCREEN_COLS}" title="${esc(text)}">${svg}</span>${field}</span>`;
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
 * Gives what face `f` adds to its board. `knob` draws a knob as the bucket does, `rx` its receiver; `wire` starts the
 * bucket's own listeners (its knobs, its receiver) on the board.
 *
 * Why: insert-rack.ts calls it when the user holds the model number of a module.
 */
export function insertExtra(f: InsertFace, knob: (c: KnobCtl, v: number) => string, rx: () => string, wire: (root: HTMLElement) => void, closed: () => void): Extra {
  const id = f.id, model = modelOf(id);
  const off = racks.onChange(boardChanged);
  return {
    stages: ['GAIN', 'DRIVE', '*', 'DRIVE', 'OUTPUT'],
    parts() {
      const s = racks.settingsOf(id), live = !!racks.live(id), ctls = controls(f), what = curveOf(model), d = what === 'transfer';
      const info = inserts.modules.find((x) => x.id === model);
      const knobs = (cs: KnobCtl[]) => `<div class="ir-knobs ir-deep-pre${live ? '' : ' ir-idle'}">${cs.map((c) => knob(c, typeof s[c.key] === 'number' ? (s[c.key] as number) : 0)).join('')}</div>`;
      const keys = Object.keys(s).filter((k) => !PRE_CTLS.some((c) => c.key === k) && !Array.isArray(s[k])); // (a list for each channel: the face sets it)
      return {
        in: `${knobs(IN_CTLS)}<div class="ir-deep-rx">${rx()}</div>`,
        circuit: !what ? undefined : `<div class="ir-deep-graph"><b>${d ? 'IN → OUT (1 kHz)' : 'FREQUENCY RESPONSE'}</b><em>${esc(info ? `${info.name} · ${yearMark(info.year)}` : f.label)}</em></div>
          <svg class="ir-deep-plot" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid meet" data-deep-curve="${what}">${grid(d)}<path class="ir-deep-line" d=""/></svg>`,
        settings: `${live ? '' : '<p class="pcb-note">PICK its RECEIVER to set it.</p>'}<table>${keys.map((k) => row(id, k, s[k], ctls.get(k), live)).join('')}</table>`,
        out: knobs(OUT_CTLS),
      };
    },
    levels() {
      const m = racks.live(id);
      // (the M418 has no output of its own: OUT meters the flows of its ways, that its device names)
      return { online: racks.online, in: m ? m.in_dbfs : null, out: modelOf(id) === 'M418' ? undefined : m ? m.out_dbfs : null, from: m?.source_label || m?.source || '', to: m?.out_label || m?.out_flow || '' };
    },
    drawn: (root) => paintCurve(root, id),
    wire(root) {
      wire(root);
      // A typed value, a picked word, an IN / OUT key.
      root.addEventListener('change', (e) => { const t = (e.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement>('input[data-deep-key], select[data-deep-key]'); if (t) { t.blur(); set(t); } });
      root.addEventListener('click', (e) => { const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-deep-key]'); if (t) set(t); });
    },
    closed() { off(); closed(); },
  };
}
/** Sends the value of a SETTINGS row to its module. */
function set(t: HTMLInputElement | HTMLSelectElement | HTMLButtonElement): void {
  const v = deepValue(t);
  if (v) { racks.set(v[0], { [v[1]]: v[2] }); boardChanged(); }
}

/**
 * The axes of the curve. Response: 20 Hertz … 20 kHz across (log), ±24 decibels up. Transfer: −60 … 0 dBFS, in across and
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
 * Why: `set` sends the value of a SETTINGS row to the module with it.
 */
function deepValue(t: HTMLInputElement | HTMLSelectElement | HTMLButtonElement): [string, string, Setting] | null {
  const id = t.dataset.deepMod, key = t.dataset.deepKey, kind = t.dataset.deepKind;
  if (!id || !key) return null;
  if (kind === 'flag') return [id, key, !(racks.settingsOf(id)[key] as boolean)];
  if (kind === 'word') return [id, key, (t as HTMLSelectElement).value];
  const n = parseFloat((t as HTMLInputElement).value);
  return Number.isFinite(n) ? [id, key, n] : null;
}
