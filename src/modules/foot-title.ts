/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What a module does, at its foot on the screw's line (user, 2026-12-06: "this title should try to be 1 line bottom
 * right. if 2 split it left right. center on the 1/4 and 3/4 spacing"): one line centred on the module's 3/4 when
 * it fits the right half; else split at the word nearest its middle, the first half centred on the 1/4, the rest on
 * the 3/4, the screw between them (css/components/wbs-modules.css .wbs-mod-does).
 */

import { englishText } from '../../Rosetta.WBSps.ca/web/rosetta';

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Lay out every foot title under `root` (after a layout: it measures). Write all, read all, write all: one layout
 *  for every title of the rack, not one each (#67, a trace 2026-12-11: ~380 ms a view switch) */
export function layoutFootTitles(root: ParentNode = document): void {
  // hidden ones are left as they are (laid out again when their rack is fitted on show)
  // and masked ones too (rack-ratio.ts liftMasks: measuring inside a mask would lay its whole module out)
  const els = Array.from(root.querySelectorAll<HTMLElement>('.wbs-mod-does')).filter((el) => !el.closest('.rack-mask') && el.offsetWidth > 0);
  // 1. each back to its one line (the text as last written: a module that rewrites its title writes plain text again;
  //    in English: the page may show it translated, Rosetta.WBSps.ca/web/rosetta.ts, the spans translated as they go in)
  const plain = els.map((el) => {
    const t = el.classList.contains('does-split') && el.dataset.does ? el.dataset.does : englishText(el).trim();
    el.dataset.does = t;
    return t;
  });
  els.forEach((el, i) => {
    el.classList.remove('does-split');
    if (el.innerHTML !== esc(plain[i])) el.textContent = plain[i];
  });
  // 2. which run over
  const over = els.map((el) => el.scrollWidth > el.clientWidth + 0.5);
  // 3. those split: " / " is the split itself (COMP / LIMITER → COMP | LIMITER, the screw for the slash), else at the
  //    word nearest its middle; one long word keeps the right half, cut short
  els.forEach((el, i) => {
    if (!over[i]) return;
    const t = plain[i];
    const slash = t.split(/\s*\/\s*/);
    let l: string, r: string;
    if (slash.length === 2 && slash[0] && slash[1]) [l, r] = slash;
    else {
      const words = t.split(/\s+/);
      if (words.length < 2) return;
      let best = 1, diff = Infinity;
      for (let k = 1; k < words.length; k++) {
        const d = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length);
        if (d < diff) { diff = d; best = k; }
      }
      l = words.slice(0, best).join(' '); r = words.slice(best).join(' ');
    }
    el.classList.add('does-split');
    el.innerHTML = `<span class="does-l">${esc(l)}</span><span class="does-r">${esc(r)}</span>`;
  });
}
