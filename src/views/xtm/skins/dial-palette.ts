/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The fill and the ink colour of a dial face, for each meter kind and power state.
 *
 * Why: the fill depends on the kind (VU (Volume Unit) or PPM (Peak Programme Meter)), the power, the lamp, the dial background and the theme. One function
 * holds the rules, so that all faces agree.
 * Used by: views/xtm/meter/meter-shell.ts, views/xtm/shell/defs.ts.
 */
import { lampFill } from './lamps/index';

/** The gradient of the European black PPM dial. Why: the default PPM face. */
export const BLACK_PPM_GRADIENT = `<radialGradient id="xblackppm" cx="50%" cy="38%" r="72%">
          <stop offset="0%" stop-color="#262c36"/>
          <stop offset="35%" stop-color="#181c22"/>
          <stop offset="75%" stop-color="#0e1014"/>
          <stop offset="100%" stop-color="#050608"/>
        </radialGradient>`;

/** The fill and the ink of a dial face. */
export interface DialPalette { fill: string; ink: string }

/**
 * Gives the fill and the ink of a dial face. In the Ward-Beck.ca theme, the amber lamp becomes amber_bottom.
 * Why: the meter shell paints each face with it.
 */
export function dialPalette(isPpm: boolean, isPowered: boolean, dialLamp: string, dialBackground = 'auto'): DialPalette {
  let fill = '#171512';
  let ink = '#141008';
  const isWbsCa = typeof document !== 'undefined' && (document.body?.classList.contains('theme-wbs-ca') || document.body?.classList.contains('theme-wbs-uk'));
  const isMcCurdyDark = typeof document !== 'undefined' && document.body?.classList.contains('theme-mccurdy-dark');
  const activeLamp = (isWbsCa && dialLamp === 'amber') ? 'amber_bottom' : dialLamp;
  if (isPpm) {
    if (!isPowered) {
      fill = '#0a0b0d';
      ink = '#475569';
    } else if (dialBackground && dialBackground !== 'auto') {
      if (dialBackground === 'dark_night' || dialBackground === 'mxl_blue') {
        fill = dialBackground === 'mxl_blue' ? 'url(#xmxl_blue)' : 'url(#xdark_night)';
        ink = '#f8fafc';
      } else if (dialBackground === 'classic_buff') {
        fill = 'url(#xdial_buff)';
        ink = '#141008';
      } else if (dialBackground === 'parchment') {
        fill = 'url(#xparchment)';
        ink = '#141008';
      } else if (dialBackground === 'champagne') {
        fill = 'url(#xdial_champagne)';
        ink = '#141008';
      } else if (dialBackground === 'slate_neutral') {
        fill = 'url(#xdial_slate)';
        ink = '#f8fafc';
      } else if (dialBackground === 'pure_white') {
        fill = 'url(#xwhite)';
        ink = '#141008';
      } else {
        fill = 'url(#xblackppm)';
        ink = '#f8fafc';
      }
    } else {
      fill = 'url(#xblackppm)';
      ink = '#f8fafc';
    }
  } else if (isPowered) {
    if (dialBackground && dialBackground !== 'auto') {
      if (dialBackground === 'dark_night' || dialBackground === 'mxl_blue') {
        fill = dialBackground === 'mxl_blue' ? 'url(#xmxl_blue)' : 'url(#xdark_night)';
        ink = '#f8fafc';
      } else if (dialBackground === 'classic_buff') {
        fill = 'url(#xdial_buff)';
      } else if (dialBackground === 'parchment') {
        fill = 'url(#xparchment)';
      } else if (dialBackground === 'champagne') {
        fill = 'url(#xdial_champagne)';
      } else if (dialBackground === 'slate_neutral') {
        fill = 'url(#xdial_slate)';
        ink = '#f8fafc';
      } else if (dialBackground === 'pure_white') {
        fill = 'url(#xwhite)';
      } else {
        fill = lampFill(activeLamp);
        if (activeLamp === 'dark_night' || activeLamp === 'mxl_blue') ink = '#f8fafc';
      }
    } else if (isMcCurdyDark) {
      fill = 'url(#xmccurdy_vintage_dial)';
      ink = '#2d2924';
    } else {
      fill = lampFill(activeLamp);
      if (activeLamp === 'dark_night' || activeLamp === 'mxl_blue') ink = '#f8fafc';
    }
  } else {
    if (isMcCurdyDark) {
      fill = '#7c6d52';
      ink = '#14120e';
    } else {
      ink = '#0c0a06';
    }
  }
  return { fill, ink };
}
