/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CARTS rack under TONES (user, 2026-12-06: "I would like a rack under tones that plays these carts"): the cart
 * LIBRARY manager (two wide, Cart-Library.WBSps.ca) and eight PL400 cart players (PL400.WBSps.ca), ten modules.
 * The TAP plays them (Cart-Library.WBSps.ca/rust, /api/carts); without it the rack is drawn, nothing lit.
 */

import { patchRack } from '../modules/rack-patch';
import { carts, MODS } from '../../PL400.WBSps.ca/web/carts';
import { pl400Html, paintPl400 } from '../../PL400.WBSps.ca/web/PL400';
import { libraryHtml, paintLibrary, libraryClick } from '../../Cart-Library.WBSps.ca/web/LIBRARY';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu } from './xtm/lib/dot-select';
import { shownFrames } from '../modules/visible-loop';

export class CartsView {
  private stamp = -1;
  constructor(private el: HTMLElement) {}

  build(): this {
    carts.onChange(() => this.render());
    carts.watch(this.el);
    this.render();
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).matches('[data-pl-pick], [data-cl-pl-scr]')) { e.preventDefault(); (e.target as HTMLElement).click(); }
    });
    shownFrames(this.el, () => this.paint());
    return this;
  }

  private render(): void {
    this.stamp = -1;
    // only the modules that changed are drawn again (src/modules/rack-patch.ts)
    patchRack(this.el, `<div class="wbs-bay carts-bay">${libraryHtml()}${Array.from({ length: MODS }, (_, m) => pl400Html(m)).join('')}</div>`);
    this.paint();
  }

  private paint(): void {
    if (carts.stamp === this.stamp) return;
    this.stamp = carts.stamp;
    paintLibrary(this.el);
    for (let m = 0; m < MODS; m++) paintPl400(this.el, m);
  }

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
    const b = t.closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    const id = (b.dataset.plPlay ?? b.dataset.plLoop)?.split(':').map(Number);
    if (b.dataset.plPlay && id) { void carts.send({ play: id }); return; }
    if (b.dataset.plLoop && id) { void carts.send({ loop: id }); return; }
    if (b.dataset.plScrew) void carts.send({ screw: +b.dataset.plScrew });
  }
}

