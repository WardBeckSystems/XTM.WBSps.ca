/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lays out the foot title of each module: the text that tells what the module does, on the line of the foot screw.
 *
 * Why: the user asked for this layout (user, 2026-12-06: "this title should try to be 1 line bottom right. if 2 split
 * it left right. center on the 1/4 and 3/4 spacing"). When the title fits the right half, it is one line, centred
 * on the 3/4 of the module. When it does not fit, the code splits it at the word nearest its middle. The first half
 * is centred on the 1/4 and the second half on the 3/4. The screw is between them
 * (css/components/wbs-modules.css .wbs-mod-does).
 *
 * Why a separate file: all racks use the same layout after they fit.
 * Used by: src/app/rack-ratio.ts and Browser.WBSps.ca/web/index.ts.
 */

import { englishText } from '../../Rosetta.WBSps.ca/web/rosetta';

/** Escapes text for HTML. Why: the title text goes back into innerHTML. */
const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * Lays out each foot title under `root`. Call it after a layout, because it measures the titles.
 *
 * Why: a rack shows many titles. The function writes all, then reads all, then writes all. This gives one layout
 * for all titles of the rack, not one layout for each title (#67, a trace 2026-12-11: approx. 380 ms for each
 * change of view).
 */
export function layoutFootTitles(root: ParentNode = document): void {
  // Do not change hidden titles. Their rack lays them out again when it fits on show.
  // Do not change masked titles (rack-ratio.ts liftMasks). A measurement in a mask lays out the whole module.
  const els = Array.from(root.querySelectorAll<HTMLElement>('.wbs-mod-does')).filter((el) => !el.closest('.rack-mask') && el.offsetWidth > 0);
  // 1. Set each title back to one line. Use the text as it was last written. A module that writes its title again
  //    writes plain text. Keep the English text: the page can show a translation (Rosetta.WBSps.ca/web/rosetta.ts),
  //    and the spans get the translation when they go in.
  const plain = els.map((el) => {
    const t = el.classList.contains('does-split') && el.dataset.does ? el.dataset.does : englishText(el).trim();
    el.dataset.does = t;
    return t;
  });
  els.forEach((el, i) => {
    el.classList.remove('does-split');
    el.style.fontSize = '';
    if (el.innerHTML !== esc(plain[i])) el.textContent = plain[i];
  });
  // 2. Find the titles that are too long for one line.
  const over = els.map((el) => el.scrollWidth > el.clientWidth + 0.5);
  // 3. Split these titles. A " / " is the split point (COMP / LIMITER → COMP | LIMITER; the screw replaces the
  //    slash). If there is no slash, split at the word nearest the middle. One long word stays in the right half,
  //    cut short.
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
  // 4. A title still too long (a half with one long word: FEEDBACK | SUPPRESSOR, AMBIENT | COMPENSATOR on a module one
  //    unit wide; or one long word alone) takes smaller letters until it fits, down to 70 %; nothing is cut short
  //    then. Read all, then write all (one layout). Why: the M401F and M417 titles were cut ("SUPPRESS…",
  //    "COMPENS…"), and the shared layout must not change a title that fits.
  const parts = els.map((el, i) => (over[i] ? (el.classList.contains('does-split') ? Array.from(el.children) as HTMLElement[] : [el]) : []));
  const fit = parts.map((ps) => ps.reduce((m, p) => {
    const cs = getComputedStyle(p), pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const room = p.clientWidth - pad, need = p.scrollWidth - pad;
    return need > room + 0.5 && need > 0 ? Math.min(m, room / need) : m;
  }, 1));
  const px = els.map((el, i) => (fit[i] < 1 ? parseFloat(getComputedStyle(el).fontSize) : 0));
  els.forEach((el, i) => {
    if (fit[i] < 1) el.style.fontSize = `${(px[i] * Math.max(0.7, fit[i] * 0.98)).toFixed(2)}px`;
  });
}
