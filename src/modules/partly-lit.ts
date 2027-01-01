/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * "Partly on": the state of a key or a lamp that is true for only some of its parts (XTM (Ward-Beck XTM console) #409).
 *
 * Why: a state that is true for some of its parts must not look on, and must not look off. A key that speaks for many
 * things (TALK to all lines, SAFE for the selected tracks, a bucket of modules) was dark while some of them were on.
 * One shared state for every key and lamp: lit in its own colour, with its upper left corner cut away, and the word
 * PARTLY in the tooltip. The cut is a shape, so it needs no colour and no motion. It is not inverted: inverted dots
 * mean error or offline (XTM #428).
 *
 * - The page works the state out from the parts. Nothing is stored, and no parameter gets a third value.
 * - A partly lit element never has the class `active` or `lit`: other code reads those as on.
 * - A press on a partly lit key turns all parts on; the next press turns all off.
 * - `healthOf` (module-behaviour.ts) says how well the parts work; `litOf` says how many are on.
 *
 * The look is one rule in css/components/wbs-modules.css: [aria-pressed="mixed"], [aria-checked="mixed"] and .partly.
 * This file has no imports, so that a test and a module in its own repository can use it.
 *
 * Used by: src/modules/wbs-module.ts (key, selector), src/modules/insert-panel.ts, src/app/tap-choice-face.ts,
 * src/app/params-api-card.ts and the module faces.
 */

/** How lit a key or a lamp is: off, on, or on for only some of its parts. */
export type Lit = boolean | 'partly';

/**
 * Gives how lit a thing is from its parts: all on is on, none on is off, else partly. A part that is partly makes the
 * whole partly. No parts: off.
 */
export function litOf(parts: readonly Lit[]): Lit {
  if (!parts.length) return false;
  if (parts.every((part) => part === true)) return true;
  return parts.every((part) => part === false) ? false : 'partly';
}

/** Gives the value of aria-pressed (or aria-checked) for `lit`: a screen reader says "mixed" for partly. */
export function pressedOf(lit: Lit | undefined): 'true' | 'false' | 'mixed' {
  return lit === 'partly' ? 'mixed' : lit ? 'true' : 'false';
}

/** Gives the class of `lit`: `word` (the class that the control uses for on) when on, `partly` when partly, else ''. */
export function litClass(lit: Lit | undefined, word: 'active' | 'lit'): string {
  return lit === 'partly' ? 'partly' : lit ? word : '';
}

/** Gives the tooltip of a partly lit control: the title, the word PARTLY and the count ("TALK to all: PARTLY, 3 of 5"). */
export function partlyTitle(title: string, on: number, all: number): string {
  return `${title}: PARTLY, ${on} of ${all}`;
}

/** Writes how lit `element` is: aria-pressed, and the class `word` or `partly`. It writes only what changed. */
export function setLit(element: Element | null | undefined, lit: Lit, word: 'active' | 'lit' = 'active'): void {
  if (!element) return;
  const pressed = pressedOf(lit);
  if (element.getAttribute('aria-pressed') !== pressed) element.setAttribute('aria-pressed', pressed);
  if (element.classList.contains(word) !== (lit === true)) element.classList.toggle(word, lit === true);
  if (element.classList.contains('partly') !== (lit === 'partly')) element.classList.toggle('partly', lit === 'partly');
}
