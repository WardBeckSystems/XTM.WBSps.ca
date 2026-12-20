/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The circuit board behind a module: one panel for every module (docs/MODULE-PCB.md, "The standard board").
 *
 *   IN        One bar for each input channel, the vane VU (Volume Unit) of the loudest one, the flow's name. GAIN, DRIVE and the
 *             RECEIVER stay here where the module has them.
 *   GUIDE     The steps, from the module's card.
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
import { pinPiece, placeOf, ONLY, REF_H, REF_W } from '../app/rack-ratio';
import { setDotName } from '../views/xtm/lib/dot-name';
import { board, boardAddress, heldOf, type Extra, type Part } from './board-parts';
import { backHtml, type Lineage } from './board-back';
import { audio } from '../audio/audio-engine';
import { BoardMeters, pageHeard, type Card, type Parameter, type Side } from './board-meters';
import { pcbOf, screen } from './deep-panel';
import { installKnobDefs, moveVane, vuSvg } from './insert-panel';
import { footOf, idOf, MODULE, modelOf, nameOf, textOf } from './module-page';
import { onShown, shownFrames } from './visible-loop';
import { onLanguage, rosetta } from '../../Rosetta.WBSps.ca/web/rosetta';
import { mountPod22SacnOut } from '../../Meter-sACN/web';

/** Escapes text for HTML (HyperText Markup Language). Why: names and values go into the markup. */
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** A bucket smaller than this (its zoom) has no readable board: the overlay then. */
const SMALL = 0.55;

const file = <T>(name: string) => { let p: Promise<T | null> | null = null; return () => (p ??= fetch(`${import.meta.env.BASE_URL}${name}`).then((r) => (r.ok ? r.json() as Promise<T> : null)).catch(() => null)); };
/** The cards of all modules, and the archive. Each is read one time. */
const cards = file<{ modules: Card[] }>('module-cards.json'), lineage = file<Lineage>('module-lineage.json');

/** The text at the foot as it is compared: letters and signs only, no numbers at the end. */
const footKey = (t: string) => t.toUpperCase().replace(/[^\p{L}\p{N}+]/gu, '').replace(/\d+$/, '');
/** Finds the card of a face: its model number ('' for none), the text at its foot, its view. `name`: data-card, the name of the card that the face says itself; it wins. The rule is the one of tools/build-module-cards.mjs (cardFor). */
function cardOf(cards: Card[], model: string, footText: string, view: string, name?: string): Card | null {
  const has = (m: string) => cards.filter((c) => (c.model ?? '') === m);
  let list = has(model);
  if (model && !list.length) list = has(model.replace(/(?:[ -]?\d+|[ -][A-Z])$/, '')); // its copy: DA 3, M752U B
  if (name) return list.find((c) => c.name === name) ?? null;
  const foot = footKey(footText), pick = (l: Card[]) => l.find((c) => c.view === view) ?? l[0];
  const hit = list.filter((c) => (c.foot ? [c.foot].flat() : model ? [] : [c.name]).map(footKey).includes(foot));
  return pick(hit) ?? (model ? pick(list.filter((c) => !c.foot)) : null) ?? null;
}
/** The archive document that a key opens: its name, its address ('' when there is none to open) and whether the module only descends from it. `key`: its key in module-lineage.json. */
interface Archive { code: string; href: string; from: boolean; key?: string }
/** Gives the archive document of a card, else the one that the model number proves; null for a new module. */
function archiveFor(c: Card | null, l: Lineage | null, model: string): Archive | null {
  const at = (v: NonNullable<Card['archive']>, from: boolean): Archive => {
    if (typeof v === 'string') return { code: v, href: l?.modules[v]?.github || l?.modules[v]?.site || '', from, key: v };
    const href = 'page' in v ? v.page : `https://github.com/${v.repo}/tree/main/${v.path}`;
    return { code: decodeURIComponent(href.split(/[?#]/)[0]!.replace(/\/$/, '').split('/').pop()!).replace(/\.html?$/, ''), href, from };
  };
  if (c?.archive === 'unpublished') return { code: 'NOT PUBLISHED YET', href: '', from: false };
  if (c?.archive) return at(c.archive, false);
  if (c) return c.from ? at(c.from, true) : null;
  const g = archiveOf(l, model);
  return g ? at(g, g !== model.toUpperCase()) : null;
}
/** Finds the archive module of a model number: as written, else without its last letters (M466S → M466). */
function archiveOf(l: Lineage | null, model: string): string | null {
  const m = model.toUpperCase().replace(/\s+/g, '').match(/[A-Z]*\d+[A-Z0-9]*/)?.[0] ?? '';
  for (let k = m; l && /\d/.test(k); k = k.slice(0, -1)) if (l.modules[k]) return k;
  return null;
}

/** The open board. */
interface Open {
  mod: HTMLElement; stage: HTMLElement | null; place: { at: number; part: number } | null;
  id: string; model: string; name: string; host: HTMLElement; extra: Extra | null; meters: BoardMeters; card: Card | null; stops: (() => void)[];
  /** The page of SETTINGS that shows. */
  page: number;
}
let open: Open | null = null;
/** Each opening has its number: a slow file of one closed does nothing. */
let turn = 0;

/** Gives the module of the open board as its view drew it last. */
function now(o: Pick<Open, 'mod' | 'stage' | 'place'>): HTMLElement {
  if (o.mod.isConnected || !o.place || !o.stage) return o.mod;
  const p = o.stage.querySelector<HTMLElement>(`[data-rack-at^="${o.place.at},"]`);
  const ms = p ? (p.matches(MODULE) ? [p] : [...p.querySelectorAll<HTMLElement>(MODULE)]) : [];
  return (o.mod = ms[Math.max(0, o.place.part)] ?? o.mod);
}

/**
 * Gives the heading of the IN or OUT board in the language on screen: the word for input / output, in capitals.
 *
 * Why: Rosetta reads a plain IN or OUT as the preposition (French DANS / HORS, German IN / AUS); on this board they
 * mean the module's input and output. English keeps IN and OUT.
 */
const sideWord = (side: 'IN' | 'OUT'): string => {
  const en = side === 'IN' ? 'input' : 'output';
  const t = rosetta(en);
  return t && t !== en ? t.toUpperCase() : side;
};
onLanguage(() => document.querySelectorAll<HTMLElement>('.pcb-side[data-side]').forEach((e) => { e.textContent = sideWord(e.dataset.side as 'IN' | 'OUT'); }));

/** Gives one board. */
const section = (part: string, units: number, label: string, body: string, foot: string, o: { model: string; pcb: string }): string => {
  const side = label === 'IN' || label === 'OUT' ? label : null;
  const head = side ? `<span class="pcb-side notranslate" data-side="${side}">${esc(sideWord(side))}</span>` : `<span>${esc(label)}</span>`;
  return `<section class="ir-deep ir-pcb wbs-mod pcb-${part}" data-board="${part}" data-rack-units="${units}" style="--rack-units:${units};--pcb:${o.pcb}" aria-label="${esc(`${o.model} ${label}`)}">
    <div class="wbs-mod-top"><span>${esc(o.model)}</span>${head}</div>${body}<div class="ir-pcb-foot">${esc(foot)}</div></section>`;
};

/** What the page itself hears now (the modules that live only in the page meter it). */
function pageLevels() {
  const on = audio.sourceType !== 'none', d = pageHeard(audio.getLevels()), name = { none: '', mic: 'AUDIO DEVICE', system: 'SYS AUDIO', test: 'TEST TONE', mxl: 'MXL FLOW' }[audio.sourceType] ?? '';
  return { online: true, in: on ? d : null, out: on ? d : null, from: name, to: name };
}

/** The keys to the next page of a board and back. */
const PAGES = '<div class="pcb-pages" hidden><button type="button" class="wbs-key" data-pcb-page="-1">BACK</button><b></b><button type="button" class="wbs-key" data-pcb-page="1">NEXT</button></div>';
/** Gives the meter of IN or OUT: the name of the flow, its state, the vane and one bar for each channel; or the counts of a data module. */
const meterHtml = (io: 'in' | 'out', data: boolean): string => `<div class="pcb-meter" data-io="${io}">
    <span class="dm-name pcb-flow"></span><span class="dm-name pcb-state"></span>
    ${data ? '<div class="pcb-counts"></div>' : `<div class="pcb-bars"><div class="pcb-vane">${vuSvg()}</div><div class="pcb-chs" role="img"></div></div>`}
    ${PAGES}</div>`;

/** Gives the signal path: in → the stages → out, as silk screen. */
function pathHtml(o: Open): string {
  const c = o.card, io = { in: c?.io?.in ?? 'audio', out: c?.io?.out ?? 'audio' };
  const stages = o.extra?.stages ?? [];
  const main = `<li class="pcb-main"><b>${esc(o.name)}</b>${c?.does || c?.name ? `<small>${esc(c.does ?? c.name)}</small>` : ''}</li>`;
  const box = (s: string) => (s === '*' ? main : `<li>${esc(s)}</li>`);
  // named ports (io.ins / io.outs): one round end each, stacked (user, 2026-12-19, the UDT-5701: "2 inputs 3 outputs")
  const ports = (k: 'in' | 'out') => (k === 'in' ? c?.io?.ins : c?.io?.outs) ?? [];
  const end = (k: 'in' | 'out') => (ports(k).length
    ? `<li class="pcb-ends">${ports(k).map((p) => `<span class="pcb-end">${esc(p)}</span>`).join('')}</li>`
    : io[k] === 'none' ? '' : `<li class="pcb-end">${io[k] === 'data' ? 'DATA ' : ''}${k.toUpperCase()}</li>`);
  return `<ol class="pcb-path" aria-label="signal path">${end('in')}${(stages.includes('*') ? stages : stages.length ? ['*', ...stages] : ['*']).map(box).join('')}${end('out')}</ol>`;
}

/** Gives the guide: the steps of the card. */
const guideHtml = (c: Card | null): string =>
  `<p class="pcb-does">${esc(c?.does || c?.name || '')}</p>${c?.guide?.length ? `<ol class="pcb-steps notranslate">${c.guide.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="mp-none">NO GUIDE YET</p>'}`;

/** Gives the four keys at the foot of CIRCUIT. `a`: the archive module and whether the module only descends from it. */
function keysHtml(c: Card | null, a: Archive | null): string {
  const link = (key: string, href: string | undefined, top: string, sub: string, title: string) => (href
    ? `<a class="wbs-key" data-pcb-key="${key}" href="${esc(href)}" target="_blank" rel="noopener" title="${esc(title)}"><b>${top}</b><small>${esc(sub)}</small></a>`
    : `<button type="button" class="wbs-key" data-pcb-key="${key}" disabled><b>${top}</b><small>${esc(sub)}</small></button>`);
  const core = c?.core?.repo ? `https://github.com/${c.core.repo}${c.core.path ? `/tree/main/${c.core.path}` : ''}` : undefined;
  return `<div class="pcb-keys">${link('archive', a?.href, 'ARCHIVE', a ? (a.from ? `FROM ${a.code}` : a.code) : 'NEW MODULE', `${a?.code}: its document of the preservation society`)}${
    link('code', core, 'CODE', (c?.core?.crate ?? c?.core?.repo?.split('/')[1] ?? 'NOT LISTED').replace(/\.WBSps\.ca$/, '').replace(/^wbs-(?=.{13})/, ''), 'The core code of this module, on GitHub')}<button type="button" class="wbs-key" data-pcb-key="back" aria-pressed="false" title="The card edge, and the consoles it came from"><b>BACK END</b><small>CARD EDGE</small></button><button type="button" class="wbs-key" data-pcb-key="close" data-deep-close title="Back to the bucket (Escape, or hold the name again)"><b>CLOSE</b><small>ESC</small></button></div>`;
}

/** Gives one parameter of the engine as a row: its name, its value (the user can type it) and its range. */
function paramRow(p: Parameter, live: boolean): string {
  const name = p.label.split('·').slice(1).join('·').trim() || p.label, can = !!p.set && live;
  const data = `data-pcb-param="${esc(p.path)}"`, dis = can ? '' : ' disabled';
  let cell: string, range = '';
  if (p.kind === 'bool') cell = `<button type="button" class="wbs-key${p.value ? ' active' : ''}" ${data} aria-pressed="${!!p.value}"${dis}>${p.value ? 'ON' : 'OFF'}</button>`;
  else if (p.kind === 'enum') cell = screen(String(p.value ?? ''), `<select ${data} aria-label="${esc(name)}"${dis}>${(p.options ?? []).map((o) => `<option${o === p.value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`, can);
  else {
    const num = p.kind === 'number', v = typeof p.value === 'number' ? String(+p.value.toFixed(3)) : String(p.value ?? '');
    cell = screen(v || '-', `<input type="${num ? 'number' : 'text'}" ${data} value="${esc(v)}" aria-label="${esc(name)}"${num && p.min !== undefined && p.max! < 1e9 ? ` min="${p.min}" max="${p.max}"` : ''}${num ? ` step="${p.step || 'any'}"` : ''}${dis}>`, can);
    // (the Tap says ±1e9 for a number with no limits)
    if (num && p.min !== undefined && p.max !== undefined && p.max < 1e9) range = `${p.min} … ${p.max}${p.unit ? ` ${p.unit}` : ''}`;
  }
  return `<tr title="${esc(p.path)}"><th scope="row">${esc(name)}${range ? `<small>${esc(range)}</small>` : ''}</th><td>${cell}</td></tr>`;
}
/** Gives what stands on a key for a setting: its name without its note (`ART (moving ASCII art)`), which goes to the title. */
const keyName = (p: Parameter): string => (p.label.split('·').slice(1).join('·').trim() || p.label).replace(/ · /g, ' ').replace(/\s*\(.*\)$/, '');
/** Gives the settings as rows. Keys beside each other in the list (SUB 1 … 8) share rows of four, their name on them, so a strip with thirty settings is not a page long. */
function paramRows(ps: Parameter[], live: boolean): string {
  let html = '';
  for (let i = 0; i < ps.length; i++) {
    let n = i;
    while (ps[n]?.kind === 'bool') n++;
    if (n - i < 2) { html += paramRow(ps[i]!, live); continue; }
    // (three to a row when a word is too long for a quarter of it: COMPRESSOR; a name of three words takes two places)
    const keys = ps.slice(i, n), wide = keys.some((p) => keyName(p).split(' ').some((w) => w.length > 9));
    html += `<tr class="pcb-flags${wide ? ' pcb-flags-3' : ''}"><td colspan="2">${keys.map((p) => {
      const name = keyName(p);
      return `<button type="button" class="wbs-key${p.value ? ' active' : ''}${name.length > 20 ? ' pcb-key-2' : ''}" data-pcb-param="${esc(p.path)}" aria-pressed="${!!p.value}" title="${esc(`${p.label}: ${p.path}`)}"${p.set && live ? '' : ' disabled'}>${esc(name)}</button>`;
    }).join('')}</td></tr>`;
    i = n - 1;
  }
  return html;
}
/** Gives the settings of a device; undefined when the module has none. */
function settingsHtml(o: Open): string | undefined {
  const own = o.extra?.parts().settings;
  if (own !== undefined && !o.extra?.params) return own;
  if (!o.card?.engine) return own;
  if (o.meters.params.length || own !== undefined) return `${own ?? ''}<table>${paramRows(o.meters.params, !!o.meters.device)}</table>`;
  return o.meters.read ? undefined : o.meters.online ? '' : '<span class="dm-name pcb-state" data-pcb-says="NO TAP"></span>';
}

/** Writes HTML into a part, only when it changed and the user is not typing in it. */
const drawn = new WeakMap<Element, string>();
function put(el: Element | null, html: string): boolean {
  if (!el || drawn.get(el) === html) return false;
  const a = document.activeElement;
  if (a && el.contains(a) && a.matches('input, select')) return false;
  const keys = 'button, a, select, [tabindex="0"]', at = a && el.contains(a) ? [...el.querySelectorAll(keys)].indexOf(a) : -1;
  el.innerHTML = html;
  drawn.set(el, html);
  if (at >= 0) el.querySelectorAll<HTMLElement>(keys)[at]?.focus({ preventScroll: true });
  return true;
}

/** Shows one page of SETTINGS: as many whole rows as the board holds. Why: the last row was cut at the foot (M465E has twenty). BACK and NEXT are those of IN and OUT. */
function settingsPage(o: Open, by = 0): void {
  const own = o.host.querySelector<HTMLElement>('.pcb-settings .pcb-own')!, keys = o.host.querySelector<HTMLElement>('.pcb-settings .pcb-pages')!;
  const rows = [...own.children].flatMap((e) => (e.matches('table') ? [...e.querySelectorAll<HTMLElement>('tr')] : [e as HTMLElement]));
  rows.forEach((r) => { r.hidden = false; });
  keys.hidden = true;
  own.classList.remove('pcb-tall');
  if (own.scrollHeight <= own.clientHeight + 1) { o.page = 0; return; }
  keys.hidden = false;
  const tall = own.getBoundingClientRect().height, pages: HTMLElement[][] = [[]];
  let top = 0;
  for (const r of rows) {
    const b = r.getBoundingClientRect();
    if (!b.height) continue;
    if (!pages.at(-1)!.length) top = b.top;
    else if (b.bottom - top > tall + 0.5) { pages.push([]); top = b.top; }
    pages.at(-1)!.push(r);
  }
  const n = pages.length;
  o.page = by ? (o.page + by + n) % n : Math.min(o.page, n - 1);
  pages.forEach((p, i) => p.forEach((r) => { r.hidden = i !== o.page; }));
  keys.hidden = n < 2;
  own.classList.toggle('pcb-tall', own.scrollHeight > own.clientHeight + 1); // (one part higher than the board: it scrolls)
  keys.querySelector('b')!.textContent = `${o.page + 1}/${n}`;
}

/** Draws what can change on the open board: the parts of the face, the settings, the room that SETTINGS takes. */
function redraw(): void {
  const o = open;
  if (!o) return;
  const q = (s: string) => o.host.querySelector<HTMLElement>(s);
  const parts = o.extra?.parts() ?? {}, set = settingsHtml(o);
  let any = false;
  for (const io of ['in', 'out'] as const) any = put(q(`.pcb-${io} .pcb-own`), parts[io] ?? '') || any;
  any = put(q('.pcb-circuit .pcb-own'), parts.circuit ?? '') || any;
  const turned = put(q('.pcb-settings .pcb-own'), set ?? '');
  any = turned || any;
  // A module with no settings gives their space to CIRCUIT.
  for (const [s, u] of [['circuit', set === undefined ? 5 : 3], ['settings', 2]] as const) {
    const b = q(`.pcb-${s}`)!;
    if (b.dataset.rackUnits !== String(u)) { b.dataset.rackUnits = String(u); b.style.setProperty('--rack-units', String(u)); }
  }
  q('.pcb-settings')!.hidden = set === undefined;
  o.host.querySelectorAll<HTMLElement>('[data-pcb-says]').forEach((e) => setDotName(e, e.dataset.pcbSays!, 10, 'red'));
  if (any) o.extra?.drawn?.(o.host);
  if (turned && set !== undefined) settingsPage(o);
}

/** Draws the levels, each frame while the board shows. */
function paint(): void {
  const o = open;
  if (!o) return;
  for (const m of o.host.querySelectorAll<HTMLElement>('.pcb-meter')) {
    const io = m.dataset.io as 'in' | 'out', s: Side = o.meters.side(io);
    const bad = /^NO |^NOT /.test(s.state);
    // one word stands on the large screen, a name with its state or its level under it
    const said = s.name || s.state, long = said.length > 8; // on two lines then
    setDotName(m.querySelector('.pcb-flow'), said, !long ? 8 : s.name ? Math.max(10, Math.min(18, Math.ceil(said.length / 2) + 3)) : 8, s.name ? 'green' : 'red', long ? 2 : 1);
    const top = s.levels.reduce<number>((a, d) => Math.max(a, d ?? -120), -120);
    const state = m.querySelector<HTMLElement>('.pcb-state')!;
    state.toggleAttribute('hidden', !s.name);
    if (s.name) setDotName(state, s.state || (s.levels.length ? `${top.toFixed(1)} dBFS` : 'ON'), 10, bad ? 'red' : 'green');
    const chs = m.querySelector('.pcb-chs');
    if (chs) {
      const n = bad ? 0 : s.levels.length, shape = `${n}|${s.first}`;
      if ((chs as HTMLElement).dataset.shape !== shape) {
        (chs as HTMLElement).dataset.shape = shape;
        chs.setAttribute('aria-label', `${n} channels`);
        chs.innerHTML = Array.from({ length: n || 2 }, (_, i) => `<span${n ? '' : ' class="off"'}><i></i><b>${n ? s.first + i + 1 : ''}</b></span>`).join('');
      }
      chs.querySelectorAll('i').forEach((b, i) => {
        const db = s.levels[i] ?? -120, h = `${Math.max(0, Math.min(100, ((db + 60) / 60) * 100)).toFixed(1)}%`;
        if (b.style.getPropertyValue('--h') !== h) b.style.setProperty('--h', h);
      });
      const needle = m.querySelector('.ir-vu-needle');
      if (needle) moveVane(needle, n ? top + 20 : -30); // 0 VU is −20 dBFS
    }
    const counts = m.querySelector('.pcb-counts');
    if (counts) {
      if (counts.childElementCount !== s.counts.length) counts.innerHTML = s.counts.map(() => '<div><b></b><span class="dm-name"></span></div>').join('');
      s.counts.forEach(([k, v], i) => { const d = counts.children[i]!; if (d.firstElementChild!.textContent !== k) d.firstElementChild!.textContent = k; setDotName(d.lastElementChild, v, Math.max(8, v.length), 'green', 1, 'right'); });
    }
    const pages = m.querySelector<HTMLElement>('.pcb-pages')!;
    pages.toggleAttribute('hidden', s.pages < 2);
    const at = `${s.page + 1}/${s.pages}`, b = pages.querySelector('b')!;
    if (b.textContent !== at) b.textContent = at;
  }
  o.extra?.paint?.(o.host);
}

/** Puts the boards over the nine places east of the module, at the size of the bucket; in the overlay, as large as the window lets them. */
function layout(o: Open): void {
  if (!o.stage || !o.place) {
    const z = Math.min((innerWidth * 0.98) / (9 * REF_W), (innerHeight * 0.96) / REF_H);
    // a narrow window: the boards in rows, the widest one across it
    o.host.style.setProperty('--rack-z', Math.max(z, Math.min(1, (innerWidth * 0.96) / (3 * REF_W))).toFixed(4));
    return;
  }
  const piece = now(o).closest<HTMLElement>('[data-rack-at]') ?? o.mod, p = piece.getBoundingClientRect();
  const at = o.host.offsetParent?.getBoundingClientRect() ?? document.body.getBoundingClientRect();
  const z = +(o.stage.dataset.rackZ || 1);
  o.host.style.setProperty('--rack-z', z.toFixed(4));
  Object.assign(o.host.style, { left: `${p.left - at.left + REF_W * z}px`, top: `${p.top - at.top}px` });
}

/** Closes the board: the bucket is as it was, nothing is asked any more, the focus is on the name again. */
export function closeBoard(): void {
  const o = open;
  if (!o) return;
  open = null;
  turn++;
  board.changed = null;
  o.meters.stop();
  o.stops.forEach((f) => f());
  o.extra?.closed?.();
  const had = o.host.contains(document.activeElement);
  o.host.remove();
  if (o.stage && o.place) pinPiece(o.stage, null);
  if ((location.hash.split('/')[2] ?? '').toLowerCase() === o.id) boardAddress(null);
  const name = nameOf(now(o));
  if (name && (had || document.activeElement === document.body)) { if (name.tabIndex < 0) name.tabIndex = -1; name.focus({ preventScroll: true }); }
}

/** Opens the board of `mod`, or closes it when it is open. Why: a hold on the name in slot 1 closes it. */
export function toggleBoard(mod: HTMLElement): void {
  if (open && now(open) === mod) closeBoard(); else void openBoard(mod);
}

/** Opens the board of `mod`. */
export async function openBoard(mod: HTMLElement): Promise<void> {
  const name = nameOf(mod);
  if (!name) return;
  const { id } = idOf(mod);
  if (open?.id === id && now(open) === mod) return;
  closeBoard();
  const mine = ++turn;
  installKnobDefs();
  const held = heldOf(mod), text = textOf(name), does = footOf(mod);
  const view = location.hash.slice(1).split(/[/+-]/)[0] ?? '', stage = mod.closest<HTMLElement>('.meter-unit');
  const spot = stage?.classList.contains('routing-unit') && !ONLY ? placeOf(mod) : null;
  const [extra, list, l] = await Promise.all([held?.open?.() ?? null, cards(), lineage()]);
  // (its view drew the bucket again while the files came: the module in the same place)
  if (!mod.isConnected) mod = now({ mod, stage, place: spot && { at: spot.at, part: spot.part } });
  if (mine !== turn || !mod.isConnected) { extra?.closed?.(); return; }
  const cardAt = (m: HTMLElement) => { const f = footOf(m); return cardOf(list?.modules ?? [], modelOf(m), f ? textOf(f) : '', view, m.dataset.card); };
  const card = cardAt(mod);
  // The copy of its device: its number among the modules of the same card (the three SPROCKETS are M411 too, and are no track).
  const nth = held?.copy ?? Math.max(1, [...(stage ?? document).querySelectorAll<HTMLElement>(MODULE)].filter((m) => nameOf(m) && cardAt(m) === card).indexOf(mod) + 1);
  const a = archiveFor(card, l, held?.model ?? text);

  const place = stage?.classList.contains('routing-unit') && !ONLY ? placeOf(mod) : null;
  const inBucket = !!place && place.u === 1 && Math.min(stage!.clientWidth / (10 * REF_W), stage!.clientHeight / REF_H) >= SMALL;
  const host = document.createElement('div');
  host.className = `routing-unit rack-fitted pcb-host${inBucket ? '' : ' pcb-over'}`;
  host.dataset.pcb = id;
  if (inBucket) host.setAttribute('role', 'region');
  else { host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); }
  host.setAttribute('aria-label', `${text} circuit board`);
  const look = { model: text, pcb: pcbOf(held?.model ?? text) };
  const o: Open = open = { mod, stage, place: inBucket ? { at: place!.at, part: place!.part } : null, id, model: held?.model ?? text, name: text, host, extra, card, stops: [], page: 0, meters: new BoardMeters(card, nth, extra, redraw, [...new Set([mod, ...mod.querySelectorAll<HTMLElement>('[data-flow-ring]')].map((e) => e.closest<HTMLElement>('[data-flow-ring]')?.dataset.flowRing ?? '').filter(Boolean))], () => { const m = now(o); return [m, ...m.querySelectorAll<HTMLElement>('[data-bs-flow], [data-batch-flow]')].map((e) => e.dataset.bsFlow ?? e.dataset.batchFlow ?? '').filter(Boolean); }, pageLevels) };
  const data = (io: 'in' | 'out') => !!card?.io?.[io] && card.io[io] !== 'audio';
  host.innerHTML = `<div class="pcb-row">${section('in', 1, 'IN', `${meterHtml('in', data('in'))}<div class="pcb-own"></div>`, 'INPUT', look)
    }${section('guide', 2, 'GUIDE', guideHtml(card), 'GUIDE', look)
    }${section('circuit', 3, 'CIRCUIT', `<div class="pcb-front"><div class="pcb-own"></div>${pathHtml(o)}</div><div class="pcb-back" hidden></div>${keysHtml(card, a)}`, 'CIRCUIT', look)
    }${section('settings', 2, 'SETTINGS', `<div class="pcb-own ir-deep-set"></div>${PAGES}`, 'SETTINGS', look)
    }${section('out', 1, 'OUT', `${meterHtml('out', data('out'))}<div class="pcb-own"></div>`, 'OUTPUT', look)}</div>`;
  if (inBucket) { stage!.after(host); pinPiece(stage!, o.place); } else document.body.append(host);
  board.changed = redraw;
  redraw();
  layout(o);
  extra?.wire?.(host);
  // The POD-22 exports DMX (Digital Multiplex lighting control): its OUTPUT is the Tap's sACN output (Meter-sACN; user, 2026-12-19: "this is where the
  // `POD 22` should export DMX", "via the `SACN` tap"; sACN: Streaming Architecture for Control Networks). The POD-22 board only.
  if (/^POD-?22$/i.test(o.model)) o.stops.push(mountPod22SacnOut(host.querySelector<HTMLElement>('.pcb-out')!, host.querySelector<HTMLElement>('.pcb-circuit')));

  host.addEventListener('click', (e) => {
    const t = e.target as HTMLElement, key = t.closest<HTMLElement>('[data-pcb-key]')?.dataset.pcbKey;
    if (key === 'close' || t === host) return closeBoard();
    if (key === 'back') {
      const k = t.closest<HTMLElement>('[data-pcb-key]')!, back = host.querySelector<HTMLElement>('.pcb-back')!, on = !!back.hidden;
      if (on) put(back, backHtml(a?.key ?? null, l));
      back.hidden = !on;
      host.querySelector<HTMLElement>('.pcb-front')!.hidden = on;
      k.classList.toggle('active', on);
      k.setAttribute('aria-pressed', String(on));
      return;
    }
    const pg = t.closest<HTMLElement>('[data-pcb-page]');
    if (pg) {
      const io = pg.closest<HTMLElement>('.pcb-meter')?.dataset.io as 'in' | 'out' | undefined;
      return io ? o.meters.turn(io, +pg.dataset.pcbPage!) : settingsPage(o, +pg.dataset.pcbPage!);
    }
    const flag = t.closest<HTMLElement>('button[data-pcb-param]');
    if (flag) void o.meters.set(flag.dataset.pcbParam!, flag.getAttribute('aria-pressed') !== 'true');
  });
  host.addEventListener('change', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement>('input[data-pcb-param], select[data-pcb-param]');
    if (!t || (t.type === 'number' && !Number.isFinite(parseFloat(t.value)))) return;
    t.blur();
    const p = o.meters.params.find((x) => x.path === t.dataset.pcbParam);
    void o.meters.set(t.dataset.pcbParam!, t.type === 'number' ? parseFloat(t.value) : p?.options?.[(t as HTMLSelectElement).selectedIndex] ?? t.value);
  });
  const esc1 = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); closeBoard(); } };
  document.addEventListener('keydown', esc1, true);
  const size = new ResizeObserver(() => requestAnimationFrame(() => { if (open === o) layout(o); }));
  size.observe(inBucket ? stage! : document.documentElement);
  o.stops.push(() => document.removeEventListener('keydown', esc1, true), () => size.disconnect(), shownFrames(host, paint));
  // Another view, or another tab of this one, in the place of the bucket: the board goes with it.
  if (stage) { let seen = false; o.stops.push(onShown(stage, (on) => { if (on) seen = true; else if (seen && !document.hidden && open === o) setTimeout(closeBoard); })); }
  o.meters.start(host);
  boardAddress(id);
  host.querySelector<HTMLElement>('[data-deep-close]')?.focus({ preventScroll: true });
}
