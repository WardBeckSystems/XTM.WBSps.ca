/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: the one width of the group keys.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 */


/**
 * The groups' keys one fixed width (user, 2026-12-06: "These footer buttons are fixeds width", "appending is bad",
 * "switch"): the key keeps the group's name and says the view open in it on a small second line, so the footer never
 * moves; as wide as the longest name (or second line) any key can say (measured in the face's own lettering), capped.
 */
export const keyWidthCache = { signature: '', width: 0 };
export function sizeKeys(groups: HTMLElement[], on = true, namesOnly = false): void {
  const keys = groups.map((group) => group.querySelector<HTMLElement>('.fv-group-btn')).filter((key): key is HTMLElement => !!key);
  // in the drop-up (no room on the bar) they are a list's headings, as wide as the list
  // two rows: each key as wide as its own name (lower-unit-switcher.ts fit), never one width for all
  if (!on || namesOnly) { keyWidthCache.signature = ''; keys.forEach((key) => { key.style.width = ''; const nameElement = key.querySelector<HTMLElement>('.footer-view-name'); if (nameElement) nameElement.style.fontSize = ''; }); return; }
  if (!keys.length || !keys[0].offsetParent) return;
  // the widest any key can say, measured once per set of names, theme and size (every name tried in the key is a
  // layout each: a launch trace, 2026-12-10, 2 seconds of them); then only the widths set
  const signature = [[...document.body.classList].filter((bodyClass) => bodyClass.startsWith('theme-')).join(' '), document.documentElement.lang, devicePixelRatio, ...groups.map((group) => group.querySelector('.fv-group-list')?.textContent ?? '')].join('|');
  let width = signature === keyWidthCache.signature ? keyWidthCache.width : 0;
  if (!width) {
    // every name each key can say, measured in one layout (#68: one forced layout per name tried, 770 milliseconds on a
    // view switch): a hidden copy of the key beside it in its own group (the same rules dress it), its second line
    // holding every name it can say, one a line: as wide as the widest (one copy a key, not one a name: about 230
    // copies were about 50 milliseconds of a view's first opening)
    const probes: HTMLElement[] = [];
    keys.forEach((key, keyIndex) => {
      const was = key.querySelector('.fv-group-now')?.textContent ?? '';
      const says = [...new Set([was, ...Array.from(groups[keyIndex].querySelectorAll('.fv-group-list [data-view] .footer-view-name'), (nameElement) => nameElement.textContent ?? '')])];
      const probe = key.cloneNode(true) as HTMLElement;
      probe.removeAttribute('id');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;width:max-content';
      probe.querySelector('.fv-group-now')?.replaceChildren(...says.flatMap((name, nameIndex) => (nameIndex ? [document.createElement('br'), name] : [name])));
      probes.push(probe);
      groups[keyIndex].append(probe);
    });
    for (const probe of probes) width = Math.max(width, probe.offsetWidth);
    probes.forEach((probe) => probe.remove());
  }
  // never wider than MONITORING's (user, 2026-12-09: two rows of eight and nine): a longer name set smaller to fit
  width = Math.min(width, 108);
  if (signature === keyWidthCache.signature && keys.every((key) => key.style.width === `${Math.ceil(width)}px`)) return;
  keyWidthCache.signature = signature; keyWidthCache.width = width;
  const keyWidth = Math.ceil(width);
  // write, read, write: each key's name at its own size against the key's room (the key clips it), all in one layout
  const names = keys.map((key) => key.querySelector<HTMLElement>('.footer-view-name')!);
  keys.forEach((key, keyIndex) => { key.style.width = 'auto'; names[keyIndex].style.fontSize = ''; });
  const measured = keys.map((key, keyIndex) => ({ over: key.offsetWidth - keyWidth, nameWidth: names[keyIndex].offsetWidth, fontPixels: parseFloat(getComputedStyle(names[keyIndex]).fontSize) }));
  keys.forEach((key) => { key.style.width = `${keyWidth}px`; });
  // too long: smaller in proportion; the letter spacing does not shrink with it, so a step smaller (all the keys at
  // once, a layout a step) until the whole name shows
  let tight = measured.map((entry, keyIndex) => ({ keyIndex, fontPixels: entry.over > 0 && entry.nameWidth ? entry.fontPixels * (entry.nameWidth - entry.over - 1) / entry.nameWidth : 0 })).filter((entry) => entry.fontPixels);
  // layout-ok: each step writes all the keys, then reads them all: one layout a step, at most 12 steps
  for (let step = 0; step < 12 && tight.length; step++) {
    tight.forEach((entry) => { names[entry.keyIndex].style.fontSize = `${entry.fontPixels.toFixed(2)}px`; });
    tight = tight.filter((entry) => names[entry.keyIndex].scrollWidth > names[entry.keyIndex].clientWidth && (entry.fontPixels -= 0.25) >= 6);
  }
}
