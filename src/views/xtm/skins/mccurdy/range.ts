/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The McCurdy RANGE readout: the 2-character text for the model, and its 7-segment markup.
 *
 * Why: the McCurdy skin shows the sensitivity or the level on two red digits. The value depends on the mode and the
 * skin, so the rule has its own file.
 * Used by: views/xtm-view.ts.
 */
import type { XtmModel } from '../../../../models/xtm-model';
import { MCCURDY_WINDOW } from '../../layout/mccurdy-layout';
import { renderSevenSegment } from '../../lib/seven-seg';

/**
 * Gives the 2 characters of the RANGE window: blank when off, "--" when no value, "-1" to "-19" for negative values,
 * else 00 to 99. In the McCurdy themes (not in mode S) it shows the sensitivity; else the level of the mode.
 * Why: the view writes the digits at each change of the model.
 */
export function mcRangeText(model: XtmModel): string {
  if (!model.power) return '  ';
  let rangeValue: number | null = null;
  const isMc = typeof document !== 'undefined' && (document.body?.classList.contains('theme-mccurdy') || document.body?.classList.contains('theme-mccurdy-dark'));
  if (isMc && model.mode !== 'S') {
    rangeValue = model.getMcCurdySensitivityDecibels();
  } else if (model.mode === 'A') {
    rangeValue = model.levelDecibels(model.a.lvl);
  } else if (model.mode === 'D') {
    rangeValue = model.levelDecibels(model.d.lvl);
  } else if (model.mode === 'S') {
    rangeValue = model.pod33?.read()?.levelDecibels ?? null;
  }
  if (rangeValue === null) return '--';
  const magnitude = Math.min(99, Math.abs(Math.round(rangeValue)));
  if (rangeValue < 0 && magnitude > 0 && magnitude <= 19) return '-' + magnitude;
  return String(magnitude).padStart(2, '0');
}

/** Gives the digits of the RANGE window (2 red 7-segment digits). Why: the view draws them in MCCURDY_WINDOW. */
export function renderMcRangeDigits(text: string): string {
  return renderSevenSegment(text, MCCURDY_WINDOW);
}
