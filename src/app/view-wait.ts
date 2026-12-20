/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LOADING on a dot screen in the empty bucket of a view whose code is not in yet, or DID (Data Identifier) NOT LOAD with a key.
 *
 * Why: the code of a view loads on its first show (lazy-mount.ts, #100). On a slow machine or network the bucket was
 * empty with no sign, and it stayed empty when the load failed.
 * - LOADING shows after WAIT_MS only: a view that opens at once does not flash it.
 * - It lies over the bucket and takes no room (css/components/view-wait.css), so nothing moves when the modules come.
 *
 * Used by: lazy-mount.ts mountNow, for all the views. Why not a file that loads when it is needed: it must show when
 * files do not load.
 */
import '../../css/components/view-wait.css';
import { dotName } from '../views/xtm/lib/dot-name';

/** How long a bucket can be empty before it says LOADING, milliseconds. */
const WAIT_MILLISECONDS = 1000;

/** Puts the strip with `text` in the stage, and TRY AGAIN beside it when `again` is given. */
function show(element: HTMLElement, text: string, again?: () => void): () => void {
  const strip = document.createElement('div');
  strip.className = 'view-wait';
  strip.setAttribute('role', 'status');
  strip.innerHTML = dotName(text, text.length) + (again ? '<button type="button" class="wbs-key">TRY AGAIN</button>' : '');
  strip.querySelector('button')?.addEventListener('click', () => again!());
  element.classList.add('view-waits');
  element.append(strip);
  return () => { strip.remove(); element.classList.remove('view-waits'); };
}

/**
 * Says LOADING in the stage after WAIT_MS. Gives the function that ends it.
 * `css` is the wait for the main stylesheet, or null: the strip has its style only after it.
 */
export function sayLoading(element: HTMLElement, css: Promise<unknown> | null): () => void {
  let off = () => {}, done = false;
  const say = () => { if (!done) off = show(element, 'LOADING'); };
  const timer = setTimeout(() => { if (css) void css.then(say); else say(); }, WAIT_MILLISECONDS);
  return () => { done = true; clearTimeout(timer); off(); };
}

/** Says DID NOT LOAD in the stage, with the key TRY AGAIN. The key takes the strip away and calls `again`. */
export function sayFailed(element: HTMLElement, again: () => void): void {
  const off = show(element, 'DID NOT LOAD', () => { off(); again(); });
}
