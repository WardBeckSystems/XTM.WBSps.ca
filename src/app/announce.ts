/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One shared polite live region: a short sentence a screen reader says after a route or a channel changes.
 *
 * Why: a crosspoint or a `CH ON` key only flipped `aria-pressed`, so a screen reader heard nothing (product review
 * 2026-12-18, XTM (Ward-Beck XTM console)#176). One region for the whole page, so two faces never talk over each other.
 * - The region is off screen (not display:none: a hidden region is not read), made on the first call.
 * - The same sentence twice is still said: the text is emptied, then written a moment later.
 *
 * Used by: foot-line.ts (crosspoints, OFF, `Ctrl+Z`), Faders.WBSps.ca (`CH ON`).
 */

let region: HTMLElement | null = null;
let timer = 0;

/** The page's one polite `role=status` region (made on first use). */
function liveRegion(): HTMLElement {
  if (region?.isConnected) return region;
  region = document.getElementById('xtmAnnounce');
  if (!region) {
    region = document.createElement('div');
    region.id = 'xtmAnnounce';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    // off screen, still read (a clip, not display:none)
    region.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap';
    document.body.append(region);
  }
  return region;
}

/** Says `text` once, politely (after what the reader is saying). Why: a change made by a key must be heard. */
export function announce(text: string): void {
  const element = liveRegion();
  element.textContent = '';
  clearTimeout(timer);
  timer = window.setTimeout(() => { element.textContent = text; }, 60);
}
