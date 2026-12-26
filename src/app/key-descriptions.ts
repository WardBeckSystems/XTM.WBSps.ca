/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The one-line description under each key of the footer's open lists and FIND results (#332).
 *
 * Why: the explanations were in tooltips only, so a finger or the keyboard never reached them. A key says its line in
 * `data-does`; the line is made when a list shows, so the page at launch has no element more.
 *
 * Used by: src/app/lower-unit-switcher.ts.
 */

/** Puts the line of `said` under the key's name; no words, no line. */
export function describeKey(key: HTMLElement, said = key.dataset.does ?? ''): void {
  let line = key.querySelector<HTMLElement>(':scope > .fv-does');
  // a class for the style (the app's CSS (Cascading Style Sheets) has a budget of :has, tools/check-themes.mjs)
  key.classList.toggle('fv-said', !!said);
  if (!said) { line?.remove(); return; }
  if (!line) {
    line = document.createElement('span');
    line.className = 'fv-does';
    key.append(line);
  }
  // compared with the English given, not with what shows: the Rosetta Stone may have put it into another language
  if (line.dataset.said !== said) line.textContent = line.dataset.said = said;
}

/** Describes every key under `menu`: not the group keys (headings), nor the numbered racks (a number only). */
export function describeKeys(menu: HTMLElement): void {
  menu.querySelectorAll<HTMLElement>('.footer-view-btn:not(.fv-group-btn, .fv-find-hit, .fv-num)').forEach((key) => describeKey(key));
}
