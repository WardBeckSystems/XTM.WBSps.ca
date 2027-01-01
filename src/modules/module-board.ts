/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The circuit board behind a module: one panel for every module (docs/MODULE-PCB.md, "The standard board").
 *
 *   IN        One bar for each input channel, the vane VU (Volume Unit) of the loudest one, the flow's name. GAIN, DRIVE and the
 *             RECEIVER stay here where the module has them.
 *   GUIDE     The steps, from the module's card, and its revision, the hours since and its build strength (module-revision.ts).
 *   CIRCUIT   The measured curve (or what the face shows there), and the signal path. BACK END turns it to the card edge.
 *             Four keys at its foot: ARCHIVE, CODE, BACK END, CLOSE.
 *   SETTINGS  Each setting, its exact value and range. A module with none gives the space to CIRCUIT.
 *   OUT       One bar for each output channel. DRIVE and OUTPUT stay here where the module has them.
 *
 * The module goes to slot 1 of its bucket and stays live (rack-ratio.ts pinPiece); the boards lie over the other nine.
 * A wide module, a view that is not a bucket, and a small window get the same boards in the overlay.
 * The user's own words for the first of these boards (user, 2026-12-04): "the module goes to rack position 1, then the
 * extended panel gets the rest of the screen", "the compressor insides are like a PCB (Printed Circuit Board) … each these will have a shade of
 * green".
 *
 * To close: hold the name again, CLOSE or Escape. The focus goes back to the name.
 *
 * Why a separate file: it loads on the first hold (module-page.ts), with its CSS (Cascading Style Sheets) and the data.
 * Used by: module-page.ts.
 */
import '../../css/components/module-board.css';
import { pinPiece, placeOf, ONLY, REFERENCE_HEIGHT, REFERENCE_WIDTH } from '../app/rack-ratio';
import { setDotName } from '../views/xtm/lib/dot-name';
import { board, boardAddress, heldOf, type Extra, type Part } from './board-parts';
import { fillGuide, turnGuide } from './board-guide';
import { backHtml, type Lineage } from './board-back';
import { audio } from '../audio/audio-engine';
import { BoardMeters, pageHeard, type Card, type Parameter, type Side } from './board-meters';
import { pcbOf, screen } from './deep-panel';
import { revisionHtml, type Ledger } from './module-revision';
import { installKnobDefinitions, moveVane, vuSvg } from './insert-panel';
import { footOf, idOf, MODULE, modelOf, nameOf, textOf } from './module-page';
import { onShown, shownFrames } from './visible-loop';
import { onLanguage, rosetta } from '../../SUB MODULE - Rosetta.WBSps.ca/web/rosetta';
import { mountPod22SacnOut } from '../../Meter-sACN/web';
import { escapeMarkup } from '../core/escape-markup';

/** A bucket smaller than this (its zoom) has no readable board: the overlay then. */
const SMALL = 0.55;

const file = <Content>(name: string) => { let loading: Promise<Content | null> | null = null; return () => (loading ??= fetch(`${import.meta.env.BASE_URL}${name}`).then((response) => (response.ok ? response.json() as Promise<Content> : null)).catch(() => null)); };
/** The cards of all modules, the archive and the revisions. Each is read one time. */
const cards = file<{ modules: Card[] }>('module-cards.json'), lineage = file<Lineage>('module-lineage.json'), revisions = file<Ledger>('module-revisions.json');

/** The text at the foot as it is compared: letters and signs only, no numbers at the end. */
const footKey = (text: string) => text.toUpperCase().replace(/[^\p{L}\p{N}+]/gu, '').replace(/\d+$/, '');
/** Finds the card of a face: its model number ('' for none), the text at its foot, its view. `name`: data-card, the name of the card that the face says itself; it wins. The rule is the one of tools/build-module-cards.mjs (cardFor). */
export function cardOf(cards: Card[], model: string, footText: string, view: string, name?: string): Card | null {
  const has = (model: string) => cards.filter((card) => (card.model ?? '') === model);
  let list = has(model);
  if (model && !list.length) list = has(model.replace(/(?:[ -]?\d+|[ -][A-Z])$/, '')); // its copy: DA 3, M752U B
  if (name) return list.find((card) => card.name === name) ?? null;
  const foot = footKey(footText), pick = (candidates: Card[]) => candidates.find((card) => card.view === view) ?? candidates[0];
  const hit = list.filter((card) => (card.foot ? [card.foot].flat() : model ? [] : [card.name]).map(footKey).includes(foot));
  return pick(hit) ?? (model ? pick(list.filter((card) => !card.foot)) : null) ?? null;
}
/** Gives the engine of the module around `inside` and the number of its copy, or null. Why: a click on a meter asks for its flow (meter-ask.ts). */
export async function cardUnder(inside: Element): Promise<{ engine: (NonNullable<Card['engine']> & { copy: number }) | null } | null> {
  const moduleElement = inside.closest<HTMLElement>(MODULE), list = (await cards())?.modules ?? [];
  if (!moduleElement) return null;
  const { card, copy } = cardAndCopy(moduleElement, list);
  return { engine: card?.engine ? { ...card.engine, copy } : null };
}
/** Gives the card of a module and which copy of its device it is: its number among the modules of the same card (the three SPROCKETS are M411 too, and are no track). */
function cardAndCopy(moduleElement: HTMLElement, list: Card[]): { card: Card | null; copy: number } {
  const view = location.hash.slice(1).split(/[/+-]/)[0] ?? '';
  const cardAt = (candidate: HTMLElement) => { const foot = footOf(candidate); return cardOf(list, modelOf(candidate), foot ? textOf(foot) : '', view, candidate.dataset.card); };
  const card = cardAt(moduleElement), held = heldOf(moduleElement)?.copy;
  const mates = held ? [] : [...(moduleElement.closest('.meter-unit') ?? document).querySelectorAll<HTMLElement>(MODULE)].filter((candidate) => nameOf(candidate) && cardAt(candidate) === card);
  return { card, copy: held ?? Math.max(1, mates.indexOf(moduleElement) + 1) };
}
/** The archive document that a key opens: its name, its address ('' when there is none to open) and whether the module only descends from it. `key`: its key in module-lineage.json. */
interface Archive { code: string; href: string; from: boolean; key?: string }
/** Gives the archive document of a card, else the one that the model number proves; null for a new module. */
function archiveFor(card: Card | null, lineage: Lineage | null, model: string): Archive | null {
  const at = (archive: NonNullable<Card['archive']>, from: boolean): Archive => {
    if (typeof archive === 'string') return { code: archive, href: lineage?.modules[archive]?.github || lineage?.modules[archive]?.site || '', from, key: archive };
    // No path (module.json may leave it out): the repository itself is the document of the product, and the model is the first part of its name (POD16.Stereo-Audio-Fader).
    const repositoryItself = 'repo' in archive && !archive.path;
    const href = 'page' in archive ? archive.page : `https://github.com/${archive.repo}${archive.path ? `/tree/main/${archive.path}` : ''}`;
    const last = decodeURIComponent(href.split(/[?#]/)[0]!.replace(/\/$/, '').split('/').pop()!);
    return { code: repositoryItself ? last.split('.')[0]! : last.replace(/\.html?$/, ''), href, from };
  };
  if (card?.archive === 'unpublished') return { code: 'NOT PUBLISHED YET', href: '', from: false };
  if (card?.archive) return at(card.archive, false);
  if (card) return card.from ? at(card.from, true) : null;
  const lineageModel = archiveOf(lineage, model);
  return lineageModel ? at(lineageModel, lineageModel !== model.toUpperCase()) : null;
}
/** Finds the archive module of a model number: as written, else without its last letters (M466S → M466). */
function archiveOf(lineage: Lineage | null, model: string): string | null {
  const modelNumber = model.toUpperCase().replace(/\s+/g, '').match(/[A-Z]*\d+[A-Z0-9]*/)?.[0] ?? '';
  for (let prefix = modelNumber; lineage && /\d/.test(prefix); prefix = prefix.slice(0, -1)) if (lineage.modules[prefix]) return prefix;
  return null;
}

/** The open board. */
interface Open {
  moduleElement: HTMLElement; stage: HTMLElement | null; place: { at: number; part: number } | null;
  id: string; model: string; name: string; host: HTMLElement; extra: Extra | null; meters: BoardMeters; card: Card | null; stops: (() => void)[];
  /** The page of SETTINGS that shows. */
  page: number;
}
let open: Open | null = null;
/** Each opening has its number: a slow file of one closed does nothing. */
let turn = 0;

/** Gives the module of the open board as its view drew it last. */
function now(opened: Pick<Open, 'moduleElement' | 'stage' | 'place'>): HTMLElement {
  if (opened.moduleElement.isConnected || !opened.stage) return opened.moduleElement;
  // a module over its bucket (wide, or in no rack) has no place: its view's redraw is found again by its name
  if (!opened.place) {
    const wanted = nameOf(opened.moduleElement)?.textContent;
    return (opened.moduleElement = [...opened.stage.querySelectorAll<HTMLElement>(MODULE)].find((candidate) => nameOf(candidate)?.textContent === wanted) ?? opened.moduleElement);
  }
  const piece = opened.stage.querySelector<HTMLElement>(`[data-rack-at^="${opened.place.at},"]`);
  const modules = piece ? (piece.matches(MODULE) ? [piece] : [...piece.querySelectorAll<HTMLElement>(MODULE)]) : [];
  return (opened.moduleElement = modules[Math.max(0, opened.place.part)] ?? opened.moduleElement);
}

/**
 * Gives the heading of the IN or OUT board in the language on screen: the word for input / output, in capitals.
 *
 * Why: Rosetta reads a plain IN or OUT as the preposition (French DANS / HORS, German IN / AUS); on this board they
 * mean the module's input and output. English keeps IN and OUT.
 */
const sideWord = (side: 'IN' | 'OUT'): string => {
  const englishWord = side === 'IN' ? 'input' : 'output';
  const translated = rosetta(englishWord);
  return translated && translated !== englishWord ? translated.toUpperCase() : side;
};
onLanguage(() => document.querySelectorAll<HTMLElement>('.pcb-side[data-side]').forEach((sideElement) => { sideElement.textContent = sideWord(sideElement.dataset.side as 'IN' | 'OUT'); }));

/** Gives one board. */
const section = (part: string, units: number, label: string, body: string, foot: string, names: { model: string; pcb: string }): string => {
  const side = label === 'IN' || label === 'OUT' ? label : null;
  const head = side ? `<span class="pcb-side notranslate" data-side="${side}">${escapeMarkup(sideWord(side))}</span>` : `<span>${escapeMarkup(label)}</span>`;
  return `<section class="ir-deep ir-pcb wbs-mod pcb-${part}" data-board="${part}" data-rack-units="${units}" style="--rack-units:${units};--pcb:${names.pcb}" aria-label="${escapeMarkup(`${names.model} ${label}`)}">
    <div class="wbs-mod-top"><span>${escapeMarkup(names.model)}</span>${head}</div>${body}<div class="ir-pcb-foot">${escapeMarkup(foot)}</div></section>`;
};

/** What the page itself hears now (the modules that live only in the page meter it). */
function pageLevels() {
  const on = audio.sourceType !== 'none', heard = pageHeard(audio.getLevels()), name = { none: '', mic: 'AUDIO DEVICE', system: 'SYS AUDIO', test: 'TEST TONE', mxl: 'MXL FLOW' }[audio.sourceType] ?? '';
  return { online: true, in: on ? heard : null, out: on ? heard : null, from: name, to: name };
}

/** The keys to the next page of a board and back. */
const PAGES = '<div class="pcb-pages" hidden><button type="button" class="wbs-key" data-pcb-page="-1">BACK</button><b></b><button type="button" class="wbs-key" data-pcb-page="1">NEXT</button></div>';
/** Gives the meter of IN or OUT: the name of the flow, its state, the vane and one bar for each channel; or the counts of a data module. */
const meterHtml = (io: 'in' | 'out', data: boolean): string => `<div class="pcb-meter" data-io="${io}">
    <span class="dm-name pcb-flow"></span><span class="dm-name pcb-state"></span>
    ${data ? '<div class="pcb-counts"></div>' : `<div class="pcb-bars"><div class="pcb-vane">${vuSvg()}</div><div class="pcb-chs" role="img"></div></div>`}
    ${PAGES}</div>`;

/** Gives the signal path: in → the stages → out, as silk screen. */
function pathHtml(opened: Open): string {
  const card = opened.card, io = { in: card?.io?.in ?? 'audio', out: card?.io?.out ?? 'audio' };
  const stages = opened.extra?.stages ?? [];
  const main = `<li class="pcb-main"><b>${escapeMarkup(opened.name)}</b>${card?.does || card?.name ? `<small>${escapeMarkup(card.does ?? card.name)}</small>` : ''}</li>`;
  const box = (step: string) => (step === '*' ? main : `<li>${escapeMarkup(step)}</li>`);
  // named ports (io.ins / io.outs): one round end each, stacked (user, 2026-12-19, the UDT-5701: "2 inputs 3 outputs")
  const ports = (side: 'in' | 'out') => (side === 'in' ? card?.io?.ins : card?.io?.outs) ?? [];
  const end = (side: 'in' | 'out') => (ports(side).length
    ? `<li class="pcb-ends">${ports(side).map((port) => `<span class="pcb-end">${escapeMarkup(port)}</span>`).join('')}</li>`
    : io[side] === 'none' ? '' : `<li class="pcb-end">${io[side] === 'data' ? 'DATA ' : ''}${side.toUpperCase()}</li>`);
  return `<ol class="pcb-path" aria-label="signal path">${end('in')}${(stages.includes('*') ? stages : stages.length ? ['*', ...stages] : ['*']).map(box).join('')}${end('out')}</ol>`;
}

/** The GUIDE board before its manual is read (board-guide.ts fills it). */
const GUIDE = `<p class="pcb-purpose notranslate"></p><div class="pcb-guide-text notranslate"></div>${PAGES}<button type="button" class="wbs-key" data-pcb-key="manual" title="The whole manual of this module, beside it (the ? key)"><b>MANUAL</b></button>`;
/** Gives the GUIDE board: the place of the manual, and the revision of the module under it (module-revision.ts). */
const guideHtml = (card: Card | null, ledger: Ledger | null): string => `${GUIDE}<div class="pcb-revisions">${revisionHtml(ledger, card)}</div>`;

/** Gives the four keys at the foot of CIRCUIT. `a`: the archive module and whether the module only descends from it. */
function keysHtml(card: Card | null, archive: Archive | null): string {
  const link = (key: string, href: string | undefined, top: string, sub: string, title: string) => (href
    ? `<a class="wbs-key" data-pcb-key="${key}" href="${escapeMarkup(href)}" target="_blank" rel="noopener" title="${escapeMarkup(title)}"><b>${top}</b><small>${escapeMarkup(sub)}</small></a>`
    : `<button type="button" class="wbs-key" data-pcb-key="${key}" disabled><b>${top}</b><small>${escapeMarkup(sub)}</small></button>`);
  const core = card?.core?.repo ? `https://github.com/${card.core.repo}${card.core.path ? `/tree/main/${card.core.path}` : ''}` : undefined;
  return `<div class="pcb-keys">${link('archive', archive?.href, 'ARCHIVE', archive ? (archive.from ? `FROM ${archive.code}` : archive.code) : 'NEW MODULE', `${archive?.code}: its document of the preservation society`)}${
    link('code', core, 'CODE', (card?.core?.crate ?? card?.core?.repo?.split('/')[1] ?? 'NOT LISTED').replace(/\.WBSps\.ca$/, '').replace(/^wbs-(?=.{13})/, ''), 'The core code of this module, on GitHub')}<button type="button" class="wbs-key" data-pcb-key="back" aria-pressed="false" title="The card edge, and the consoles it came from"><b>BACK END</b><small>CARD EDGE</small></button><button type="button" class="wbs-key" data-pcb-key="close" data-deep-close title="Back to the bucket (Escape, or hold the name again)"><b>CLOSE</b><small>ESC</small></button></div>`;
}

/** Gives one parameter of the engine as a row: its name, its value (the user can type it) and its range. */
function parameterRow(parameter: Parameter, live: boolean): string {
  const name = parameter.label.split('·').slice(1).join('·').trim() || parameter.label, can = !!parameter.set && live;
  const data = `data-pcb-param="${escapeMarkup(parameter.path)}"`, dis = can ? '' : ' disabled';
  let cell: string, range = '';
  if (parameter.kind === 'bool') cell = `<button type="button" class="wbs-key${parameter.value ? ' active' : ''}" ${data} aria-pressed="${!!parameter.value}"${dis}>${parameter.value ? 'ON' : 'OFF'}</button>`;
  else if (parameter.kind === 'enum') cell = screen(String(parameter.value ?? ''), `<select ${data} aria-label="${escapeMarkup(name)}"${dis}>${(parameter.options ?? []).map((option) => `<option${option === parameter.value ? ' selected' : ''}>${escapeMarkup(option)}</option>`).join('')}</select>`, can);
  else {
    const isNumber = parameter.kind === 'number', shown = typeof parameter.value === 'number' ? String(+parameter.value.toFixed(3)) : String(parameter.value ?? '');
    cell = screen(shown || '-', `<input type="${isNumber ? 'number' : 'text'}" ${data} value="${escapeMarkup(shown)}" aria-label="${escapeMarkup(name)}"${isNumber && parameter.min !== undefined && parameter.max! < 1e9 ? ` min="${parameter.min}" max="${parameter.max}"` : ''}${isNumber ? ` step="${parameter.step || 'any'}"` : ''}${dis}>`, can);
    // (the Tap says ±1e9 for a number with no limits)
    if (isNumber && parameter.min !== undefined && parameter.max !== undefined && parameter.max < 1e9) range = `${parameter.min} … ${parameter.max}${parameter.unit ? ` ${parameter.unit}` : ''}`;
  }
  return `<tr title="${escapeMarkup(parameter.path)}"><th scope="row">${escapeMarkup(name)}${range ? `<small>${escapeMarkup(range)}</small>` : ''}</th><td>${cell}</td></tr>`;
}
/** Gives what stands on a key for a setting: its name without its note (`ART (moving ASCII art)`), which goes to the title. */
const keyName = (parameter: Parameter): string => (parameter.label.split('·').slice(1).join('·').trim() || parameter.label).replace(/ · /g, ' ').replace(/\s*\(.*\)$/, '');
/** Gives the settings as rows. Keys beside each other in the list (SUB 1 … 8) share rows of four, their name on them, so a strip with thirty settings is not a page long. */
function parameterRows(parameters: Parameter[], live: boolean): string {
  let html = '';
  for (let rowStart = 0; rowStart < parameters.length; rowStart++) {
    let rowEnd = rowStart;
    while (parameters[rowEnd]?.kind === 'bool') rowEnd++;
    if (rowEnd - rowStart < 2) { html += parameterRow(parameters[rowStart]!, live); continue; }
    // (three to a row when a word is too long for a quarter of it: COMPRESSOR; a name of three words takes two places)
    const keys = parameters.slice(rowStart, rowEnd), wide = keys.some((parameter) => keyName(parameter).split(' ').some((word) => word.length > 9));
    html += `<tr class="pcb-flags${wide ? ' pcb-flags-3' : ''}"><td colspan="2">${keys.map((parameter) => {
      const name = keyName(parameter);
      return `<button type="button" class="wbs-key${parameter.value ? ' active' : ''}${name.length > 20 ? ' pcb-key-2' : ''}" data-pcb-param="${escapeMarkup(parameter.path)}" aria-pressed="${!!parameter.value}" title="${escapeMarkup(`${parameter.label}: ${parameter.path}`)}"${parameter.set && live ? '' : ' disabled'}>${escapeMarkup(name)}</button>`;
    }).join('')}</td></tr>`;
    rowStart = rowEnd - 1;
  }
  return html;
}
/** Gives the settings of a device; undefined when the module has none. */
function settingsHtml(opened: Open): string | undefined {
  const own = opened.extra?.parts().settings;
  if (own !== undefined && !opened.extra?.params) return own;
  if (!opened.card?.engine) return own;
  if (opened.meters.params.length || own !== undefined) return `${own ?? ''}<table>${parameterRows(opened.meters.params, !!opened.meters.device)}</table>`;
  return opened.meters.read ? undefined : opened.meters.online ? '' : '<span class="dm-name pcb-state" data-pcb-says="NO TAP"></span>';
}

/** Writes HTML (HyperText Markup Language) into a part, only when it changed and the user is not typing in it. */
const drawn = new WeakMap<Element, string>();
function put(element: Element | null, html: string): boolean {
  if (!element || drawn.get(element) === html) return false;
  const active = document.activeElement;
  if (active && element.contains(active) && active.matches('input, select')) return false;
  const keys = 'button, a, select, [tabindex="0"]', at = active && element.contains(active) ? [...element.querySelectorAll(keys)].indexOf(active) : -1;
  element.innerHTML = html;
  drawn.set(element, html);
  if (at >= 0) element.querySelectorAll<HTMLElement>(keys)[at]?.focus({ preventScroll: true });
  return true;
}

/** Shows one page of SETTINGS: as many whole rows as the board holds. Why: the last row was cut at the foot (M465E has twenty). BACK and NEXT are those of IN and OUT. */
function settingsPage(opened: Open, by = 0): void {
  const own = opened.host.querySelector<HTMLElement>('.pcb-settings .pcb-own')!, keys = opened.host.querySelector<HTMLElement>('.pcb-settings .pcb-pages')!;
  const rows = [...own.children].flatMap((child) => (child.matches('table') ? [...child.querySelectorAll<HTMLElement>('tr')] : [child as HTMLElement]));
  rows.forEach((row) => { row.hidden = false; });
  keys.hidden = true;
  own.classList.remove('pcb-tall');
  if (own.scrollHeight <= own.clientHeight + 1) { opened.page = 0; return; }
  keys.hidden = false;
  const tall = own.getBoundingClientRect().height, pages: HTMLElement[][] = [[]];
  let top = 0;
  for (const row of rows) {
    const box = row.getBoundingClientRect();
    if (!box.height) continue;
    if (!pages.at(-1)!.length) top = box.top;
    else if (box.bottom - top > tall + 0.5) { pages.push([]); top = box.top; }
    pages.at(-1)!.push(row);
  }
  const pageCount = pages.length;
  opened.page = by ? (opened.page + by + pageCount) % pageCount : Math.min(opened.page, pageCount - 1);
  pages.forEach((pageRows, pageIndex) => pageRows.forEach((row) => { row.hidden = pageIndex !== opened.page; }));
  keys.hidden = pageCount < 2;
  own.classList.toggle('pcb-tall', own.scrollHeight > own.clientHeight + 1); // (one part higher than the board: it scrolls)
  keys.querySelector('b')!.textContent = `${opened.page + 1}/${pageCount}`;
}

/** Draws what can change on the open board: the parts of the face, the settings, the room that SETTINGS takes. */
function redraw(): void {
  const opened = open;
  if (!opened) return;
  const find = (selector: string) => opened.host.querySelector<HTMLElement>(selector);
  const parts = opened.extra?.parts() ?? {}, set = settingsHtml(opened);
  let any = false;
  for (const io of ['in', 'out'] as const) any = put(find(`.pcb-${io} .pcb-own`), parts[io] ?? '') || any;
  any = put(find('.pcb-circuit .pcb-own'), parts.circuit ?? '') || any;
  const turned = put(find('.pcb-settings .pcb-own'), set ?? '');
  any = turned || any;
  // A module with no settings gives their space to CIRCUIT.
  for (const [part, units] of [['circuit', set === undefined ? 5 : 3], ['settings', 2]] as const) {
    const partElement = find(`.pcb-${part}`)!;
    if (partElement.dataset.rackUnits !== String(units)) { partElement.dataset.rackUnits = String(units); partElement.style.setProperty('--rack-units', String(units)); }
  }
  find('.pcb-settings')!.hidden = set === undefined;
  opened.host.querySelectorAll<HTMLElement>('[data-pcb-says]').forEach((sayer) => setDotName(sayer, sayer.dataset.pcbSays!, 10, 'red'));
  if (any) opened.extra?.drawn?.(opened.host);
  if (turned && set !== undefined) settingsPage(opened);
}

/** Draws the levels, each frame while the board shows. */
function paint(): void {
  const opened = open;
  if (!opened) return;
  for (const meter of opened.host.querySelectorAll<HTMLElement>('.pcb-meter')) {
    const io = meter.dataset.io as 'in' | 'out', side: Side = opened.meters.side(io);
    const bad = /^NO |^NOT /.test(side.state);
    // one word stands on the large screen, a name with its state or its level under it
    const said = side.name || side.state, long = said.length > 8; // on two lines then
    setDotName(meter.querySelector('.pcb-flow'), said, !long ? 8 : side.name ? Math.max(10, Math.min(18, Math.ceil(said.length / 2) + 3)) : 8, side.name ? 'green' : 'red', long ? 2 : 1);
    const top = side.levels.reduce<number>((loudest, level) => Math.max(loudest, level ?? -120), -120);
    const state = meter.querySelector<HTMLElement>('.pcb-state')!;
    state.toggleAttribute('hidden', !side.name);
    if (side.name) setDotName(state, side.state || (side.levels.length ? `${top.toFixed(1)} dBFS` : 'ON'), 10, bad ? 'red' : 'green');
    const channelsElement = meter.querySelector('.pcb-chs');
    if (channelsElement) {
      const channelCount = bad ? 0 : side.levels.length, shape = `${channelCount}|${side.first}`;
      if ((channelsElement as HTMLElement).dataset.shape !== shape) {
        (channelsElement as HTMLElement).dataset.shape = shape;
        channelsElement.setAttribute('aria-label', `${channelCount} channels`);
        channelsElement.innerHTML = Array.from({ length: channelCount || 2 }, (_, channelIndex) => `<span${channelCount ? '' : ' class="off"'}><i></i><b>${channelCount ? side.first + channelIndex + 1 : ''}</b></span>`).join('');
      }
      channelsElement.querySelectorAll('i').forEach((bar, channelIndex) => {
        const decibels = side.levels[channelIndex] ?? -120, height = `${Math.max(0, Math.min(100, ((decibels + 60) / 60) * 100)).toFixed(1)}%`;
        if (bar.style.getPropertyValue('--h') !== height) bar.style.setProperty('--h', height);
      });
      const needle = meter.querySelector('.ir-vu-needle');
      if (needle) moveVane(needle, channelCount ? top + 20 : -30); // 0 VU is −20 dBFS
    }
    const counts = meter.querySelector('.pcb-counts');
    if (counts) {
      if (counts.childElementCount !== side.counts.length) counts.innerHTML = side.counts.map(() => '<div><b></b><span class="dm-name"></span></div>').join('');
      side.counts.forEach(([name, value], countIndex) => { const countElement = counts.children[countIndex]!; if (countElement.firstElementChild!.textContent !== name) countElement.firstElementChild!.textContent = name; setDotName(countElement.lastElementChild, value, Math.max(8, value.length), 'green', 1, 'right'); });
    }
    const pages = meter.querySelector<HTMLElement>('.pcb-pages')!;
    pages.toggleAttribute('hidden', side.pages < 2);
    const at = `${side.page + 1}/${side.pages}`, pageLabel = pages.querySelector('b')!;
    if (pageLabel.textContent !== at) pageLabel.textContent = at;
  }
  opened.extra?.paint?.(opened.host);
}

/** Puts the boards over the nine places east of the module, at the size of the bucket; in the overlay, as large as the window lets them. */
function layout(opened: Open): void {
  if (!opened.stage || !opened.place) {
    const zoom = Math.min((innerWidth * 0.98) / (9 * REFERENCE_WIDTH), (innerHeight * 0.96) / REFERENCE_HEIGHT);
    // a narrow window: the boards in rows, the widest one across it
    opened.host.style.setProperty('--rack-z', Math.max(zoom, Math.min(1, (innerWidth * 0.96) / (3 * REFERENCE_WIDTH))).toFixed(4));
    return;
  }
  const piece = now(opened).closest<HTMLElement>('[data-rack-at]') ?? opened.moduleElement, pieceBox = piece.getBoundingClientRect();
  const at = opened.host.offsetParent?.getBoundingClientRect() ?? document.body.getBoundingClientRect();
  const stageZoom = +(opened.stage.dataset.rackZ || 1);
  opened.host.style.setProperty('--rack-z', stageZoom.toFixed(4));
  Object.assign(opened.host.style, { left: `${pieceBox.left - at.left + REFERENCE_WIDTH * stageZoom}px`, top: `${pieceBox.top - at.top}px` });
}

/** Puts the focus on a module's name. */
function focusName(name: HTMLElement): void {
  if (name.tabIndex < 0) name.tabIndex = -1;
  name.focus({ preventScroll: true });
}

/** Closes the board: the bucket is as it was, nothing is asked any more, the focus is on the name again. */
export function closeBoard(): void {
  const opened = open;
  if (!opened) return;
  open = null;
  turn++;
  board.changed = null;
  opened.meters.stop();
  opened.stops.forEach((stop) => stop());
  opened.extra?.closed?.();
  const had = opened.host.contains(document.activeElement);
  opened.host.remove();
  if (opened.stage && opened.place) pinPiece(opened.stage, null);
  if ((location.hash.split('/')[2] ?? '').toLowerCase() === opened.id) boardAddress(null);
  const name = nameOf(now(opened));
  if (name && (had || document.activeElement === document.body)) {
    focusName(name);
    // the view may draw the module again just after the board closes: the focus then follows the new name
    setTimeout(() => { const redrawn = nameOf(now(opened)); if (!open && redrawn && document.activeElement === document.body) focusName(redrawn); }, 80);
  }
}

/** Opens the board of `mod`, or closes it when it is open. Why: a hold on the name in slot 1 closes it. */
export function toggleBoard(moduleElement: HTMLElement): void {
  if (open && now(open) === moduleElement) closeBoard(); else void openBoard(moduleElement);
}

/** Opens the board of `mod`. */
export async function openBoard(moduleElement: HTMLElement): Promise<void> {
  const name = nameOf(moduleElement);
  if (!name) return;
  const { id } = idOf(moduleElement);
  if (open?.id === id && now(open) === moduleElement) return;
  closeBoard();
  const mine = ++turn;
  installKnobDefinitions();
  const held = heldOf(moduleElement), text = textOf(name), does = footOf(moduleElement);
  const view = location.hash.slice(1).split(/[/+-]/)[0] ?? '', stage = moduleElement.closest<HTMLElement>('.meter-unit');
  const spot = stage?.classList.contains('routing-unit') && !ONLY ? placeOf(moduleElement) : null;
  const [extra, list, lineageData, ledger] = await Promise.all([held?.open?.() ?? null, cards(), lineage(), revisions()]);
  // (its view drew the bucket again while the files came: the module in the same place)
  if (!moduleElement.isConnected) moduleElement = now({ moduleElement, stage, place: spot && { at: spot.at, part: spot.part } });
  if (mine !== turn || !moduleElement.isConnected) { extra?.closed?.(); return; }
  const { card, copy: nth } = cardAndCopy(moduleElement, list?.modules ?? []);
  const archive = archiveFor(card, lineageData, held?.model ?? text);

  const place = stage?.classList.contains('routing-unit') && !ONLY ? placeOf(moduleElement) : null;
  const inBucket = !!place && place.units === 1 && Math.min(stage!.clientWidth / (10 * REFERENCE_WIDTH), stage!.clientHeight / REFERENCE_HEIGHT) >= SMALL;
  const host = document.createElement('div');
  host.className = `routing-unit rack-fitted pcb-host${inBucket ? '' : ' pcb-over'}`;
  host.dataset.pcb = id;
  if (inBucket) host.setAttribute('role', 'region');
  else { host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); }
  host.setAttribute('aria-label', `${text} circuit board`);
  const look = { model: text, pcb: pcbOf(held?.model ?? text) };
  const opened: Open = open = { moduleElement, stage, place: inBucket ? { at: place!.at, part: place!.part } : null, id, model: held?.model ?? text, name: text, host, extra, card, stops: [], page: 0, meters: new BoardMeters(card, nth, extra, redraw, [...new Set([moduleElement, ...moduleElement.querySelectorAll<HTMLElement>('[data-flow-ring]')].map((element) => element.closest<HTMLElement>('[data-flow-ring]')?.dataset.flowRing ?? '').filter(Boolean))], () => { const current = now(opened); return [current, ...current.querySelectorAll<HTMLElement>('[data-bs-flow], [data-batch-flow]')].map((element) => element.dataset.bsFlow ?? element.dataset.batchFlow ?? '').filter(Boolean); }, pageLevels) };
  const data = (io: 'in' | 'out') => !!card?.io?.[io] && card.io[io] !== 'audio';
  host.innerHTML = `<div class="pcb-row">${section('in', 1, 'IN', `${meterHtml('in', data('in'))}<div class="pcb-own"></div>`, 'INPUT', look)
    }${section('guide', 2, 'GUIDE', guideHtml(card, ledger), 'GUIDE', look)
    }${section('circuit', 3, 'CIRCUIT', `<div class="pcb-front"><div class="pcb-own"></div>${pathHtml(opened)}</div><div class="pcb-back" hidden></div>${keysHtml(card, archive)}`, 'CIRCUIT', look)
    }${section('settings', 2, 'SETTINGS', `<div class="pcb-own ir-deep-set"></div>${PAGES}`, 'SETTINGS', look)
    }${section('out', 1, 'OUT', `${meterHtml('out', data('out'))}<div class="pcb-own"></div>`, 'OUTPUT', look)}</div>`;
  if (inBucket) { stage!.after(host); pinPiece(stage!, opened.place); } else document.body.append(host);
  board.changed = redraw;
  void fillGuide(host, now(opened));
  redraw();
  layout(opened);
  extra?.wire?.(host);
  // The POD-22 exports DMX (Digital Multiplex lighting control): its OUTPUT is the Tap's sACN output (Meter-sACN; user, 2026-12-19: "this is where the
  // `POD 22` should export DMX", "via the `SACN` tap"; sACN: Streaming Architecture for Control Networks). The POD-22 board only.
  if (/^POD-?22$/i.test(opened.model)) opened.stops.push(mountPod22SacnOut(host.querySelector<HTMLElement>('.pcb-out')!, host.querySelector<HTMLElement>('.pcb-circuit')));

  host.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as HTMLElement, key = target.closest<HTMLElement>('[data-pcb-key]')?.dataset.pcbKey;
    if (key === 'close' || target === host) return closeBoard();
    if (key === 'manual') { const face = now(opened); closeBoard(); void import('./module-manual').then((loaded) => loaded.openHelp(face)); return; }
    if (key === 'back') {
      const keyElement = target.closest<HTMLElement>('[data-pcb-key]')!, back = host.querySelector<HTMLElement>('.pcb-back')!, on = !!back.hidden;
      if (on) put(back, backHtml(archive?.key ?? null, lineageData));
      back.hidden = !on;
      host.querySelector<HTMLElement>('.pcb-front')!.hidden = on;
      keyElement.classList.toggle('active', on);
      keyElement.setAttribute('aria-pressed', String(on));
      return;
    }
    const pageKey = target.closest<HTMLElement>('[data-pcb-page]');
    if (pageKey) {
      if (pageKey.closest('.pcb-guide')) return turnGuide(host, +pageKey.dataset.pcbPage!);
      const io = pageKey.closest<HTMLElement>('.pcb-meter')?.dataset.io as 'in' | 'out' | undefined;
      return io ? opened.meters.turn(io, +pageKey.dataset.pcbPage!) : settingsPage(opened, +pageKey.dataset.pcbPage!);
    }
    const flag = target.closest<HTMLElement>('button[data-pcb-param]');
    if (flag) void opened.meters.set(flag.dataset.pcbParam!, flag.getAttribute('aria-pressed') !== 'true');
  });
  host.addEventListener('change', (changeEvent) => {
    const field = (changeEvent.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement>('input[data-pcb-param], select[data-pcb-param]');
    if (!field || (field.type === 'number' && !Number.isFinite(parseFloat(field.value)))) return;
    field.blur();
    const parameter = opened.meters.params.find((candidate) => candidate.path === field.dataset.pcbParam);
    void opened.meters.set(field.dataset.pcbParam!, field.type === 'number' ? parseFloat(field.value) : parameter?.options?.[(field as HTMLSelectElement).selectedIndex] ?? field.value);
  });
  const escapeOnce = (keyEvent: KeyboardEvent) => { if (keyEvent.key === 'Escape') { keyEvent.stopImmediatePropagation(); closeBoard(); } };
  document.addEventListener('keydown', escapeOnce, true);
  const size = new ResizeObserver(() => requestAnimationFrame(() => { if (open === opened) layout(opened); }));
  size.observe(inBucket ? stage! : document.documentElement);
  opened.stops.push(() => document.removeEventListener('keydown', escapeOnce, true), () => size.disconnect(), shownFrames(host, paint));
  // Another view, or another tab of this one, in the place of the bucket: the board goes with it.
  if (stage) { let seen = false; opened.stops.push(onShown(stage, (on) => { if (on) seen = true; else if (seen && !document.hidden && open === opened) setTimeout(closeBoard); })); }
  // the hours go on while the board is open
  const hours = window.setInterval(() => put(host.querySelector('.pcb-revisions'), revisionHtml(ledger, card)), 60_000);
  opened.stops.push(() => clearInterval(hours));
  opened.meters.start(host);
  boardAddress(id);
  host.querySelector<HTMLElement>('[data-deep-close]')?.focus({ preventScroll: true });
}
