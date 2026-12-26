/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The small arrow on an INPUT key of a meter face: a press opens the list of what that key plays.
 *
 * Why: the list opened only on a hold, a right-click or the menu key, with no sign on the face (#335; user, 2026-12-26:
 * "a small arrow on each INPUT key"). It is drawn beside its key, not inside it, so a press on it does not also choose
 * the input. Its data-btn is LIST_INPUT_n (src/app/model-bindings.ts opens the list).
 * Used by: skins/wbs/vintage-center.ts, skins/mccurdy/center.ts.
 */

/** Gives the SVG (Scalable Vector Graphics) of the arrow of INPUT `inputNumber`, centred at (`left`, `top`). */
export function renderInputListKey(inputNumber: number, left: number, top: number): string {
  return `<g class="xtm-btn input-list-key" data-btn="LIST_INPUT_${inputNumber}" style="cursor:pointer" role="button" tabindex="0" aria-haspopup="menu" aria-label="Input ${inputNumber}: choose what it plays">
          <title>Input ${inputNumber}: choose what it plays</title>
          <rect x="${left - 8}" y="${top - 7}" width="16" height="14" rx="2" fill="transparent" />
          <path d="M ${left - 5} ${top - 2.5} L ${left + 5} ${top - 2.5} L ${left} ${top + 3.5} Z" fill="#f8fafc" stroke="#0b0d10" stroke-width="1" />
        </g>`;
}
