/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WBS (Ward-Beck Systems) skin: the rectangular MODE / SOURCE / DOWN / UP push buttons with white labels above them, and their
 * pressed and released colours.
 *
 * Why: the skin owns the look of the buttons; runtime/buttons.ts only changes their colours.
 * Used by: views/xtm/shell/center-console.ts, views/xtm/runtime/buttons.ts, views/xtm-view.ts.
 */
import { BUTTON_LEFT, BY, BUTTON_WIDTH, BUTTON_HEIGHT } from '../../layout/wbs-layout';

/**
 * Gives the SVG (Scalable Vector Graphics) of the buttons.
 * - place: a transform for each key (the MXL (Media eXchange Layer) unit puts them in a column), else the row as drawn.
 * - big: larger labels (the MXL column draws the keys at half size: user, 2026-12-10: "larger font").
 * Why: the centre console and the MXL unit draw the same buttons.
 */
export function renderButtons(place?: (buttonName: string, buttonIndex: number) => string, big = false): string {
  return Object.keys(BUTTON_LEFT).map((buttonName, buttonIndex) => {
    const left = BUTTON_LEFT[buttonName] ?? 1385;
    const top = BY;
    const buttonHeight = BUTTON_HEIGHT;
    const topHeight = Math.round(buttonHeight * 0.44);
    const bottomHeight = buttonHeight - topHeight - 5;
    return `
          <g class="xtm-btn" id="xtm_btn_${buttonName}" data-btn="${buttonName}" style="cursor:pointer" role="button" tabindex="0" aria-label="${buttonName}"${place ? ` transform="${place(buttonName, buttonIndex)}"` : ''}>
            <text class="xt-btn-lbl" id="xtm_btn_lbl_${buttonName}" x="${left + BUTTON_WIDTH / 2}" y="${big ? 219 : 206}" font-size="${big ? 23 : 14}" font-weight="900" text-anchor="middle"
                  fill="#ffffff" letter-spacing="${big ? 0.5 : 1.5}">${buttonName}</text>
            <rect id="xtm_btn_border_${buttonName}" x="${left}" y="${top}" width="${BUTTON_WIDTH}" height="${buttonHeight}" rx="2"
                  fill="#0b0d10" stroke="#1f2937" stroke-width="2"/>
            <rect id="xtm_btn_top_${buttonName}" x="${left + 3}" y="${top + 3}" width="${BUTTON_WIDTH - 6}" height="${topHeight}" rx="1"
                  fill="#2d3748" stroke="#374151" stroke-width="1"/>
            <rect id="xtm_btn_sheen_${buttonName}" x="${left + 6}" y="${top + 5}" width="${BUTTON_WIDTH - 12}" height="14" rx="1"
                  fill="rgba(255,255,255,0.08)"/>
            <rect id="xtm_btn_bot_${buttonName}" x="${left + 3}" y="${top + topHeight + 3}" width="${BUTTON_WIDTH - 6}" height="${bottomHeight}" rx="1"
                  fill="#11151c" stroke="#1a202c" stroke-width="1"/>
          </g>`;
  }).join('');
}

/** The fill and stroke colours of a button, held (down) or released (up). Why: runtime/buttons.ts paints with them. */
export const BUTTON_PAINT = {
  down: { top: '#15803d', topStroke: '#86efac', bot: '#0e2e18', border: '#86efac', lbl: '#ffffff' },
  up:   { top: '#2d3748', topStroke: '#374151', bot: '#11151c', border: '#1f2937', lbl: '#ffffff' }
} as const;
