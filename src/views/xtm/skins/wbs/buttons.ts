/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WBS skin: the rectangular MODE / SOURCE / DOWN / UP push buttons with white labels above them, and their
 * pressed and released colours.
 *
 * Why: the skin owns the look of the buttons; runtime/buttons.ts only changes their colours.
 * Used by: views/xtm/shell/center-console.ts, views/xtm/runtime/buttons.ts, views/xtm-view.ts.
 */
import { BX, BY, BW, BH } from '../../layout/wbs-layout';

/**
 * Gives the SVG of the buttons.
 * - place: a transform for each key (the MXL unit puts them in a column), else the row as drawn.
 * - big: larger labels (the MXL column draws the keys at half size: user, 2026-12-10: "larger font").
 * Why: the centre console and the MXL unit draw the same buttons.
 */
export function renderButtons(place?: (b: string, i: number) => string, big = false): string {
  return Object.keys(BX).map((b, i) => {
    const x = BX[b] ?? 1385;
    const y = BY;
    const bh = BH;
    const topH = Math.round(bh * 0.44);
    const botH = bh - topH - 5;
    return `
          <g class="xtm-btn" id="xtm_btn_${b}" data-btn="${b}" style="cursor:pointer"${place ? ` transform="${place(b, i)}"` : ''}>
            <text class="xt-btn-lbl" id="xtm_btn_lbl_${b}" x="${x + BW / 2}" y="${big ? 219 : 206}" font-size="${big ? 23 : 14}" font-weight="900" text-anchor="middle"
                  fill="#ffffff" letter-spacing="${big ? 0.5 : 1.5}">${b}</text>
            <rect id="xtm_btn_border_${b}" x="${x}" y="${y}" width="${BW}" height="${bh}" rx="2"
                  fill="#0b0d10" stroke="#1f2937" stroke-width="2"/>
            <rect id="xtm_btn_top_${b}" x="${x + 3}" y="${y + 3}" width="${BW - 6}" height="${topH}" rx="1"
                  fill="#2d3748" stroke="#374151" stroke-width="1"/>
            <rect id="xtm_btn_sheen_${b}" x="${x + 6}" y="${y + 5}" width="${BW - 12}" height="14" rx="1"
                  fill="rgba(255,255,255,0.08)"/>
            <rect id="xtm_btn_bot_${b}" x="${x + 3}" y="${y + topH + 3}" width="${BW - 6}" height="${botH}" rx="1"
                  fill="#11151c" stroke="#1a202c" stroke-width="1"/>
          </g>`;
  }).join('');
}

/** The fill and stroke colours of a button, held (down) or released (up). Why: runtime/buttons.ts paints with them. */
export const BUTTON_PAINT = {
  down: { top: '#15803d', topStroke: '#86efac', bot: '#0e2e18', border: '#86efac', lbl: '#ffffff' },
  up:   { top: '#2d3748', topStroke: '#374151', bot: '#11151c', border: '#1f2937', lbl: '#ffffff' }
} as const;
