/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ON AIR SCREEN, with the remotes (LOGIC → ON AIR): a studio screen with a clock, lamps for ON AIR, microphones and telephone lines,
 * name lines and a warning line, readable from across a room, and also alone in a window of its own.
 *
 * Why: the owner asked for an on-air screen that lives with the remotes, honours the control contracts
 * (docs/MASTER-GUIDE.md) and is edited like a touch panel.
 *
 * - Live: a touch does only what the tile was given to do (nothing, as standard). Lamps light from the Audio Tap only.
 * - Edit: HOLD the EDIT key (or Enter on it). Drag a tile to move it, its corner to size it; arrows move the picked
 *   tile, Shift and arrows size it, Delete removes it. DONE, Escape, leaving the view or two quiet minutes end it.
 * - The layout is kept in this browser.
 *
 * Used by: src/app.ts (OnAirView). The rules are in onair/onair-state.ts.
 */
import './onair/onair.css';
import { escapeMarkup } from '../core/escape-markup';
import { boardSource } from '../modules/board-parts';
import { onShown, ShownTimer } from '../modules/visible-loop';
import { dotName } from './xtm/lib/dot-name';
import { openDotMenu, type DotChoice } from './xtm/lib/dot-select';
import { openDotKeyboard } from './xtm/lib/dot-keyboard';
import { popOutRack } from '../app/lower-unit-switcher';
import { drawTile, paintClock, paintLamp, paintWarning, place, Timers } from './onair/onair-face';
import { microphoneChannels, screenReceipts, toggle, watchAnswers } from './onair/onair-feed';
import {
  canToggle, COLUMNS, defaultLayout, endpointsOf, INKS, newTile, noAnswers, placed, readSource, ROWS, safeLayout, sourceChoices,
  sourceLabel, TOUCHES, WIDTHS, type Answers, type Endpoint, type Ink, type Tile, type TileKind, type Touch,
} from './onair/onair-state';

const STORE = 'xtm.onair.v1';
/** The hold that opens edit mode, and the quiet time that ends it. */
const HOLD_MILLISECONDS = 600;
const QUIET_MILLISECONDS = 120_000;
const NAME_LETTERS = 40;

/** The view that each kind of source comes from: a touch can open it. */
const VIEW_OF: Record<string, string> = {
  air: 'vbtally', tally: 'vbtally', lamp: 'vbtally', venue: 'sports', mic: 'coms', turret: 'coms', talkback: 'coms', channel: 'faders',
  phone: 'telephone', 'phone-air': 'telephone', line: 'telephone', alarm: 'presence', detector: 'presence',
};
const ARROWS: Record<string, [across: number, down: number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const key = (act: string, label: string, title: string) => `<button type="button" class="wbs-key onair-key" data-act="${act}" title="${escapeMarkup(title)}">${escapeMarkup(label)}</button>`;
const shell = () => `<div class="wbs-bay"><section class="wbs-mod onair-mod" aria-label="ON AIR SCREEN">
  <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div>
  <div class="onair-glass"></div>
  <div class="onair-bar" data-bar="live">${key('edit', 'HOLD TO EDIT', 'hold, or push Enter, to change this screen')}${key('window', 'OWN WINDOW', 'this screen alone in a window of its own, any size')}</div>
  <div class="onair-bar" data-bar="edit" hidden>
    ${key('add-lamp', '+ LAMP', 'add a lamp')}${key('add-clock', '+ CLOCK', 'add a clock')}${key('add-text', '+ TEXT', 'add a line of words')}${key('add-warning', '+ WARNING', 'add a warning line')}
    ${key('name', 'NAME', 'name the picked tile')}
    <span class="onair-picks"></span>
    ${key('remove', 'REMOVE', 'remove the picked tile')}${key('standard', 'STANDARD', 'the standard screen again')}${key('done', 'DONE', 'end editing: the screen is live')}
  </div>
  <div class="wbs-mod-does">ON AIR SCREEN</div>
</section></div>`;

/** A window that a touch or Enter opens a list from: orange nothing picked, green answering, red not answering. */
const pickWindow = (act: string, legend: string, value: string, state: 'none' | 'flowing' | 'dead') =>
  `<button type="button" class="onair-pick" data-act="${act}" data-dm-state="${state}" aria-label="${legend}: ${escapeMarkup(value)}"><small>${legend}</small>${dotName(value, 14)}</button>`;

export class OnAirView {
  private layout = safeLayout(this.stored());
  private editing = false;
  private picked = '';
  private answers: Answers = noAnswers();
  private timers = new Timers();
  private acknowledged = '';
  private warned = '';
  private hold = 0;
  private quiet = 0;
  private drag: { pointer: number; tile: Tile; left: number; top: number; size: boolean } | null = null;

  constructor(private element: HTMLElement) {}

  build(): this {
    this.element.setAttribute('data-is07-skip', '');
    this.element.innerHTML = shell();
    this.draw();
    // after the paint of an answer, the screen confirms the tally lamps that it drew (issue 451)
    const confirm = screenReceipts(this.element);
    watchAnswers(this.element, () => this.asked(), (answers) => { this.answers = answers; this.paint(); confirm(this.layout.tiles, answers); });
    new ShownTimer(200, () => this.paint()).watch(this.element);
    onShown(this.element, (shown) => { if (!shown && this.editing) this.edit(false); });
    this.element.addEventListener('click', (event) => this.click(event));
    this.element.addEventListener('keydown', (event) => this.keyDown(event));
    this.element.addEventListener('pointerdown', (event) => this.pointerDown(event));
    this.element.addEventListener('pointermove', (event) => this.pointerMove(event));
    for (const name of ['pointerup', 'pointercancel'] as const) this.element.addEventListener(name, () => this.pointerUp());
    // the same screen in another window of this browser
    window.addEventListener('storage', (event) => { if (event.key === STORE && !this.editing) { this.layout = safeLayout(event.newValue); this.draw(); } });
    boardSource({ root: this.element, of: () => ({ open: async () => ({ parts: () => ({ in: this.baseline() }) }) }) });
    return this;
  }

  private stored(): string | null { try { return localStorage.getItem(STORE); } catch { return null; } }
  private save(): void { try { localStorage.setItem(STORE, JSON.stringify(this.layout)); } catch { /* storage blocked: kept until reload */ } }
  private get module(): HTMLElement { return this.element.querySelector<HTMLElement>('.onair-mod')!; }
  private get pick(): Tile | undefined { return this.layout.tiles.find((tile) => tile.key === this.picked); }
  private tileElement(tileKey: string): HTMLElement | null { return this.element.querySelector(`[data-onair-tile="${CSS.escape(tileKey)}"]`); }

  /** What the tiles need from the Tap; a warning line also watches the alarms. */
  private asked(): Endpoint[] {
    return [...new Set(this.layout.tiles.flatMap((tile): Endpoint[] => (tile.kind === 'warning' ? ['presence'] : tile.kind === 'lamp' ? endpointsOf(tile.source) : [])))];
  }

  private draw(): void {
    this.module.dataset.rackUnits = String(this.layout.width);
    this.module.style.setProperty('--rack-units', String(this.layout.width));
    this.module.classList.toggle('editing', this.editing);
    this.element.querySelector('.onair-glass')!.replaceChildren(...this.layout.tiles.map((tile) => drawTile(tile, this.editing, tile.key === this.picked)));
    this.element.querySelectorAll<HTMLElement>('[data-bar]').forEach((bar) => { bar.hidden = (bar.dataset.bar === 'edit') !== this.editing; });
    this.drawPicks();
    this.paint();
  }

  private drawPicks(): void {
    const tile = this.pick, lamp = tile?.kind === 'lamp' ? tile : null;
    const known = lamp ? readSource(lamp.source, this.answers, microphoneChannels()).known : false;
    const source = lamp ? pickWindow('source', 'DRIVEN BY', sourceLabel(lamp.source), lamp.source === 'none' ? 'none' : known ? 'flowing' : 'dead')
      + pickWindow('touch', 'A TOUCH', TOUCHES[lamp.touch], lamp.touch === 'nothing' ? 'none' : 'flowing')
      + pickWindow('ink', 'COLOUR', INKS[lamp.ink], 'flowing') : '';
    this.element.querySelector('.onair-picks')!.innerHTML = source + pickWindow('width', 'WIDTH', `${this.layout.width} WIDE`, 'flowing');
    for (const act of ['name', 'remove']) this.element.querySelector<HTMLButtonElement>(`[data-act="${act}"]`)!.disabled = !tile;
  }

  private paint(): void {
    const microphones = microphoneChannels(), now = new Date();
    for (const tile of this.layout.tiles) {
      const element = this.tileElement(tile.key);
      if (!element) continue;
      if (tile.kind === 'clock') paintClock(element, now);
      else if (tile.kind === 'lamp') paintLamp(element, tile, this.answers, microphones, this.timers);
      else if (tile.kind === 'warning') this.warned = paintWarning(element, this.answers, this.asked(), this.acknowledged);
    }
    // the source window follows the Tap while its tile is picked
    const lamp = this.editing && this.pick?.kind === 'lamp' ? this.pick : null;
    const sourceWindow = lamp && lamp.source !== 'none' ? this.element.querySelector<HTMLElement>('[data-act="source"]') : null;
    const state = sourceWindow && readSource(lamp!.source, this.answers, microphones).known ? 'flowing' : 'dead';
    if (sourceWindow && sourceWindow.dataset.dmState !== state) sourceWindow.dataset.dmState = state;
  }

  /* ------------------------------------------------------------ edit mode */

  private edit(on: boolean): void {
    this.editing = on;
    this.picked = '';
    this.drag = null;
    window.clearTimeout(this.quiet);
    this.draw();
    this.rest();
    this.element.querySelector<HTMLElement>(`[data-act="${on ? 'done' : 'edit'}"]`)?.focus({ preventScroll: true });
  }

  /** Starts the quiet time again. */
  private rest(): void {
    window.clearTimeout(this.quiet);
    if (this.editing) this.quiet = window.setTimeout(() => this.edit(false), QUIET_MILLISECONDS);
  }

  private change(next: Tile): void {
    this.layout.tiles = this.layout.tiles.map((tile) => (tile.key === next.key ? next : tile));
    this.save();
  }

  private redraw(focus = this.picked): void {
    this.save();
    this.draw();
    this.tileElement(focus)?.focus({ preventScroll: true });
  }

  private add(kind: TileKind): void {
    const tile = newTile(kind, this.layout.tiles);
    this.layout.tiles.push(tile);
    this.picked = tile.key;
    this.redraw();
  }

  private remove(): void {
    this.layout.tiles = this.layout.tiles.filter((tile) => tile.key !== this.picked);
    this.picked = '';
    this.redraw();
  }

  private rename(tile: Tile): void {
    openDotKeyboard({ title: 'TILE NAME', value: tile.name, maximum: NAME_LETTERS, done: (name) => { this.change({ ...tile, name: name || tile.name }); this.redraw(); } });
  }

  private list(anchor: HTMLElement, choices: DotChoice[], current: string, take: (value: string) => void): void {
    openDotMenu(anchor, choices, current, (value) => { take(value); this.redraw(''); this.element.querySelector<HTMLElement>(`[data-act="${anchor.dataset.act}"]`)?.focus(); }, undefined, anchor.getAttribute('aria-label')!);
  }

  private chooseSource(anchor: HTMLElement, tile: Tile): void {
    this.list(anchor, sourceChoices(), tile.source, (source) => this.change({ ...tile, source, touch: tile.touch === 'toggle' && !canToggle(source) ? 'nothing' : tile.touch }));
  }

  private chooseTouch(anchor: HTMLElement, tile: Tile): void {
    const choices = Object.entries(TOUCHES).map(([value, label]): DotChoice => {
      const blocked = value === 'toggle' && !canToggle(tile.source);
      return { value, label, disabled: blocked, title: blocked ? 'drive the lamp from one announcer or one channel first' : label };
    });
    this.list(anchor, choices, tile.touch, (touch) => this.change({ ...tile, touch: touch as Touch }));
  }

  private readonly acts: Record<string, (anchor: HTMLElement) => void> = {
    'add-lamp': () => this.add('lamp'), 'add-clock': () => this.add('clock'), 'add-text': () => this.add('text'), 'add-warning': () => this.add('warning'),
    name: () => { if (this.pick) this.rename(this.pick); },
    remove: () => this.remove(),
    standard: () => { this.layout = defaultLayout(); this.picked = ''; this.redraw(); },
    done: () => this.edit(false),
    window: () => { popOutRack(this.element, null, 'ON AIR SCREEN', screen.availWidth, screen.availHeight); },
    source: (anchor) => { if (this.pick) this.chooseSource(anchor, this.pick); },
    touch: (anchor) => { if (this.pick) this.chooseTouch(anchor, this.pick); },
    ink: (anchor) => {
      const tile = this.pick;
      if (tile) this.list(anchor, Object.entries(INKS).map(([value, label]) => ({ value, label })), tile.ink, (ink) => this.change({ ...tile, ink: ink as Ink }));
    },
    width: (anchor) => this.list(anchor, WIDTHS.map((width) => ({ value: String(width), label: `${width} WIDE` })), String(this.layout.width), (width) => { this.layout.width = Number(width); }),
  };

  /* ------------------------------------------------------------ touches, pointer, keys */

  private click(event: MouseEvent): void {
    this.rest();
    const target = event.target as HTMLElement;
    const act = target.closest<HTMLElement>('[data-act]');
    // the EDIT key opens at once from the keyboard (a click with no pointer); a finger or mouse must hold it
    if (act?.dataset.act === 'edit') { if (event.detail === 0) this.edit(true); return; }
    if (act) { this.acts[act.dataset.act!]?.(act); return; }
    const element = target.closest<HTMLElement>('[data-onair-tile]');
    if (element && !this.editing) this.touched(element.dataset.onairTile!);
  }

  /** A touch on a live tile. */
  private touched(tileKey: string): void {
    const tile = this.layout.tiles.find((candidate) => candidate.key === tileKey);
    if (tile?.kind === 'warning') this.acknowledged = this.warned;
    if (tile?.kind !== 'lamp') return;
    if (tile.touch === 'timer') this.timers.restart(tile.key, performance.now());
    if (tile.touch === 'toggle') toggle(tile.source, this.answers);
    // a window of its own stays the screen
    const view = VIEW_OF[tile.source.split(':')[0]!];
    if (tile.touch === 'open' && view && !new URLSearchParams(location.search).has('popout')) location.hash = view;
    this.paint();
  }

  private select(tileKey: string): void {
    this.picked = tileKey;
    this.element.querySelectorAll<HTMLElement>('[data-onair-tile]').forEach((element) => element.classList.toggle('picked', element.dataset.onairTile === tileKey));
    this.drawPicks();
  }

  private pointerDown(event: PointerEvent): void {
    this.rest();
    const target = event.target as HTMLElement;
    if (target.closest('[data-act="edit"]')) {
      this.hold = window.setTimeout(() => this.edit(true), HOLD_MILLISECONDS);
      return;
    }
    const element = target.closest<HTMLElement>('[data-onair-tile]');
    const tile = this.editing && element && this.layout.tiles.find((candidate) => candidate.key === element.dataset.onairTile);
    if (!element || !tile) return;
    event.preventDefault();
    this.select(tile.key);
    element.focus({ preventScroll: true });
    element.setPointerCapture(event.pointerId);
    this.drag = { pointer: event.pointerId, tile, left: event.clientX, top: event.clientY, size: !!target.closest('[data-grip]') };
  }

  private pointerMove(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointer) return;
    const glass = this.element.querySelector('.onair-glass')!.getBoundingClientRect();
    const across = Math.round((event.clientX - drag.left) / (glass.width / COLUMNS)), down = Math.round((event.clientY - drag.top) / (glass.height / ROWS));
    const next = drag.size ? placed(drag.tile, { columns: drag.tile.columns + across, rows: drag.tile.rows + down })
      : placed(drag.tile, { column: drag.tile.column + across, row: drag.tile.row + down });
    this.change(next);
    const element = this.tileElement(next.key);
    if (element) place(element, next);
  }

  private pointerUp(): void {
    window.clearTimeout(this.hold);
    this.drag = null;
  }

  private keyDown(event: KeyboardEvent): void {
    this.rest();
    if (event.defaultPrevented) return;
    const tileKey = (event.target as HTMLElement).closest<HTMLElement>('[data-onair-tile]')?.dataset.onairTile;
    const done = this.editing ? this.editKey(event, tileKey) : this.liveKey(event, tileKey);
    if (done) { event.preventDefault(); event.stopPropagation(); }
  }

  private liveKey(event: KeyboardEvent, tileKey: string | undefined): boolean {
    if (!tileKey || (event.key !== 'Enter' && event.key !== ' ')) return false;
    this.touched(tileKey);
    return true;
  }

  /** Gives true when the key was used. */
  private editKey(event: KeyboardEvent, tileKey: string | undefined): boolean {
    if (event.key === 'Escape') { this.edit(false); return true; }
    if (!tileKey) return false;
    if (tileKey !== this.picked) this.select(tileKey);
    const tile = this.pick!;
    if (event.key === 'Enter' || event.key === ' ') return true;
    if (event.key === 'Delete' || event.key === 'Backspace') { this.remove(); return true; }
    const arrow = ARROWS[event.key];
    if (!arrow) return false;
    const [across, down] = arrow;
    this.change(event.shiftKey ? placed(tile, { columns: tile.columns + across, rows: tile.rows + down }) : placed(tile, { column: tile.column + across, row: tile.row + down }));
    this.redraw();
    return true;
  }

  /**
   * The circuit board's IN: for each lamp the baseline of every module, connection, signal on and level.
   * Why a block for each lamp: IN is one unit wide (175 pixels), and a table of five columns went past its edge.
   */
  private baseline(): string {
    const blocks = this.layout.tiles.filter((tile) => tile.kind === 'lamp').map((tile) => {
      const found = readSource(tile.source, this.answers, microphoneChannels());
      const signal = found.lit ? 'SIGNAL ON' : 'OFF', level = found.level === null ? 'NO LEVEL' : `${found.level.toFixed(1)}\u00a0dBFS`;
      const lines = [sourceLabel(tile.source), found.known ? 'CONNECTED' : 'NOT CONNECTED', `${signal} · ${level}`];
      return `<dt>${escapeMarkup(tile.name)}</dt>${lines.map((line) => `<dd>${escapeMarkup(line)}</dd>`).join('')}`;
    }).join('');
    return `<dl class="onair-baseline">${blocks}</dl>`;
  }
}
