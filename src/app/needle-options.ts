/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The needle TYPE and COLOUR selects of the VU (Volume Unit) and the PPM (Peak Programme Meter): kept in localStorage, put on the body
 * (data-vu-needle-type …) for views/xtm/meter/needle-pick.ts, and the meters drawn again on a change.
 *
 * Why: user, 2026-12-13: "needle type and colour is missing here.... there should be black white orange and red".
 * Used by: src/app.ts.
 */
import type { AppContext } from './app-context';

/** The four selects: id → body dataset key. */
const PICKS: [string, string][] = [
  ['selectVuNeedleType', 'vuNeedleType'], ['selectVuNeedleColor', 'vuNeedleColor'],
  ['selectPpmNeedleType', 'ppmNeedleType'], ['selectPpmNeedleColor', 'ppmNeedleColor'],
];

/** Restores the needle picks and connects their selects. Why: the shells read the body when they build. */
export function initialiseNeedleOptions(context: AppContext): void {
  for (const [id, key] of PICKS) {
    const store = `xtm.needle.${key}`;
    let value = 'auto';
    try { value = localStorage.getItem(store) || 'auto'; } catch (_) {}
    document.body.dataset[key] = value;
    const selector = document.getElementById(id) as HTMLSelectElement | null;
    if (!selector) continue;
    selector.value = value;
    selector.addEventListener('change', () => {
      document.body.dataset[key] = selector.value;
      try { localStorage.setItem(store, selector.value); } catch (_) {}
      context.view.isBuilt = false;
    });
  }
}
