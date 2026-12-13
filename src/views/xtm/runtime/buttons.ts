/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds the elements of the centre-console buttons, and paints each button pressed or released at each frame.
 *
 * Why: the view paints the buttons at each frame without a new query. This file keeps the button runtime out of
 * the view and out of the skin.
 * Used by: views/xtm-view.ts.
 */
import { BX } from '../layout/wbs-layout';
import { BUTTON_PAINT } from '../skins/wbs/buttons';

/** The SVG elements of one button. Why: paintButtons changes their colours. */
export interface ButtonElementBundle {
  border: SVGElement | null;
  top: SVGElement | null;
  bot: SVGElement | null;
  sheen: SVGElement | null;
  lbl: SVGElement | null;
}

/** Finds the elements of each button (BX) in `container` and puts them in btnEls. Why: the view calls it after each SVG rebuild. */
export function queryButtonEls(container: HTMLElement, btnEls: Record<string, ButtonElementBundle>): void {
  Object.keys(BX).forEach(b => {
    btnEls[b] = {
      border: container.querySelector<SVGElement>(`#xtm_btn_border_${b}`),
      top: container.querySelector<SVGElement>(`#xtm_btn_top_${b}`),
      bot: container.querySelector<SVGElement>(`#xtm_btn_bot_${b}`),
      sheen: container.querySelector<SVGElement>(`#xtm_btn_sheen_${b}`),
      lbl: container.querySelector<SVGElement>(`#xtm_btn_lbl_${b}`)
    };
  });
}

/** Paints the `held` button pressed and the other buttons released. Why: the view calls it at each frame. */
export function paintButtons(btnEls: Record<string, ButtonElementBundle>, held: string | null): void {
  Object.keys(BX).forEach(b => {
    const els = btnEls[b];
    if (!els || !els.top) return;
    const c = held === b ? BUTTON_PAINT.down : BUTTON_PAINT.up;
    els.top.setAttribute('fill', c.top);
    els.top.setAttribute('stroke', c.topStroke);
    if (els.bot) els.bot.setAttribute('fill', c.bot);
    if (els.border) els.border.setAttribute('stroke', c.border);
    if (els.lbl) els.lbl.setAttribute('fill', c.lbl);
  });
}
