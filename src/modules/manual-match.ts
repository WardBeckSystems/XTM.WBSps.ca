/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds the control of a manual entry on the face of a module.
 *
 * Why apart: the help puts a number on each control, the hover asks the other way round, and tools/check-manuals.mjs
 * runs the same rule in a page of the build. It has no import, so the tool can put it into the page as it is.
 * Used by: module-manual.ts, tools/check-manuals.mjs.
 */

/** What a person can operate or read by name on a face. */
const NAMED = 'button, select, input, textarea, a[href], [role=button], [role=slider], [role=switch], [role=tab], [role=meter], [role=img], [data-ir-key], [title], [aria-label]';

/** A label as it is compared: capitals, letters, digits and signs, one space between words. */
export const comparedLabel = (text: string | null | undefined): string => (text ?? '').split('\n')[0]!.toUpperCase().replace(/\s+/g, ' ').trim();

/** All names that an element answers to. The hover card takes the title away for a time, so a held one counts too. */
function labelsOf(element: Element): string[] {
  const field = element as HTMLElement;
  return [field.dataset?.irKey, element.getAttribute('aria-label'), element.getAttribute('title'), element.textContent].map(comparedLabel).filter(Boolean);
}

/** True when the element has a place on the screen. */
const isShown = (element: Element): boolean => {
  const bounds = element.getBoundingClientRect();
  return bounds.width > 1 && bounds.height > 1 && getComputedStyle(element).visibility !== 'hidden';
};

/** The element that holds the whole module. A module of the router is a column of a table, and its face is the head of that column. */
export const faceRoot = (face: Element): Element => (face.matches('th') ? face.closest('table') ?? face : face);

/** Gives the elements of a module that `selector` finds: for a column, only those under or in its head. */
function withinFace(face: Element, selector: string): Element[] {
  const root = faceRoot(face), found = [...root.querySelectorAll(selector)];
  if (root === face) return found;
  const head = face.getBoundingClientRect();
  return found.filter((element) => {
    const bounds = element.getBoundingClientRect(), middle = bounds.left + bounds.width / 2;
    return bounds.width > 0 && middle >= head.left && middle <= head.right;
  });
}

/** True when `wanted` is a CSS (Cascading Style Sheets) selector: it starts with a dot, a hash or a square bracket. */
const isSelector = (wanted: string): boolean => /^[.#[]/.test(wanted);

/** Gives the elements of `face` that `control` names: those on the screen, else those that are hidden. */
export function elementsOf(face: Element, control: { name: string; match?: string[] }): Element[] {
  for (const wanted of control.match?.length ? control.match : [control.name]) {
    let found: Element[];
    if (isSelector(wanted)) {
      try { found = withinFace(face, wanted); } catch { found = []; }
    } else {
      const label = comparedLabel(wanted), named = withinFace(face, NAMED);
      found = named.filter((element) => labelsOf(element).includes(label));
      if (!found.length) found = named.filter((element) => labelsOf(element).some((own) => own.startsWith(label) && !/[\p{L}\p{N}]/u.test(own.charAt(label.length))));
    }
    const shown = found.filter(isShown);
    if (shown.length) return shown;
    if (found.length) return found;
  }
  return [];
}

/** Gives the place in `controls` of the control that `target` belongs to, or -1. The innermost element wins. */
export function controlAt(face: Element, controls: { name: string; match?: string[] }[], target: Element): number {
  let best = -1, inner: Element | null = null;
  controls.forEach((control, place) => {
    for (const element of elementsOf(face, control)) {
      if (element.contains(target) && (!inner || (inner !== element && inner.contains(element)))) { best = place; inner = element; }
    }
  });
  return best;
}
