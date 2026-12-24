/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WBS (Ward-Beck Systems) skin: the path of the solid green centre plate, with cut-outs for the VFD (Vacuum Fluorescent Display) and the buttons.
 *
 * Why: the green plate is a mark of the WBS skin. The cut-outs follow wbs-layout.ts, so the plate fits the VFD and
 * the buttons.
 * Used by: views/xtm/shell/center-console.ts, views/xtm-view.ts.
 */
import { DISPLAY_WINDOW, BUTTON_LEFT, BY, BUTTON_WIDTH, BUTTON_HEIGHT } from '../../layout/wbs-layout';

/** Gives the path of the plate with its cut-outs (fill-rule evenodd). Why: renderCenterPlate and the view use it. */
export function getCenterPlatePath(): string {
  const outer = [
    'M 1845 82',
    'A 12 12 0 0 0 1833 70',
    'H 1367',
    'A 12 12 0 0 0 1355 82',
    'V 402',
    'A 12 12 0 0 0 1367 414',
    'H 1833',
    'A 12 12 0 0 0 1845 402',
    'Z'
  ].join(' ');

  const vfd = `M ${DISPLAY_WINDOW.left} ${DISPLAY_WINDOW.top + 6} a 6 6 0 0 1 6 -6 h ${DISPLAY_WINDOW.width - 12} a 6 6 0 0 1 6 6 v ${DISPLAY_WINDOW.height - 12} a 6 6 0 0 1 -6 6 h -${DISPLAY_WINDOW.width - 12} a 6 6 0 0 1 -6 -6 Z`;

  const buttons = Object.keys(BUTTON_LEFT).map(buttonName => {
    const left = (BUTTON_LEFT[buttonName] ?? 1385) - 2;
    const top = BY - 2;
    const width = BUTTON_WIDTH + 4;
    const height = BUTTON_HEIGHT + 4;
    return `M ${left} ${top + 3} a 3 3 0 0 1 3 -3 h ${width - 6} a 3 3 0 0 1 3 3 v ${height - 6} a 3 3 0 0 1 -3 3 h -${width - 6} a 3 3 0 0 1 -3 -3 Z`;
  }).join(' ');

  return `${outer} ${vfd} ${buttons}`;
}

/** Gives the SVG (Scalable Vector Graphics) of the green plate (class wbs-only). Why: the centre console draws it below the VFD and the buttons. */
export function renderCenterPlate(): string {
  return `<path class="wbs-only" d="${getCenterPlatePath()}" fill="#15803d" fill-rule="evenodd"/>`;
}
