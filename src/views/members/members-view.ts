/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * PRESERVATIONALISTS: the named console laid out on the monitors of the person who filled the coffee cup. The view
 * scans the monitors (the Window Management API (Application Programming Interface); one monitor without it), draws each in its own shape with its own name,
 * and cuts each into two rows of module slots at full monitor height. A rack is loaded into each row, and every slot
 * can be assigned: any module of the catalogue (public/module-cards.json) can be dropped anywhere, dragged from slot to
 * slot, or taken out. SHOW opens a monitor's two rows on that monitor with their live modules. The whole console, the layout with
 * it, is saved under its name in the TAP (src/config/consoles.ts).
 *
 * Why: the user asked for it (user, 2026-12-17: the EuroConsole builder as "a members section", "showcase all the
 * modules of the console that is NAMED", "drop and add anything they want"; 2026-12-19: "the member group should be
 * called preservationalists. and it should have console names", "scan how many monitors the person has then sub devide
 * them into modules", "and load up racks in each as an editor", "dual rows on each monitor full screen", "all of them
 * should become assignable", "you can drop any module anywhere you want"; each monitor named). The members are the
 * people who filled the coffee cup (donate-cup.ts). Code and ids keep "members".
 * BUILD opens the recipe of the member's own build (member-build.ts, XTM (Ward-Beck XTM console)#184).
 * Each monitor can have one meter bridge above its two rows (XTM#454): the layout rules are in screen-layout.ts and
 * bridge-layout.ts, the bridge's editor in bridge-editor.ts, its live parts in bridge-live.ts.
 * Used by: src/app.ts (#membersStage), src/app/module-pop.ts (ADD TO CONSOLE). Style: members.css.
 */

import { canHost, hostModules } from './member-live';
import './members.css';
import { viewGroups } from '../../app/lower-unit-switcher';
import { dotName } from '../xtm/lib/dot-name';
import { openDotKeyboard } from '../xtm/lib/dot-keyboard';
import { consoleName, listConsoles, openConsole, saveConsole, NAME_MAXIMUM, type ConsoleRow } from '../../config/consoles';
import { savedWords } from '../../config/console-conflict';
import { isMember } from '../donate-cup';
import { openMemberBuild } from './member-build';
import { consoleLink, consoleSlug, publishedConsoleName, readLayout, writeLayout } from './console-page';
import { escapeMarkup } from '../../core/escape-markup';
import { revisionLine, type Ledger, type Named } from '../../modules/module-revision';
import { fitScreens, loaded, missingMonitors, readScreens, resetScreens, ROWS, type Monitor, type Rack, type Seen } from './screen-layout';
import { BridgeEditor } from './bridge-editor';
import { bridgeHtml, mountBridges } from './bridge-live';

/** One module of the catalogue (public/module-cards.json). */
interface Card extends Named { model: string; does?: string; view: string; meter?: string | null; engine?: unknown; io?: { in?: string; out?: string } | null; guide?: string[] }
/**
 * Where the visitor's own layout is kept (console-page.ts writes it): in the browser's storage, so a named console
 * (consoles.ts: every page setting) holds it.
 */
const KEY = 'xtm.members.screens';
/** The one monitor of a window popped out by SHOW (?popout&screen=<n>), or -1. */
const SOLO = (() => { const query = new URLSearchParams(location.search); return query.has('popout') && query.has('screen') ? +query.get('screen')! : -1; })();
/** True in a window opened by ACTIVE (?popout&screen=<n>&active): the monitor's slots are the live modules. */
const ACTIVE = SOLO >= 0 && new URLSearchParams(location.search).has('active');
/** The monitor windows hear ACTIVE on it, and close: the editing windows of SHOW, and the live ones of an earlier ACTIVE. */
const BUS = typeof BroadcastChannel === 'function' ? new BroadcastChannel('xtm-members-screens') : null;
if (SOLO >= 0) BUS?.addEventListener('message', (message) => { if (message.data === 'close') window.close(); });


/** The console as it is: a rack for each footer group, its views' modules in order; the views of no group after them. */
function racksOf(cards: Map<string, Card>): Rack[] {
  const byView = new Map<string, string[]>();
  for (const card of cards.values()) byView.set(card.view, [...(byView.get(card.view) ?? []), card.model]);
  const racks = viewGroups().map(([name, views]) => ({ name, modules: views.flatMap((view) => byView.get(view) ?? []) })).filter((rack) => rack.modules.length);
  const seen = new Set(viewGroups().flatMap(([, views]) => views));
  for (const [view, modules] of byView) if (!seen.has(view)) racks.push({ name: view.toUpperCase(), modules });
  return racks;
}

/** The monitors this page can see now: every screen (Window Management API, asked once), else this one. */
async function scanScreens(): Promise<Seen[]> {
  const api = (window as { getScreenDetails?: () => Promise<{ screens: { width: number; height: number; left: number; top: number; label?: string; isPrimary?: boolean }[] }> }).getScreenDetails;
  if (api) {
    try {
      const details = await api.call(window);
      if (details.screens.length) return [...details.screens].sort((first, second) => first.left - second.left || first.top - second.top).map((found, screenIndex) => ({ w: found.width, h: found.height, x: found.left, y: found.top, label: found.isPrimary ? 'MAIN' : `MONITOR ${screenIndex + 1}` }));
    } catch { /* refused: this screen */ }
  }
  const screenArea = window.screen as Screen & { availLeft?: number; availTop?: number };
  return [{ w: screenArea.width, h: screenArea.height, x: screenArea.availLeft ?? 0, y: screenArea.availTop ?? 0, label: 'MAIN' }];
}

/** The layout as kept ([] before the first): the published console's on its page, else (or with `own`) the visitor's. */
const loadScreens = (own = false): Monitor[] => readScreens(readLayout(own));

/** Keeps the layout where `loadScreens` reads it. */
function keepScreens(monitors: Monitor[], own = false): void {
  writeLayout(JSON.stringify(monitors), own);
}

/** The catalogue, once. */
async function loadCards(): Promise<Map<string, Card>> {
  const cards = new Map<string, Card>();
  const catalogue = await (await fetch(`${import.meta.env.BASE_URL}module-cards.json`)).json() as { modules: Card[] };
  // the meter bridge (M5219) has a card and no slot: its view is this builder, which would open inside itself (XTM#454)
  for (const card of catalogue.modules ?? []) if (card?.model && card.view !== 'members' && !cards.has(card.model)) cards.set(card.model, card);
  return cards;
}

/** The revisions of the modules (public/module-revisions.json), or null: then the catalogue shows none. */
const loadLedger = (): Promise<Ledger | null> => fetch(`${import.meta.env.BASE_URL}module-revisions.json`).then((response) => (response.ok ? response.json() as Promise<Ledger> : null)).catch(() => null);

/** The event the view redraws on when a module is added from its face. */
const BUILD_EVENT = 'xtm-members-build';

/**
 * Adds module `model` to the named console (user, 2026-12-18: hold WBS (Ward-Beck Systems) when the cup is filled: "ADD to Console"): into
 * the first empty slot of the row holding its footer group's rack, else the first empty slot anywhere; then the whole
 * console saved under its name in the Tap. With no name yet, ENTER CONSOLE NAME first. `say` gets what happened.
 */
export async function addToConsole(model: string, say: (text: string) => void): Promise<void> {
  const name = consoleName();
  if (!name) {
    openDotKeyboard({ title: 'ENTER CONSOLE NAME', value: '', maximum: NAME_MAXIMUM, done: (typed) => { if (typed.trim()) { try { localStorage.setItem('xtm.console.name', typed.trim()); } catch { /* none */ } void addToConsole(model, say); } } });
    return;
  }
  let cards = new Map<string, Card>();
  try { cards = await loadCards(); } catch { /* no catalogue: any empty slot */ }
  let screens = loadScreens(true);
  if (!screens.length) screens = fitScreens([], await scanScreens(), racksOf(cards));
  const rows = screens.flatMap((monitor) => monitor.rows);
  if (rows.some((candidateRow) => candidateRow.slots.includes(model))) { say(`${model} IS IN ${name}`); return; }
  const view = cards.get(model)?.view;
  const group = viewGroups().find(([, views]) => view && views.includes(view))?.[0];
  const row = rows.find((candidateRow) => candidateRow.rack === group && candidateRow.slots.includes(null)) ?? rows.find((candidateRow) => candidateRow.slots.includes(null));
  if (!row) { say(`NO EMPTY SLOT IN ${name}: TAKE A MODULE OUT FIRST`); return; }
  row.slots[row.slots.indexOf(null)] = model;
  keepScreens(screens, true);
  window.dispatchEvent(new Event(BUILD_EVENT));
  say(`ADDING ${model} TO ${name}…`);
  const saveError = await saveConsole(name);
  say(saveError || `${model} ADDED TO ${consoleName() || name}`);
}

/** Where the catalogue puts its pick: a slot, or a whole row (a rack loaded into it). */
type Target = { monitorIndex: number; rowIndex: number; slotIndex: number } | { monitorIndex: number; rowIndex: number; rack: true };

/** The PRESERVATIONALISTS view. Why: app.ts mounts one on #membersStage. */
export class MembersView {
  private cards = new Map<string, Card>();
  private ledger: Ledger | null = null;
  private racks: Rack[] = [];
  private screens: Monitor[] = [];
  private saved: ConsoleRow[] = [];
  /** The key pressed once to arm a step that cannot be undone (OPEN a console, RESET the layout). */
  private armed = '';
  /** Where the open catalogue puts its pick, or null. */
  private target: Target | null = null;
  private find = '';
  /** True once a published console has folded all its monitors into this one window (fewer monitors here than it needs). */
  private folded = false;
  /** The editor of the meter bridges (XTM#454). */
  private bridges: BridgeEditor;

  constructor(private root: HTMLElement) {
    this.bridges = new BridgeEditor({ root, screens: () => this.screens, change: () => this.change(), render: () => this.render(), status: (text) => this.status(text) });
  }

  /** Loads the catalogue, the layout and the saved consoles, then draws. */
  build(): this {
    this.root.classList.add('mb-stage');
    this.root.classList.toggle('mb-solo-stage', SOLO >= 0);
    this.root.innerHTML = '<div class="mb-wait">PRESERVATIONALISTS…</div>';
    void Promise.all([loadCards(), loadLedger()]).then(async ([cards, ledger]) => {
      this.cards = cards;
      this.ledger = ledger;
      this.racks = racksOf(cards);
      this.screens = loadScreens();
      if (!this.screens.length) { this.screens = fitScreens([], await scanScreens(), this.racks); this.keep(); }
      this.render();
      void this.refreshSaved();
    }).catch(() => { this.root.innerHTML = '<div class="mb-wait">THE MODULE CATALOGUE DID NOT LOAD</div>'; });
    this.wire();
    window.addEventListener('xtm-member', () => this.render());
    window.addEventListener(BUILD_EVENT, () => { if (this.cards.size) { this.screens = loadScreens(); this.render(); } });
    // a window on another monitor (SHOW) follows the edits made in the editor
    window.addEventListener('storage', (storageEvent) => { if (storageEvent.key === KEY && !publishedConsoleName() && this.cards.size) { this.screens = loadScreens(); this.render(); } });
    return this;
  }

  private keep(): void { keepScreens(this.screens); }

  private async refreshSaved(): Promise<void> {
    this.saved = await listConsoles();
    const list = this.root.querySelector('.mb-saved');
    if (list) list.innerHTML = this.savedHtml();
  }

  /** A module's face: brand, model, its name down the panel, and what it is drawn from its card. */
  private face(model: string): string {
    const card = this.cards.get(model);
    const name = card?.name ?? model;
    const knobs = Math.max(1, Math.min(4, card?.guide?.length ?? 2));
    const jack = (label: string) => `<span class="mb-jack"><i></i><small>${label}</small></span>`;
    return `<div class="mb-mod${card ? '' : ' mb-unknown'}" tabindex="0" role="button"
        title="${escapeMarkup(`${model} ${name}${card?.does ? `: ${card.does.toLowerCase()}` : ''} (drag to move, double-click to open)`)}">
      <i class="mb-screw"></i><i class="mb-screw mb-screw-b"></i>
      <span class="mb-top"><span class="mb-brand"></span><b>${escapeMarkup(model)}</b></span>
      ${card?.meter ? '<span class="mb-meter"><i></i></span>' : ''}
      <span class="mb-knobs">${'<i></i>'.repeat(knobs)}</span>
      <span class="mb-name">${escapeMarkup(name)}</span>
      ${card?.engine ? '<i class="mb-lamp"></i>' : ''}
      <span class="mb-jacks">${card?.io?.in ? jack('IN') : ''}${card?.io?.out ? jack('OUT') : ''}</span>
      <button type="button" class="mb-x" data-x aria-label="${escapeMarkup(`Take ${model} out`)}" title="Take it out">×</button>
    </div>`;
  }

  /**
   * The monitor of an ACTIVE window: its two rows, each slot the live module (the page itself, as a module alone:
   * ?popout&model=<model>#<its view>, rack-ratio.ts ONLY), an empty slot black. A click goes full screen when the
   * window did not open full screen.
   */
  private activeHtml(): string {
    const monitor = this.screens[SOLO];
    if (!monitor) return '<div class="mb-wait">NO SUCH MONITOR</div>';
    return `<section class="mb-active${monitor.bridge ? ' mb-has-bridge' : ''}" style="--bridge:${escapeMarkup(String(monitor.bridge?.height ?? 0))}" aria-label="${escapeMarkup(`${monitor.name}: active`)}">${monitor.bridge ? bridgeHtml(monitor.bridge, SOLO) : ''}${this.activeRows(monitor)}${document.fullscreenElement ? '' : '<button type="button" class="mb-afull" data-full>FULL SCREEN</button>'}</section>`;
  }

  /** The two rows of a monitor with their live modules (an ACTIVE window, or one monitor of the folded window). */
  private activeRows(monitor: Monitor): string {
    const skin = location.hash.slice(1).split('/')[1];
    const liveSource = (model: string) => {
      const card = this.cards.get(model);
      return card?.view ? `${location.pathname}?popout&model=${encodeURIComponent(model)}&name=${encodeURIComponent(model)}#${card.view}${skin ? `/${skin}` : ''}` : '';
    };
    const rows = monitor.rows.map((row) => `<div class="mb-arow" style="--n:${row.slots.length}">${row.slots.map((model) => {
      const url = model ? liveSource(model) : '';
      if (model && canHost(this.cards.get(model)?.view)) return `<div class="mb-alive" data-model="${escapeMarkup(model)}" data-view="${escapeMarkup(this.cards.get(model)!.view!)}"></div>`;
      return url ? `<iframe class="mb-live" src="${escapeMarkup(url)}" title="${escapeMarkup(model!)}" loading="eager" allow="autoplay; microphone; fullscreen; clipboard-write"></iframe>` : '<div class="mb-aempty"></div>';
    }).join('')}</div>`).join('');
    return rows;
  }

  /** The published console's front door: its name, how many monitors it needs, and the key that opens it. */
  private launcherHtml(): string {
    const needed = this.screens.length;
    return `<section class="mb-launch" aria-label="${escapeMarkup(publishedConsoleName())}"><div class="mb-launch-card"><b>${escapeMarkup(publishedConsoleName())}</b>
      <p>${needed} MONITOR${needed === 1 ? '' : 'S'} · ${this.screens.flatMap((monitor) => monitor.rows.flatMap((row) => row.slots)).filter(Boolean).length} MODULES</p>
      <button type="button" class="wbs-key mb-activekey" data-launch title="Opens each monitor of this console full screen; with fewer monitors here, all of it in this window">OPEN ${escapeMarkup(publishedConsoleName())}</button>
      <p class="mb-status" role="status"></p></div></section>`;
  }

  /** Every monitor of the console in this one window, one under the other, each in its own shape. */
  private foldedHtml(): string {
    return `<section class="mb-fold" aria-label="${escapeMarkup(`${publishedConsoleName()}: all monitors in one window`)}">${this.screens.map((monitor, monitorIndex) =>
      `<div class="mb-fold-monitor${monitor.bridge ? ' mb-has-bridge' : ''}" style="aspect-ratio:${monitor.w}/${monitor.h};--bridge:${escapeMarkup(String(monitor.bridge?.height ?? 0))}" aria-label="${escapeMarkup(monitor.name)}">${monitor.bridge ? bridgeHtml(monitor.bridge, monitorIndex) : ''}${this.activeRows(monitor)}</div>`).join('')}</section>`;
  }

  /**
   * OPEN on a published console: with as many monitors here as it needs (Window Management API), each monitor opens
   * full screen as ACTIVE does; with fewer, all of it loads in this one window (user, 2026-12-22: "if the monitors are
   * not all there, it should load the window to one window").
   */
  private async launch(): Promise<void> {
    const needed = this.screens.length, seen = await scanScreens();
    if (needed > 1 && seen.length >= needed) {
      this.screens = fitScreens(this.screens, seen.slice(0, needed), this.racks);
      this.keep();
      this.active();
      return;
    }
    this.folded = true;
    this.render();
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }

  /**
   * PUBLISH: the console's link, copied and shown (console-page.ts), and `<Name>.json` for the site's consoles folder,
   * where the short ward-beck.ca/<Name> reads it.
   */
  private async publish(): Promise<void> {
    const name = consoleName(), slug = consoleSlug(name);
    if (!/^[A-Za-z][A-Za-z0-9_-]+$/.test(slug)) { this.status('NAME THE CONSOLE FIRST (A LETTER, THEN LETTERS OR DIGITS)'); return; }
    const address = await consoleLink(name, this.screens);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ name, screens: this.screens }, null, 1)], { type: 'application/json' }));
    link.download = `${slug}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    const copied = await navigator.clipboard.writeText(address).then(() => true, () => false);
    this.status(`${copied ? 'LINK COPIED' : 'COPY THE LINK'} · ward-beck.ca/${slug} ALONE NEEDS ${slug}.json IN consoles/`);
    const statusElement = this.root.querySelector('.mb-status');
    if (!statusElement) return;
    const shown = document.createElement('a');
    Object.assign(shown, { href: address, textContent: `OPEN ${slug}`, target: '_blank', rel: 'noopener', title: address });
    statusElement.append(document.createElement('br'), shown);
  }

  private savedHtml(): string {
    if (!this.saved.length) return '<p class="mb-note">NO SAVED CONSOLES IN THIS TAP</p>';
    return this.saved.map((saved) => `<button type="button" class="wbs-key mb-open${this.armed === `open:${saved.name}` ? ' armed' : ''}" data-open="${escapeMarkup(saved.name)}" title="${escapeMarkup(`OPEN ${saved.name}: the whole console comes back (the page reloads); press twice. Saved ${savedWords(saved)}`)}">${this.armed === `open:${saved.name}` ? 'OPEN?' : escapeMarkup(saved.name)}</button>`).join('');
  }

  /** One monitor: its name and SHOW over it, its two rows of slots in its own shape. */
  private monitorHtml(monitor: Monitor, mi: number): string {
    const rows = monitor.rows.map((row, ri) => `<div class="mb-mrow" style="--n:${row.slots.length}">
        <button type="button" class="mb-rack" data-rack="${mi},${ri}" title="Load a bucket into this row">${escapeMarkup(row.rack || 'LOAD A BUCKET')}</button>
        ${row.slots.map((model, slotIndex) => `<div class="mb-slot${model ? '' : ' mb-empty'}" data-slot="${mi},${ri},${slotIndex}">${model ? this.face(model) : `<button type="button" class="mb-plus" data-assign title="Assign a module to this slot">+</button>`}</div>`).join('')}
      </div>`).join('');
    const head = SOLO >= 0 ? `<button type="button" class="wbs-key mb-full" data-full title="Full screen on this monitor">FULL SCREEN</button>`
      : `<div class="mb-mhead"><button type="button" class="mb-namescreen" data-mname="${mi}" title="Name this monitor">${dotName(monitor.name || `MONITOR ${mi + 1}`, 12, '', 'yellow')}</button>
        <span class="mb-msize">${monitor.w} × ${monitor.h} · ${ROWS} × ${monitor.rows[0]?.slots.length ?? 0}${monitor.bridge ? ` · BRIDGE ${escapeMarkup(String(monitor.bridge.height))} %` : ''}</span>
        ${this.bridges.headKey(monitor, mi)}
        <button type="button" class="wbs-key mb-show" data-show="${mi}" title="${escapeMarkup(`SHOW: these two rows full screen on ${monitor.name}`)}">SHOW</button></div>`;
    return `<section class="mb-monitor" style="--w:${monitor.w};--h:${monitor.h}" aria-label="${escapeMarkup(monitor.name)}">${head}<div class="mb-glass${monitor.bridge ? ' mb-has-bridge' : ''}" style="--bridge:${escapeMarkup(String(monitor.bridge?.height ?? 0))}">${this.bridges.html(monitor, mi)}${rows}</div></section>`;
  }

  private render(): void {
    queueMicrotask(() => hostModules(this.root)); // the live modules of a console window, once its slots are drawn
    queueMicrotask(() => mountBridges(this.root, this.screens)); // the live parts of its meter bridges; running parts stay
    if (publishedConsoleName() && SOLO < 0) { this.root.innerHTML = this.folded ? this.foldedHtml() : this.launcherHtml(); return; }
    if (!isMember() && !publishedConsoleName()) {
      this.root.innerHTML = `<div class="mb-lock"><div class="mb-lock-card"><b>PRESERVATIONALISTS</b><p>The console layout is for the preservationalists of the WBSps preservation society: fill the coffee cup beside the 5.1 meters.</p></div></div>`;
      return;
    }
    if (ACTIVE) { this.root.innerHTML = this.activeHtml(); return; }
    if (SOLO >= 0) {
      const monitor = this.screens[SOLO];
      this.root.innerHTML = monitor ? this.monitorHtml(monitor, SOLO) + (this.target ? this.pickerHtml() : '') + this.bridges.overlayHtml() : '<div class="mb-wait">NO SUCH MONITOR</div>';
      if (this.target) this.root.querySelector<HTMLInputElement>('.mb-find')?.focus();
      return;
    }
    const name = consoleName() || 'UNNAMED';
    const slots = this.screens.flatMap((monitor) => monitor.rows.flatMap((row) => row.slots));
    const used = slots.filter(Boolean).length;
    const side = `<section class="wbs-mod mb-side" aria-label="M5211 consoles">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M5211</span></div>
      <button type="button" class="mb-namescreen" data-rename title="Name this console">${dotName(name, 16, '', 'yellow')}</button>
      <div class="mb-keys">
        <button type="button" class="wbs-key" data-save title="${escapeMarkup(`SAVE: the whole console, its monitors with it, under ${name} in the TAP`)}">SAVE</button>
        <button type="button" class="wbs-key" data-saveas title="SAVE AS: a new name">SAVE AS</button>
        <button type="button" class="wbs-key mb-activekey" data-active title="ACTIVE: closes the editing windows, opens every monitor with its live modules, full screen">ACTIVE</button>
        <button type="button" class="wbs-key" data-publish title="PUBLISH: a link to this console at ward-beck.ca/<its name>">PUBLISH</button>
        <button type="button" class="wbs-key${this.armed === 'scan' ? ' armed' : ''}" data-scan title="SCAN: find the monitors again (names, modules and bridges stay where they were). A monitor that is not found stays until SCAN is pressed a second time">${this.armed === 'scan' ? 'SCAN?' : 'SCAN'}</button>
        <button type="button" class="wbs-key${this.armed === 'reset' ? ' armed' : ''}" data-reset title="RESET: every row loaded again with the console's buckets (press twice)">${this.armed === 'reset' ? 'RESET?' : 'RESET'}</button>
        <button type="button" class="wbs-key" data-build title="BUILD: your own build's recipe (buckets, looks, languages), SAVE and DOWNLOAD (XTM#184)">BUILD</button>
      </div>
      <dl class="mb-sum"><dt>MONITORS</dt><dd>${this.screens.length}</dd><dt>SLOTS</dt><dd>${slots.length}</dd><dt>MODULES</dt><dd>${used}</dd><dt>EMPTY</dt><dd>${slots.length - used}</dd></dl>
      <div class="mb-head">CONSOLES</div>
      <div class="mb-saved">${this.savedHtml()}</div>
      <p class="mb-status" role="status"></p>
      <div class="wbs-mod-does">CONSOLES</div>
    </section>`;
    this.root.innerHTML = `<div class="mb-wrap">${side}<div class="mb-desk" aria-label="${escapeMarkup(`${name}: the console on its monitors`)}">
      <div class="mb-title">${escapeMarkup(name)}<small>${this.screens.length} MONITORS · ${used} MODULES</small></div>
      <div class="mb-monitors">${this.screens.map((monitor, monitorIndex) => this.monitorHtml(monitor, monitorIndex)).join('')}</div></div></div>${this.target ? this.pickerHtml() : ''}${this.bridges.overlayHtml()}`;
    if (this.target) this.root.querySelector<HTMLInputElement>('.mb-find')?.focus();
  }

  /** The catalogue over the monitors: every module (or, for a row, every rack), a find box; a click puts it there. */
  private pickerHtml(): string {
    const target = this.target!, query = this.find.trim().toLowerCase();
    const where = `${this.screens[target.monitorIndex]?.name ?? ''} ROW ${target.rowIndex + 1}`;
    let list: string;
    if ('rack' in target) {
      list = `<div class="mb-pgroup">${this.racks.filter((rack) => !query || rack.name.toLowerCase().includes(query)).map((rack) =>
        `<button type="button" class="mb-pick" data-pickrack="${escapeMarkup(rack.name)}"><b>${escapeMarkup(rack.name)}</b> ${rack.modules.length} MODULES</button>`).join('')}</div>`;
    } else {
      const hit = (card: Card) => !query || `${card.model} ${card.name} ${card.does ?? ''} ${card.view}`.toLowerCase().includes(query);
      const groups = new Map<string, Card[]>();
      const groupOf = new Map(viewGroups().flatMap(([group, groupViews]) => groupViews.map((view) => [view, group] as [string, string])));
      for (const card of this.cards.values()) if (hit(card)) { const group = groupOf.get(card.view) ?? card.view.toUpperCase(); groups.set(group, [...(groups.get(group) ?? []), card]); }
      list = [...groups].map(([group, cs]) => `<div class="mb-pgroup"><div class="mb-head">${escapeMarkup(group)}</div>${cs.map((card) =>
        `<button type="button" class="mb-pick" data-pick="${escapeMarkup(card.model)}" title="${escapeMarkup(card.does ?? '')}"><b>${escapeMarkup(card.model)}</b> ${escapeMarkup(card.name)} <small class="mb-revision notranslate" title="revision, hours since it, build strength">${escapeMarkup(revisionLine(this.ledger, card))}</small></button>`).join('')}</div>`).join('');
    }
    return `<div class="mb-picker" role="dialog" aria-label="${'rack' in target ? 'Load a bucket' : 'Assign a module'}"><div class="mb-pbar"><b>${'rack' in target ? 'LOAD A BUCKET INTO' : 'ASSIGN TO'} ${escapeMarkup(where)}</b>
      <input class="mb-find" type="search" placeholder="${'rack' in target ? 'FIND A BUCKET' : 'FIND A MODULE'}" value="${escapeMarkup(this.find)}" aria-label="Find">
      <button type="button" class="wbs-key" data-pclose>DONE</button></div><div class="mb-plist">${list || '<p class="mb-note">NOTHING FOUND</p>'}</div></div>`;
  }

  private status(text: string): void {
    const statusElement = this.root.querySelector('.mb-status');
    if (statusElement) statusElement.textContent = text;
  }

  private change(): void { this.keep(); this.render(); }

  /** The slot of an element: [monitor, row, slot], or null. */
  private slotOf(element: Element | null): [number, number, number] | null {
    const slot = element?.closest<HTMLElement>('[data-slot]');
    return slot ? slot.dataset.slot!.split(',').map(Number) as [number, number, number] : null;
  }

  private slots(at: [number, number, number]): (string | null)[] { return this.screens[at[0]]!.rows[at[1]]!.slots; }

  private wire(): void {
    const root = this.root;
    root.addEventListener('input', (inputEvent) => {
      const findBox = (inputEvent.target as HTMLElement).closest<HTMLInputElement>('.mb-find');
      if (!findBox) return;
      this.find = findBox.value;
      const list = root.querySelector('.mb-picker');
      if (list) { const at = findBox.selectionStart; list.outerHTML = this.pickerHtml(); const findInput = root.querySelector<HTMLInputElement>('.mb-find'); findInput?.focus(); findInput?.setSelectionRange(at, at); }
    });
    root.addEventListener('change', (changeEvent) => { this.bridges.settingChanged(changeEvent.target as HTMLElement); });
    root.addEventListener('click', (clickEvent) => {
      const clicked = clickEvent.target as HTMLElement;
      const was = this.armed;
      if (!clicked.closest('[data-reset],[data-open],[data-scan]')) this.armed = '';
      if (this.bridges.click(clicked)) return;
      if (clicked.closest('[data-full]')) { void document.documentElement.requestFullscreen?.().then(() => { if (ACTIVE) this.render(); }).catch(() => undefined); return; }
      if (clicked.closest('[data-active]')) { this.active(); return; }
      if (clicked.closest('[data-launch]')) { void this.launch(); return; }
      if (clicked.closest('[data-publish]')) { void this.publish(); return; }
      const at = this.slotOf(clicked);
      if (clicked.closest('[data-x]') && at) { this.slots(at)[at[2]] = null; this.change(); return; }
      if (clicked.closest('[data-assign]') && at) { this.target = { monitorIndex: at[0], rowIndex: at[1], slotIndex: at[2] }; this.find = ''; this.render(); return; }
      const rackKey = clicked.closest<HTMLElement>('[data-rack]');
      if (rackKey) { const [monitorIndex, rowIndex] = rackKey.dataset.rack!.split(',').map(Number); this.target = { monitorIndex: monitorIndex!, rowIndex: rowIndex!, rack: true }; this.find = ''; this.render(); return; }
      const pick = clicked.closest<HTMLElement>('[data-pick]');
      if (pick && this.target && !('rack' in this.target)) {
        const { monitorIndex: monitorIndex, rowIndex: rowIndex, slotIndex: slotIndex } = this.target;
        this.screens[monitorIndex]!.rows[rowIndex]!.slots[slotIndex] = pick.dataset.pick!;
        // the next empty slot of the row stays the target: a row can be filled one pick after another
        const next = this.screens[monitorIndex]!.rows[rowIndex]!.slots.indexOf(null);
        this.target = next >= 0 ? { monitorIndex: monitorIndex, rowIndex: rowIndex, slotIndex: next } : null;
        this.change();
        return;
      }
      const pr = clicked.closest<HTMLElement>('[data-pickrack]');
      if (pr && this.target) {
        const row = this.screens[this.target.monitorIndex]!.rows[this.target.rowIndex]!;
        Object.assign(row, loaded(this.racks.find((rack) => rack.name === pr.dataset.pickrack), row.slots.length));
        this.target = null; this.change();
        return;
      }
      if (clicked.closest('[data-pclose]') || clicked.classList.contains('mb-picker')) { this.target = null; this.render(); return; }
      const show = clicked.closest<HTMLElement>('[data-show]');
      if (show) { this.show(+show.dataset.show!); return; }
      if (clicked.closest('[data-scan]')) { void this.scan(was === 'scan'); return; }
      if (clicked.closest('[data-build]')) { openMemberBuild(this.root); return; }
      if (clicked.closest('[data-reset]')) {
        if (was === 'reset') { this.armed = ''; this.screens = resetScreens(this.screens, this.racks); this.change(); } else { this.armed = 'reset'; this.render(); }
        return;
      }
      const open = clicked.closest<HTMLElement>('[data-open]');
      if (open) {
        const savedName = open.dataset.open!;
        if (was === `open:${savedName}`) { this.armed = ''; this.status(`OPENING ${savedName}…`); void openConsole(savedName).then((openError) => this.status(openError || `${savedName} OPEN`)); }
        else { this.armed = `open:${savedName}`; const savedList = root.querySelector('.mb-saved'); if (savedList) savedList.innerHTML = this.savedHtml(); }
        return;
      }
      if (clicked.closest('[data-save]')) { void this.save(consoleName()); return; }
      if (clicked.closest('[data-saveas]') || clicked.closest('[data-rename]')) { this.nameIt(); return; }
      const mn = clicked.closest<HTMLElement>('[data-mname]');
      if (mn) {
        const monitor = this.screens[+mn.dataset.mname!]!;
        openDotKeyboard({ title: 'MONITOR NAME', value: monitor.name, maximum: 12, words: ['MAIN', 'LEFT', 'RIGHT', 'CENTRE', 'TOP', ...this.screens.map((otherMonitor) => otherMonitor.name)], done: (typed) => { monitor.name = typed.trim() || monitor.name; this.change(); } });
        return;
      }
      if (was && was !== this.armed) this.render();
    });
    root.addEventListener('dblclick', (doubleClickEvent) => {
      const at = this.slotOf(doubleClickEvent.target as HTMLElement);
      if (!at || (doubleClickEvent.target as HTMLElement).closest('[data-x]')) return;
      const model = this.slots(at)[at[2]], card = model ? this.cards.get(model) : undefined;
      if (card?.view && SOLO < 0) location.hash = `#${card.view}`;
    });
    root.addEventListener('keydown', (keyEvent) => {
      if (this.bridges.keydown(keyEvent)) return;
      if (keyEvent.key === 'Escape' && this.target) { this.target = null; this.render(); }
      const at = this.slotOf(keyEvent.target as HTMLElement);
      if (at && (keyEvent.target as HTMLElement).closest('.mb-mod') && (keyEvent.key === 'Delete' || keyEvent.key === 'Backspace')) { this.slots(at)[at[2]] = null; this.change(); }
    });
    this.drag();
    this.bridges.wireDrag();
  }

  /**
   * Finds the monitors again; names, modules and bridges stay by place, a new monitor gets the next racks. With fewer
   * monitors than the console has, the first press only says what is not here (`MONITOR 2 IS NOT HERE: 12 MODULES`)
   * and keeps it; `confirmed` (the second press) removes it. Why: an unplugged screen went with its modules (XTM#454).
   */
  private async scan(confirmed = false): Promise<void> {
    this.status('SCANNING THE MONITORS…');
    const seen = await scanScreens();
    const missing = missingMonitors(this.screens, seen.length);
    const fitted = fitScreens(this.screens, seen, this.racks);
    if (missing.length && !confirmed) {
      this.screens = [...fitted, ...missing.map((gone) => gone.monitor)];
      this.armed = 'scan';
      this.change();
      this.status(`${missing.map((gone) => gone.says).join(' · ')} · PRESS SCAN AGAIN TO REMOVE`);
      return;
    }
    this.armed = '';
    this.screens = fitted;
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
    this.screens.forEach((monitor, monitorIndex) => {
      const url = `${location.pathname}?popout&screen=${monitorIndex}&active&name=${encodeURIComponent(monitor.name)}#members`;
      window.open(url, `xtm-active-${monitorIndex}`, `popup,fullscreen,left=${monitor.x},top=${monitor.y},width=${monitor.w},height=${monitor.h}`);
    });
    this.status(`ACTIVE: ${this.screens.length} MONITOR${this.screens.length === 1 ? '' : 'S'}`);
  }

  /**
   * SHOW: monitor `i`'s two rows of live modules in a window of its own, on that monitor, as large as it is; FULL SCREEN
   * there (user, 2026-12-24: "render the real deal modules when i press show"). The editing stays in the builder.
   */
  private show(monitorIndex: number): void {
    const monitor = this.screens[monitorIndex];
    if (!monitor) return;
    const url = `${location.pathname}?popout&screen=${monitorIndex}&active&name=${encodeURIComponent(monitor.name)}#members`;
    window.open(url, `xtm-screen-${monitorIndex}`, `popup,left=${monitor.x},top=${monitor.y},width=${monitor.w},height=${monitor.h}`)?.focus();
  }

  private nameIt(): void {
    openDotKeyboard({ title: 'CONSOLE NAME', value: consoleName(), maximum: NAME_MAXIMUM, words: this.saved.map((saved) => saved.name), done: (typed) => { if (typed.trim()) void this.save(typed.trim()); } });
  }

  private async save(name: string): Promise<void> {
    if (!name) { this.nameIt(); return; }
    this.keep();
    this.status(`SAVING ${name}…`);
    const saveError = await saveConsole(name);
    this.render();
    this.status(saveError || `${consoleName() || name} SAVED`);
    void this.refreshSaved();
  }

  /**
   * Drag and drop by pointer (finger, pen or mouse): a module follows the pointer and goes into the slot where it is let
   * go, on any row of any monitor; a module already there takes its place (they swap). Why: "you can drop any module
   * anywhere you want"; pointer events work by touch too (touch-screen-controls).
   */
  private drag(): void {
    const root = this.root;
    root.addEventListener('pointerdown', (pointerEvent) => {
      const lifted = (pointerEvent.target as HTMLElement).closest<HTMLElement>('.mb-mod');
      const from = this.slotOf(lifted);
      if (!lifted || !from || (pointerEvent.target as HTMLElement).closest('[data-x]') || pointerEvent.button > 0) return;
      const startLeft = pointerEvent.clientX, startTop = pointerEvent.clientY;
      let ghost: HTMLElement | null = null, over: HTMLElement | null = null, to: [number, number, number] | null = null;
      const move = (moveEvent: PointerEvent) => {
        if (!ghost) {
          if (Math.hypot(moveEvent.clientX - startLeft, moveEvent.clientY - startTop) < 6) return;
          const box = lifted.getBoundingClientRect();
          ghost = lifted.cloneNode(true) as HTMLElement;
          ghost.classList.add('mb-ghost');
          Object.assign(ghost.style, { width: `${box.width}px`, height: `${box.height}px`, left: `${box.left}px`, top: `${box.top}px` });
          document.body.appendChild(ghost);
          lifted.classList.add('mb-lifted');
        }
        ghost.style.transform = `translate(${moveEvent.clientX - startLeft}px, ${moveEvent.clientY - startTop}px) rotate(-2deg)`;
        ghost.hidden = true;
        const under = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
        ghost.hidden = false;
        const slot = under?.closest<HTMLElement>('[data-slot]') ?? null;
        if (slot !== over) { over?.classList.remove('mb-over'); slot?.classList.add('mb-over'); over = slot; }
        to = this.slotOf(slot);
      };
      const up = () => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        ghost?.remove(); over?.classList.remove('mb-over'); lifted.classList.remove('mb-lifted');
        if (!ghost || !to || to.join() === from.join()) return;
        const fromSlots = this.slots(from), toSlots = this.slots(to);
        [fromSlots[from[2]], toSlots[to[2]]] = [toSlots[to[2]] ?? null, fromSlots[from[2]] ?? null];
        this.change();
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
}
