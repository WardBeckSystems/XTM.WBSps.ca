/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CARTS rack under TONES. Rack 1 holds ten module widths:
 * - the M748L cart LIBRARY manager (two wide, Cart-Library.WBSps.ca),
 * - eight PL400 cart players (PL400.WBSps.ca).
 * Rack 2: five PL800 Multi-track Loop Players (two wide each, Loop-Player.WBSps.ca, XTM.WBSps.ca#134).
 *
 * Why: the user asked for it (user, 2026-12-06: "I would like a rack under tones that plays these carts").
 * Why a separate file: this file joins three module repos into one view. app.ts uses it.
 * The TAP plays the carts (Cart-Library.WBSps.ca/rust, /api/carts). Without the TAP, the rack shows but no lamp is lit.
 */

import { patchRack } from '../modules/rack-patch';
import { carts, MODS } from '../../PL400.WBSps.ca/web/carts';
import { pl400Html, paintPl400 } from '../../PL400.WBSps.ca/web/PL400';
import { libraryHtml, paintLibrary, libraryClick } from '../../Cart-Library.WBSps.ca/web/LIBRARY';
import { loops, MODS as LOOP_MODS } from '../../Loop-Player.WBSps.ca/web/loops';
import { pl800Html, paintPl800 } from '../../Loop-Player.WBSps.ca/web/PL800';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu } from './xtm/lib/dot-select';
import { shownFrames } from '../modules/visible-loop';

/**
 * The view of the CARTS rack: it draws the modules and sends the clicks to the TAP.
 *
 * Why: the TONES tab shows this rack.
 */
export class CartsView {
  /** The cart state stamp of the last paint. Why: paint() skips the work when the state did not change. */
  private stamp = -1;
  /** The loop state stamp of the last paint. */
  private loopStamp = -1;
  /** Keeps the host element. Why: build() draws into it later. */
  constructor(private el: HTMLElement) {}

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
    patchRack(this.el, `<div class="wbs-bay carts-bay">${libraryHtml()}${Array.from({ length: MODS }, (_, m) => pl400Html(m)).join('')}${Array.from({ length: LOOP_MODS }, (_, m) => pl800Html(m, m === 0)).join('')}</div>`);
    this.paint();
  }

  /** Paints the lamps and screens of each module. Why: the frame loop calls it while the rack is on screen. */
  private paint(): void {
    if (loops.stamp !== this.loopStamp) {
      this.loopStamp = loops.stamp;
      for (let m = 0; m < LOOP_MODS; m++) paintPl800(this.el, m);
    }
    if (carts.stamp === this.stamp) return;
    this.stamp = carts.stamp;
    paintLibrary(this.el);
    for (let m = 0; m < MODS; m++) paintPl400(this.el, m);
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
      const choices = [{ value: '', label: '— EMPTY —' }, ...loops.s.library.map((x) => ({ value: x.path, label: `${x.name.toUpperCase().slice(0, 20)} ${x.ch}CH`, title: x.path }))];
      openDotMenu(pick8, choices, cur, (v) => { if (v !== cur) void loops.send({ assign: [m, f], track: v }); }, pick8, `PL800 #${m + 1} row ${f + 1}`);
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

