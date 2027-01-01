/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The meter bridge in the PRESERVATIONALISTS builder: add a bridge to a monitor, put parts in it, move them, set them,
 * take them out (XTM (Ward-Beck XTM console) issue 454).
 *
 * | Action                                              | Result                                                        |
 * |-----------------------------------------------------|---------------------------------------------------------------|
 * | `+ BRIDGE` on a monitor                             | A bridge of 15 % above its two rows; the rows get more slots  |
 * | `− BRIDGE`, pressed twice                           | The bridge and its parts go; no module is lost (screen-layout.ts `fitSlots`) |
 * | `+` on a free column                                | The catalogue, with BRIDGE PARTS only; a pick goes there      |
 * | A part with too few free columns there              | Not placed; the status line says how many columns it needs    |
 * | A press of a part (or Enter, Space)                 | Its width, its settings, the bridge's height, TAKE OUT        |
 * | A drag of a part onto a free column, on any monitor | It moves there (narrower when the room is smaller)            |
 * | A drag onto another part                            | The two change places                                         |
 * | A drag with no room                                 | The part goes back; the status line says so                   |
 * | Arrow left / right on a part                        | One column to that side; over a neighbour: they change places |
 * | Delete or Backspace on a part, or its `×`           | Taken out                                                     |
 *
 * The builder shows the parts by name only; the live parts run in SHOW, ACTIVE and the folded window (bridge-live.ts).
 *
 * Why a separate file: members-view.ts has the rows and the consoles; the bridge's editor is one job.
 * Used by: members-view.ts. Checked by: tools/check-bridge-parts.mjs.
 */
import { escapeMarkup } from '../../core/escape-markup';
import { openDotKeyboard } from '../xtm/lib/dot-keyboard';
import { BRIDGE_PARTS, bridgePart } from '../../app/bridge/bridge-parts';
import { BRIDGE_COLUMNS, BRIDGE_HEIGHT_LEAST, BRIDGE_HEIGHT_MOST, BRIDGE_HEIGHT_USUAL, bridgeHeight, freeRun, movePart, placePart, removePart, resizePart, type Bridge, type BridgeCell } from './bridge-layout';
import { refitRows, type Monitor } from './screen-layout';

/** What the editor needs of the view that holds it. */
export interface BridgeEditorHost {
  root: HTMLElement;
  /** The monitors as they are edited. */
  screens(): Monitor[];
  /** Keeps the layout and draws again. */
  change(): void;
  /** Draws again without a change of the layout. */
  render(): void;
  /** Writes the status line. */
  status(text: string): void;
}

/** The step of the height keys, in percent of the monitor. */
const HEIGHT_STEP = 5;
/** The longest text of a setting. */
const SETTING_LENGTH_MOST = 80;
/** The smallest width of a part; an unknown part can be as narrow as one column. */
const smallestOf = (part: string): number => bridgePart(part)?.smallestWidth ?? 1;

/** The editor of the bridges of one builder. */
export class BridgeEditor {
  /** `remove:<monitor>` after the first press of `− BRIDGE`. */
  armed = '';
  /** Where the open catalogue puts its pick, or null. */
  private target: { monitorIndex: number; column: number } | null = null;
  /** The cell whose settings are open, or null. */
  private open: { monitorIndex: number; cell: BridgeCell } | null = null;

  constructor(private host: BridgeEditorHost) {}

  /** The key of the monitor's head: `+ BRIDGE`, or `− BRIDGE` (two presses). */
  headKey(monitor: Monitor, monitorIndex: number): string {
    if (!monitor.bridge) return `<button type="button" class="wbs-key mb-bridgekey" data-bridge-add="${monitorIndex}" title="Add a meter bridge above the two rows of this monitor">+ BRIDGE</button>`;
    const armed = this.armed === `remove:${monitorIndex}`;
    return `<button type="button" class="wbs-key mb-bridgekey${armed ? ' armed' : ''}" data-bridge-remove="${monitorIndex}" title="Remove the meter bridge and its parts (press twice). No module is lost">${armed ? 'REMOVE?' : '− BRIDGE'}</button>`;
  }

  /** The bridge of a monitor in the builder: each part by its name in its columns, a `+` on each free column. */
  html(monitor: Monitor, monitorIndex: number): string {
    const bridge = monitor.bridge;
    if (!bridge) return '';
    const cells = bridge.cells.map((cell, cellIndex) => {
      const part = bridgePart(cell.part);
      const name = part?.name ?? 'NOT IN THIS VERSION';
      return `<div class="mb-part${part ? '' : ' mb-unknown'}" tabindex="0" role="button" data-bridge-cell="${monitorIndex},${cellIndex}" style="grid-column:${cell.column + 1} / span ${cell.width}"
        title="${escapeMarkup(`${name}${part ? `: ${part.does}` : ` (${cell.part})`} (drag to move, press to set)`)}"><b>${escapeMarkup(name)}</b>
        <button type="button" class="mb-x" data-bridge-x aria-label="${escapeMarkup(`Take ${name} out`)}" title="Take it out">×</button></div>`;
    }).join('');
    const free = Array.from({ length: BRIDGE_COLUMNS }, (_, column) => column).filter((column) => freeRun(bridge, column) > 0)
      .map((column) => `<button type="button" class="mb-plus mb-bfree" data-bridge-free="${monitorIndex},${column}" style="grid-column:${column + 1}" title="Put a part of the meter bridge here" aria-label="Put a part in column ${column + 1}">+</button>`).join('');
    return `<div class="mb-bridge mb-bridge-edit" data-bridge="${monitorIndex}" role="group" aria-label="${escapeMarkup(`Meter bridge of ${monitor.name}`)}">${cells}${free}</div>`;
  }

  /** The window over the builder: the catalogue of parts, or the settings of one part; '' for none. */
  overlayHtml(): string {
    if (this.target) {
      return `<div class="mb-picker mb-bridge-picker" role="dialog" aria-label="Put a part on the meter bridge"><div class="mb-pbar"><b>BRIDGE PARTS FOR ${escapeMarkup(this.host.screens()[this.target.monitorIndex]?.name ?? '')} COLUMN ${this.target.column + 1}</b>
        <button type="button" class="wbs-key" data-bridge-done>DONE</button></div><div class="mb-plist"><div class="mb-pgroup"><div class="mb-head">BRIDGE PARTS</div>${BRIDGE_PARTS.map((part) =>
        `<button type="button" class="mb-pick" data-bridge-pick="${escapeMarkup(part.identifier)}" title="${escapeMarkup(part.does)}"><b>${escapeMarkup(part.name)}</b> ${escapeMarkup(part.does)} <small>${part.smallestWidth} TO ${BRIDGE_COLUMNS} COLUMNS</small></button>`).join('')}</div></div></div>`;
    }
    if (!this.open) return '';
    const { monitorIndex, cell } = this.open;
    const bridge = this.host.screens()[monitorIndex]?.bridge;
    if (!bridge || !bridge.cells.includes(cell)) return '';
    const part = bridgePart(cell.part);
    const fields = (part?.settings ?? []).map((setting) => {
      const value = String(cell.settings?.[setting.key] ?? '');
      const field = setting.kind === 'choice'
        ? `<select class="mb-find" data-bridge-setting="${escapeMarkup(setting.key)}">${(setting.choices ?? []).map(([choice, name]) => `<option value="${escapeMarkup(choice)}"${choice === value ? ' selected' : ''}>${escapeMarkup(name)}</option>`).join('')}</select>`
        : `<button type="button" class="mb-find" data-bridge-type="${escapeMarkup(setting.key)}" title="${escapeMarkup(`Type ${setting.name} on the dot keyboard`)}">${escapeMarkup(value || '–')}</button>`;
      return `<label class="mb-bfield"><span class="mb-head">${escapeMarkup(setting.name)}</span>${field}${setting.hint ? `<small class="mb-note">${escapeMarkup(setting.hint)}</small>` : ''}</label>`;
    }).join('');
    return `<div class="mb-picker mb-bridge-picker" role="dialog" aria-label="${escapeMarkup(`Set ${part?.name ?? cell.part}`)}"><div class="mb-pbar"><b>${escapeMarkup(part?.name ?? `${cell.part}: NOT IN THIS VERSION`)}</b>
      <button type="button" class="wbs-key" data-bridge-take title="Take this part out of the bridge">TAKE OUT</button>
      <button type="button" class="wbs-key" data-bridge-done>DONE</button></div>
      <div class="mb-plist"><div class="mb-pgroup"><div class="mb-head">WIDTH: ${cell.width} OF ${BRIDGE_COLUMNS} COLUMNS</div>
        <button type="button" class="wbs-key" data-bridge-width="-1" title="One column narrower">NARROWER</button>
        <button type="button" class="wbs-key" data-bridge-width="1" title="One column wider">WIDER</button>
        <div class="mb-head">BRIDGE HEIGHT: ${bridge.height} % OF THE MONITOR</div>
        <button type="button" class="wbs-key" data-bridge-height="${-HEIGHT_STEP}" title="A lower bridge (${BRIDGE_HEIGHT_LEAST} % at least). No module is lost">LOWER</button>
        <button type="button" class="wbs-key" data-bridge-height="${HEIGHT_STEP}" title="A higher bridge (${BRIDGE_HEIGHT_MOST} % at most)">HIGHER</button></div>
        <div class="mb-pgroup">${fields || '<p class="mb-note">THIS PART HAS NO SETTINGS</p>'}</div></div><p class="mb-status" role="status"></p></div>`;
  }

  /** Gives the monitor, its bridge and the cell of an element of the builder, or null. */
  private cellOf(element: Element | null): { monitorIndex: number; monitor: Monitor; bridge: Bridge; cell: BridgeCell } | null {
    const cellElement = element?.closest<HTMLElement>('[data-bridge-cell]');
    if (!cellElement) return null;
    const [monitorIndex, cellIndex] = cellElement.dataset.bridgeCell!.split(',').map(Number) as [number, number];
    const monitor = this.host.screens()[monitorIndex], cell = monitor?.bridge?.cells[cellIndex];
    return monitor?.bridge && cell ? { monitorIndex, monitor, bridge: monitor.bridge, cell } : null;
  }

  /** Closes the catalogue and the settings. Gives true when one was open. */
  close(): boolean {
    const was = !!(this.target || this.open);
    this.target = null;
    this.open = null;
    return was;
  }

  /** Handles a click in the builder. Gives true when the click was the bridge's. */
  click(clicked: HTMLElement): boolean {
    const screens = this.host.screens();
    const wasArmed = this.armed;
    if (!clicked.closest('[data-bridge-remove]')) this.armed = '';
    const add = clicked.closest<HTMLElement>('[data-bridge-add]');
    if (add) {
      const monitor = screens[+add.dataset.bridgeAdd!];
      if (monitor) { monitor.bridge = { height: BRIDGE_HEIGHT_USUAL, cells: [] }; refitRows(monitor); this.host.change(); }
      return true;
    }
    const remove = clicked.closest<HTMLElement>('[data-bridge-remove]');
    if (remove) {
      const monitorIndex = +remove.dataset.bridgeRemove!, monitor = screens[monitorIndex];
      if (wasArmed === `remove:${monitorIndex}` && monitor) { this.armed = ''; delete monitor.bridge; refitRows(monitor); this.close(); this.host.change(); }
      else { this.armed = `remove:${monitorIndex}`; this.host.render(); }
      return true;
    }
    const free = clicked.closest<HTMLElement>('[data-bridge-free]');
    if (free) {
      const [monitorIndex, column] = free.dataset.bridgeFree!.split(',').map(Number) as [number, number];
      this.open = null;
      this.target = { monitorIndex, column };
      this.host.render();
      return true;
    }
    const pick = clicked.closest<HTMLElement>('[data-bridge-pick]');
    if (pick && this.target) {
      const part = bridgePart(pick.dataset.bridgePick!), bridge = screens[this.target.monitorIndex]?.bridge;
      const placed = part && bridge ? placePart(bridge, part.identifier, this.target.column, part.usualWidth, part.smallestWidth) : null;
      this.target = null;
      if (placed) this.host.change(); else this.host.render();
      if (part && !placed) this.host.status(`NO ROOM FOR ${part.name} THERE: IT NEEDS ${part.smallestWidth} FREE COLUMN${part.smallestWidth === 1 ? '' : 'S'}`);
      return true;
    }
    if (clicked.closest('[data-bridge-done]') || clicked.classList.contains('mb-bridge-picker')) { this.close(); this.host.render(); return true; }
    if (this.open && this.settingsClick(clicked)) return true;
    const at = this.cellOf(clicked);
    if (at && clicked.closest('[data-bridge-x]')) { removePart(at.bridge, at.cell); this.close(); this.host.change(); return true; }
    if (at) { this.target = null; this.open = { monitorIndex: at.monitorIndex, cell: at.cell }; this.host.render(); return true; }
    return false;
  }

  /** The keys of the open settings: width, height, TAKE OUT. Gives true when the click was one of them. */
  private settingsClick(clicked: HTMLElement): boolean {
    const { monitorIndex, cell } = this.open!;
    const monitor = this.host.screens()[monitorIndex], bridge = monitor?.bridge;
    if (!monitor || !bridge) return false;
    const width = clicked.closest<HTMLElement>('[data-bridge-width]');
    if (width) {
      const wanted = cell.width + +width.dataset.bridgeWidth!;
      if (resizePart(bridge, cell, wanted, smallestOf(cell.part))) this.host.change();
      else this.say(wanted < smallestOf(cell.part) ? `${smallestOf(cell.part)} COLUMN${smallestOf(cell.part) === 1 ? '' : 'S'} AT LEAST` : 'NO FREE COLUMN BESIDE IT');
      return true;
    }
    const height = clicked.closest<HTMLElement>('[data-bridge-height]');
    if (height) {
      const wanted = bridgeHeight(bridge.height + +height.dataset.bridgeHeight!);
      if (wanted !== bridge.height) { bridge.height = wanted; refitRows(monitor); this.host.change(); }
      return true;
    }
    const typeKey = clicked.closest<HTMLElement>('[data-bridge-type]');
    if (typeKey) { this.typeSetting(cell, typeKey.dataset.bridgeType ?? ''); return true; }
    if (clicked.closest('[data-bridge-take]')) { removePart(bridge, cell); this.close(); this.host.change(); return true; }
    return false;
  }

  /** Writes the status line of the open settings. */
  private say(text: string): void {
    const line = this.host.root.querySelector('.mb-bridge-picker .mb-status');
    if (line) line.textContent = text;
  }

  /** A list of the open settings changed: its pick is kept in the cell. Gives true when the field was the bridge's. */
  settingChanged(field: HTMLElement): boolean {
    const list = field.closest<HTMLSelectElement>('[data-bridge-setting]');
    if (!list || !this.open) return false;
    this.keepSetting(this.open.cell, list.dataset.bridgeSetting ?? '', list.value);
    return true;
  }

  /** Opens the dot keyboard for a text or a number of the open settings. Why: every name of the console is typed there. */
  private typeSetting(cell: BridgeCell, key: string): void {
    const setting = bridgePart(cell.part)?.settings?.find((candidate) => candidate.key === key);
    if (!setting) return;
    openDotKeyboard({ title: setting.name, value: String(cell.settings?.[key] ?? ''), maximum: SETTING_LENGTH_MOST, anyCase: true, done: (typed) => this.keepSetting(cell, key, typed) });
  }

  /** Keeps one setting in the cell; an empty text takes it out, and a text that is no number leaves a number as it was. */
  private keepSetting(cell: BridgeCell, key: string, typed: string): void {
    const setting = bridgePart(cell.part)?.settings?.find((candidate) => candidate.key === key);
    if (!setting) return;
    const text = typed.trim().slice(0, SETTING_LENGTH_MOST);
    const settings = { ...(cell.settings ?? {}) };
    if (!text) delete settings[key];
    else if (setting.kind === 'number') { if (Number.isFinite(Number(text))) settings[key] = Number(text); }
    else settings[key] = text;
    if (Object.keys(settings).length) cell.settings = settings; else delete cell.settings;
    this.host.change();
  }

  /** A key on a part of the builder: Delete takes it out, the arrows move it. Gives true when the key was the bridge's. */
  keydown(keyEvent: KeyboardEvent): boolean {
    if (keyEvent.key === 'Escape' && this.close()) { this.host.render(); return true; }
    const target = keyEvent.target as HTMLElement;
    if (!target.matches?.('[data-bridge-cell]')) return false;
    const at = this.cellOf(target);
    if (!at) return false;
    if (keyEvent.key === 'Enter' || keyEvent.key === ' ') { keyEvent.preventDefault(); return this.click(target); }
    if (keyEvent.key === 'Delete' || keyEvent.key === 'Backspace') { removePart(at.bridge, at.cell); this.close(); this.host.change(); return true; }
    if (keyEvent.key !== 'ArrowLeft' && keyEvent.key !== 'ArrowRight') return false;
    keyEvent.preventDefault();
    const column = keyEvent.key === 'ArrowLeft' ? at.cell.column - 1 : at.cell.column + at.cell.width;
    const moved = column >= 0 && column < BRIDGE_COLUMNS && this.step(at.bridge, at.cell, keyEvent.key === 'ArrowLeft' ? -1 : 1);
    if (!moved) { this.host.status('NO ROOM ON THAT SIDE'); return true; }
    this.host.change();
    this.host.root.querySelector<HTMLElement>(`[data-bridge-cell="${at.monitorIndex},${at.bridge.cells.indexOf(at.cell)}"]`)?.focus();
    return true;
  }

  /** Moves a cell one column to a side: into the free column there, or in place of the neighbour that is there. */
  private step(bridge: Bridge, cell: BridgeCell, direction: -1 | 1): boolean {
    const beside = direction < 0 ? cell.column - 1 : cell.column + cell.width;
    const neighbour = bridge.cells.find((other) => other !== cell && beside >= other.column && beside < other.column + other.width);
    if (!neighbour) { cell.column += direction; return true; }
    // the two change sides and keep their widths
    const [left, right] = direction < 0 ? [neighbour, cell] : [cell, neighbour];
    const start = left.column;
    right.column = start;
    left.column = start + right.width;
    bridge.cells.sort((first, second) => first.column - second.column);
    return true;
  }

  /**
   * Drag and drop of a part by pointer (finger, pen or mouse), as the modules have it: the part follows the pointer and
   * goes where it is let go, on the bridge of any monitor. Without room it goes back.
   */
  wireDrag(): void {
    const root = this.host.root;
    root.addEventListener('pointerdown', (pointerEvent) => {
      const lifted = (pointerEvent.target as HTMLElement).closest<HTMLElement>('.mb-part');
      const from = this.cellOf(lifted);
      if (!lifted || !from || (pointerEvent.target as HTMLElement).closest('[data-bridge-x]') || pointerEvent.button > 0) return;
      const startLeft = pointerEvent.clientX, startTop = pointerEvent.clientY;
      let ghost: HTMLElement | null = null, over: HTMLElement | null = null;
      const move = (moveEvent: PointerEvent): void => {
        if (!ghost) {
          if (Math.hypot(moveEvent.clientX - startLeft, moveEvent.clientY - startTop) < 6) return;
          const box = lifted.getBoundingClientRect();
          ghost = lifted.cloneNode(true) as HTMLElement;
          ghost.classList.add('mb-ghost');
          Object.assign(ghost.style, { width: `${box.width}px`, height: `${box.height}px`, left: `${box.left}px`, top: `${box.top}px` });
          document.body.appendChild(ghost);
          lifted.classList.add('mb-lifted');
        }
        ghost.style.transform = `translate(${moveEvent.clientX - startLeft}px, ${moveEvent.clientY - startTop}px)`;
        ghost.hidden = true;
        const under = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
        ghost.hidden = false;
        const place = under?.closest<HTMLElement>('[data-bridge-free], [data-bridge-cell]') ?? null;
        if (place !== over) { over?.classList.remove('mb-over'); place?.classList.add('mb-over'); over = place; }
      };
      const up = (): void => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        const dropped = over;
        ghost?.remove(); over?.classList.remove('mb-over'); lifted.classList.remove('mb-lifted');
        if (!ghost || !dropped || dropped === lifted) return;
        // the click that the browser makes from the end of a drag must not open the settings; a later click is the user's
        const swallow = (clickEvent: Event): void => clickEvent.stopPropagation();
        root.addEventListener('click', swallow, true);
        setTimeout(() => { root.removeEventListener('click', swallow, true); this.drop(from, dropped); }, 0);
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }

  /** Puts the dragged cell where it was let go: a free column, or another part. */
  private drop(from: { bridge: Bridge; cell: BridgeCell }, dropped: HTMLElement): void {
    const screens = this.host.screens();
    let to: Bridge | undefined, column = -1;
    if (dropped.dataset.bridgeFree) {
      const [monitorIndex, freeColumn] = dropped.dataset.bridgeFree.split(',').map(Number) as [number, number];
      to = screens[monitorIndex]?.bridge; column = freeColumn;
    } else {
      const other = this.cellOf(dropped);
      to = other?.bridge; column = other?.cell.column ?? -1;
    }
    if (!to || column < 0) return;
    if (movePart(from.bridge, from.cell, to, column, smallestOf(from.cell.part), smallestOf)) { this.close(); this.host.change(); }
    else this.host.status('NO ROOM THERE: THE PART WENT BACK');
  }
}
