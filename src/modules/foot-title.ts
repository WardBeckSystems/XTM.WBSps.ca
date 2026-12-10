/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What a module does, at its foot on the screw's line (user, 2026-12-06: "this title should try to be 1 line bottom
 * right. if 2 split it left right. center on the 1/4 and 3/4 spacing"): one line centred on the module's 3/4 when
 * it fits the right half; else split at the word nearest its middle, the first half centred on the 1/4, the rest on
 * the 3/4, the screw between them (css/components/wbs-modules.css .wbs-mod-does).
 */

import { englishText } from '../../Rosetta.WBSps.ca/web/rosetta';

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Lay out every foot title under `root` (after a layout: it measures). */
export function layoutFootTitles(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('.wbs-mod-does').forEach((el) => {
    if (!el.offsetWidth) return;
    // the text as last written (a module that rewrites its title writes plain text again)
    // (in English: the page may show it translated, Rosetta.WBSps.ca/web/rosetta.ts; the spans are translated again as they go in)
    const plain = el.classList.contains('does-split') && el.dataset.does ? el.dataset.does : englishText(el).trim();
    el.dataset.does = plain;
    el.classList.remove('does-split');
    if (el.innerHTML !== esc(plain)) el.textContent = plain;
    if (el.scrollWidth <= el.clientWidth + 0.5) return; // one line, bottom right
    // a " / " is the split itself (COMP / LIMITER → COMP | LIMITER, the screw for the slash)
    const slash = plain.split(/\s*\/\s*/);
    if (slash.length === 2 && slash[0] && slash[1]) {
      el.classList.add('does-split');
      el.innerHTML = `<span class="does-l">${esc(slash[0])}</span><span class="does-r">${esc(slash[1])}</span>`;
      return;
    }
    const words = plain.split(/\s+/);
    if (words.length < 2) return; // one long word: it keeps the right half, cut short
    let best = 1, diff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
      if (d < diff) { diff = d; best = i; }
    }
    el.classList.add('does-split');
    el.innerHTML = `<span class="does-l">${esc(words.slice(0, best).join(' '))}</span><span class="does-r">${esc(words.slice(best).join(' '))}</span>`;
  });
}
