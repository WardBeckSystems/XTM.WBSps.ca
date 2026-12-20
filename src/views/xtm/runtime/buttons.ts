/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds the elements of the centre-console buttons, and paints each button pressed or released at each frame.
 *
 * Why: the view paints the buttons at each frame without a new query. This file keeps the button runtime out of
 * the view and out of the skin.
 * Used by: views/xtm-view.ts.
 */
import { BUTTON_LEFT } from '../layout/wbs-layout';
import { BUTTON_PAINT } from '../skins/wbs/buttons';

/** The SVG (Scalable Vector Graphics) elements of one button. Why: paintButtons changes their colours. */
export interface ButtonElementBundle {
  border: SVGElement | null;
  top: SVGElement | null;
  bot: SVGElement | null;
  sheen: SVGElement | null;
  lbl: SVGElement | null;
}

/** Finds the elements of each button (BX) in `container` and puts them in btnEls. Why: the view calls it after each SVG rebuild. */
export function queryButtonElements(container: HTMLElement, buttonElements: Record<string, ButtonElementBundle>): void {
  Object.keys(BUTTON_LEFT).forEach(buttonName => {
    buttonElements[buttonName] = {
      border: container.querySelector<SVGElement>(`#xtm_btn_border_${buttonName}`),
      top: container.querySelector<SVGElement>(`#xtm_btn_top_${buttonName}`),
      bot: container.querySelector<SVGElement>(`#xtm_btn_bot_${buttonName}`),
      sheen: container.querySelector<SVGElement>(`#xtm_btn_sheen_${buttonName}`),
      lbl: container.querySelector<SVGElement>(`#xtm_btn_lbl_${buttonName}`)
    };
  });
}

/** Paints the `held` button pressed and the other buttons released. Why: the view calls it at each frame. */
export function paintButtons(buttonElements: Record<string, ButtonElementBundle>, held: string | null): void {
  Object.keys(BUTTON_LEFT).forEach(buttonName => {
    const elements = buttonElements[buttonName];
    if (!elements || !elements.top) return;
    const paint = held === buttonName ? BUTTON_PAINT.down : BUTTON_PAINT.up;
    elements.top.setAttribute('fill', paint.top);
    elements.top.setAttribute('stroke', paint.topStroke);
    if (elements.bot) elements.bot.setAttribute('fill', paint.bot);
    if (elements.border) elements.border.setAttribute('stroke', paint.border);
    if (elements.lbl) elements.lbl.setAttribute('fill', paint.lbl);
  });
}
