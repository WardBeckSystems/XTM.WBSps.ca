/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The blank panels and fillers of The Rack.
 *
 * Why it is a separate file: the blanks are one job with one rule (see blanks()). rack-ratio.ts fits the rack and
 * then calls blanks() with the pieces of each bay. Used by: rack-ratio.ts.
 */

/** One piece in a bay: a module, or a group that stays together, and its width in modules. */
export interface Piece { el: Element; u: number; /** The break that the piece's display: contents wrapper asks for. */ brk?: string; }

/** The HTML of one blank panel: one module wide, with the face, the trims and a screw. */
const BLANK = '<div class="wbs-mod rack-blank" aria-hidden="true"><div class="wbs-mod-top"><span></span><i class="wbs-screw"></i><span></span></div></div>';
/**
 * Puts the blank panels into the bays of a stage. It uses one rule on all racks, tabs, themes and windows.
 *
 * Why: the user asked for one rule (user, 2026-12-09: "what is up with the filler modules… overhaul it so it's the
 * same no matter what"). The rule:
 * 1. Measure each row as drawn: the real widths of its pieces. A crosspoint table or an SVG lane can be wider than
 *    its count of modules.
 * 2. Fill the free space of a row with as many whole blanks as fit. Each blank is exactly one module wide (the
 *    module's face, trims and screws). A blank is never stretched or made smaller.
 * 3. Put the remaining space (less than one module) into one filler at the end of the row: a plain plate, no screws.
 * 4. Fill the rows of a tab under its last piece with whole rows of blanks, each with its filler.
 *
 * The blanks go after the modules (left anchor). A rack with data-rack-align="east" (Monitoring) has them before.
 * A rack with data-rack-align="centre" (the TIMER) has half on each side, with a filler at each end.
 * `cap` is the number of modules across; `rowsOf` gives the rows of each bay.
 */
export function blanks(bays: Element[], pieces: Piece[][], cap: number, rowsOf: number[], align = ''): void {
  const east = align === 'east';
  const make = (n: number, side: string) => {
    const t = document.createElement('template');
    t.innerHTML = BLANK.replace('rack-blank', `rack-blank rack-blank-${side}`).repeat(n) + `<i class="rack-blank rack-filler rack-filler-${side}"></i>`;
    return t.content;
  };
  // Do all the bays together, in three steps (#67, a trace 2026-12-11: a probe and a measure for each bay caused a
  // forced layout each).
  // 1. Writes: remove the old blanks and hide the spares.
  const live = bays.map((bay, i) => {
    bay.querySelectorAll(':scope .rack-blank').forEach((b) => b.remove());
    // Spares (data-rack-spare, user, 2026-12-08: "if there is ever 3 spaces … include the CM10 ball here"): a spare is
    // a module that fills the space of blanks when a one-row rack has that much free space after the piece before it.
    // Else it is hidden.
    const spares = [...bay.querySelectorAll<HTMLElement>('[data-rack-spare]')];
    spares.forEach((sp) => { sp.style.display = 'none'; });
    return { bay, i, spares, rows: rowsOf[i] };
  }).filter((b) => pieces[b.i].length);
  if (!live.length) return;
  // The spares that show (first read the pieces before them, then write).
  const standing = live.map(({ i, spares, rows }) => {
    if (rows !== 1) return [];
    let free = cap - pieces[i].reduce((a, p) => a + p.u, 0);
    return spares.filter((sp) => {
      const u = Math.max(1, +(sp.dataset.rackUnits || 1)), prev = sp.previousElementSibling;
      if (free < u || !prev || prev.classList.contains('rack-spill') || getComputedStyle(prev).display === 'none') return false;
      free -= u;
      return true;
    });
  });
  standing.flat().forEach((sp) => { sp.style.display = ''; });
  // 2. Reads, in one layout: the width of one blank (one probe for the stage), the width of each bay, and the rows
  //    of each bay from the real widths of its pieces (and the spares that show).
  const probe = make(1, 'r').firstElementChild as HTMLElement;
  live[0].bay.append(probe);
  const { width: mw, height: mh } = probe.getBoundingClientRect();
  const plans = live.map(({ bay, i, rows }, k) => {
    const W = bay.clientWidth;
    const shown = [...pieces[i].map((p) => ({ el: p.el as HTMLElement, brk: (p.brk ?? p.el.getAttribute('data-rack-break')) === 'rack' })),
      ...standing[k].map((el) => ({ el, brk: false }))];
    const rowEnds: { after: HTMLElement; next: HTMLElement | null; px: number }[] = [];
    let px = 0, last: HTMLElement | null = null;
    for (const p of shown) {
      const w = p.el.getBoundingClientRect().width;
      if (last && (px + w > W + 1 || p.brk)) { rowEnds.push({ after: last, next: p.el, px }); px = 0; }
      px += w; last = p.el;
    }
    rowEnds.push({ after: last!, next: null, px });
    return { bay, rows, W, rowEnds };
  });
  probe.remove();
  if (!mw) return;
  // 3. Writes: the blanks.
  for (const { bay, rows, W, rowEnds } of plans) {
    if (!W || rowEnds.length > rows || rowEnds.some((r) => r.px > W + 1)) continue; // Too wide: the bay scrolls and gets no blanks.
    const fit = (used: number) => Math.max(0, Math.floor((W - used) / mw + 0.001));
    rowEnds.forEach((r, k) => {
      const n = fit(r.px);
      if (r.next) { r.next.parentElement?.insertBefore(make(n, 'b'), r.next); return; } // A row that breaks early.
      if (east && rows === 1) { bay.prepend(make(n, 'l')); return; }
      if (align === 'centre' && rows === 1) { const h = Math.floor(n / 2); bay.prepend(make(h, 'l')); bay.append(make(h, 'r')); return; }
      bay.append(make(n, 'r'));
      // Whole rows of blanks under the last piece, each with its filler.
      for (let q = k + 1; q < rows; q++) bay.append(make(fit(0), 'r'));
    });
    // A filler has the height of a blank (not the full height of the bay).
    bay.querySelectorAll<HTMLElement>(':scope .rack-filler').forEach((f) => { f.style.height = `${mh}px`; });
  }
}
