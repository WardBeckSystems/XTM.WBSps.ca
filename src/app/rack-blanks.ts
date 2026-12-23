/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The blank panels and fillers of The Rack.
 *
 * Why it is a separate file: the blanks are one job with one rule (see blanks()). rack-ratio.ts fits the rack and
 * then calls blanks() with the pieces of each bay, or blanksAll() for all the stages of a frame. Used by: rack-ratio.ts.
 */

/** One piece in a bay: a module, or a group that stays together, and its width in modules. */
export interface Piece { element: Element; units: number; /** The break that the piece's display: contents wrapper asks for. */ rackBreak?: string; }

/** The HTML (HyperText Markup Language) of one blank panel: one module wide, with the face, the trims and a screw. */
const BLANK = '<div class="wbs-mod rack-blank" aria-hidden="true"><div class="wbs-mod-top"><span></span><i class="wbs-screw"></i><span></span></div></div>';
/**
 * Puts the blank panels into the bays of a stage. It uses one rule on all racks, tabs, themes and windows.
 *
 * Why: the user asked for one rule (user, 2026-12-09: "what is up with the filler modules… overhaul it so it's the
 * same no matter what"). The rule:
 * 1. Measure each row as drawn: the real widths of its pieces. A crosspoint table or an SVG (Scalable Vector Graphics) lane can be wider than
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
  blanksAll([{ bays, pieces, cap, rowsOf, align }]);
}

/** The blanks of one stage: the arguments of blanks(). */
export interface BlankJob { bays: Element[]; pieces: Piece[][]; cap: number; rowsOf: number[]; align?: string }

/**
 * Puts the blank panels into the bays of many stages at once (the rule is at blanks()).
 *
 * Why: XTM.WBSps.ca#46 (perf-launch, 2026-12-13): rack-ratio.ts fitted each stage of a frame and called blanks() for
 * it. Each call wrote (removed the old blanks), then read (a probe's size): one forced style recalc and layout of the
 * whole page per stage, 0.3-0.6 s at launch. Now all the writes of all the stages come first, then all the reads (one
 * style recalc and one layout), then all the writes.
 */
export function blanksAll(jobs: BlankJob[]): void {
  const make = (count: number, side: string) => {
    const template = document.createElement('template');
    template.innerHTML = BLANK.replace('rack-blank', `rack-blank rack-blank-${side}`).repeat(count) + `<i class="rack-blank rack-filler rack-filler-${side}"></i>`;
    return template.content;
  };
  // 1. Writes: remove the old blanks and hide the spares.
  const each = jobs.map(({ bays, pieces, rowsOf }) => bays.map((bay, bayIndex) => {
    bay.querySelectorAll(':scope .rack-blank').forEach((blank) => blank.remove());
    // Spares (data-rack-spare, user, 2026-12-08: "if there is ever 3 spaces … include the CM10 ball here"): a spare is
    // a module that fills the space of blanks when a one-row rack has that much free space after the piece before it.
    // Else it is hidden.
    const spares = [...bay.querySelectorAll<HTMLElement>('[data-rack-spare]')];
    spares.forEach((sp) => { sp.style.display = 'none'; });
    return { bay, bayIndex, spares, rows: rowsOf[bayIndex] };
  }).filter((bayJob) => pieces[bayJob.bayIndex].length));
  // The spares that show (first read the pieces before them, then write).
  const standing = each.map((live, stageIndex) => live.map(({ bayIndex, spares, rows }) => {
    if (rows !== 1) return [];
    let free = jobs[stageIndex].cap - jobs[stageIndex].pieces[bayIndex].reduce((sum, piece) => sum + piece.units, 0);
    return spares.filter((sp) => {
      const units = Math.max(1, +(sp.dataset.rackUnits || 1)), previous = sp.previousElementSibling;
      if (free < units || !previous || previous.classList.contains('rack-spill') || getComputedStyle(previous).display === 'none') return false;
      free -= units;
      return true;
    });
  }));
  standing.flat(2).forEach((sp) => { sp.style.display = ''; });
  // 2. Reads, in one layout: the width of one blank (one probe for each stage: its zoom), the width of each bay, and
  //    the rows of each bay from the real widths of its pieces (and the spares that show).
  const probes = each.map((live) => {
    if (!live.length) return null;
    const probe = make(1, 'r').firstElementChild as HTMLElement;
    live[0].bay.append(probe);
    return probe;
  });
  const sized = each.map((live, stageIndex) => {
    const probe = probes[stageIndex];
    if (!probe) return null;
    const { width: blankWidth, height: blankHeight } = probe.getBoundingClientRect();
    const plans = live.map(({ bay, bayIndex, rows }, bayPosition) => {
      const bayWidth = bay.clientWidth;
      const shown = [...jobs[stageIndex].pieces[bayIndex].map((piece) => ({ element: piece.element as HTMLElement, rackBreak: ['rack', 'page'].includes(piece.rackBreak ?? piece.element.getAttribute('data-rack-break') ?? '') })), // a new page starts a new row too (user, 2026-12-22: the second INTERCOM panel's M451 began in the middle of the first row)
        ...standing[stageIndex][bayPosition].map((element) => ({ element, rackBreak: false }))];
      const rowEnds: { after: HTMLElement; next: HTMLElement | null; usedWidth: number }[] = [];
      let usedWidth = 0, last: HTMLElement | null = null;
      for (const piece of shown) {
        const width = piece.element.getBoundingClientRect().width;
        if (last && (usedWidth + width > bayWidth + 1 || piece.rackBreak)) { rowEnds.push({ after: last, next: piece.element, usedWidth }); usedWidth = 0; }
        usedWidth += width; last = piece.element;
      }
      rowEnds.push({ after: last!, next: null, usedWidth });
      return { bay, rows, bayWidth, rowEnds };
    });
    return { blankWidth, blankHeight, plans };
  });
  probes.forEach((probe) => probe?.remove());
  // 3. Writes: the blanks.
  sized.forEach((size, stageIndex) => {
    if (!size || !size.blankWidth) return;
    const { blankWidth, blankHeight, plans } = size, align = jobs[stageIndex].align ?? '', east = align === 'east';
    for (const { bay, rows, bayWidth, rowEnds } of plans) {
      if (!bayWidth || rowEnds.length > rows || rowEnds.some((rowEnd) => rowEnd.usedWidth > bayWidth + 1)) continue; // Too wide: the bay scrolls and gets no blanks.
      const fit = (used: number) => Math.max(0, Math.floor((bayWidth - used) / blankWidth + 0.001));
      rowEnds.forEach((rowEnd, rowIndex) => {
        const count = fit(rowEnd.usedWidth);
        if (rowEnd.next) { rowEnd.next.parentElement?.insertBefore(make(count, 'b'), rowEnd.next); return; } // A row that breaks early.
        if (east && rows === 1) { bay.prepend(make(count, 'l')); return; }
        if (align === 'centre' && rows === 1) { const half = Math.floor(count / 2); bay.prepend(make(half, 'l')); bay.append(make(half, 'r')); return; }
        bay.append(make(count, 'r'));
        // Whole rows of blanks under the last piece, each with its filler.
        for (let moreRow = rowIndex + 1; moreRow < rows; moreRow++) bay.append(make(fit(0), 'r'));
      });
      // A filler has the height of a blank (not the full height of the bay).
      bay.querySelectorAll<HTMLElement>(':scope .rack-filler').forEach((filler) => { filler.style.height = `${blankHeight}px`; });
    }
  });
}
