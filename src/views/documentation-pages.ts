/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The way between the two pages of DOCUMENTATION: the SCHEMATIC and the API (Application Programming Interface) REFERENCE.
 *
 * Why: the user asked for it (user, 2026-12-26: "documentation should start in the schematic then have a button to the
 * API reference and in the API reference it should have a link to the schematic"). Each page covers the racks, so each
 * one carries its own way to the other.
 *
 * Used by: views/schematic-view.ts, views/reference-view.ts.
 */

/** The most frames that the focus waits for the other page to show: a view loads its code on its first show. */
const FOCUS_FRAMES = 600;

/**
 * Shows the documentation page `view` in the rack that holds the other one, then gives the keyboard focus to `target`
 * on it, so that a person who works from the keyboard does not start again at the top of the page.
 */
export function showDocumentationPage(view: 'schematic' | 'reference', target: string): void {
  (window as unknown as { xtmShowDocumentation?: (name: string) => void }).xtmShowDocumentation?.(view);
  let frames = 0;
  const seek = (): void => {
    const element = document.querySelector<HTMLElement>(target);
    if (element?.getClientRects().length && getComputedStyle(element).visibility !== 'hidden') element.focus();
    else if (++frames < FOCUS_FRAMES) requestAnimationFrame(seek);
  };
  requestAnimationFrame(seek);
}
