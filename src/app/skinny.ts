/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The skinny window: a tall, narrow browser (html.xtm-skinny) stacks the loudness view in three rows: the meters and
 * the POD-22; the vertical VU (Volume Unit) meters hard left, the POD-22's 1-2 LED pair beside them and the coffee cup; the loudness scope
 * over the rest.
 *
 * Why: side by side, the VUs left the scope 80 pixels (user, 2026-12-14: "when the site is super tall the module aluminum
 * extrusion go away and things get tight, the meters go sticky west", "3 rows, meters and pod 22 / vertical vu and
 * coffee cup, loudness at the bottom when very skinny vertical").
 * The vertical VUs rise over the left end of the POD-22, its INFINITE SILENCE lamps (user, 2026-12-21: "the vertical VU
 * meter can be on top of the infinite silence so that gets shut off"): --sk-lift is how far they rise.
 * Used by: src/app.ts, after the rack switcher. Style: css/layout/skinny.css.
 */

/** Skinny: at most 700 pixels wide and at least half as tall again as it is wide. */
const SKINNY = '(max-width: 700px) and (max-aspect-ratio: 2/3)';

/** Starts the watch on the window's shape and on the loudness view. Why: the 1-2 pair and the cup move only while both hold. */
export function initialiseSkinny(): void {
  const root = document.documentElement;
  const stage = document.getElementById('dbfsStage');
  const pod = document.getElementById('pod22Wrap');
  if (!stage || !pod) return;
  const media = matchMedia(SKINNY);
  const row = document.createElement('div');
  row.className = 'sk-leds';

  /** Measures how far under the top of the POD-22 the VUs stand, and gives the style that distance to rise. */
  const lift = (): void => {
    const vu = stage.querySelector<HTMLElement>('.dbfs-vu-mod');
    if (!vu || !root.classList.contains('xtm-skinny') || !vu.offsetHeight) return;
    // the window may be drawn larger or smaller (app/ui-scale.ts): the style counts before that scale
    const scale = vu.getBoundingClientRect().height / vu.offsetHeight;
    const rise = (vu.getBoundingClientRect().top - pod.getBoundingClientRect().top) / scale + parseFloat(getComputedStyle(vu).paddingTop);
    root.style.setProperty('--sk-lift', `${Math.max(0, Math.round(rise))}px`);
  };
  const sizes = new ResizeObserver(lift);
  sizes.observe(pod);
  sizes.observe(stage);

  const place = (): void => {
    const skinny = media.matches && root.classList.contains('xtm-side1');
    if (root.classList.contains('xtm-skinny') !== skinny) root.classList.toggle('xtm-skinny', skinny);
    const vu = stage.querySelector('.dbfs-vu-mod');
    const shown = skinny && !!vu && stage.style.display !== 'none' && !stage.classList.contains('xtm-parked');
    const strip = pod.querySelector(':scope > .p22-51');
    const pair = row.querySelector('.p22m-pair');
    const cup = row.querySelector('.wbs-cup');
    if (!shown) { // back where they were: the pair first in the strip, the cup after it
      if (pair) { if (strip && strip.childElementCount < 3) strip.prepend(pair); else pair.remove(); }
      if (cup) { if (pod.querySelector(':scope > .wbs-cup')) cup.remove(); else pod.append(cup); }
      row.remove();
      return;
    }
    if (row.parentElement !== vu) vu.append(row);
    requestAnimationFrame(lift);
    // a strip with all its three pairs still has 1-2 (the first time, or the view built it again)
    if (strip && strip.childElementCount === 3) { pair?.remove(); row.prepend(strip.firstElementChild!); }
    const fresh = pod.querySelector(':scope > .wbs-cup');
    if (fresh) { cup?.remove(); row.append(fresh); }
  };

  media.addEventListener('change', place);
  new MutationObserver(place).observe(root, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(place).observe(stage, { attributes: true, attributeFilter: ['class', 'style'] });
  new MutationObserver(place).observe(pod, { childList: true });
  place();
}
