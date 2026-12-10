/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The XTM-4 face's keys the centre console's card (src/views/xtm/shell/center-console.ts) does not speak for: the
 * dial's style logo and the McCurdy range switch. Both are the meter's, in this page (src/app/api-hover.ts).
 */

import { registerApiHover } from './api-hover';
// every other rack's controls: their card from the Tap's parameter registry (where no rack's own resolver answers)
import './params-api-card';
import type { XtmModel } from '../models/xtm-model';

export function registerXtmFaceApi(model: XtmModel): void {
  const module = 'XTM-4 Meter';
  const does = 'The Ward-Beck XTM: a 4-input program meter in this page';
  registerApiHover((el) => {
    const b = (el as HTMLElement).getAttribute?.('data-btn');
    if (b === 'CYCLE_STYLE')
      return { module, does, control: 'STYLE', value: String(model.meterStyle), range: 'fisam | pimson | wbs_m405 | mccurdy_vu | standard_vu | mxl_square', method: 'LOCAL', path: 'the meter face, in this page; ctrl+alt-click: dual meters only', js: `xtmCtx.view.onButtonPressed('CYCLE_STYLE')` };
    if (b?.startsWith('MC_'))
      return { module, does, control: b.slice(3).replace('_', ' '), value: String((model as any).mcRangeMode ?? ''), range: 'outer | inner | cal', method: 'LOCAL', path: 'the McCurdy range switch, in this page', js: `xtmCtx.view.onButtonPressed('${b}')` };
    return null;
  });
}
