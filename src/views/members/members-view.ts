/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MEMBERS: the named console as a EuroConsole build. Every module of the console stands on Eurorack rows (3U, rails,
 * screws), a row for each group of the footer to start; a member drags modules from row to row, removes them, adds any
 * module of the catalogue (public/module-cards.json), names the rows, adds rows, and saves the whole console under its
 * name in the TAP (src/config/consoles.ts), the build with it.
 *
 * Why: the user asked for it (user, 2026-12-17: "there is a euroconsole builder... this is what I would call a members
 * section", "After someone is coffeed up", "the euro rack builder should be used to showcase all the modules of the
 * console that is NAMED", "so the user can drop and add anything they want like in the builder", "be creative"). The
 * members are the people who filled the coffee cup (donate-cup.ts). The look of the rack follows the EuroConsole
 * EDITOR (CONSOLE/Console/EuroConsole/EDITOR): 3U rows on rails, HP marks, a + slot at the end of each row.
 * Used by: src/app.ts (#membersStage). Style: members.css.
 */

import './members.css';
import { viewGroups } from '../../app/lower-unit-switcher';
import { dotName } from '../xtm/lib/dot-name';
import { openDotKeyboard } from '../xtm/lib/dot-keyboard';
import { consoleName, listConsoles, openConsole, saveConsole, NAME_MAX, type ConsoleRow } from '../../config/consoles';
import { isMember } from '../donate-cup';

/** One module of the catalogue (public/module-cards.json). */
interface Card { model: string; name: string; does?: string; view: string; meter?: string | null; engine?: unknown; io?: { in?: string; out?: string } | null; guide?: string[] }
/** One Eurorack row of the build: its name and its modules (model numbers), left to right. */
interface Row { name: string; mods: string[] }
/** The build: the rows, top to bottom. */
interface Build { rows: Row[] }

/** Where the build is kept: in the browser's storage, so a named console (consoles.ts: every page setting) holds it. */
const KEY = 'xtm.members.build';
/** The width of one module, in HP (a Eurorack row is 84 HP). */
const HP = 8;
/** One row of a Eurorack case. */
const ROW_HP = 84;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The console as it is: a row for each footer group, its views' modules in order. */
function freshBuild(cards: Map<string, Card>): Build {
  const byView = new Map<string, string[]>();
  for (const c of cards.values()) byView.set(c.view, [...(byView.get(c.view) ?? []), c.model]);
  const rows = viewGroups().map(([name, views]) => ({ name, mods: views.flatMap((v) => byView.get(v) ?? []) })).filter((r) => r.mods.length);
  // the views of no group (SETTINGS, DISCOVERY …) a row each at the end
  const seen = new Set(viewGroups().flatMap(([, v]) => v));
  for (const [v, mods] of byView) if (!seen.has(v)) rows.push({ name: v.toUpperCase(), mods });
  return { rows };
}

/** The build kept in this browser, or the console as it is. */
function loadBuild(cards: Map<string, Card>): Build {
  try {
    const b = JSON.parse(localStorage.getItem(KEY) ?? '') as Build;
    if (Array.isArray(b?.rows)) return { rows: b.rows.map((r) => ({ name: String(r.name ?? ''), mods: (r.mods ?? []).filter((m) => typeof m === 'string') })) };
  } catch { /* none yet */ }
  return freshBuild(cards);
}

/** The event the MEMBERS view redraws on when a module is added from its face. */
const BUILD_EVENT = 'xtm-members-build';

/**
 * Adds module `model` to the named console (user, 2026-12-18: hold WBS when the cup is filled: "ADD to Console and it
 * should be able to add it to a console"): on the row of its footer group (else a row ADDED), then the whole console
 * saved under its name in the Tap. With no name yet, ENTER CONSOLE NAME first. `say` gets what happened, to show.
 */
export async function addToConsole(model: string, say: (s: string) => void): Promise<void> {
  const name = consoleName();
  if (!name) {
    openDotKeyboard({ title: 'ENTER CONSOLE NAME', value: '', max: NAME_MAX, done: (v) => { if (v.trim()) { try { localStorage.setItem('xtm.console.name', v.trim()); } catch { /* none */ } void addToConsole(model, say); } } });
    return;
  }
  const cards = new Map<string, Card>();
  try {
    const d = await (await fetch(`${import.meta.env.BASE_URL}module-cards.json`)).json() as { modules: Card[] };
    for (const c of d.modules ?? []) if (c?.model && !cards.has(c.model)) cards.set(c.model, c);
  } catch { /* the catalogue did not load: the row ADDED */ }
  const b = loadBuild(cards);
  if (b.rows.some((r) => r.mods.includes(model))) { say(`${model} IS IN ${name}`); return; }
  const view = cards.get(model)?.view;
  const group = viewGroups().find(([, v]) => view && v.includes(view))?.[0];
  let row = b.rows.find((r) => r.name === group) ?? b.rows.find((r) => r.name === 'ADDED');
  if (!row) { row = { name: group ?? 'ADDED', mods: [] }; b.rows.push(row); }
  row.mods.push(model);
  try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(BUILD_EVENT));
  say(`ADDING ${model} TO ${name}…`);
  const err = await saveConsole(name);
  say(err || `${model} ADDED TO ${name}`);
}

/** The MEMBERS view. Why: app.ts mounts one on #membersStage. */
export class MembersView {
  private cards = new Map<string, Card>();
  private build_: Build = { rows: [] };
  private saved: ConsoleRow[] = [];
  /** The key pressed once to arm a step that cannot be undone (OPEN a console, RESET the build). */
  private armed = '';
  /** The row whose + was pressed: the catalogue adds to it. */
  private adding = -1;
  private find = '';

  constructor(private el: HTMLElement) {}

  /** Loads the catalogue and the saved consoles, then draws. */
  build(): this {
    this.el.classList.add('mb-stage');
    this.el.innerHTML = '<div class="mb-wait">MEMBERS…</div>';
    void fetch(`${import.meta.env.BASE_URL}module-cards.json`).then((r) => r.json()).then((d: { modules: Card[] }) => {
      for (const c of d.modules ?? []) if (c?.model && !this.cards.has(c.model)) this.cards.set(c.model, c);
      this.build_ = this.load();
      this.render();
      void this.refreshSaved();
    }).catch(() => { this.el.innerHTML = '<div class="mb-wait">THE MODULE CATALOGUE DID NOT LOAD</div>'; });
    this.wire();
    window.addEventListener('xtm-member', () => this.render());
    window.addEventListener(BUILD_EVENT, () => { if (this.cards.size) { this.build_ = this.load(); this.render(); } });
    return this;
  }

  private fresh(): Build { return freshBuild(this.cards); }

  private load(): Build { return loadBuild(this.cards); }

  private keep(): void {
    try { localStorage.setItem(KEY, JSON.stringify(this.build_)); } catch { /* storage blocked: for this page only */ }
  }

  private async refreshSaved(): Promise<void> {
    this.saved = await listConsoles();
    const list = this.el.querySelector('.mb-saved');
    if (list) list.innerHTML = this.savedHtml();
  }

  /** A module's face: brand, model, its name down the panel, and what it is drawn from its card: a meter window, knobs for its guide, jacks for its in and out, a lamp for an engine. */
  private face(model: string, r: number, i: number): string {
    const c = this.cards.get(model);
    const name = c?.name ?? model;
    const knobs = Math.max(1, Math.min(4, c?.guide?.length ?? 2));
    const jack = (t: string) => `<span class="mb-jack"><i></i><small>${t}</small></span>`;
    return `<div class="mb-mod${c ? '' : ' mb-unknown'}" data-r="${r}" data-i="${i}" style="--hp:${HP}" tabindex="0" role="button"
        title="${esc(`${model} ${name}${c?.does ? `: ${c.does.toLowerCase()}` : ''} (drag to move, double-click to open)`)}">
      <i class="mb-screw"></i><i class="mb-screw mb-screw-b"></i>
      <span class="mb-top"><span class="mb-brand"></span><b>${esc(model)}</b></span>
      ${c?.meter ? '<span class="mb-meter"><i></i></span>' : ''}
      <span class="mb-knobs">${'<i></i>'.repeat(knobs)}</span>
      <span class="mb-name">${esc(name)}</span>
      ${c?.engine ? '<i class="mb-lamp"></i>' : ''}
      <span class="mb-jacks">${c?.io?.in ? jack('IN') : ''}${c?.io?.out ? jack('OUT') : ''}</span>
      <button type="button" class="mb-x" data-x aria-label="${esc(`Remove ${model}`)}" title="Remove">×</button>
    </div>`;
  }

  private savedHtml(): string {
    if (!this.saved.length) return '<p class="mb-note">NO SAVED CONSOLES IN THIS TAP</p>';
    return this.saved.map((s) => `<button type="button" class="wbs-key mb-open${this.armed === `open:${s.name}` ? ' armed' : ''}" data-open="${esc(s.name)}" title="${esc(`OPEN ${s.name}: the whole console comes back (the page reloads); press twice`)}">${this.armed === `open:${s.name}` ? 'OPEN?' : esc(s.name)}</button>`).join('');
  }

  private render(): void {
    if (!isMember()) {
      this.el.innerHTML = `<div class="mb-lock"><div class="mb-lock-card"><b>MEMBERS</b><p>The console builder is for the members of the WBSps preservation society: fill the coffee cup beside the 5.1 meters.</p></div></div>`;
      return;
    }
    const name = consoleName() || 'UNNAMED';
    const rows = this.build_.rows;
    const mods = rows.reduce((n, r) => n + r.mods.length, 0), hp = mods * HP;
    const jacks = rows.flatMap((r) => r.mods).reduce((n, m) => { const io = this.cards.get(m)?.io; return n + (io?.in ? 1 : 0) + (io?.out ? 1 : 0); }, 0);
    const caseRows = rows.reduce((n, r) => n + Math.max(1, Math.ceil(r.mods.length * HP / ROW_HP)), 0);
    const side = `<section class="wbs-mod mb-side" aria-label="M5211 consoles">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M5211</span></div>
      <button type="button" class="mb-namescreen" data-rename title="Name this console">${dotName(name, 16, '', 'yellow')}</button>
      <div class="mb-keys">
        <button type="button" class="wbs-key" data-save title="${esc(`SAVE: the whole console, its build with it, under ${name} in the TAP`)}">SAVE</button>
        <button type="button" class="wbs-key" data-saveas title="SAVE AS: a new name">SAVE AS</button>
        <button type="button" class="wbs-key" data-addrow title="A new row at the bottom">+ ROW</button>
        <button type="button" class="wbs-key${this.armed === 'reset' ? ' armed' : ''}" data-reset title="RESET: the build back to this console as it is (press twice)">${this.armed === 'reset' ? 'RESET?' : 'RESET'}</button>
      </div>
      <dl class="mb-sum"><dt>MODULES</dt><dd>${mods}</dd><dt>HP</dt><dd>${hp}</dd><dt>CASE ROWS</dt><dd>${caseRows} × ${ROW_HP} HP</dd><dt>JACKS</dt><dd>${jacks}</dd></dl>
      <div class="mb-head">CONSOLES</div>
      <div class="mb-saved">${this.savedHtml()}</div>
      <p class="mb-status" role="status"></p>
      <div class="wbs-mod-does">CONSOLES</div>
    </section>`;
    const rack = rows.map((r, ri) => {
      const rhp = r.mods.length * HP, over = rhp > ROW_HP;
      return `<div class="mb-row" data-row="${ri}">
        <div class="mb-rowhead"><button type="button" class="mb-rowname" data-rowname="${ri}" title="Name this row">${dotName(r.name || `ROW ${ri + 1}`, 12, '', 'yellow')}</button>
          <span class="mb-rowhp${over ? ' over' : ''}">${r.mods.length} · ${rhp} HP${over ? ` · ${Math.ceil(rhp / ROW_HP)} CASE ROWS` : ''}</span>
          ${r.mods.length ? '' : `<button type="button" class="mb-x mb-rowx" data-rowx="${ri}" title="Remove this empty row">×</button>`}</div>
        <div class="mb-rail"><div class="mb-mods">${r.mods.map((m, i) => this.face(m, ri, i)).join('')}<button type="button" class="mb-blank" data-add="${ri}" title="Add a module to this row" style="--hp:${HP}">+</button></div></div>
      </div>`;
    }).join('');
    this.el.innerHTML = `<div class="mb-wrap">${side}<div class="mb-case" aria-label="${esc(`${name}: the console's modules`)}">
      <div class="mb-title">${esc(name)}<small>${mods} MODULES · ${hp} HP</small></div>${rack}</div></div>${this.adding >= 0 ? this.pickerHtml() : ''}`;
    if (this.adding >= 0) this.el.querySelector<HTMLInputElement>('.mb-find')?.focus();
  }

  /** The catalogue over the rack: every module, a find box over its model, name and job; a click adds it to the row. */
  private pickerHtml(): string {
    const q = this.find.trim().toLowerCase();
    const hit = (c: Card) => !q || `${c.model} ${c.name} ${c.does ?? ''} ${c.view}`.toLowerCase().includes(q);
    const groups = new Map<string, Card[]>();
    const groupOf = new Map(viewGroups().flatMap(([g, vs]) => vs.map((v) => [v, g] as [string, string])));
    for (const c of this.cards.values()) if (hit(c)) { const g = groupOf.get(c.view) ?? c.view.toUpperCase(); groups.set(g, [...(groups.get(g) ?? []), c]); }
    const list = [...groups].map(([g, cs]) => `<div class="mb-pgroup"><div class="mb-head">${esc(g)}</div>${cs.map((c) =>
      `<button type="button" class="mb-pick" data-pick="${esc(c.model)}" title="${esc(c.does ?? '')}"><b>${esc(c.model)}</b> ${esc(c.name)}</button>`).join('')}</div>`).join('');
    const row = this.build_.rows[this.adding];
    return `<div class="mb-picker" role="dialog" aria-label="Add a module"><div class="mb-pbar"><b>ADD TO ${esc(row?.name ?? '')}</b>
      <input class="mb-find" type="search" placeholder="FIND A MODULE" value="${esc(this.find)}" aria-label="Find a module">
      <button type="button" class="wbs-key" data-pclose>DONE</button></div><div class="mb-plist">${list || '<p class="mb-note">NOTHING FOUND</p>'}</div></div>`;
  }

  private status(t: string): void {
    const s = this.el.querySelector('.mb-status');
    if (s) s.textContent = t;
  }

  private change(): void { this.keep(); this.render(); }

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
      const x = t.closest<HTMLElement>('[data-x]');
      if (x) { const m = x.closest<HTMLElement>('.mb-mod')!; this.build_.rows[+m.dataset.r!]!.mods.splice(+m.dataset.i!, 1); this.change(); return; }
      const rx = t.closest<HTMLElement>('[data-rowx]');
      if (rx) { this.build_.rows.splice(+rx.dataset.rowx!, 1); this.change(); return; }
      const add = t.closest<HTMLElement>('[data-add]');
      if (add) { this.adding = +add.dataset.add!; this.find = ''; this.render(); return; }
      const pick = t.closest<HTMLElement>('[data-pick]');
      if (pick && this.adding >= 0) { this.build_.rows[this.adding]!.mods.push(pick.dataset.pick!); this.change(); return; }
      if (t.closest('[data-pclose]') || t.classList.contains('mb-picker')) { this.adding = -1; this.render(); return; }
      if (t.closest('[data-addrow]')) { this.build_.rows.push({ name: `ROW ${this.build_.rows.length + 1}`, mods: [] }); this.change(); return; }
      if (t.closest('[data-reset]')) {
        if (was === 'reset') { this.armed = ''; this.build_ = this.fresh(); this.change(); } else { this.armed = 'reset'; this.render(); }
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
      const rn = t.closest<HTMLElement>('[data-rowname]');
      if (rn) {
        const r = this.build_.rows[+rn.dataset.rowname!]!;
        openDotKeyboard({ title: 'ROW NAME', value: r.name, max: 12, words: this.build_.rows.map((x) => x.name), done: (v) => { r.name = v.trim() || r.name; this.change(); } });
        return;
      }
      if (was && was !== this.armed) this.render();
    });
    el.addEventListener('dblclick', (e) => {
      const m = (e.target as HTMLElement).closest<HTMLElement>('.mb-mod');
      if (!m || (e.target as HTMLElement).closest('[data-x]')) return;
      const c = this.cards.get(this.build_.rows[+m.dataset.r!]!.mods[+m.dataset.i!]!);
      if (c?.view) location.hash = `#${c.view}`;
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.adding >= 0) { this.adding = -1; this.render(); }
      const m = (e.target as HTMLElement).closest<HTMLElement>('.mb-mod');
      if (m && (e.key === 'Delete' || e.key === 'Backspace')) { this.build_.rows[+m.dataset.r!]!.mods.splice(+m.dataset.i!, 1); this.change(); }
    });
    this.drag();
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
   * Drag and drop by pointer (finger, pen or mouse): a module follows the pointer; where it is let go, it goes in,
   * before the module under it, or at the end of the row. Why: "drop and add anything they want like in the builder";
   * the pointer events work by touch too (touch-screen-controls).
   */
  private drag(): void {
    const el = this.el;
    el.addEventListener('pointerdown', (e) => {
      const mod = (e.target as HTMLElement).closest<HTMLElement>('.mb-mod');
      if (!mod || (e.target as HTMLElement).closest('[data-x]') || e.button > 0) return;
      const x0 = e.clientX, y0 = e.clientY, from = [+mod.dataset.r!, +mod.dataset.i!] as const;
      let ghost: HTMLElement | null = null, mark: HTMLElement | null = null, to: [number, number] | null = null;
      const move = (ev: PointerEvent) => {
        if (!ghost) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
          const r = mod.getBoundingClientRect();
          ghost = mod.cloneNode(true) as HTMLElement;
          ghost.classList.add('mb-ghost');
          Object.assign(ghost.style, { width: `${r.width}px`, height: `${r.height}px`, left: `${r.left}px`, top: `${r.top}px` });
          document.body.appendChild(ghost);
          mod.classList.add('mb-lifted');
          mark = document.createElement('i'); mark.className = 'mb-mark';
        }
        ghost.style.transform = `translate(${ev.clientX - x0}px, ${ev.clientY - y0}px) rotate(-2deg)`;
        ghost.hidden = true;
        const under = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
        ghost.hidden = false;
        const row = under?.closest<HTMLElement>('.mb-row');
        if (!row) { mark!.remove(); to = null; return; }
        const ri = +row.dataset.row!, mods = [...row.querySelectorAll<HTMLElement>('.mb-mods > .mb-mod')];
        let at = mods.findIndex((m) => { const b = m.getBoundingClientRect(); return ev.clientX < b.left + b.width / 2 && ev.clientY < b.bottom + 8; });
        if (at < 0) at = mods.length;
        to = [ri, at];
        const before = mods[at] ?? row.querySelector('.mb-blank');
        before?.before(mark!);
      };
      const up = () => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        ghost?.remove(); mark?.remove(); mod.classList.remove('mb-lifted');
        if (!ghost || !to) return;
        const [ri, at] = to, rows = this.build_.rows;
        const [m] = rows[from[0]]!.mods.splice(from[1], 1);
        rows[ri]!.mods.splice(from[0] === ri && from[1] < at ? at - 1 : at, 0, m!);
        this.change();
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
}
