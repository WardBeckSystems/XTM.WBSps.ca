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
 *   the curve  FILTERS: a measurement. The DSP (Digital Signal Processing) of the module runs on a private copy
 *              (inserts.response) and shows the frequency response. DYNAMICS: the chart of dynamics/chart.ts (the gain
 *              law at the module's settings, what it does now, its sidechain).
 *   SETTINGS   Each control of the module, with its exact value. The user can type the value. An equaliser has its
 *              A and B settings above them: A, B and COPY (insert-pair.ts).
 *
 * Why a separate file: insert-rack.ts draws the bucket; this file draws the parts of the board, and loads with it.
 * Used by: insert-rack.ts (on the first hold), module-board.ts (screen, pcbOf) and SUB MODULE - Faders.WBSps.ca/web (pcbOf).
 */
import { inserts, modelOf } from '../audio/engine/inserts';
import { changedSidechain, dynamicsHtml, paintDynamics } from './dynamics/chart';
import { racks } from '../audio/engine/racks';
import { boardChanged, type Extra } from './board-parts';
import type { Control, InsertFace, KnobControl, PanelItem, Setting } from './insert-face';
import { DOT_MATRIX_GREEN, DOT_MATRIX_GREEN_OFF, DOT_MATRIX_RED, DOT_MATRIX_RED_OFF, dotNameSvg } from '../views/xtm/lib/dot-name';
import { renderDotMatrix } from '../views/xtm/lib/dot-matrix';
import { escapeMarkup } from '../core/escape-markup';
import { pairBoardHtml } from './insert-pair';


/** Gives a year as the archive writes it: YYYY|n, n = YYYY - 1967. */
export const yearMark = (year: number): string => `${year}|${year - 1967}`;

/** The knobs of the preamp IN (before the module). */
const IN_CONTROLS: KnobControl[] = [
  { kind: 'knob', key: 'pre_gain_db', label: 'GAIN', minimum: -20, maximum: 40, step: 0.5, unit: 'dB', cap: 'red', fmt: (value) => `${value > 0 ? '+' : ''}${value.toFixed(1)}` },
  { kind: 'knob', key: 'pre_drive', label: 'DRIVE', minimum: 0, maximum: 100, step: 1, unit: '%', cap: 'amber', fmt: (value) => `${Math.round(value)}%` },
];
/** The knobs of the preamp OUT (after the module). */
const OUT_CONTROLS: KnobControl[] = [
  { kind: 'knob', key: 'out_drive', label: 'DRIVE', minimum: 0, maximum: 100, step: 1, unit: '%', cap: 'amber', fmt: (value) => `${Math.round(value)}%` },
  { kind: 'knob', key: 'out_db', label: 'OUTPUT', minimum: -20, maximum: 20, step: 0.5, unit: 'dB', cap: 'white', fmt: (value) => `${value > 0 ? '+' : ''}${value.toFixed(1)}` },
];
/**
 * Says if CIRCUIT measures the module's frequency response: when it shapes the frequency. A module that shapes the
 * level has the dynamics chart (dynamics/chart.ts); else nothing: the signal path has the room (a flat line says
 * nothing; user, 2026-12-17). The category of the DSP is that of its bucket, so the modules of other buckets have their
 * name here.
 */
const hasResponse = (model: string): boolean => {
  const category = inserts.modules.find((candidate) => candidate.id === model)?.category;
  // not the noise reduction; the crossover, the notches of the feedback suppressor
  return (category === 'FILTERS' && model !== 'M466S') || model === 'M418' || model === 'M401F';
};
/** All knobs of the preamp. Why: the SETTINGS list leaves them out, and insert-rack.ts reads them. */
export const PREAMPLIFIER_CONTROLS: KnobControl[] = [...IN_CONTROLS, ...OUT_CONTROLS];

/** Gives each control of a face, by its key (the knobs and keys of the panel, or its groups). Why: a SETTINGS row shows the range and label of its control. */
function controls(face: InsertFace): Map<string, { label: string; control?: Control; values?: string[] }> {
  const byKey = new Map<string, { label: string; control?: Control; values?: string[] }>();
  for (const item of face.panel?.items ?? [] as PanelItem[]) {
    if (item.kind === 'knob' && !byKey.has(item.key)) byKey.set(item.key, { label: item.label, control: item, values: item.values });
    if (item.kind === 'push' && !byKey.has(item.key)) byKey.set(item.key, { label: item.value === undefined ? item.label : item.label.replace(/\s*\S+$/, '') });
  }
  for (const group of face.groups) for (const control of group.controls) if (!byKey.has(control.key)) byKey.set(control.key, { label: control.label, control: control });
  return byKey;
}

/** Gives the name of a setting from its key, as the panels engrave it: `lf_gain_db` → `LF GAIN dB`, `comp_rls_s` → `COMP RLS s`. */
const nameOf = (key: string) => key.split('_').map((word) => ({ hz: 'Hz', db: 'dB', q: 'Q', s: 's' }[word] ?? word.toUpperCase())).join(' ');

/** Gives the shade of PCB (Printed Circuit Board) green of a model: hue 125 … 165, a darker or lighter board. Why: each model has its own shade, always the same. */
export function pcbOf(model: string): string {
  let hash = 0;
  for (const character of model) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return `hsl(${125 + (hash % 41)} ${48 + ((hash >> 6) % 22)}% ${17 + ((hash >> 11) % 9)}%)`;
}

/** The width of a value screen, in characters. */
const SCREEN_COLUMNS = 6;
/** The most characters on one line of a screen that has the whole width of its row. */
const WIDE_COLUMNS = 20;
/**
 * Gives a value on a dot-matrix screen. It is green when the user can set it, and red when the module is not live.
 * The input field is on top of the screen. It does not show until the user types (or opens its list), so a click on
 * the screen sets the value.
 *
 * Why: the user asked for it (user, 2026-12-05: "use the dot matrix here with red"; then "if the number is editable
 * it should be GREEN").
 */
export const screen = (text: string, field: string, editable: boolean) => {
  const upperText = text.toUpperCase();
  const [on, off] = editable ? [DOT_MATRIX_GREEN, DOT_MATRIX_GREEN_OFF] : [DOT_MATRIX_RED, DOT_MATRIX_RED_OFF];
  const className = `ir-deep-scr${editable ? ' ir-deep-edit' : ''}`;
  // A longer text has the whole width of its row, on as many lines as it needs: it is never cut.
  if (upperText.length > SCREEN_COLUMNS) {
    const lines = upperText.match(new RegExp(`.{1,${WIDE_COLUMNS}}$|.{1,${WIDE_COLUMNS}}(?<=[-_/. ])|.{1,${WIDE_COLUMNS}}`, 'g'))!, columns = Math.max(12, ...lines.map((line) => line.length));
    return `<span class="${className} ir-deep-wide" title="${escapeMarkup(text)}">${lines.map((line) => `<span class="dm-name" style="--dm-cols:${columns}">${dotNameSvg(line, columns, editable ? 'green' : 'red')}</span>`).join('')}${field}</span>`;
  }
  // Align to the right, as a number.
  const svg = `<svg viewBox="-0.8 -0.8 ${(SCREEN_COLUMNS * 6.2 + 0.4).toFixed(1)} 7.6" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">${renderDotMatrix(upperText.padStart(SCREEN_COLUMNS), 0, 0, 1, on, off)}</svg>`;
  return `<span class="${className}"><span class="dm-name" style="--dm-cols:${SCREEN_COLUMNS}" title="${escapeMarkup(text)}">${svg}</span>${field}</span>`;
};

/** Gives one setting as a table row: its name, its exact value (the user can type it) and its range. */
function row(id: string, key: string, setting: Setting | undefined, known: { label: string; control?: Control; values?: string[] } | undefined, live: boolean): string {
  const name = escapeMarkup(nameOf(key));
  const dis = live ? '' : ' disabled';
  const data = `data-deep-mod="${id}" data-deep-key="${key}"`;
  let input: string, range = '';
  if (typeof setting === 'boolean') {
    input = `<button type="button" class="wbs-key${setting ? ' active' : ''}" ${data} data-deep-kind="flag" aria-pressed="${setting}"${dis}>${setting ? 'IN' : 'OUT'}</button>`;
  } else if (known?.values || typeof setting === 'string') {
    const options = known?.values ?? [String(setting)];
    input = screen(String(setting ?? ''), `<select ${data} data-deep-kind="word"${dis}>${options.map((option) => `<option${option === setting ? ' selected' : ''}>${escapeMarkup(option)}</option>`).join('')}</select>`, live);
  } else {
    const knobControl = known?.control?.kind === 'knob' ? known.control : undefined;
    const steps = known?.control?.kind === 'steps' ? known.control : undefined;
    const minimum = knobControl?.minimum ?? 0, maximum = knobControl?.maximum ?? (steps ? steps.legends.length - 1 : undefined);
    const shown = typeof setting === 'number' ? String(+setting.toFixed(3)) : '';
    input = screen(shown, `<input type="number" ${data} data-deep-kind="num" value="${shown}"${knobControl || steps ? ` min="${minimum}" max="${maximum}"` : ''} step="${knobControl?.step ?? (steps ? 1 : 'any')}"${dis}>`, live);
    if (knobControl) range = `${knobControl.minimum} … ${knobControl.maximum}${knobControl.unit ? ` ${knobControl.unit}` : ''}`;
    else if (steps) range = steps.legends.join(' · ');
    if (knobControl?.fmt && typeof setting === 'number') range = `${knobControl.fmt(setting)} · ${range}`;
  }
  return `<tr title="${escapeMarkup(`${known?.label ?? key} (${key})`)}"><th scope="row">${name}${range ? `<small>${escapeMarkup(range)}</small>` : ''}</th><td>${input}</td></tr>`;
}

/**
 * Gives what face `f` adds to its board. `knob` draws a knob as the bucket does, `rx` its receiver; `wire` starts the
 * bucket's own listeners (its knobs, its receiver) on the board.
 *
 * Why: insert-rack.ts calls it when the user holds the model number of a module.
 */
export function insertExtra(face: InsertFace, knob: (knobControl: KnobControl, value: number) => string, receiverHtml: () => string, wire: (root: HTMLElement) => void, closed: () => void): Extra {
  const id = face.id, model = modelOf(id);
  const off = racks.onChange(boardChanged);
  return {
    stages: ['GAIN', 'DRIVE', '*', 'DRIVE', 'OUTPUT'],
    parts() {
      const settings = racks.settingsOf(id), liveModule = racks.live(id), live = !!liveModule, controlsByKey = controls(face);
      const chart = dynamicsHtml(model, settings, liveModule, !!face.keyed);
      const moduleInformation = inserts.modules.find((candidate) => candidate.id === model);
      const knobs = (knobControls: KnobControl[]) => `<div class="ir-knobs ir-deep-pre${live ? '' : ' ir-idle'}">${knobControls.map((knobControl) => knob(knobControl, typeof settings[knobControl.key] === 'number' ? (settings[knobControl.key] as number) : 0)).join('')}</div>`;
      const keys = Object.keys(settings).filter((key) => !PREAMPLIFIER_CONTROLS.some((control) => control.key === key) && !Array.isArray(settings[key])); // (a list for each channel: the face sets it)
      return {
        in: `${knobs(IN_CONTROLS)}<div class="ir-deep-rx">${receiverHtml()}</div>`,
        circuit: chart || (!hasResponse(model) ? undefined : `<div class="ir-deep-graph"><b>FREQUENCY RESPONSE</b><em>${escapeMarkup(moduleInformation ? `${moduleInformation.name} · ${yearMark(moduleInformation.year)}` : face.label)}</em></div>
          <svg class="ir-deep-plot" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid meet" data-deep-curve="response">${grid()}<path class="ir-deep-line" d=""/></svg>`),
        settings: `${pairBoardHtml(id)}${live ? '' : '<p class="pcb-note">PICK its RECEIVER to set it.</p>'}<table>${keys.map((key) => row(id, key, settings[key], controlsByKey.get(key), live)).join('')}</table>`,
        out: knobs(OUT_CONTROLS),
      };
    },
    levels() {
      const liveModule = racks.live(id);
      // (the M418 has no output of its own: OUT meters the flows of its ways, that its device names)
      return { online: racks.online, in: liveModule ? liveModule.in_dbfs : null, out: modelOf(id) === 'M418' ? undefined : liveModule ? liveModule.out_dbfs : null, from: liveModule?.source_label || liveModule?.source || '', to: liveModule?.out_label || liveModule?.out_flow || '' };
    },
    drawn: (root) => paintCurve(root, id),
    paint: (root) => paintDynamics(root, racks.settingsOf(id), racks.online, racks.live(id)),
    wire(root) {
      wire(root);
      // A typed value, a picked word, an IN / OUT key.
      root.addEventListener('change', (changeEvent) => { const field = (changeEvent.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement>('input[data-deep-key], select[data-deep-key]'); if (field) { field.blur(); set(field); } });
      root.addEventListener('click', (clickEvent) => { const field = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('button[data-deep-key]'); if (field) set(field); });
      wireSidechain(root, id);
    },
    closed() { off(); closed(); },
  };
}
/** Starts the keys of the sidechain of the dynamics chart: its IN key and its bands. */
function wireSidechain(root: HTMLElement, id: string): void {
  const send = (event: Event, selector: string) => {
    const field = (event.target as HTMLElement).closest<HTMLElement>(selector), sidechain = racks.live(id)?.sidechain;
    const next = field && sidechain ? changedSidechain(sidechain, field) : null;
    if (!next) return;
    field!.blur();
    racks.sidechain(id, next);
    boardChanged();
  };
  root.addEventListener('change', (changeEvent) => send(changeEvent, 'input[data-dyn-band]'));
  root.addEventListener('click', (clickEvent) => send(clickEvent, 'button[data-dyn-side], button[data-dyn-band]'));
}

/**
 * Gives the board of a meter module (the M466M, the M406M): the dynamics chart of the module `followed` that it shows.
 */
export function followerExtra(followed: InsertFace): Extra {
  const id = followed.id, off = racks.onChange(boardChanged);
  return {
    parts: () => ({ circuit: dynamicsHtml(modelOf(id), racks.settingsOf(id), racks.live(id), !!followed.keyed) || undefined }),
    paint: (root) => paintDynamics(root, racks.settingsOf(id), racks.online, racks.live(id)),
    wire: (root) => wireSidechain(root, id),
    closed: off,
  };
}

/** Sends the value of a SETTINGS row to its module. */
function set(field: HTMLInputElement | HTMLSelectElement | HTMLButtonElement): void {
  const value = deepValue(field);
  if (value) { racks.set(value[0], { [value[1]]: value[2] }); boardChanged(); }
}

/** The axes of the frequency response: 20 Hertz … 20 kHz across (log), ±24 decibels up. */
const FREQUENCIES = Array.from({ length: 160 }, (_, pointIndex) => 20 * 1000 ** (pointIndex / 159));
const frequencyAcross = (frequency: number) => (Math.log10(frequency / 20) / 3) * 600;
const responseUp = (decibels: number) => 150 - (decibels / 24) * 140;

/** Gives the grid of the frequency response. */
function grid(): string {
  const frequencyMarks = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
  const responseMarks = [-24, -12, 0, 12, 24];
  return `<g class="ir-deep-grid">${frequencyMarks.map((mark) => `<line x1="${frequencyAcross(mark)}" y1="0" x2="${frequencyAcross(mark)}" y2="300"/><text x="${frequencyAcross(mark) + 3}" y="296">${mark >= 1000 ? `${mark / 1000}k` : mark}</text>`).join('')}`
    + `${responseMarks.map((mark) => `<line x1="0" y1="${responseUp(mark)}" x2="600" y2="${responseUp(mark)}"${mark === 0 ? ' class="ir-deep-unity"' : ''}/><text x="3" y="${responseUp(mark) - 3}">${mark > 0 ? '+' : ''}${mark}</text>`).join('')}</g>`;
}

/** True while a measurement runs; `again` is the next measurement that waits. */
let busy = false, again: (() => void) | null = null;
/**
 * Measures and draws the curve. Only one measurement runs at a time. The latest settings win.
 *
 * Why: insert-rack.ts calls it at each change of a setting. A measurement takes time, so changes must not queue up.
 */
export function paintCurve(root: HTMLElement, id: string): void {
  const svg = root.querySelector<SVGSVGElement>('[data-deep-curve]');
  if (!svg) return;
  const go = async () => {
    busy = true;
    const settings = racks.settingsOf(id), model = modelOf(id);
    const curve = await inserts.response(model, settings, FREQUENCIES);
    const path = svg.querySelector('.ir-deep-line');
    if (path && curve) {
      const points = curve.map((output, pointIndex) => [frequencyAcross(FREQUENCIES[pointIndex]!), responseUp(Math.max(-24, Math.min(24, output)))]);
      path.setAttribute('d', points.map(([across, up], pointIndex) => `${pointIndex ? 'L' : 'M'}${across!.toFixed(1)} ${up!.toFixed(1)}`).join(''));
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
function deepValue(field: HTMLInputElement | HTMLSelectElement | HTMLButtonElement): [string, string, Setting] | null {
  const id = field.dataset.deepMod, key = field.dataset.deepKey, kind = field.dataset.deepKind;
  if (!id || !key) return null;
  if (kind === 'flag') return [id, key, !(racks.settingsOf(id)[key] as boolean)];
  if (kind === 'word') return [id, key, (field as HTMLSelectElement).value];
  const number = parseFloat((field as HTMLInputElement).value);
  return Number.isFinite(number) ? [id, key, number] : null;
}
