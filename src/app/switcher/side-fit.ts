/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: the fit of the keys and rows of the side panels.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 * Acronyms: XTM (Ward-Beck XTM console).
 */


/**
 * The side panels' group keys are one width (85 pixels); a longer name (another language, or PROCESSORS) is set smaller
 * to fit, never cut short or spilled over: tighter letters first, then a smaller size, no smaller than 7 pixels.
 */
let sideKeysSignature = '';
/** Makes the next fitSideKeys measure again. Why: a font or the main stylesheet that arrives late changes what fits. */
export const forgetSideKeys = (): void => { sideKeysSignature = ''; };
export function fitSideKeys(): void {
  // read all, then write all: one layout for every key, not two per key (a launch trace, 2026-12-10: 1.2 seconds of
  // forced layouts here)
  const keys = [...document.querySelectorAll<HTMLElement>('.apk-side-key')]
    .map((key) => ({ key, name: key.lastElementChild as HTMLElement | null })).filter((entry): entry is { key: HTMLElement; name: HTMLElement } => !!entry.name);
  // nothing changed (the same keys, names, theme, language and window): nothing measured (#68, a trace 2026-12-11:
  // 2.5 seconds over 159 calls, each a forced layout of the whole page)
  const signature = [keys.length, keys.filter(({ key }) => !key.closest('[hidden]')).length, ...keys.map(({ name }) => name.textContent), [...document.body.classList].filter((bodyClass) => bodyClass.startsWith('theme-')).join(' '),
    document.documentElement.lang, document.documentElement.className, innerWidth, innerHeight, devicePixelRatio].join('|');
  if (signature === sideKeysSignature) return;
  sideKeysSignature = signature;
  keys.forEach(({ name }) => { name.style.fontSize = ''; name.style.letterSpacing = ''; });
  // the keys or their names changed, so the rows are measured again, also at the same panel heights (XTM#178)
  sideRowsSignature = '';
  fitSideRows();
  const tight = keys.filter(({ key }) => key.offsetWidth && key.scrollWidth > key.clientWidth);
  tight.forEach(({ name }) => { name.style.letterSpacing = '0'; });
  const measured = tight.map(({ key, name }) => ({ name, over: key.scrollWidth - key.clientWidth, width: name.offsetWidth, fontPixels: parseFloat(getComputedStyle(name).fontSize) }));
  measured.forEach(({ name, over, width, fontPixels }) => { if (over > 0 && width) name.style.fontSize = `${Math.max(7, fontPixels * (width - over) / width).toFixed(2)}px`; });
}

/**
 * A side panel shorter than its keys (quadrants, three or four racks high: user, 2026-12-14: "in a quad these get too
 * small to see all the options"): its rows closer first, then closer still (never two columns of keys: user, 2026-12-22). Still too short (a short window, user 2026-12-20: "when these get too short
 * i cant see all the things, scrolling or folding"): the panel scrolls, and a group's list folds open under its key
 * instead of dropping out to the left. Never a key cut off. Returns whether it laid the panels out again.
 */
let sideRowsSignature = '';
/** The classes found for each panel, by what they were found for: a layout seen before is put back with no measure (XTM.WBSps.ca#353). */
const sideRowsFound = new Map<string, string[][]>();
/** The classes that fitSideRows gives a short panel. */
const SIDE_ROW_CLASSES = ['apk-side-dense', 'apk-side-cols', 'apk-side-tight', 'apk-side-scroll'];
/** The sizes of the panels' titles (paintSides), by name, panel, look and language. */
export const sideTitleSizes = new Map<string, string>();
/** Gives the theme classes of the page: they choose the lettering of the side panels. */
export const themeClasses = (): string => Array.from(document.body.classList).filter((name) => name.startsWith('theme-')).join(' ');
// a font that arrives late changes what fits
if (typeof document !== 'undefined') document.fonts?.addEventListener('loadingdone', () => { sideRowsFound.clear(); sideTitleSizes.clear(); sideRowsSignature = ''; });
export function fitSideRows(): boolean {
  const panels = [...document.querySelectorAll<HTMLElement>('.apk-side')];
  const root = document.documentElement;
  // the same panels at the same heights: nothing measured (a quadrant's panels are placed after each fit of its rack)
  // (the height each panel is given, not only the window's: the POD-22 row or the meters over the racks take theirs later)
  const signature = [root.className, root.lang, innerWidth, innerHeight, ...panels.map((panel) => `${panel.hidden ? '-' : `${panel.style.height}:${panel.clientHeight}`}`)].join('|');
  if (signature === sideRowsSignature) return false;
  sideRowsSignature = signature;
  root.style.removeProperty('--apk-side-w');
  const found = `${signature}|${themeClasses()}|${panels.map((panel) => panel.textContent).join('|')}`, known = sideRowsFound.get(found);
  if (known) {
    panels.forEach((panel, panelIndex) => SIDE_ROW_CLASSES.forEach((name) => panel.classList.toggle(name, known[panelIndex]!.includes(name))));
    return true;
  }
  panels.forEach((panel) => panel.classList.remove(...SIDE_ROW_CLASSES));
  const over = (panel: HTMLElement) => !panel.hidden && panel.clientHeight > 0 && panel.scrollHeight > panel.clientHeight + 1;
  const dense = panels.filter(over);
  dense.forEach((panel) => panel.classList.add('apk-side-dense'));
  // never two columns (user, 2026-12-22: "those menus should never be two columns wide"): after the closer rows, the rows
  // as close as they go, then the scroll
  const tight = dense.filter(over);
  tight.forEach((panel) => panel.classList.add('apk-side-tight')); // the rows as close as they go
  tight.filter(over).forEach((panel) => panel.classList.add('apk-side-scroll')); // the last step: the panel scrolls
  // a hidden panel, or one not laid out, was not measured: nothing to keep for it
  if (panels.every((panel) => panel.hidden || panel.clientHeight > 0)) {
    if (sideRowsFound.size >= 100) sideRowsFound.clear();
    sideRowsFound.set(found, panels.map((panel) => SIDE_ROW_CLASSES.filter((name) => panel.classList.contains(name))));
  }
  return true;
}
/**
 * Each side panel's own height, watched: a panel made shorter by anything but the window is fitted again too.
 * In the next frame: the fit changes the height of the panel that is watched, and a change inside the observer's own
 * callback is the script error "ResizeObserver loop completed with undelivered notifications" (the module tests fail on it).
 */
export const sidePanelSizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => requestAnimationFrame(() => {
  if (fitSideRows()) { forgetSideKeys(); fitSideKeys(); }
}));
