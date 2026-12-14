/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The needle TYPE and COLOUR selects of the VU and the PPM: kept in localStorage, put on the body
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
export function initNeedleOptions(ctx: AppContext): void {
  for (const [id, key] of PICKS) {
    const store = `xtm.needle.${key}`;
    let v = 'auto';
    try { v = localStorage.getItem(store) || 'auto'; } catch (_) {}
    document.body.dataset[key] = v;
    const sel = document.getElementById(id) as HTMLSelectElement | null;
    if (!sel) continue;
    sel.value = v;
    sel.addEventListener('change', () => {
      document.body.dataset[key] = sel.value;
      try { localStorage.setItem(store, sel.value); } catch (_) {}
      ctx.view.isBuilt = false;
    });
  }
}
