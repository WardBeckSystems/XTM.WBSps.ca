/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LOGIC (docs/LOGIC.md; user, 2026-12-10: "a logic section that allows the user to see the logic of the commands and
 * the api and manipulate it … a SCRATCH canvas just like the kids use in science class … logic modules for basic
 * things like flipping, looping … handle any IS-07 and IS-12 parameter … midi receptions and midi creation for any
 * parameter").
 *
 * One view: a bar of programs (each a key with its name; its mode OFF / SIMULATE / ARMED; PANIC), the block canvas
 * (Blockly, Scratch look) with the palette on its left, and the log on the right: what fired, what was written, what
 * would have been.
 *
 *   NEW         an empty program
 *   GENERATE    the example programs, made from the tallies the TAP holds now (examples.ts)
 *   MIDI OUT    a program sending a MIDI note for every tally of the group picked
 *   MIDI LEARN  the next MIDI message from any input lands on the canvas as a `when MIDI` block
 *
 * The programs run in the TAP (apps/logic): this view edits them and shows what they do (engine.ts).
 * Lazy: Blockly is built the first time LOGIC shows; the inventory and the engine's log are read only while it shows.
 * Never scraped as tallies itself ([data-is07-skip]).
 */

import * as Blockly from 'blockly/core';
import { onShown } from '../visible-loop';
import { defineBlocks, logicTheme, registerGenerated, toolbox } from './blocks';
import { inventory, onInventory, readIs12, readIs12Device, readParams, readRegistry, readTallies, tallyGroups } from './inventory';
import { addProgram, deleteProgram, edited, learnMidi, log, onEngine, onFire, panic, programs, readEngine, renameProgram, setMode, tap, type Mode, type Program } from './engine';
import { examples, learnedBlock, midiForGroup } from './examples';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const LOG_ROWS = 60;

export class LogicView {
  private ws: Blockly.WorkspaceSvg | null = null;
  private current: Program | null = null;
  private loading = false;
  private poll = 0;
  private shape = -1;
  private palette = { group: null as string | null, is12: null as string | null, api: null as string | null };
  private learnedRev = 0;

  constructor(private el: HTMLElement) {}

  build(): this {
    this.el.setAttribute('data-is07-skip', '');
    this.el.innerHTML = `<div class="lg-bay">
      <div class="lg-bar" role="toolbar" aria-label="LOGIC programs">
        <div class="lg-progs" role="tablist" aria-label="Programs"></div>
        <button type="button" class="lg-key" data-lg="new" title="A new, empty program">NEW</button>
        <button type="button" class="lg-key" data-lg="generate" title="Make the example programs from the tallies the TAP holds now: ON AIR, a flow LOST, BLINK, COUNT IN, MIDI TALK, MIDI for a group">GENERATE</button>
        <label class="lg-pick" title="A program that sends a MIDI note for every tally of this group (note n = the group's n-th tally)">MIDI OUT <select data-lg="group" aria-label="Tally group for MIDI out"></select></label>
        <button type="button" class="lg-key" data-lg="learn" aria-pressed="false" title="MIDI LEARN: move a control on a MIDI surface (any input of the TAP's computer) and its block lands on the canvas">MIDI LEARN</button>
        <span class="lg-gap"></span>
        <span class="lg-modes" role="radiogroup" aria-label="This program's mode">
          <button type="button" class="lg-key lg-mode" data-mode="off" role="radio" aria-checked="true" title="OFF: the program does nothing">OFF</button>
          <button type="button" class="lg-key lg-mode" data-mode="simulate" role="radio" aria-checked="false" title="SIMULATE: it runs on the live values but writes nothing; each write is logged as “would …” and its block glows">SIMULATE</button>
          <button type="button" class="lg-key lg-mode lg-armed" data-mode="armed" role="radio" aria-checked="false" title="ARMED: its writes are real (IS-07 tallies out, POSTs to the TAP, IS-12 sets, MIDI out)">ARMED</button>
        </span>
        <button type="button" class="lg-key lg-panic" data-lg="panic" title="PANIC: every program OFF">PANIC</button>
        <button type="button" class="lg-key" data-lg="rename" title="Name this program">NAME</button>
        <button type="button" class="lg-key" data-lg="delete" title="Delete this program (asks first)">DELETE</button>
      </div>
      <div class="lg-main">
        <div class="lg-canvas" aria-label="Block canvas"></div>
        <aside class="lg-side">
          <div class="lg-status" role="status" aria-live="polite"></div>
          <ol class="lg-log" aria-label="What fired and what was written"></ol>
        </aside>
      </div>
    </div>`;
    this.el.querySelector('.lg-bar')!.addEventListener('click', (e) => this.onBar(e));
    this.el.querySelector<HTMLSelectElement>('[data-lg="group"]')!.addEventListener('change', (e) => {
      const g = (e.target as HTMLSelectElement).value;
      if (!g) return;
      this.add(midiForGroup(g));
      (e.target as HTMLSelectElement).value = '';
    });
    onShown(this.el, (shown) => (shown ? this.show() : this.hide()));
    onEngine(() => { if (this.ws) { this.paintLog(); this.takeLearned(); } });
    onFire((pid, bid) => this.glow(pid, bid));
    onInventory(() => this.paintStatus());
    return this;
  }

  private show(): void {
    if (!this.ws) this.inject();
    let n = 0;
    const read = () => { void readEngine(); if (n++ % 2 === 0) void readTallies(); if (n % 10 === 1) { void readIs12(); void readRegistry(); } };
    read();
    this.poll = window.setInterval(read, 500);
    requestAnimationFrame(() => this.ws && Blockly.svgResize(this.ws));
  }
  private hide(): void { clearInterval(this.poll); this.poll = 0; }

  private inject(): void {
    defineBlocks();
    const host = this.el.querySelector<HTMLElement>('.lg-canvas')!;
    this.ws = Blockly.inject(host, {
      toolbox: toolbox(), renderer: 'zelos', theme: logicTheme(this.el),
      trashcan: true, sounds: false, move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: true, wheel: false, startScale: 0.75, maxScale: 2, minScale: 0.3, scaleSpeed: 1.15 },
      grid: { spacing: 24, length: 2, colour: '#5a606a', snap: true },
    });
    this.ws.addChangeListener((e) => {
      if (this.loading || !this.current || e.isUiEvent) return;
      this.current.ws = Blockly.serialization.workspaces.save(this.ws!);
      edited(this.current);
    });
    new ResizeObserver(() => this.ws && Blockly.svgResize(this.ws)).observe(host);
    if (!programs.length) this.add({ id: `p${Date.now().toString(36)}`, name: 'PROGRAM 1', mode: 'off', ws: null });
    this.open(programs[0]);
  }

  /** The generated categories, again when the inventory's shape moved (a group, a device, a MIDI port). */
  private regenerate(): void {
    if (!this.ws || this.shape === inventory.shape) return;
    this.shape = inventory.shape;
    registerGenerated(this.ws, this.palette, (href) => this.openIs12(href), (path) => { void readParams(path).then(() => this.ws?.getToolbox()?.refreshSelection()); });
    const sel = this.el.querySelector<HTMLSelectElement>('[data-lg="group"]')!;
    sel.innerHTML = `<option value="">group…</option>${tallyGroups().map(([g, p]) => `<option value="${esc(g)}">${esc(g.toUpperCase())} (${Math.min(128, p.length)})</option>`).join('')}`;
  }

  /** An IS-12 device: asked for once a second (the TAP's controller connects, walks it, then keeps it open while asked)
   *  until its objects come, at most 15 s; the palette redrawn when they do. */
  private openIs12(href: string, tries = 15): void {
    void readIs12Device(href).then((objs) => {
      if (this.palette.is12 !== href) return;
      if (objs.length) { this.ws?.getToolbox()?.refreshSelection(); return; }
      if (tries > 1) setTimeout(() => this.openIs12(href, tries - 1), 1000);
    });
  }

  private open(p: Program): void {
    if (!this.ws) return;
    this.current = p;
    this.loading = true;
    // a program of hundreds of blocks (MIDI for a group: 128 hats) is drawn in one go: each label measured once, not
    // once per block (Blockly's text-width cache), and the canvas sized once at the end (#69, a trace 2026-12-11: one
    // 8.7 s task, 2 575 forced layouts)
    Blockly.utils.dom.startTextWidthCache();
    this.ws.setResizesEnabled(false);
    try {
      this.ws.clear();
      if (p.ws) Blockly.serialization.workspaces.load(p.ws, this.ws);
      // drawn now, while the widths are cached (Blockly draws on the next frame otherwise)
      Blockly.renderManagement.triggerQueuedRenders(this.ws);
    } catch (e) { console.warn('LOGIC: program not loaded', e); } finally {
      this.ws.setResizesEnabled(true);
      Blockly.utils.dom.stopTextWidthCache();
    }
    this.loading = false;
    this.paintBar();
    this.paintLog();
  }

  private add(p: Program): void {
    addProgram(p);
    if (this.ws) this.open(p);
    else this.paintBar();
  }

  private onBar(e: Event): void {
    const k = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!k) return;
    if (k.dataset.prog) { const p = programs.find((x) => x.id === k.dataset.prog); if (p) this.open(p); return; }
    if (k.dataset.mode && this.current) { void setMode(this.current, k.dataset.mode as Mode).then(() => this.paintBar()); return; }
    switch (k.dataset.lg) {
      case 'new': this.add({ id: `p${Date.now().toString(36)}`, name: `PROGRAM ${programs.length + 1}`, mode: 'off', ws: null }); break;
      case 'generate': { const made = examples(); for (const p of made) addProgram(p); this.open(made[0]); break; }
      case 'panic': void panic().then(() => this.paintBar()); break;
      case 'rename': if (this.current) { const n = prompt('Name this program (8 letters show on its key)', this.current.name); if (n?.trim()) { renameProgram(this.current, n.trim().toUpperCase()); this.paintBar(); } } break;
      case 'delete':
        if (this.current && confirm(`Delete the program “${this.current.name}”? This cannot be undone.`)) {
          void deleteProgram(this.current).then(() => {
            if (!programs.length) this.add({ id: `p${Date.now().toString(36)}`, name: 'PROGRAM 1', mode: 'off', ws: null });
            else this.open(programs[0]);
          });
        }
        break;
      case 'learn':
        this.learnedRev = tap.learned?.rev ?? 0;
        void learnMidi();
        break;
    }
  }

  private paintBar(): void {
    const box = this.el.querySelector('.lg-progs')!;
    box.innerHTML = programs.map((p) => `<button type="button" class="lg-key lg-prog lg-${p.mode}" role="tab" data-prog="${p.id}" aria-selected="${p === this.current}" title="${esc(p.name)} · ${p.mode.toUpperCase()}"><i class="lg-lamp"></i>${esc(p.name.slice(0, 12))}</button>`).join('');
    this.el.querySelectorAll<HTMLElement>('.lg-mode').forEach((m) => m.setAttribute('aria-checked', String(m.dataset.mode === (this.current?.mode ?? 'off'))));
    this.paintStatus();
  }

  /** MIDI LEARN: the TAP heard the next message; its block lands on the canvas. */
  private takeLearned(): void {
    const k = this.el.querySelector<HTMLElement>('[data-lg="learn"]');
    if (k) { k.setAttribute('aria-pressed', String(tap.learning)); k.textContent = tap.learning ? 'MOVE A CONTROL…' : 'MIDI LEARN'; }
    const l = tap.learned;
    if (!l || !this.ws || l.rev === this.learnedRev) return;
    this.learnedRev = l.rev;
    const b = Blockly.serialization.blocks.append(learnedBlock(l.port, l.kind, l.num, l.ch) as any, this.ws) as Blockly.BlockSvg;
    const m = this.ws.getMetrics();
    b.moveBy(m.viewLeft / this.ws.scale + 40, m.viewTop / this.ws.scale + 40);
    b.select();
  }

  private paintStatus(): void {
    this.regenerate();
    const s = this.el.querySelector('.lg-status');
    if (!s) return;
    const on = programs.filter((p) => p.mode !== 'off').length;
    s.textContent = !inventory.online
      ? 'NO TAP: programs run in the Ward-Beck Audio Tap (port 8467). The canvas still edits them.'
      : !tap.online
        ? 'This TAP has no LOGIC engine yet: update the Ward-Beck Audio Tap.'
        : `${inventory.tallies.size} TALLIES · ${inventory.wild.length} IS-07 IN · ${inventory.is12Endpoints.length} IS-12 · ${tap.midiIn.length}/${tap.midiOut.length} MIDI IN/OUT · ${on} RUNNING IN THE TAP`;
  }

  private paintLog(): void {
    const ol = this.el.querySelector('.lg-log');
    if (!ol) return;
    ol.innerHTML = log.slice(0, LOG_ROWS).map((l) => `<li class="lg-${l.kind}"><b>${new Date(l.t * 1000).toLocaleTimeString()}</b> <span>${esc(l.program)}</span> ${esc(l.text)}</li>`).join('');
    this.paintBar();
  }

  private glowing = new Map<string, number>();
  private glow(pid: string, bid: string): void {
    if (!this.ws || this.current?.id !== pid || !this.poll) return;
    const b = this.ws.getBlockById(bid) as Blockly.BlockSvg | null;
    if (!b) return;
    b.addSelect?.();
    clearTimeout(this.glowing.get(bid));
    this.glowing.set(bid, window.setTimeout(() => { b.removeSelect?.(); this.glowing.delete(bid); }, 350));
  }
}
