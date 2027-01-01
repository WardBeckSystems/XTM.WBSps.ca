/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LOGIC view (docs/LOGIC.md).
 *
 * Why: the user asked for it (user, 2026-12-10: "a logic section that allows the user to see the logic of the commands
 * and the api and manipulate it … a SCRATCH canvas just like the kids use in science class … logic modules for basic
 * things like flipping, looping … handle any IS-07 and IS-12 parameter … midi receptions and midi creation for any
 * parameter").
 *
 * The view is one bay of WBS (Ward-Beck Systems) modules (user, 2026-12-12: "this needs to be in modules"):
 * - M5200 COMPUTER (user, 2026-12-12: "these LOGIC programs should be called M5200 computer and they should be a
 *   listing of dot matrix and the scroll wheel from the monitor should shuffle the list … pages of 5 at a time to
 *   select"): five red dot-matrix lines, the open program green, a green ring for ARMED, a yellow ring for SIMULATE.
 *   The wheel of the M475A turns the pages. Its LED ring shows where the page is in the list.
 * - CONTROL: NEW, NAME, GENERATE, DELETE; MODE OFF / SIMULATE / ARMED; PANIC; MIDI (Musical Instrument Digital Interface) LEARN and OUT.
 * - BLOCKS: the Blockly canvas (Scratch look, its palette on the left), as wide as the bay permits.
 * - LOG: what fired, what was written, and what would have been written.
 *
 *   NEW         An empty program.
 *   GENERATE    The example programs, made from the tallies that the TAP holds now (examples.ts).
 *   MIDI OUT    A program that sends a MIDI note for each tally of the picked group.
 *   MIDI LEARN  The next MIDI message from any input comes onto the canvas as a `when MIDI` block.
 *
 * The programs run in the TAP (apps/logic). This view edits them and shows what they do (engine.ts).
 * Lazy: Blockly is built the first time LOGIC shows. The inventory and the log of the engine are read only while it
 * shows. The view itself is never scraped as tallies ([data-is07-skip]).
 *
 * Used by: src/app.ts (a dynamic import when LOGIC first opens).
 */

import * as Blockly from 'blockly/core';
import { bay, module, selector } from '../wbs-module';
import { onShown } from '../visible-loop';
import { defineBlocks, logicTheme, registerGenerated, toolbox } from './blocks';
import { inventory, onInventory, readIs12, readIs12Device, readPanel, readParameters, readRegistry, readTallies, tallyGroups } from './inventory';
import { addProgram, deleteProgram, edited, learnMidi, log, onEngine, onFire, panic, programs, readEngine, renameProgram, setMode, tap, type Mode, type Program } from './engine';
import { examples, learnedBlock, midiForGroup } from './examples';
import { dotNameSvg, fitDots } from '../../views/xtm/lib/dot-name';
import { wheelArt } from '../../../SUB MODULE - Monitor.WBSps.ca/web';
import { knobDrag, wheelNotches } from '../knob-drag';
import { takeBlocks } from './to-canvas';
import { FieldPanel } from './field-panel';
import { ask, askText } from '../../app/ask';
import { escapeMarkup } from '../../core/escape-markup';

/** The number of log lines that show. */
const LOG_ROWS = 60;
/** The M5200 COMPUTER: five programs on each page, eight letters on each screen (the eight of a user label). */
const PAGE = 5, COLUMNS = 8;
/** The wheel: one page for each detent, ten detents in a turn (36°), one mouse-wheel notch = one detent. */
const DETENT = 36;
/** The number of LEDs in the ring of the wheel. */
const LEDS = 25;
/** Gives the text of a dot-matrix screen: one line, upper case. */
const dotMatrixText = (line: string) => line.replace(/\s+/g, ' ').trim().toUpperCase();
/** Gives a program screen: a red and a green dot-matrix copy (the CSS (Cascading Style Sheets) shows one of them), and the text for screen readers. */
const screen = (text: string) => `<span class="dm-name" style="--dm-cols:${COLUMNS}"><span class="dm-sr">${escapeMarkup(text)}</span>${
  dotNameSvg(fitDots(dotMatrixText(text), COLUMNS), COLUMNS, 'red').replace('<svg ', '<svg class="dm-r" ')}${dotNameSvg(fitDots(dotMatrixText(text), COLUMNS), COLUMNS, 'green').replace('<svg ', '<svg class="dm-g" ')}</span>`;

/** The LOGIC view. Why: src/app.ts makes one when LOGIC first opens. */
export class LogicView {
  private workspace: Blockly.WorkspaceSvg | null = null;
  private current: Program | null = null;
  private loading = false;
  private poll = 0;
  private shape = -1;
  private palette = { group: null as string | null, is12: null as string | null, api: null as string | null };
  private learnedRev = 0;
  private programsHtml = '';
  /** The page of five on the M5200, and the angle of its wheel (degrees, endless). */
  private page = 0;
  private spin = 0;

  constructor(private host: HTMLElement) {}

  /** Draws the bay and starts the listeners. Blockly waits until the view shows. */
  build(): this {
    this.host.setAttribute('data-is07-skip', '');
    // In modules (user, 2026-12-12: "this needs to be in modules"): PROGRAMS (one strip line each, its key latched while
    // it is open; a green ring for ARMED, a yellow ring for SIMULATE), CONTROL, the BLOCKS canvas and the LOG, side by
    // side in a bay.
    const controlModule = module({ model: 'M5205', does: 'LOGIC CONTROL', className: 'lg-ctl', attributes: { 'aria-label': 'LOGIC programs' }, groups: [
      { title: 'PROGRAM', columns: 2, keys: [
        { label: 'NEW', title: 'A new, empty program', attributes: { 'data-lg': 'new' } },
        { label: 'NAME', title: 'Name this program', attributes: { 'data-lg': 'rename' } },
        { label: 'GENERATE', title: 'Make the example programs from the tallies the TAP holds now: MIC LIVE, a flow LOST, BLINK, COUNT IN, MIDI TALK, MIDI for a group', attributes: { 'data-lg': 'generate' } },
        { label: 'DELETE', title: 'Delete this program (asks first)', attributes: { 'data-lg': 'delete' } },
      ] },
      { title: 'MODE', columns: 1, keys: [
        { label: 'OFF', title: 'OFF: the program does nothing', className: 'lg-mode', attributes: { 'data-mode': 'off' } },
        { label: 'SIMULATE', title: 'SIMULATE: it runs on the live values but writes nothing; each write is logged as “would …” and its block glows', className: 'lg-mode', attributes: { 'data-mode': 'simulate' } },
        { label: 'ARMED', title: 'ARMED: its writes are real (IS-07 tallies out, POSTs to the TAP, IS-12 sets, MIDI out)', className: 'lg-mode', attributes: { 'data-mode': 'armed' } },
      ] },
      { title: 'ALL', columns: 1, keys: [{ label: 'PANIC', title: 'PANIC: every program OFF', className: 'lg-panic', attributes: { 'data-lg': 'panic' } }] },
      { title: 'MIDI', columns: 1, keys: [{ label: 'LEARN', title: 'MIDI LEARN: move a control on a MIDI surface (any input of the TAP\'s computer) and its block lands on the canvas', attributes: { 'data-lg': 'learn' } }] },
    ] }).replace(/<\/section>\s*$/, `<label class="lg-pick" title="A program that sends a MIDI note for every tally of this group (note n = the group's n-th tally)">OUT <select data-lg="group" aria-label="Tally group for MIDI out"></select></label></section>`);
    this.host.innerHTML = bay([
      module({ model: 'M5200', does: 'COMPUTER', className: 'lg-progmod', body: `<div class="wbs-mod-grp"><div class="wbs-sels wbs-sels-dm lg-progs" role="tablist" aria-label="Programs"></div></div>
        <div class="lg-wheel" role="slider" tabindex="0" aria-label="Programs: a page of five a detent" aria-valuemin="1" aria-valuemax="1" aria-valuenow="1">${wheelArt('lgWheel')}</div>` }),
      controlModule,
      // Ten modules in the rack: BLOCKS takes the space that the M5200, CONTROL and LOG (2) leave.
      module({ model: 'M5205', does: 'LOGIC BLOCKS', className: 'lg-blocks', attributes: { 'data-rack-units': '6', style: '--rack-units:6' }, body: '<div class="lg-canvas" aria-label="Block canvas"></div>' }),
      module({ model: 'M5205', does: 'LOGIC LOG', className: 'lg-side', attributes: { 'data-rack-units': '2', style: '--rack-units:2' }, body: '<div class="lg-status" role="status" aria-live="polite"></div><ol class="lg-log" aria-label="What fired and what was written"></ol>' }),
    ]).replace('<div class="wbs-bay"', '<div class="wbs-bay lg-bay"');
    this.host.querySelector('.lg-bay')!.addEventListener('click', (clickEvent) => this.onBar(clickEvent));
    this.host.querySelector<HTMLSelectElement>('[data-lg="group"]')!.addEventListener('change', (changeEvent) => {
      const group = (changeEvent.target as HTMLSelectElement).value;
      if (!group) return;
      this.add(midiForGroup(group));
      (changeEvent.target as HTMLSelectElement).value = '';
    });
    this.wheel(this.host.querySelector<HTMLElement>('.lg-wheel')!);
    onShown(this.host, (shown) => (shown ? this.show() : this.hide()));
    onEngine(() => {
      if (!this.workspace) return;
      // The open program is gone (the blank program that this page made, after the programs of the TAP came). Open the
      // first program in its place.
      if (this.current && !programs.includes(this.current) && programs.length) { this.open(programs[0]); return; }
      this.paintLog(); this.takeLearned();
    });
    onFire((programId, blockId) => this.glow(programId, blockId));
    onInventory(() => this.paintStatus());
    return this;
  }

  /** Starts the polls and makes Blockly the first time. Why: LOGIC came on screen. */
  private show(): void {
    if (!this.workspace) this.inject();
    let saveCount = 0;
    const read = () => { void readEngine(); if (saveCount++ % 2 === 0) { void readTallies(); void readPanel(); } this.takeWaiting(); if (saveCount % 10 === 1) { void readIs12(); void readRegistry(); } };
    read();
    this.poll = window.setInterval(read, 500);
    requestAnimationFrame(() => this.workspace && Blockly.svgResize(this.workspace));
  }
  /** Stops the polls. Why: LOGIC went off screen. */
  private hide(): void { clearInterval(this.poll); this.poll = 0; }

  /** Makes the Blockly workspace and opens the first program. */
  private inject(): void {
    defineBlocks();
    const host = this.host.querySelector<HTMLElement>('.lg-canvas')!;
    this.workspace = Blockly.inject(host, {
      toolbox: toolbox(), renderer: 'zelos', theme: logicTheme(this.host),
      // Blockly's art from this site, not from static.blockly.com: a page from a Tap calls only its own origin (#47).
      media: `${import.meta.env.BASE_URL}blockly-media/`,
      trashcan: true, sounds: false, move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: true, wheel: false, startScale: 0.75, maxScale: 2, minScale: 0.3, scaleSpeed: 1.15 },
      grid: { spacing: 24, length: 2, colour: '#5a606a', snap: true },
    });
    this.workspace.addChangeListener((workspaceEvent) => {
      if (this.loading || !this.current || workspaceEvent.isUiEvent) return;
      this.current.ws = Blockly.serialization.workspaces.save(this.workspace!);
      edited(this.current);
    });
    new ResizeObserver(() => this.workspace && Blockly.svgResize(this.workspace)).observe(host);
    if (!programs.length) this.add({ id: `p${Date.now().toString(36)}`, name: 'PROGRAM 1', mode: 'off', ws: null });
    this.open(programs[0]);
  }

  /** Registers the generated categories again when the shape of the inventory changed (a group, a device, a MIDI port). */
  private regenerate(): void {
    if (!this.workspace || this.shape === inventory.shape) return;
    this.shape = inventory.shape;
    registerGenerated(this.workspace, this.palette, (href) => this.openIs12(href), (path) => { void readParameters(path).then(() => this.workspace?.getToolbox()?.refreshSelection()); });
    // A control of the touch panel that got a new name shows it in its blocks.
    for (const block of this.workspace.getAllBlocks(false)) for (const field of block.getFields()) if (field instanceof FieldPanel) field.refresh();
    const groupSelect = this.host.querySelector<HTMLSelectElement>('[data-lg="group"]')!;
    groupSelect.innerHTML = `<option value="">group…</option>${tallyGroups().map(([group, paths]) => `<option value="${escapeMarkup(group)}">${escapeMarkup(group.toUpperCase())} (${Math.min(128, paths.length)})</option>`).join('')}`;
  }

  /**
   * Asks for an IS-12 device one time each second until its objects come, for at most 15 s. The controller of the TAP
   * connects, reads the device, then keeps it open while LOGIC asks. The palette draws again when the objects come.
   */
  private openIs12(href: string, tries = 15): void {
    void readIs12Device(href).then((objects) => {
      if (this.palette.is12 !== href) return;
      if (objects.length) { this.workspace?.getToolbox()?.refreshSelection(); return; }
      if (tries > 1) setTimeout(() => this.openIs12(href, tries - 1), 1000);
    });
  }

  /** Opens a program on the canvas. */
  private open(program: Program): void {
    if (!this.workspace) return;
    this.current = program;
    const at = programs.indexOf(program);
    if (at >= 0) this.page = Math.floor(at / PAGE);
    this.loading = true;
    // Draw a program of hundreds of blocks (MIDI for a group: 128 hats) in one step. Measure each label one time, not
    // one time for each block (the text-width cache of Blockly). Size the canvas one time at the end (#69, a trace
    // 2026-12-11: one task of 8.7 s, 2 575 forced layouts).
    Blockly.utils.dom.startTextWidthCache();
    this.workspace.setResizesEnabled(false);
    try {
      this.workspace.clear();
      if (program.ws) Blockly.serialization.workspaces.load(program.ws, this.workspace);
      // Draw now, while the widths are in the cache (if not, Blockly draws on the next frame).
      Blockly.renderManagement.triggerQueuedRenders(this.workspace);
    } catch (error) { console.warn('LOGIC: program not loaded', error); } finally {
      this.workspace.setResizesEnabled(true);
      Blockly.utils.dom.stopTextWidthCache();
    }
    this.loading = false;
    this.paintBar();
    this.paintLog();
  }

  /** Adds a program and opens it. */
  private add(program: Program): void {
    addProgram(program);
    if (this.workspace) this.open(program);
    else this.paintBar();
  }

  /** Handles a click on the keys of the bay. */
  private onBar(clickEvent: Event): void {
    const button = (clickEvent.target as HTMLElement).closest<HTMLElement>('button');
    if (button?.closest('.lg-canvas')) return;
    if (!button) return;
    if (button.dataset.prog) { const program = programs.find((candidate) => candidate.id === button.dataset.prog); if (program) this.open(program); return; }
    if (button.dataset.mode && this.current) { void setMode(this.current, button.dataset.mode as Mode).then(() => this.paintBar()); return; }
    switch (button.dataset.lg) {
      case 'new': this.add({ id: `p${Date.now().toString(36)}`, name: `PROGRAM ${programs.length + 1}`, mode: 'off', ws: null }); break;
      case 'generate': { const made = examples(); for (const program of made) addProgram(program); this.open(made[0]); break; }
      case 'panic': void panic().then(() => this.paintBar()); break;
      case 'rename': { const program = this.current; if (program) void askText('Name this program (8 letters show on its key)', program.name).then((name) => { if (name?.trim()) { renameProgram(program, name.trim().toUpperCase()); this.paintBar(); } }); break; }
      case 'delete': {
        const program = this.current;
        if (program) void ask(`Delete the program “${program.name}”? This cannot be undone.`, 'DELETE').then(async (yes) => {
          if (!yes) return;
          await deleteProgram(program);
          if (!programs.length) this.add({ id: `p${Date.now().toString(36)}`, name: 'PROGRAM 1', mode: 'off', ws: null });
          else this.open(programs[0]);
        });
        break;
      }
      case 'learn':
        this.learnedRev = tap.learned?.rev ?? 0;
        void learnMidi();
        break;
    }
  }

  /** Draws the program lines of the M5200, the wheel and the MODE keys. */
  private paintBar(): void {
    const box = this.host.querySelector('.lg-progs')!;
    // Five lines on each page. Fill the last page with dark screens, so the module never changes height.
    const pages = Math.max(1, Math.ceil(programs.length / PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    const lines = programs.slice(this.page * PAGE, this.page * PAGE + PAGE).map((program) => {
      const on = program === this.current;
      return `<button type="button" class="wbs-sel lg-prog${on ? ' active' : ''}${program.mode === 'armed' ? ' live' : program.mode === 'simulate' ? ' lg-sim' : ''}" title="${escapeMarkup(`${program.name} · ${program.mode.toUpperCase()}`)}" aria-pressed="${on}" data-prog="${escapeMarkup(program.id)}" role="tab" aria-selected="${on}">${screen(program.name)}</button>`;
    });
    while (lines.length < PAGE) lines.push(`<button type="button" class="wbs-sel lg-prog lg-empty" disabled aria-hidden="true">${screen('')}</button>`);
    const html = lines.join('');
    if (this.programsHtml !== html) box.innerHTML = this.programsHtml = html;
    this.paintWheel(pages);
    this.host.querySelectorAll<HTMLElement>('.lg-mode').forEach((modeKey) => {
      const on = modeKey.dataset.mode === (this.current?.mode ?? 'off');
      modeKey.classList.toggle('active', on); modeKey.setAttribute('aria-pressed', String(on));
    });
    this.paintStatus();
  }

  /** Puts the blocks that the TOUCH PANEL BUILDER sent (its TO LOGIC key) on the open program, in view. */
  private takeWaiting(): void {
    if (!this.workspace || !this.current) return;
    for (const blockJson of takeBlocks()) {
      const block = Blockly.serialization.blocks.append(blockJson as any, this.workspace) as Blockly.BlockSvg;
      const metrics = this.workspace.getMetrics();
      // Below the blocks that are there, so that it lies on none of them.
      const low = this.workspace.getTopBlocks(false).filter((other) => other !== block).map((other) => other.getBoundingRectangle().bottom);
      block.moveTo(new Blockly.utils.Coordinate(metrics.viewLeft / this.workspace.scale + 40, low.length ? Math.max(...low) + 24 : metrics.viewTop / this.workspace.scale + 40));
      block.select();
      this.workspace.centerOnBlock(block.id);
    }
  }

  /** MIDI LEARN: when the TAP heard the next message, puts its block on the canvas. */
  private takeLearned(): void {
    const learnKey = this.host.querySelector<HTMLElement>('[data-lg="learn"]');
    if (learnKey) { learnKey.setAttribute('aria-pressed', String(tap.learning)); learnKey.textContent = tap.learning ? 'MOVE…' : 'LEARN'; }
    const learned = tap.learned;
    if (!learned || !this.workspace || learned.rev === this.learnedRev) return;
    this.learnedRev = learned.rev;
    const block = Blockly.serialization.blocks.append(learnedBlock(learned.port, learned.kind, learned.num, learned.ch) as any, this.workspace) as Blockly.BlockSvg;
    const metrics = this.workspace.getMetrics();
    block.moveBy(metrics.viewLeft / this.workspace.scale + 40, metrics.viewTop / this.workspace.scale + 40);
    block.select();
  }

  /** Draws the rotor of the wheel where the hand left it, and lights its LED ring up to the page that shows (all lit: the last page). */
  private paintWheel(pages = Math.max(1, Math.ceil(programs.length / PAGE))): void {
    const wheelElement = this.host.querySelector<HTMLElement>('.lg-wheel');
    if (!wheelElement) return;
    wheelElement.querySelector('.wr-hp-rotor')?.setAttribute('transform', `rotate(${(this.spin % 360).toFixed(1)})`);
    const lit = pages < 2 ? LEDS - 1 : Math.round((this.page / (pages - 1)) * (LEDS - 1));
    wheelElement.querySelectorAll('.wr-hp-leds circle').forEach((light, lightIndex) => light.classList.toggle('lit', lightIndex <= lit));
    wheelElement.setAttribute('aria-valuemax', String(pages));
    wheelElement.setAttribute('aria-valuenow', String(this.page + 1));
    wheelElement.setAttribute('aria-valuetext', `page ${this.page + 1} of ${pages}: programs ${this.page * PAGE + 1} to ${Math.min(programs.length, this.page * PAGE + PAGE)} of ${programs.length}`);
  }

  /** Goes one page on (+1) or back (-1). The wheel stops at the ends of the list. */
  private turn(direction: number): void {
    const pages = Math.max(1, Math.ceil(programs.length / PAGE));
    const to = Math.min(Math.max(0, this.page + direction), pages - 1);
    if (to === this.page) return;
    this.page = to;
    this.paintBar();
  }

  /** Wires the wheel of the M475A on the M5200: a drag up / down (one page for each detent, the drag law), a mouse-wheel notch, or the arrow keys. */
  private wheel(wheelElement: HTMLElement): void {
    // a notch of the wheel or the pad, as every knob (knob-drag.ts wheelNotches: the Mac's natural scrolling undone)
    wheelElement.addEventListener('wheel', (wheelEvent) => {
      wheelEvent.preventDefault();
      const direction = -wheelNotches(wheelEvent);
      if (!direction) return;
      this.spin += direction * DETENT; this.turn(direction);
      this.paintWheel();
    }, { passive: false });
    // The drag law (src/modules/knob-drag.ts): a detent for each 24 pixels up (clockwise: the next page) or down.
    wheelElement.addEventListener('pointerdown', (pointerEvent) => {
      if (pointerEvent.button > 0) return;
      wheelElement.classList.add('is-turning');
      knobDrag(pointerEvent, wheelElement, {
        steps: Infinity, from: 0,
        to: (_position, direction) => { this.spin += direction * DETENT; this.turn(direction); this.paintWheel(); },
        end: () => wheelElement.classList.remove('is-turning'),
      });
    });
    wheelElement.addEventListener('keydown', (keyEvent) => {
      const direction = ({ ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1, Home: -1e6, End: 1e6 } as Record<string, number>)[keyEvent.key];
      if (!direction) return;
      keyEvent.preventDefault();
      this.spin += Math.sign(direction) * DETENT;
      this.turn(direction);
      this.paintWheel();
    });
  }

  /** Writes the status line and registers the palette again when necessary. */
  private paintStatus(): void {
    this.regenerate();
    const status = this.host.querySelector('.lg-status');
    if (!status) return;
    const on = programs.filter((program) => program.mode !== 'off').length;
    status.textContent = !inventory.online
      ? 'NO TAP: programs run in the Ward-Beck Audio Tap (port 8467). The canvas still edits them.'
      : !tap.online
        ? 'This TAP has no LOGIC engine yet: update the Ward-Beck Audio Tap.'
        : `${inventory.tallies.size} TALLIES · ${inventory.wild.length} IS-07 IN · ${inventory.is12Endpoints.length} IS-12 · ${tap.midiIn.length}/${tap.midiOut.length} MIDI IN/OUT · ${on} RUNNING IN THE TAP`;
  }

  /** Draws the log. */
  private paintLog(): void {
    const logList = this.host.querySelector('.lg-log');
    if (!logList) return;
    logList.innerHTML = log.slice(0, LOG_ROWS).map((line) => `<li class="lg-${line.kind}"><b>${new Date(line.t * 1000).toLocaleTimeString()}</b> <span>${escapeMarkup(line.program)}</span> ${escapeMarkup(line.text)}</li>`).join('');
    this.paintBar();
  }

  /** The timers of the blocks that glow. */
  private glowing = new Map<string, number>();
  /** Makes a block glow for 350 milliseconds when it fires. Why: the user sees what the program does. */
  private glow(programId: string, blockId: string): void {
    if (!this.workspace || this.current?.id !== programId || !this.poll) return;
    const block = this.workspace.getBlockById(blockId) as Blockly.BlockSvg | null;
    if (!block) return;
    block.addSelect?.();
    clearTimeout(this.glowing.get(blockId));
    this.glowing.set(blockId, window.setTimeout(() => { block.removeSelect?.(); this.glowing.delete(blockId); }, 350));
  }
}
