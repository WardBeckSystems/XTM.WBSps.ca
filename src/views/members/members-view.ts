/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * PRESERVATIONALISTS: the named console laid out on the monitors of the person who filled the coffee cup. The view
 * scans the monitors (the Window Management API; one monitor without it), draws each in its own shape with its own name,
 * and cuts each into two rows of module slots at full monitor height. A rack is loaded into each row, and every slot
 * can be assigned: any module of the catalogue (public/module-cards.json) can be dropped anywhere, dragged from slot to
 * slot, or taken out. SHOW opens a monitor's two rows on that monitor, full screen. The whole console, the layout with
 * it, is saved under its name in the TAP (src/config/consoles.ts).
 *
 * Why: the user asked for it (user, 2026-12-17: the EuroConsole builder as "a members section", "showcase all the
 * modules of the console that is NAMED", "drop and add anything they want"; 2026-12-19: "the member group should be
 * called preservationalists. and it should have console names", "scan how many monitors the person has then sub devide
 * them into modules", "and load up racks in each as an editor", "dual rows on each monitor full screen", "all of them
 * should become assignable", "you can drop any module anywhere you want"; each monitor named). The members are the
 * people who filled the coffee cup (donate-cup.ts). Code and ids keep "members".
 * BUILD opens the recipe of the member's own build (member-build.ts, XTM#184).
 * Used by: src/app.ts (#membersStage), src/app/module-pop.ts (ADD TO CONSOLE). Style: members.css.
 */

import './members.css';
import { viewGroups } from '../../app/lower-unit-switcher';
import { dotName } from '../xtm/lib/dot-name';
import { openDotKeyboard } from '../xtm/lib/dot-keyboard';
import { consoleName, listConsoles, openConsole, saveConsole, NAME_MAX, type ConsoleRow } from '../../config/consoles';
import { isMember } from '../donate-cup';
import { openMemberBuild } from './member-build';

/** One module of the catalogue (public/module-cards.json). */
interface Card { model: string; name: string; does?: string; view: string; meter?: string | null; engine?: unknown; io?: { in?: string; out?: string } | null; guide?: string[] }
/** A rack of the console: its name (a footer group) and its modules, in order. */
interface Rack { name: string; mods: string[] }
/** One row of a monitor: the rack loaded into it and its slots (a model number, or null: empty). */
interface Row { rack: string; slots: (string | null)[] }
/** One monitor: its name, its size and place on the desktop (CSS px), and its two rows. */
interface Monitor { name: string; w: number; h: number; x: number; y: number; rows: Row[] }

/** Where the layout is kept: in the browser's storage, so a named console (consoles.ts: every page setting) holds it. */
const KEY = 'xtm.members.screens';
/** The width / height of a module (a 3U panel 1.6 × 5.25: src/app/rack-ratio.ts). */
const RATIO = 1.6 / 5.25;
/** The rows on each monitor. */
const ROWS = 2;
/** The one monitor of a window popped out by SHOW (?popout&screen=<n>), or -1. */
const SOLO = (() => { const q = new URLSearchParams(location.search); return q.has('popout') && q.has('screen') ? +q.get('screen')! : -1; })();
/** True in a window opened by ACTIVE (?popout&screen=<n>&active): the monitor's slots are the live modules. */
const ACTIVE = SOLO >= 0 && new URLSearchParams(location.search).has('active');
/** The monitor windows hear ACTIVE on it, and close: the editing windows of SHOW, and the live ones of an earlier ACTIVE. */
const BUS = typeof BroadcastChannel === 'function' ? new BroadcastChannel('xtm-members-screens') : null;
if (SOLO >= 0) BUS?.addEventListener('message', (e) => { if (e.data === 'close') window.close(); });

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The module slots across one row of a monitor `w` × `h`: modules at the full height of the row. */
const slotsAcross = (w: number, h: number) => Math.max(1, Math.floor(w / ((h / ROWS) * RATIO) + 0.01));

/** The console as it is: a rack for each footer group, its views' modules in order; the views of no group after them. */
function racksOf(cards: Map<string, Card>): Rack[] {
  const byView = new Map<string, string[]>();
  for (const c of cards.values()) byView.set(c.view, [...(byView.get(c.view) ?? []), c.model]);
  const racks = viewGroups().map(([name, views]) => ({ name, mods: views.flatMap((v) => byView.get(v) ?? []) })).filter((r) => r.mods.length);
  const seen = new Set(viewGroups().flatMap(([, v]) => v));
  for (const [v, mods] of byView) if (!seen.has(v)) racks.push({ name: v.toUpperCase(), mods });
  return racks;
}

/** A row with rack `r` loaded: its first modules in the slots, the rest of the slots empty. */
const loaded = (r: Rack | undefined, n: number): Row => ({ rack: r?.name ?? '', slots: Array.from({ length: n }, (_, i) => r?.mods[i] ?? null) });

/** The monitors this page can see now: every screen (Window Management API, asked once), else this one. */
async function scanScreens(): Promise<{ w: number; h: number; x: number; y: number; label: string }[]> {
  const api = (window as { getScreenDetails?: () => Promise<{ screens: { width: number; height: number; left: number; top: number; label?: string; isPrimary?: boolean }[] }> }).getScreenDetails;
  if (api) {
    try {
      const d = await api.call(window);
      if (d.screens.length) return [...d.screens].sort((a, b) => a.left - b.left || a.top - b.top).map((s, i) => ({ w: s.width, h: s.height, x: s.left, y: s.top, label: s.isPrimary ? 'MAIN' : `MONITOR ${i + 1}` }));
    } catch { /* refused: this screen */ }
  }
  const s = window.screen as Screen & { availLeft?: number; availTop?: number };
  return [{ w: s.width, h: s.height, x: s.availLeft ?? 0, y: s.availTop ?? 0, label: 'MAIN' }];
}

/** Fits the kept monitors to the scanned ones: names and slots kept by place, new monitors loaded with the next racks. */
function fitScreens(kept: Monitor[], seen: { w: number; h: number; x: number; y: number; label: string }[], racks: Rack[]): Monitor[] {
  return seen.map((s, i) => {
    const n = slotsAcross(s.w, s.h), old = kept[i];
    const rows = Array.from({ length: ROWS }, (_, j) => {
      const o = old?.rows[j];
      if (!o) return loaded(racks[i * ROWS + j], n);
      return { rack: o.rack, slots: Array.from({ length: n }, (_, k) => o.slots[k] ?? null) };
    });
    return { name: old?.name ?? s.label, w: s.w, h: s.h, x: s.x, y: s.y, rows };
  });
}

/** The layout kept in this browser ([] before the first). */
function loadScreens(): Monitor[] {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '') as Monitor[];
    if (Array.isArray(d)) return d.filter((m) => m && Array.isArray(m.rows)).map((m) => ({
      name: String(m.name ?? ''), w: +m.w || 1920, h: +m.h || 1080, x: +m.x || 0, y: +m.y || 0,
      rows: m.rows.slice(0, ROWS).map((r) => ({ rack: String(r.rack ?? ''), slots: (r.slots ?? []).map((s) => (typeof s === 'string' ? s : null)) })),
    }));
  } catch { /* none yet */ }
  return [];
}

function keepScreens(s: Monitor[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked: for this page only */ }
}

/** The catalogue, once. */
async function loadCards(): Promise<Map<string, Card>> {
  const cards = new Map<string, Card>();
  const d = await (await fetch(`${import.meta.env.BASE_URL}module-cards.json`)).json() as { modules: Card[] };
  for (const c of d.modules ?? []) if (c?.model && !cards.has(c.model)) cards.set(c.model, c);
  return cards;
}

/** The event the view redraws on when a module is added from its face. */
const BUILD_EVENT = 'xtm-members-build';

/**
 * Adds module `model` to the named console (user, 2026-12-18: hold WBS when the cup is filled: "ADD to Console"): into
 * the first empty slot of the row holding its footer group's rack, else the first empty slot anywhere; then the whole
 * console saved under its name in the Tap. With no name yet, ENTER CONSOLE NAME first. `say` gets what happened.
 */
export async function addToConsole(model: string, say: (s: string) => void): Promise<void> {
  const name = consoleName();
  if (!name) {
    openDotKeyboard({ title: 'ENTER CONSOLE NAME', value: '', max: NAME_MAX, done: (v) => { if (v.trim()) { try { localStorage.setItem('xtm.console.name', v.trim()); } catch { /* none */ } void addToConsole(model, say); } } });
    return;
  }
  let cards = new Map<string, Card>();
  try { cards = await loadCards(); } catch { /* no catalogue: any empty slot */ }
  let screens = loadScreens();
  if (!screens.length) screens = fitScreens([], await scanScreens(), racksOf(cards));
  const rows = screens.flatMap((m) => m.rows);
  if (rows.some((r) => r.slots.includes(model))) { say(`${model} IS IN ${name}`); return; }
  const view = cards.get(model)?.view;
  const group = viewGroups().find(([, v]) => view && v.includes(view))?.[0];
  const row = rows.find((r) => r.rack === group && r.slots.includes(null)) ?? rows.find((r) => r.slots.includes(null));
  if (!row) { say(`NO EMPTY SLOT IN ${name}: TAKE A MODULE OUT FIRST`); return; }
  row.slots[row.slots.indexOf(null)] = model;
  keepScreens(screens);
  window.dispatchEvent(new Event(BUILD_EVENT));
  say(`ADDING ${model} TO ${name}…`);
  const err = await saveConsole(name);
  say(err || `${model} ADDED TO ${name}`);
}

/** Where the catalogue puts its pick: a slot, or a whole row (a rack loaded into it). */
type Target = { m: number; r: number; i: number } | { m: number; r: number; rack: true };

/** The PRESERVATIONALISTS view. Why: app.ts mounts one on #membersStage. */
export class MembersView {
  private cards = new Map<string, Card>();
  private racks: Rack[] = [];
  private screens: Monitor[] = [];
  private saved: ConsoleRow[] = [];
  /** The key pressed once to arm a step that cannot be undone (OPEN a console, RESET the layout). */
  private armed = '';
  /** Where the open catalogue puts its pick, or null. */
  private target: Target | null = null;
  private find = '';

  constructor(private el: HTMLElement) {}

  /** Loads the catalogue, the layout and the saved consoles, then draws. */
  build(): this {
    this.el.classList.add('mb-stage');
    this.el.classList.toggle('mb-solo-stage', SOLO >= 0);
    this.el.innerHTML = '<div class="mb-wait">PRESERVATIONALISTS…</div>';
    void loadCards().then(async (cards) => {
      this.cards = cards;
      this.racks = racksOf(cards);
      this.screens = loadScreens();
      if (!this.screens.length) { this.screens = fitScreens([], await scanScreens(), this.racks); this.keep(); }
      this.render();
      void this.refreshSaved();
    }).catch(() => { this.el.innerHTML = '<div class="mb-wait">THE MODULE CATALOGUE DID NOT LOAD</div>'; });
    this.wire();
    window.addEventListener('xtm-member', () => this.render());
    window.addEventListener(BUILD_EVENT, () => { if (this.cards.size) { this.screens = loadScreens(); this.render(); } });
    // a window on another monitor (SHOW) follows the edits made in the editor
    window.addEventListener('storage', (e) => { if (e.key === KEY && this.cards.size) { this.screens = loadScreens(); this.render(); } });
    return this;
  }

  private keep(): void { keepScreens(this.screens); }

  private async refreshSaved(): Promise<void> {
    this.saved = await listConsoles();
    const list = this.el.querySelector('.mb-saved');
    if (list) list.innerHTML = this.savedHtml();
  }

  /** A module's face: brand, model, its name down the panel, and what it is drawn from its card. */
  private face(model: string): string {
    const c = this.cards.get(model);
    const name = c?.name ?? model;
    const knobs = Math.max(1, Math.min(4, c?.guide?.length ?? 2));
    const jack = (t: string) => `<span class="mb-jack"><i></i><small>${t}</small></span>`;
    return `<div class="mb-mod${c ? '' : ' mb-unknown'}" tabindex="0" role="button"
        title="${esc(`${model} ${name}${c?.does ? `: ${c.does.toLowerCase()}` : ''} (drag to move, double-click to open)`)}">
      <i class="mb-screw"></i><i class="mb-screw mb-screw-b"></i>
      <span class="mb-top"><span class="mb-brand"></span><b>${esc(model)}</b></span>
      ${c?.meter ? '<span class="mb-meter"><i></i></span>' : ''}
      <span class="mb-knobs">${'<i></i>'.repeat(knobs)}</span>
      <span class="mb-name">${esc(name)}</span>
      ${c?.engine ? '<i class="mb-lamp"></i>' : ''}
      <span class="mb-jacks">${c?.io?.in ? jack('IN') : ''}${c?.io?.out ? jack('OUT') : ''}</span>
      <button type="button" class="mb-x" data-x aria-label="${esc(`Take ${model} out`)}" title="Take it out">×</button>
    </div>`;
  }

  /**
   * The monitor of an ACTIVE window: its two rows, each slot the live module (the page itself, as a module alone:
   * ?popout&model=<model>#<its view>, rack-ratio.ts ONLY), an empty slot black. A click goes full screen when the
   * window did not open full screen.
   */
  private activeHtml(): string {
    const s = this.screens[SOLO];
    if (!s) return '<div class="mb-wait">NO SUCH MONITOR</div>';
    const skin = location.hash.slice(1).split('/')[1];
    const src = (m: string) => {
      const c = this.cards.get(m);
      return c?.view ? `${location.pathname}?popout&model=${encodeURIComponent(m)}&name=${encodeURIComponent(m)}#${c.view}${skin ? `/${skin}` : ''}` : '';
    };
    const rows = s.rows.map((r) => `<div class="mb-arow" style="--n:${r.slots.length}">${r.slots.map((m) => {
      const u = m ? src(m) : '';
      return u ? `<iframe class="mb-live" src="${esc(u)}" title="${esc(m!)}" loading="eager" allow="autoplay; microphone; fullscreen; clipboard-write"></iframe>` : '<div class="mb-aempty"></div>';
    }).join('')}</div>`).join('');
    return `<section class="mb-active" aria-label="${esc(`${s.name}: active`)}">${rows}${document.fullscreenElement ? '' : '<button type="button" class="mb-afull" data-full>FULL SCREEN</button>'}</section>`;
  }

  private savedHtml(): string {
    if (!this.saved.length) return '<p class="mb-note">NO SAVED CONSOLES IN THIS TAP</p>';
    return this.saved.map((s) => `<button type="button" class="wbs-key mb-open${this.armed === `open:${s.name}` ? ' armed' : ''}" data-open="${esc(s.name)}" title="${esc(`OPEN ${s.name}: the whole console comes back (the page reloads); press twice`)}">${this.armed === `open:${s.name}` ? 'OPEN?' : esc(s.name)}</button>`).join('');
  }

  /** One monitor: its name and SHOW over it, its two rows of slots in its own shape. */
  private monitorHtml(s: Monitor, mi: number): string {
    const rows = s.rows.map((r, ri) => `<div class="mb-mrow" style="--n:${r.slots.length}">
        <button type="button" class="mb-rack" data-rack="${mi},${ri}" title="Load a rack into this row">${esc(r.rack || 'LOAD A RACK')}</button>
        ${r.slots.map((m, i) => `<div class="mb-slot${m ? '' : ' mb-empty'}" data-slot="${mi},${ri},${i}">${m ? this.face(m) : `<button type="button" class="mb-plus" data-assign title="Assign a module to this slot">+</button>`}</div>`).join('')}
      </div>`).join('');
    const head = SOLO >= 0 ? `<button type="button" class="wbs-key mb-full" data-full title="Full screen on this monitor">FULL SCREEN</button>`
      : `<div class="mb-mhead"><button type="button" class="mb-namescreen" data-mname="${mi}" title="Name this monitor">${dotName(s.name || `MONITOR ${mi + 1}`, 12, '', 'yellow')}</button>
        <span class="mb-msize">${s.w} × ${s.h} · ${ROWS} × ${s.rows[0]?.slots.length ?? 0}</span>
        <button type="button" class="wbs-key mb-show" data-show="${mi}" title="${esc(`SHOW: these two rows full screen on ${s.name}`)}">SHOW</button></div>`;
    return `<section class="mb-monitor" style="--w:${s.w};--h:${s.h}" aria-label="${esc(s.name)}">${head}<div class="mb-glass">${rows}</div></section>`;
  }

  private render(): void {
    if (!isMember()) {
      this.el.innerHTML = `<div class="mb-lock"><div class="mb-lock-card"><b>PRESERVATIONALISTS</b><p>The console layout is for the preservationalists of the WBSps preservation society: fill the coffee cup beside the 5.1 meters.</p></div></div>`;
      return;
    }
    if (ACTIVE) { this.el.innerHTML = this.activeHtml(); return; }
    if (SOLO >= 0) {
      const s = this.screens[SOLO];
      this.el.innerHTML = s ? this.monitorHtml(s, SOLO) + (this.target ? this.pickerHtml() : '') : '<div class="mb-wait">NO SUCH MONITOR</div>';
      if (this.target) this.el.querySelector<HTMLInputElement>('.mb-find')?.focus();
      return;
    }
    const name = consoleName() || 'UNNAMED';
    const slots = this.screens.flatMap((m) => m.rows.flatMap((r) => r.slots));
    const used = slots.filter(Boolean).length;
    const side = `<section class="wbs-mod mb-side" aria-label="M5211 consoles">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M5211</span></div>
      <button type="button" class="mb-namescreen" data-rename title="Name this console">${dotName(name, 16, '', 'yellow')}</button>
      <div class="mb-keys">
        <button type="button" class="wbs-key" data-save title="${esc(`SAVE: the whole console, its monitors with it, under ${name} in the TAP`)}">SAVE</button>
        <button type="button" class="wbs-key" data-saveas title="SAVE AS: a new name">SAVE AS</button>
        <button type="button" class="wbs-key mb-activekey" data-active title="ACTIVE: closes the editing windows, opens every monitor with its live modules, full screen">ACTIVE</button>
        <button type="button" class="wbs-key" data-scan title="SCAN: find the monitors again (names and modules stay where they were)">SCAN</button>
        <button type="button" class="wbs-key${this.armed === 'reset' ? ' armed' : ''}" data-reset title="RESET: every row loaded again with the console's racks (press twice)">${this.armed === 'reset' ? 'RESET?' : 'RESET'}</button>
        <button type="button" class="wbs-key" data-build title="BUILD: your own build's recipe (buckets, looks, languages), SAVE and DOWNLOAD (XTM#184)">BUILD</button>
      </div>
      <dl class="mb-sum"><dt>MONITORS</dt><dd>${this.screens.length}</dd><dt>SLOTS</dt><dd>${slots.length}</dd><dt>MODULES</dt><dd>${used}</dd><dt>EMPTY</dt><dd>${slots.length - used}</dd></dl>
      <div class="mb-head">CONSOLES</div>
      <div class="mb-saved">${this.savedHtml()}</div>
      <p class="mb-status" role="status"></p>
      <div class="wbs-mod-does">CONSOLES</div>
    </section>`;
    this.el.innerHTML = `<div class="mb-wrap">${side}<div class="mb-desk" aria-label="${esc(`${name}: the console on its monitors`)}">
      <div class="mb-title">${esc(name)}<small>${this.screens.length} MONITORS · ${used} MODULES</small></div>
      <div class="mb-monitors">${this.screens.map((s, i) => this.monitorHtml(s, i)).join('')}</div></div></div>${this.target ? this.pickerHtml() : ''}`;
    if (this.target) this.el.querySelector<HTMLInputElement>('.mb-find')?.focus();
  }

  /** The catalogue over the monitors: every module (or, for a row, every rack), a find box; a click puts it there. */
  private pickerHtml(): string {
    const t = this.target!, q = this.find.trim().toLowerCase();
    const where = `${this.screens[t.m]?.name ?? ''} ROW ${t.r + 1}`;
    let list: string;
    if ('rack' in t) {
      list = `<div class="mb-pgroup">${this.racks.filter((r) => !q || r.name.toLowerCase().includes(q)).map((r) =>
        `<button type="button" class="mb-pick" data-pickrack="${esc(r.name)}"><b>${esc(r.name)}</b> ${r.mods.length} MODULES</button>`).join('')}</div>`;
    } else {
      const hit = (c: Card) => !q || `${c.model} ${c.name} ${c.does ?? ''} ${c.view}`.toLowerCase().includes(q);
      const groups = new Map<string, Card[]>();
      const groupOf = new Map(viewGroups().flatMap(([g, vs]) => vs.map((v) => [v, g] as [string, string])));
      for (const c of this.cards.values()) if (hit(c)) { const g = groupOf.get(c.view) ?? c.view.toUpperCase(); groups.set(g, [...(groups.get(g) ?? []), c]); }
      list = [...groups].map(([g, cs]) => `<div class="mb-pgroup"><div class="mb-head">${esc(g)}</div>${cs.map((c) =>
        `<button type="button" class="mb-pick" data-pick="${esc(c.model)}" title="${esc(c.does ?? '')}"><b>${esc(c.model)}</b> ${esc(c.name)}</button>`).join('')}</div>`).join('');
    }
    return `<div class="mb-picker" role="dialog" aria-label="${'rack' in t ? 'Load a rack' : 'Assign a module'}"><div class="mb-pbar"><b>${'rack' in t ? 'LOAD A RACK INTO' : 'ASSIGN TO'} ${esc(where)}</b>
      <input class="mb-find" type="search" placeholder="${'rack' in t ? 'FIND A RACK' : 'FIND A MODULE'}" value="${esc(this.find)}" aria-label="Find">
      <button type="button" class="wbs-key" data-pclose>DONE</button></div><div class="mb-plist">${list || '<p class="mb-note">NOTHING FOUND</p>'}</div></div>`;
  }

  private status(t: string): void {
    const s = this.el.querySelector('.mb-status');
    if (s) s.textContent = t;
  }

  private change(): void { this.keep(); this.render(); }

  /** The slot of an element: [monitor, row, slot], or null. */
  private slotOf(e: Element | null): [number, number, number] | null {
    const s = e?.closest<HTMLElement>('[data-slot]');
    return s ? s.dataset.slot!.split(',').map(Number) as [number, number, number] : null;
  }

  private slots(at: [number, number, number]): (string | null)[] { return this.screens[at[0]]!.rows[at[1]]!.slots; }

  private wire(): void {
    const el = this.el;
    el.addEventListener('input', (e) => {
      const f = (e.target as HTMLElement).closest<HTMLInputElement>('.mb-find');
      if (!f) return;
      this.find = f.value;
      const list = el.querySelector('.mb-picker');
      if (list) { const at = f.selectionStart; list.outerHTML = this.pickerHtml(); const n = el.querySelector<HTMLInputElement>('.mb-find'); n?.focus(); n?.setSelectionRange(at, at); }
    });
    el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const was = this.armed;
      if (!t.closest('[data-reset],[data-open]')) this.armed = '';
      if (t.closest('[data-full]')) { void document.documentElement.requestFullscreen?.().then(() => { if (ACTIVE) this.render(); }).catch(() => undefined); return; }
      if (t.closest('[data-active]')) { this.active(); return; }
      const at = this.slotOf(t);
      if (t.closest('[data-x]') && at) { this.slots(at)[at[2]] = null; this.change(); return; }
      if (t.closest('[data-assign]') && at) { this.target = { m: at[0], r: at[1], i: at[2] }; this.find = ''; this.render(); return; }
      const rk = t.closest<HTMLElement>('[data-rack]');
      if (rk) { const [m, r] = rk.dataset.rack!.split(',').map(Number); this.target = { m: m!, r: r!, rack: true }; this.find = ''; this.render(); return; }
      const pick = t.closest<HTMLElement>('[data-pick]');
      if (pick && this.target && !('rack' in this.target)) {
        const { m, r, i } = this.target;
        this.screens[m]!.rows[r]!.slots[i] = pick.dataset.pick!;
        // the next empty slot of the row stays the target: a row can be filled one pick after another
        const next = this.screens[m]!.rows[r]!.slots.indexOf(null);
        this.target = next >= 0 ? { m, r, i: next } : null;
        this.change();
        return;
      }
      const pr = t.closest<HTMLElement>('[data-pickrack]');
      if (pr && this.target) {
        const row = this.screens[this.target.m]!.rows[this.target.r]!;
        Object.assign(row, loaded(this.racks.find((x) => x.name === pr.dataset.pickrack), row.slots.length));
        this.target = null; this.change();
        return;
      }
      if (t.closest('[data-pclose]') || t.classList.contains('mb-picker')) { this.target = null; this.render(); return; }
      const show = t.closest<HTMLElement>('[data-show]');
      if (show) { this.show(+show.dataset.show!); return; }
      if (t.closest('[data-scan]')) { void this.scan(); return; }
      if (t.closest('[data-build]')) { openMemberBuild(this.el); return; }
      if (t.closest('[data-reset]')) {
        if (was === 'reset') { this.armed = ''; this.screens = fitScreens([], this.screens.map((s) => ({ w: s.w, h: s.h, x: s.x, y: s.y, label: s.name })), this.racks); this.change(); } else { this.armed = 'reset'; this.render(); }
        return;
      }
      const open = t.closest<HTMLElement>('[data-open]');
      if (open) {
        const n = open.dataset.open!;
        if (was === `open:${n}`) { this.armed = ''; this.status(`OPENING ${n}…`); void openConsole(n).then((err) => this.status(err || `${n} OPEN`)); }
        else { this.armed = `open:${n}`; const s = el.querySelector('.mb-saved'); if (s) s.innerHTML = this.savedHtml(); }
        return;
      }
      if (t.closest('[data-save]')) { void this.save(consoleName()); return; }
      if (t.closest('[data-saveas]') || t.closest('[data-rename]')) { this.nameIt(); return; }
      const mn = t.closest<HTMLElement>('[data-mname]');
      if (mn) {
        const s = this.screens[+mn.dataset.mname!]!;
        openDotKeyboard({ title: 'MONITOR NAME', value: s.name, max: 12, words: ['MAIN', 'LEFT', 'RIGHT', 'CENTRE', 'TOP', ...this.screens.map((x) => x.name)], done: (v) => { s.name = v.trim() || s.name; this.change(); } });
        return;
      }
      if (was && was !== this.armed) this.render();
    });
    el.addEventListener('dblclick', (e) => {
      const at = this.slotOf(e.target as HTMLElement);
      if (!at || (e.target as HTMLElement).closest('[data-x]')) return;
      const m = this.slots(at)[at[2]], c = m ? this.cards.get(m) : undefined;
      if (c?.view && SOLO < 0) location.hash = `#${c.view}`;
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.target) { this.target = null; this.render(); }
      const at = this.slotOf(e.target as HTMLElement);
      if (at && (e.target as HTMLElement).closest('.mb-mod') && (e.key === 'Delete' || e.key === 'Backspace')) { this.slots(at)[at[2]] = null; this.change(); }
    });
    this.drag();
  }

  /** Finds the monitors again; names and modules stay by place, a new monitor gets the next racks. */
  private async scan(): Promise<void> {
    this.status('SCANNING THE MONITORS…');
    this.screens = fitScreens(this.screens, await scanScreens(), this.racks);
    this.change();
    this.status(`${this.screens.length} MONITOR${this.screens.length === 1 ? '' : 'S'}`);
  }

  /**
   * ACTIVE (user, 2026-12-19: "I need an ACTIVE button", "that closes the other windows, pops all them up and renders
   * the modules in full screen mode"): the layout is kept, each monitor's window (SHOW's or an earlier ACTIVE's) is
   * closed, and each monitor opens again with its live modules, on that monitor, full screen where the browser lets a
   * window open so (Chrome with the window management permission), else at its size with FULL SCREEN on it.
   */
  private active(): void {
    this.keep();
    // every monitor window of this console closes itself (BUS; a window that the page opened may close)
    BUS?.postMessage('close');
    this.screens.forEach((s, i) => {
      const url = `${location.pathname}?popout&screen=${i}&active&name=${encodeURIComponent(s.name)}#members`;
      window.open(url, `xtm-active-${i}`, `popup,fullscreen,left=${s.x},top=${s.y},width=${s.w},height=${s.h}`);
    });
    this.status(`ACTIVE: ${this.screens.length} MONITOR${this.screens.length === 1 ? '' : 'S'}`);
  }

  /** Opens monitor `i`'s two rows in a window of its own, on that monitor, as large as it is; FULL SCREEN there. */
  private show(i: number): void {
    const s = this.screens[i];
    if (!s) return;
    const url = `${location.pathname}?popout&screen=${i}&name=${encodeURIComponent(s.name)}#members`;
    window.open(url, `xtm-screen-${i}`, `popup,left=${s.x},top=${s.y},width=${s.w},height=${s.h}`)?.focus();
  }

  private nameIt(): void {
    openDotKeyboard({ title: 'CONSOLE NAME', value: consoleName(), max: NAME_MAX, words: this.saved.map((s) => s.name), done: (v) => { if (v.trim()) void this.save(v.trim()); } });
  }

  private async save(name: string): Promise<void> {
    if (!name) { this.nameIt(); return; }
    this.keep();
    this.status(`SAVING ${name}…`);
    const err = await saveConsole(name);
    this.render();
    this.status(err || `${name} SAVED`);
    void this.refreshSaved();
  }

  /**
   * Drag and drop by pointer (finger, pen or mouse): a module follows the pointer and goes into the slot where it is let
   * go, on any row of any monitor; a module already there takes its place (they swap). Why: "you can drop any module
   * anywhere you want"; pointer events work by touch too (touch-screen-controls).
   */
  private drag(): void {
    const el = this.el;
    el.addEventListener('pointerdown', (e) => {
      const mod = (e.target as HTMLElement).closest<HTMLElement>('.mb-mod');
      const from = this.slotOf(mod);
      if (!mod || !from || (e.target as HTMLElement).closest('[data-x]') || e.button > 0) return;
      const x0 = e.clientX, y0 = e.clientY;
      let ghost: HTMLElement | null = null, over: HTMLElement | null = null, to: [number, number, number] | null = null;
      const move = (ev: PointerEvent) => {
        if (!ghost) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
          const r = mod.getBoundingClientRect();
          ghost = mod.cloneNode(true) as HTMLElement;
          ghost.classList.add('mb-ghost');
          Object.assign(ghost.style, { width: `${r.width}px`, height: `${r.height}px`, left: `${r.left}px`, top: `${r.top}px` });
          document.body.appendChild(ghost);
          mod.classList.add('mb-lifted');
        }
        ghost.style.transform = `translate(${ev.clientX - x0}px, ${ev.clientY - y0}px) rotate(-2deg)`;
        ghost.hidden = true;
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        ghost.hidden = false;
        const slot = under?.closest<HTMLElement>('[data-slot]') ?? null;
        if (slot !== over) { over?.classList.remove('mb-over'); slot?.classList.add('mb-over'); over = slot; }
        to = this.slotOf(slot);
      };
      const up = () => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        ghost?.remove(); over?.classList.remove('mb-over'); mod.classList.remove('mb-lifted');
        if (!ghost || !to || to.join() === from.join()) return;
        const a = this.slots(from), b = this.slots(to);
        [a[from[2]], b[to[2]]] = [b[to[2]] ?? null, a[from[2]] ?? null];
        this.change();
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
}
