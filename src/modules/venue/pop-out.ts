/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The POP OUT key of a placement view: the whole view (the place, the picked POSITION, the MASTER) in a window of its
 * own. The window is the console at that view (lower-unit-switcher.ts popOutRack), so it is live: the same Tap, keys and
 * camera; it follows the theme and the LEITCH (Leitch Technology) plate of the console (index.html, `follow`). The
 * console then leaves the view (`xtm-popped-out`, as AUTOMATION does); closing the window changes nothing in it.
 *
 * Why: the user asked for it on the M456 (user, 2026-12-25: "this should have a pop out capability").
 * Why a separate file: the places (view.ts) and the STAGE (PLACE.STAGE.WBSps.ca) share it.
 */
import { popOutRack } from '../../app/lower-unit-switcher';

/** Gives the POP OUT key, at the left end of the M456's foot (css: venue.css; hidden in a popped-out window). */
export const popOutKeyHtml = (): string =>
  '<button type="button" class="vn-layer vn-pop-out" data-vn-pop-out title="Open this bucket in a window of its own, to fill a screen"><b>POP OUT</b></button>';

/** Opens the view that holds `key` in its window. A window that the browser refused leaves the view as it is. */
function popOutPlace(key: Element): void {
  const stage = key.closest<HTMLElement>('.routing-unit');
  if (!stage) return;
  const view = stage.id.replace(/Stage$/, '');
  if (popOutRack(stage, null, view.toUpperCase(), screen.availWidth, screen.availHeight, false, true)) {
    // after the click's other listeners: a view switch of theirs would take the place of this one
    setTimeout(() => window.dispatchEvent(new CustomEvent('xtm-popped-out', { detail: { view } })), 0);
  }
}

document.addEventListener('click', (clickEvent) => {
  const key = (clickEvent.target as Element | null)?.closest?.('[data-vn-pop-out]');
  if (key) popOutPlace(key);
});
