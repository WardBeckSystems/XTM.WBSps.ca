/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Shortens SVG (Scalable Vector Graphics) texts with an ellipsis until each one is not wider than its room.
 *
 * Why a separate file: the fit is all the labels of a drawing at once, not one label at a time. Before, each label was
 * cut by halving: one write and one forced layout for each step, over 3,000 layouts of the whole page in a trace
 * (XTM.WBSps.ca#351). Now all texts are written first, then all are measured in one layout, then all are written.
 * A text fitted before, at the same width and with the same classes, is not measured again.
 * Used by: src/views/pipeline-graph.ts. tools/check-text-fit.mjs compares it with the old halving fit.
 */

/** One text to fit and its room, in user units. */
export interface TextRoom { element: SVGTextContentElement; maximumWidth: number }

/** The fitted result of each text, room and set of classes. At most CACHE_MAXIMUM entries, the oldest go first. */
const fitted = new Map<string, string>();
/** The largest number of results kept. */
const CACHE_MAXIMUM = 2000;

/** Forgets every result. Why: a font that arrives late changes all widths. */
export const forgetFittedTexts = (): void => fitted.clear();

/** Gives the classes of a text and of its parents up to the drawing: they choose its font. */
function classesOf(element: Element): string {
  const names: string[] = [];
  for (let current: Element | null = element; current && current.localName !== 'svg'; current = current.parentElement) names.push(current.getAttribute('class') ?? '');
  return names.join('/');
}

/**
 * Fits each text to its room. `look` names what else chooses the font (the theme, the language).
 *
 * Gives false when a text could not be measured (the drawing is not shown): the caller fits again when it shows.
 */
export function fitTexts(rooms: TextRoom[], look: string): boolean {
  const misses: { element: SVGTextContentElement; maximumWidth: number; full: string; key: string }[] = [];
  for (const { element, maximumWidth } of rooms) {
    if (maximumWidth <= 0) continue;
    // Spaces that follow each other are one character on the screen: the character places below must match.
    const full = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!full) continue;
    const key = `${look}|${classesOf(element)}|${maximumWidth.toFixed(1)}|${full}`;
    const known = fitted.get(key);
    if (known !== undefined) { if (element.textContent !== known) element.textContent = known; continue; }
    misses.push({ element, maximumWidth, full, key });
  }
  // All the writes: each text with the ellipsis after it, so that the ellipsis is measured in the same font.
  for (const miss of misses) miss.element.textContent = `${miss.full}…`;
  // All the reads: one layout. Nothing is written until every text is measured.
  let measuredAll = true;
  const results = misses.map(({ element, maximumWidth, full }) => {
    if (!element.getComputedTextLength()) { measuredAll = false; return null; }
    if (element.getSubStringLength(0, full.length) <= maximumWidth) return full;
    const ellipsis = element.getSubStringLength(full.length, 1);
    let low = 0, high = full.length;
    while (low < high) {
      const middle = (low + high + 1) >> 1, length = full.slice(0, middle).trimEnd().length;
      if ((length ? element.getSubStringLength(0, length) : 0) + ellipsis <= maximumWidth) low = middle; else high = middle - 1;
    }
    return `${full.slice(0, low).trimEnd()}…`;
  });
  // All the writes again.
  misses.forEach(({ element, full }, missIndex) => { element.textContent = results[missIndex] ?? full; });
  // A pair of letters drawn closer or wider against the ellipsis can leave a text a fraction too wide: the cut texts are
  // read once more (one more layout), and such a text loses one letter.
  const tooWide = misses.map((_, missIndex) => missIndex).filter((missIndex) => results[missIndex]?.endsWith('…') && misses[missIndex]!.element.getComputedTextLength() > misses[missIndex]!.maximumWidth);
  for (const missIndex of tooWide) {
    const shorter = `${results[missIndex]!.slice(0, -2).trimEnd()}…`;
    results[missIndex] = shorter;
    misses[missIndex]!.element.textContent = shorter;
  }
  misses.forEach(({ key }, missIndex) => {
    const result = results[missIndex];
    if (result === null || result === undefined) return;
    fitted.set(key, result);
    if (fitted.size > CACHE_MAXIMUM) fitted.delete(fitted.keys().next().value!);
  });
  return measuredAll;
}
