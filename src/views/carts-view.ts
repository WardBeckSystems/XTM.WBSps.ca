/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CARTS rack under TONES. Rack 1 holds ten module widths:
 * - the M748L cart LIBRARY manager (two wide, Cart-Library.WBSps.ca),
 * - four PL400 cart players (PL400.WBSps.ca),
 * - PL800 #1 and #2, the Multi-track Loop Players (two wide each, Loop-Player.WBSps.ca, XTM.WBSps.ca#134), looping the
 *   counting voices from the start (user, 2026-12-17: "the last 4 modules to become PL800 … 2 x 8 track players").
 * Rack 2: PL800 #3 to #5, and room for four more.
 * Every player has its audio flux capacitor: the PL400 a stereo eye, the PL800 the eight-channel swim-lane eye of the S482.
 *
 * Why: the user asked for it (user, 2026-12-06: "I would like a rack under tones that plays these carts").
 * Why a separate file: this file joins three module repos into one view. app.ts uses it.
 * The TAP plays the carts (Cart-Library.WBSps.ca/rust, /api/carts). Without the TAP, the rack shows but no lamp is lit.
 */

import { patchRack } from '../modules/rack-patch';
import { carts, MODS } from '../../PL400.WBSps.ca/web/carts';
import { pl400Html, paintPl400 } from '../../PL400.WBSps.ca/web/PL400';
import { libraryHtml, paintLibrary, libraryClick } from '../../Cart-Library.WBSps.ca/web/LIBRARY';
import { loops, folders, MODS as LOOP_MODS } from '../../Loop-Player.WBSps.ca/web/loops';
import { pl800Html, paintPl800 } from '../../Loop-Player.WBSps.ca/web/PL800';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu } from './xtm/lib/dot-select';
import { shownFrames } from '../modules/visible-loop';

/**
 * The view of the CARTS rack: it draws the modules and sends the clicks to the TAP.
 *
 * Why: the TONES tab shows this rack.
 */
/** Draws an audio flux capacitor of a flow into a canvas (the data view's rings): stereo for a PL400, eight lanes for a PL800. */
export interface CartEyes { stereo(cv: HTMLCanvasElement, flowId: string): void; quad(cv: HTMLCanvasElement, flowId: string): void }

/** The time between two drawings of the eyes, in ms. Why: ten a second is smooth for a 15 s turn and cheap. */
const EYE_MS = 100;

export class CartsView {
  /** The cart state stamp of the last paint. Why: paint() skips the work when the state did not change. */
  private stamp = -1;
  /** The loop state stamp of the last paint. */
  private loopStamp = -1;
  /** The time of the last drawing of the eyes. */
  private eyeAt = 0;
  /** Keeps the host element and the drawer of the eyes (none without the data view). Why: build() draws into it later. */
  constructor(private el: HTMLElement, private eyes?: CartEyes) {}

  /** Draws the rack, connects the events and starts the paint loop. Why: app.ts calls it once. */
  build(): this {
    carts.onChange(() => this.render());
    carts.watch(this.el);
    loops.onChange(() => this.render());
    loops.watch(this.el);
    this.render();
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).matches('[data-pl-pick], [data-cl-pl-scr], [data-pl8-pick]')) { e.preventDefault(); (e.target as HTMLElement).click(); }
    });
    shownFrames(this.el, () => this.paint());
    return this;
  }

  /** Draws the modules again from the state. Why: the cart state calls it at each change. */
  private render(): void {
    this.stamp = -1;
    this.loopStamp = -1;
    // Draw again only the modules that changed (src/modules/rack-patch.ts).
    // bucket 1: LIBRARY, PL400 #1-4, PL800 #1-2; bucket 2 starts at PL800 #3
    patchRack(this.el, `<div class="wbs-bay carts-bay">${libraryHtml()}${Array.from({ length: MODS }, (_, m) => pl400Html(m)).join('')}${Array.from({ length: LOOP_MODS }, (_, m) => pl800Html(m, m === 2)).join('')}</div>`);
    this.paint();
  }

  /** Paints the lamps and screens of each module. Why: the frame loop calls it while the rack is on screen. */
  private paint(): void {
    this.paintEyes();
    if (loops.stamp !== this.loopStamp) {
      this.loopStamp = loops.stamp;
      for (let m = 0; m < LOOP_MODS; m++) paintPl800(this.el, m);
    }
    if (carts.stamp === this.stamp) return;
    this.stamp = carts.stamp;
    paintLibrary(this.el);
    for (let m = 0; m < MODS; m++) paintPl400(this.el, m);
  }

  /** Draws the audio flux capacitor of each player on screen, ten times a second. Why: the eyes turn on the clock, not on the TAP's answers. */
  private paintEyes(): void {
    const now = performance.now();
    if (!this.eyes || now - this.eyeAt < EYE_MS) return;
    this.eyeAt = now;
    const fit = (cv: HTMLCanvasElement): boolean => {
      const px = Math.round(cv.clientWidth * (window.devicePixelRatio || 1));
      if (px && cv.width !== px) { cv.width = px; cv.height = px; }
      return px > 0;
    };
    this.el.querySelectorAll<HTMLCanvasElement>('canvas[data-pl-eye]').forEach((cv) => {
      const p = carts.s.modules[+cv.dataset.plEye!];
      if (p && fit(cv)) this.eyes!.stereo(cv, p.flow);
    });
    this.el.querySelectorAll<HTMLCanvasElement>('canvas[data-pl8-eye]').forEach((cv) => {
      const p = loops.s.modules[+cv.dataset.pl8Eye!];
      if (p && fit(cv)) this.eyes!.quad(cv, p.flow);
    });
  }

  /** Handles a click: a cart pick, PLAY, LOOP or a screw. Why: each click becomes one command to the TAP. */
  private click(e: Event): void {
    if (libraryClick(e, () => this.render())) return;
    const t = e.target as HTMLElement;
    const pick = t.closest<HTMLElement>('[data-pl-pick]');
    if (pick) {
      e.preventDefault();
      if (dotMenuOpenFrom(pick)) { closeDotMenu(); return; }
      if (!carts.online) return;
      const [m, c] = pick.dataset.plPick!.split(':').map(Number) as [number, number];
      const cur = carts.s.modules[m]!.carts[c]!.track;
      const choices = [{ value: '', label: '— EMPTY —' }, ...carts.s.library.map((x) => ({ value: x.path, label: x.name.toUpperCase().slice(0, 24), title: x.path }))];
      openDotMenu(pick, choices, cur, (v) => { if (v !== cur) void carts.send({ assign: [m, c], track: v }); }, pick, `PL400 #${m + 1} cart ${c + 1}`);
      return;
    }
    const pick8 = t.closest<HTMLElement>('[data-pl8-pick]');
    if (pick8) {
      e.preventDefault();
      if (dotMenuOpenFrom(pick8)) { closeDotMenu(); return; }
      if (!loops.online) return;
      const [m, f] = pick8.dataset.pl8Pick!.split(':').map(Number) as [number, number];
      const cur = loops.s.modules[m]!.files[f]!.track;
      // the folders first: one pick fills the rows from this one (a stem set of 8 tracks or more); then each file (a
      // multichannel file lays its channels on the next lanes)
      const dirs = folders(loops.s.library).map((d) => ({ value: `dir:${d.path}`, label: `▸ ${d.path.toUpperCase().slice(-17)} ${d.n}`, title: `${d.path}: ${d.n} files on the rows from row ${f + 1}` }));
      const choices = [{ value: '', label: '— EMPTY —' }, ...dirs, ...loops.s.library.map((x) => ({ value: x.path, label: `${x.name.toUpperCase().slice(0, 20)} ${x.ch}CH`, title: x.path }))];
      openDotMenu(pick8, choices, cur, (v) => {
        if (v.startsWith('dir:')) void loops.send({ assign_folder: [m, f], folder: v.slice(4) });
        else if (v !== cur) void loops.send({ assign: [m, f], track: v });
      }, pick8, `PL800 #${m + 1} row ${f + 1}`);
      return;
    }
    const b = t.closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    if (b.dataset.pl8Play) { void loops.send({ play: +b.dataset.pl8Play }); return; }
    if (b.dataset.pl8Loop) { void loops.send({ loop: +b.dataset.pl8Loop }); return; }
    if (b.dataset.pl8Rescan) { void loops.send({ rescan: true }); return; }
    const id = (b.dataset.plPlay ?? b.dataset.plLoop)?.split(':').map(Number);
    if (b.dataset.plPlay && id) { void carts.send({ play: id }); return; }
    if (b.dataset.plLoop && id) { void carts.send({ loop: id }); return; }
    if (b.dataset.plScrew) void carts.send({ screw: +b.dataset.plScrew });
  }
}

