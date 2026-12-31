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
 * Why a separate file: this file joins three module repositories into one view. app.ts uses it.
 * The TAP plays the carts (SUB MODULE - Cart-Library.WBSps.ca/rust, /api/carts). Without the TAP, the rack shows but no lamp is lit.
 */

import { patchRack } from '../modules/rack-patch';
import { carts, MODS } from '../../SUB MODULE - PL400.WBSps.ca/web/carts';
import { pl400Html, paintPl400 } from '../../SUB MODULE - PL400.WBSps.ca/web/PL400';
import { libraryHtml, paintLibrary, libraryClick } from '../../SUB MODULE - Cart-Library.WBSps.ca/web/LIBRARY';
import { loops, folders, MODULE_COUNT as LOOP_MODS } from '../../SUB MODULE - Loop-Player.WBSps.ca/web/loops';
import { pl800Html, paintPl800 } from '../../SUB MODULE - Loop-Player.WBSps.ca/web/PL800';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu } from './xtm/lib/dot-select';
import { shownFrames } from '../modules/visible-loop';

/**
 * The view of the CARTS rack: it draws the modules and sends the clicks to the TAP.
 *
 * Why: the TONES tab shows this rack.
 */
/** Draws an audio flux capacitor of a flow into a canvas (the data view's rings): stereo for a PL400, eight lanes for a PL800. */
export interface CartEyes { stereo(canvas: HTMLCanvasElement, flowId: string): void; quad(canvas: HTMLCanvasElement, flowId: string): void }

/** The time between two drawings of the eyes, in milliseconds. Why: ten a second is smooth for a 15 s turn and cheap. */
const EYE_MILLISECONDS = 100;

export class CartsView {
  /** The cart state stamp of the last paint. Why: paint() skips the work when the state did not change. */
  private stamp = -1;
  /** The loop state stamp of the last paint. */
  private loopStamp = -1;
  /** The time of the last drawing of the eyes. */
  private eyeAt = 0;
  /** Keeps the host element and the drawer of the eyes (none without the data view). Why: build() draws into it later. */
  constructor(private element: HTMLElement, private eyes?: CartEyes) {}

  /** Draws the rack, connects the events and starts the paint loop. Why: app.ts calls it once. */
  build(): this {
    carts.onChange(() => this.render());
    carts.watch(this.element);
    loops.onChange(() => this.render());
    loops.watch(this.element);
    this.render();
    this.element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.element.addEventListener('keydown', (keyEvent) => {
      if ((keyEvent.key === 'Enter' || keyEvent.key === ' ') && (keyEvent.target as HTMLElement).matches('[data-pl-pick], [data-cl-pl-scr], [data-pl8-pick]')) { keyEvent.preventDefault(); (keyEvent.target as HTMLElement).click(); }
    });
    shownFrames(this.element, () => this.paint());
    return this;
  }

  /** Draws the modules again from the state. Why: the cart state calls it at each change. */
  private render(): void {
    this.stamp = -1;
    this.loopStamp = -1;
    // Draw again only the modules that changed (src/modules/rack-patch.ts).
    // bucket 1: LIBRARY, PL400 #1-4, PL800 #1-2; bucket 2 starts at PL800 #3
    patchRack(this.element, `<div class="wbs-bay carts-bay">${libraryHtml()}${Array.from({ length: MODS }, (_, moduleIndex) => pl400Html(moduleIndex)).join('')}${Array.from({ length: LOOP_MODS }, (_, moduleIndex) => pl800Html(moduleIndex, moduleIndex === 2)).join('')}</div>`);
    this.paint();
  }

  /** Paints the lamps and screens of each module. Why: the frame loop calls it while the rack is on screen. */
  private paint(): void {
    this.paintEyes();
    if (loops.stamp !== this.loopStamp) {
      this.loopStamp = loops.stamp;
      for (let moduleIndex = 0; moduleIndex < LOOP_MODS; moduleIndex++) paintPl800(this.element, moduleIndex);
    }
    if (carts.stamp === this.stamp) return;
    this.stamp = carts.stamp;
    paintLibrary(this.element);
    for (let moduleIndex = 0; moduleIndex < MODS; moduleIndex++) paintPl400(this.element, moduleIndex);
  }

  /** Draws the audio flux capacitor of each player on screen, ten times a second. Why: the eyes turn on the clock, not on the TAP's answers. */
  private paintEyes(): void {
    const now = performance.now();
    if (!this.eyes || now - this.eyeAt < EYE_MILLISECONDS) return;
    this.eyeAt = now;
    const fit = (canvas: HTMLCanvasElement): boolean => {
      const pixels = Math.round(canvas.clientWidth * (window.devicePixelRatio || 1));
      if (pixels && canvas.width !== pixels) { canvas.width = pixels; canvas.height = pixels; }
      return pixels > 0;
    };
    this.element.querySelectorAll<HTMLCanvasElement>('canvas[data-pl-eye]').forEach((canvas) => {
      const player = carts.state.modules[+canvas.dataset.plEye!];
      if (player && fit(canvas)) this.eyes!.stereo(canvas, player.flow);
    });
    this.element.querySelectorAll<HTMLCanvasElement>('canvas[data-pl8-eye]').forEach((canvas) => {
      const player = loops.state.modules[+canvas.dataset.pl8Eye!];
      if (player && fit(canvas)) this.eyes!.quad(canvas, player.flow);
    });
  }

  /** Handles a click: a cart pick, PLAY, LOOP or a screw. Why: each click becomes one command to the TAP. */
  private click(clickEvent: Event): void {
    if (libraryClick(clickEvent, () => this.render())) return;
    const target = clickEvent.target as HTMLElement;
    const pick = target.closest<HTMLElement>('[data-pl-pick]');
    if (pick) {
      clickEvent.preventDefault();
      if (dotMenuOpenFrom(pick)) { closeDotMenu(); return; }
      if (!carts.online) return;
      const [moduleIndex, cartIndex] = pick.dataset.plPick!.split(':').map(Number) as [number, number];
      const current = carts.state.modules[moduleIndex]!.carts[cartIndex]!.track;
      const choices = [{ value: '', label: '— EMPTY —' }, ...carts.state.library.map((track) => ({ value: track.path, label: track.name.toUpperCase().slice(0, 24), title: track.path }))];
      openDotMenu(pick, choices, current, (picked) => { if (picked !== current) void carts.send({ assign: [moduleIndex, cartIndex], track: picked }); }, pick, `PL400 #${moduleIndex + 1} cart ${cartIndex + 1}`);
      return;
    }
    const pick8 = target.closest<HTMLElement>('[data-pl8-pick]');
    if (pick8) {
      clickEvent.preventDefault();
      if (dotMenuOpenFrom(pick8)) { closeDotMenu(); return; }
      if (!loops.online) return;
      const [moduleIndex, fileIndex] = pick8.dataset.pl8Pick!.split(':').map(Number) as [number, number];
      const current = loops.state.modules[moduleIndex]!.files[fileIndex]!.track;
      // the folders first: one pick fills the rows from this one (a stem set of 8 tracks or more); then each file (a
      // multichannel file lays its channels on the next lanes)
      const folderChoices = folders(loops.state.library).map((folder) => ({ value: `dir:${folder.path}`, label: `▸ ${folder.path.toUpperCase().slice(-17)} ${folder.count}`, title: `${folder.path}: ${folder.count} files on the rows from row ${fileIndex + 1}` }));
      const choices = [{ value: '', label: '— EMPTY —' }, ...folderChoices, ...loops.state.library.map((track) => ({ value: track.path, label: `${track.name.toUpperCase().slice(0, 20)} ${track.ch}CH`, title: track.path }))];
      openDotMenu(pick8, choices, current, (picked) => {
        if (picked.startsWith('dir:')) void loops.send({ assign_folder: [moduleIndex, fileIndex], folder: picked.slice(4) });
        else if (picked !== current) void loops.send({ assign: [moduleIndex, fileIndex], track: picked });
      }, pick8, `PL800 #${moduleIndex + 1} row ${fileIndex + 1}`);
      return;
    }
    const button = target.closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    if (button.dataset.pl8Play) { void loops.send({ play: +button.dataset.pl8Play }); return; }
    if (button.dataset.pl8Loop) { void loops.send({ loop: +button.dataset.pl8Loop }); return; }
    if (button.dataset.pl8Rescan) { void loops.send({ rescan: true }); return; }
    const id = (button.dataset.plPlay ?? button.dataset.plLoop)?.split(':').map(Number);
    if (button.dataset.plPlay && id) { void carts.send({ play: id }); return; }
    if (button.dataset.plLoop && id) { void carts.send({ loop: id }); return; }
    if (button.dataset.plScrew) void carts.send({ screw: +button.dataset.plScrew });
  }
}

