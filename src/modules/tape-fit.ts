/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Makes the letters of each tape fill its piece.
 *
 * Why: the user asked for it (user, 2026-12-12: "this should consume the masking tape no matter the size", "biggest
 * possible"). The text of each tape gets the largest size that its piece holds, on one line or two (words stay
 * whole), whatever size the rack gave the piece. The fit runs when a tape comes into the page, when its piece changes
 * size, and when the tape style or the fonts change. When the height of a piece comes from its text (nothing to
 * fill), the piece keeps the size from its rack.
 *
 * Why a separate file: this is a layout watcher for the whole page, not the drawing of a tape. masking-tape.ts calls
 * initTapeFit one time when it loads.
 */
import { measure, mutate } from '../app/frame-batch';

/** The last fit of each piece: its text, size and style. Why: a piece that did not change is not measured again. */
const fitKey = new WeakMap<HTMLElement, string>();
/**
 * The fitted size for each `text|W|H|style`: the font size in pixels, or 0 for a piece that takes its height from its
 * text (nothing to fill). At most CACHE_MAX entries, the oldest go first.
 *
 * Why: the views draw their tapes again with innerHTML, so the same tape is a new element each time. Keyed by what
 * it says and the box it has, a drawn-again tape gets its size with no measure at all (XTM (Ward-Beck XTM console) issue #84, step 1).
 */
const sizeOf = new Map<string, number>();
/** The largest number of sizes kept. */
const CACHE_MAXIMUM = 2000;
/** Keeps `size` for `key`, and drops the oldest when the cache is full. */
const remember = (key: string, size: number) => {
  sizeOf.delete(key);
  sizeOf.set(key, size);
  if (sizeOf.size > CACHE_MAXIMUM) sizeOf.delete(sizeOf.keys().next().value!);
};

/** One piece being fitted: its text, the space it has, its measuring copy, and the search for the size. */
interface Fit {
  tape: HTMLElement; text: HTMLElement; key: string; width: number; height: number; low: number; high: number; copy: HTMLElement; lineHeight: number;
  /** The height of the ink of one line, in em (the CSS (Cascading Style Sheets) property --mtape-ink), or 0 when the line box holds the ink. */
  ink: number;
}

/**
 * Gives the box, off the page, where the copies of the letters are measured: fixed, hidden, `contain: strict`.
 *
 * Why: a measure in it lays out only the copies, not the page (XTM (Ward-Beck XTM console) issue #84, step 3). Before, each step of the search
 * laid out the whole document (approximately 50 milliseconds on a full XTM, 12 steps a flush: 0.6 s tasks).
 */
let box: HTMLElement | null = null;
const measureBox = (): HTMLElement => {
  if (box?.isConnected) return box;
  box = document.createElement('div');
  box.className = 'mtape-measure';
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;left:-20000px;top:0;width:4000px;height:4000px;visibility:hidden;pointer-events:none;contain:strict;overflow:hidden';
  document.body.appendChild(box);
  return box;
};

/** Sets the size of a fitted piece: a size a little below the largest that fits, words whole. */
const apply = (tape: HTMLElement, text: HTMLElement, size: number) => {
  // Keep the words whole, as measured (user, 2026-12-12: "PANTR / Y"). Use a size a little below the largest that
  // fits, so that the layout of the tape (its tilt, the spacing of its letters) never pushes a word onto its own line.
  if (size > 0) {
    text.style.overflowWrap = 'normal'; text.style.wordBreak = 'normal';
    text.style.fontSize = `${Math.floor(size * 0.97 * 10) / 10}px`;
  }
  tape.classList.remove('mtape-fitting');
};

/**
 * The content box (without padding) of each piece, as the ResizeObserver last gave it.
 *
 * Why: the ResizeObserver gives the box after the browser's own layout, at no cost. Before, each flush read
 * getComputedStyle + clientWidth/Height of every queued piece; the first of these reads laid out the whole page when
 * another script had just changed it (XTM (Ward-Beck XTM console) issue #84: `fitTapes` self approximately 0.8 s in a switch to #coms). The box is also
 * exact: clientWidth is rounded to a whole pixel, so a narrow tape (COMS "1 2 3", 35.1 pixels) was fitted to 35.6 pixels.
 */
const boxOf = new WeakMap<HTMLElement, { width: number; height: number }>();
/**
 * For each piece tested: true when it keeps its height without its text, false when its height comes from its text
 * (nothing to fill).
 *
 * Why: the test hides the text and lays out the page, and then the page is laid out again for the next read (in the
 * profile of a switch to #coms, most of the time of the fit). How a piece gets its height (its CSS) does not change
 * when its words or its size change, so each piece is tested one time. At the test, the fit uses the height without
 * the text (text that is too large can make the piece taller); after it, the ResizeObserver gives the height of the
 * fitted piece. A new tape style can change the CSS: then all are tested again.
 */
let ownHeight = new WeakMap<HTMLElement, boolean>();
/** The at most time of the measure of one frame, in milliseconds. Why: a long flush is a long task (XTM (Ward-Beck XTM console) issue #84, step 4). */
const FRAME_MILLISECONDS = 8;
/** The number of pieces measured in lockstep before the time is examined again. */
const CHUNK = 16;

/**
 * Sets the font size of the text of every piece in the list to the largest size that fits. Gives back the pieces
 * that it did not do in FRAME_MS: the caller does them in the next frame.
 *
 * Why this way: each measure on the page forces the browser to lay out the page. Here the boxes come from the
 * ResizeObserver (no read), the page is read only for the pieces not in the cache (one time for each piece its
 * height without its text, and the style of its letters), the search runs on copies in a box off the page
 * (measureBox), and the sizes are written in the write phase of frame-batch.ts. A piece seen before with the same words and box takes its size from the cache.
 */
function fitTapes(tapes: HTMLElement[]): HTMLElement[] {
  const startedAt = performance.now();
  const style = document.documentElement.dataset.tapeStyle ?? '';
  const done = (tape: HTMLElement) => mutate(() => tape.classList.remove('mtape-fitting'));
  // The pieces from the cache: no read of the page.
  const miss: Fit[] = [];
  for (const tape of tapes) {
    if (!tape.isConnected) continue;
    const text = tape.querySelector<HTMLElement>(':scope > .mtape-text');
    if (!text || tape.querySelector('.mtape-in')) { done(tape); continue; }
    // No box yet: the ResizeObserver gives it after the next layout, and queues the piece again.
    const box = boxOf.get(tape);
    if (!box || box.width < 4 || box.height < 4) continue;
    const key = `${text.textContent}|${box.width.toFixed(1)}|${box.height.toFixed(1)}|${style}`;
    if (fitKey.get(tape) === key) { done(tape); continue; }
    const known = sizeOf.get(key);
    if (known !== undefined) { fitKey.set(tape, key); mutate(() => apply(tape, text, known)); continue; }
    miss.push({ tape, text, key, width: box.width, height: box.height, low: 4, high: 4, copy: text, lineHeight: 0, ink: 0 });
  }
  // Does each new piece have its own height? Without the text, it keeps it. A piece that gets its size from its text
  // has nothing to fill. Write (hide all), read (all: one layout), write (show all).
  const test = miss.filter((fit) => !ownHeight.has(fit.tape));
  if (test.length) {
    const was = test.map((fit) => fit.text.style.display);
    for (const fit of test) fit.text.style.display = 'none';
    const bare = test.map((fit) => { const computed = getComputedStyle(fit.tape); return fit.tape.clientHeight - parseFloat(computed.paddingTop) - parseFloat(computed.paddingBottom); });
    test.forEach((fit, fitIndex) => {
      fit.text.style.display = was[fitIndex]!;
      ownHeight.set(fit.tape, bare[fitIndex]! >= fit.height * 0.6);
      if (ownHeight.get(fit.tape)) fit.height = bare[fitIndex]!;
    });
  }
  const fits = miss.filter((fit) => {
    if (ownHeight.get(fit.tape)) { fit.high = Math.max(5, fit.height); return true; }
    fitKey.set(fit.tape, fit.key); remember(fit.key, 0); done(fit.tape);
    return false;
  });
  // The pieces to measure, CHUNK at a time, until the time of the frame is used.
  let chunkStart = 0;
  while (chunkStart < fits.length && (chunkStart === 0 || performance.now() - startedAt < FRAME_MILLISECONDS)) {
    measureAll(fits.slice(chunkStart, chunkStart + CHUNK));
    chunkStart += CHUNK;
  }
  return fits.slice(chunkStart).map((fit) => fit.tape);
}

/**
 * Finds the size of each piece of the list (pieces not in the cache, with their own height) and queues the writes.
 *
 * Why a separate function: fitTapes calls it for each chunk, so that it can stop when the time of the frame is used.
 */
function measureAll(list: Fit[]): void {
  const fits = list;
  // The copies: the letters (the spans of masking-tape.ts letters()) with the font, spacing and case of the tape, as
  // wide as the piece, in the box off the page. The line height is kept as a ratio of the size.
  // Read the style of every tape first, then make the copies: a copy put in the page between two reads makes the
  // next getComputedStyle compute the styles again (#40).
  const css = fits.map((fit) => {
    const computed = getComputedStyle(fit.text), fontSize = parseFloat(computed.fontSize) || 16, lineHeight = parseFloat(computed.lineHeight);
    fit.lineHeight = Number.isFinite(lineHeight) ? lineHeight / fontSize : 0;
    // MYDO's drawn letters are taller than their line box (masking-tape.css --mtape-ink). Why: fitted to the line box
    // only, the tops and bottoms of the letters were cut off on a thin tape (the router's POD02 tapes).
    fit.ink = parseFloat(computed.getPropertyValue('--mtape-ink')) || 0;
    return `position:absolute;left:0;top:0;display:block;box-sizing:content-box;max-width:${fit.width}px;font-family:${computed.fontFamily};font-weight:${computed.fontWeight};font-style:${computed.fontStyle};font-stretch:${computed.fontStretch};letter-spacing:${computed.letterSpacing};word-spacing:${computed.wordSpacing};text-transform:${computed.textTransform};padding:${computed.padding};line-height:${fit.lineHeight ? fit.lineHeight : 'normal'};white-space:normal;overflow-wrap:normal;word-break:normal;overflow:visible`;
  });
  const box = measureBox();
  fits.forEach((fit, fitIndex) => {
    const copy = document.createElement('div');
    // The copy has the same letters as the tape: its spans and MYDO glyphs, not only its text (user, 2026-12-13: "the
    // label should not be so random in height"). Why: each MYDO glyph letter has a right margin of 0.07em. A copy of
    // the text only was narrower than the tape, so the fitted size was too large. The last letter then went onto a
    // second line, and the first line went up out of the top of the tape.
    copy.innerHTML = fit.text.innerHTML;
    copy.style.cssText = css[fitIndex]!;
    box.appendChild(copy);
    fit.copy = copy;
  });
  // Find the largest size whose layout fits: words whole, two lines maximum (the clamp of the tape). Each step writes
  // a size to every copy still searching, then reads them all.
  const tryAt = (list: Fit[], size: (fit: Fit) => number): boolean[] => {
    list.forEach((fit) => { fit.copy.style.fontSize = `${size(fit)}px`; });
    return list.map((fit) => {
      const trialSize = size(fit), lineHeight = fit.lineHeight ? fit.lineHeight * trialSize : (parseFloat(getComputedStyle(fit.copy).lineHeight) || trialSize * 1.1);
      const scrollHeight = fit.copy.scrollHeight;
      // The ink of the lines: the line boxes, with the last line as tall as its letters when they are taller.
      const inkHeight = fit.ink ? scrollHeight - lineHeight + Math.max(lineHeight, fit.ink * trialSize) : scrollHeight;
      return fit.copy.scrollWidth <= fit.width + 0.5 && inkHeight <= fit.height + 0.5 && scrollHeight <= lineHeight * 2 + 1;
    });
  };
  // The smallest size first: a piece where even that does not fit keeps it.
  const fitsAtLow = tryAt(fits, (fit) => fit.low);
  let open = fits.filter((_, fitIndex) => fitsAtLow[fitIndex]);
  for (let round = 0; round < 9 && open.length; round++) {
    open = open.filter((fit) => fit.high - fit.low > 0.4);
    if (!open.length) break;
    const mid = (fit: Fit) => (fit.low + fit.high) / 2;
    const fitsAtMiddle = tryAt(open, mid);
    open.forEach((fit, openIndex) => { const middle = mid(fit); if (fitsAtMiddle[openIndex]) fit.low = middle; else fit.high = middle; });
  }
  // Drop the copies (in the box off the page: no layout of the page), and queue the sizes for the write phase.
  for (const fit of fits) {
    fit.copy.remove();
    fitKey.set(fit.tape, fit.key);
    remember(fit.key, fit.low);
    const { tape, text, low } = fit;
    mutate(() => apply(tape, text, low));
  }
}

/**
 * Starts the watchers that fit each tape: a ResizeObserver on each piece, a MutationObserver for new pieces and new
 * text, and a watch on the tape style and the fonts.
 *
 * Why: masking-tape.ts calls it one time when it loads. Then no rack needs to fit its tapes itself.
 */
export function initialiseTapeFit(): void {
  if (typeof document === 'undefined' || typeof ResizeObserver === 'undefined') return;
  const pending = new Set<HTMLElement>();
  /** True while a flush is queued. */
  let asked = false;
  // Lazy off screen (XTM (Ward-Beck XTM console) issue #84, step 2): only the tapes on screen (or near it) are fitted. A tape in a hidden view waits
  // until it shows.
  const shown = new WeakSet<HTMLElement>();
  const waiting = new WeakSet<HTMLElement>();
  // The fit runs in the read phase of frame-batch.ts, with the reads of the other fitters: one layout for all. The
  // pieces it did not do in its time go to the next frame (a read queued in the read phase would run in this frame).
  const flush = () => {
    asked = false;
    const rest = fitTapes([...pending]);
    pending.clear();
    if (rest.length) { rest.forEach((tape) => pending.add(tape)); asked = true; requestAnimationFrame(() => measure(flush)); }
  };
  const queue = (tape: HTMLElement) => {
    if (typeof IntersectionObserver !== 'undefined' && !shown.has(tape)) { waiting.add(tape); return; }
    pending.add(tape); if (!asked) { asked = true; measure(flush); }
  };
  const intersectionObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => entries.forEach((entry) => {
    const tape = entry.target as HTMLElement;
    if (entry.isIntersecting) { shown.add(tape); if (waiting.has(tape)) { waiting.delete(tape); queue(tape); } } else shown.delete(tape);
  }), { rootMargin: '200px' });
  const resizeObserver = new ResizeObserver((entries) => entries.forEach((entry) => {
    const tape = entry.target as HTMLElement;
    boxOf.set(tape, { width: entry.contentRect.width, height: entry.contentRect.height });
    queue(tape);
  }));
  const seen = new WeakSet<HTMLElement>();
  const take = (root: ParentNode) => {
    const list = root instanceof HTMLElement && root.matches('.mtape') ? [root] : [];
    root.querySelectorAll?.<HTMLElement>('.mtape').forEach((tape) => list.push(tape));
    // The letters of a new piece stay hidden until the fit is done (user, 2026-12-12: "these get drawn twice small
    // THEN expanded", "just wait until everything is drawn... then overlay the expanded").
    for (const tape of list) { if (!seen.has(tape)) { seen.add(tape); resizeObserver.observe(tape); intersectionObserver?.observe(tape); if (!fitKey.has(tape)) { tape.classList.add('mtape-fitting'); setTimeout(() => tape.classList.remove('mtape-fitting'), 1500); } } queue(tape); }
  };
  const start = () => {
    take(document.body);
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => { if (node instanceof HTMLElement) take(node); });
          // New text in a tape that stays.
          const tape = (mutation.target as HTMLElement).closest?.<HTMLElement>('.mtape');
          if (tape) queue(tape);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
    // A different tape style, or the marker font arrives: fit all tapes again.
    // The cached sizes go too: they were measured with the old style or font.
    const all = () => { sizeOf.clear(); ownHeight = new WeakMap(); document.querySelectorAll<HTMLElement>('.mtape').forEach((tape) => { fitKey.delete(tape); queue(tape); }); };
    new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tape-style'] });
    document.fonts?.ready.then(all).catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
