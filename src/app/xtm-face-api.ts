/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The API (Application Programming Interface) hover cards of two XTM-4 face controls: the style logo of the dial and the McCurdy range switch.
 *
 * Why it is a separate file: the card of the centre console (src/views/xtm/shell/center-console.ts) does not
 * include these two controls. Both are controls of the meter in this page, not of the Tap (api-hover.ts).
 * This file also loads params-api-card.ts. Used by: src/app.ts.
 */

import { registerApiHover } from './api-hover';
// The cards of all other racks' controls come from the Tap's parameter registry, where no rack has its own resolver.
import './params-api-card';
import type { XtmModel } from '../models/xtm-model';

/**
 * Registers the hover resolver for the STYLE logo (CYCLE_STYLE) and the McCurdy range keys (MC_*).
 *
 * Why: each control shows an API card on hover. These two controls are local to the page, so the card gives
 * method LOCAL and the JavaScript call.
 */
export function registerXtmFaceApi(model: XtmModel): void {
  const module = 'XTM-4 Meter';
  const does = 'The Ward-Beck XTM: a 4-input program meter in this page';
  registerApiHover((element) => {
    const buttonName = (element as HTMLElement).getAttribute?.('data-btn');
    if (buttonName === 'CYCLE_STYLE')
      return { module, does, control: 'STYLE', value: String(model.meterStyle), range: 'fisam | pimson | wbs_m405 | mccurdy_vu | standard_vu | mxl_square', method: 'LOCAL', path: 'the meter face, in this page; ctrl+alt-click: dual meters only', javascript: `xtmCtx.view.onButtonPressed('CYCLE_STYLE')` };
    if (buttonName?.startsWith('MC_'))
      return { module, does, control: buttonName.slice(3).replace('_', ' '), value: String((model as any).mcRangeMode ?? ''), range: 'outer | inner | cal', method: 'LOCAL', path: 'the McCurdy range switch, in this page', javascript: `xtmCtx.view.onButtonPressed('${buttonName}')` };
    return null;
  });
}
