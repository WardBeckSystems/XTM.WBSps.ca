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

/** The last fit of each piece: its text, size and style. Why: a piece that did not change is not measured again. */
const fitKey = new WeakMap<HTMLElement, string>();
/**
 * The fitted size for each `text|W|H|style`: the font size in px, or 0 for a piece that takes its height from its
 * text (nothing to fill). Max. CACHE_MAX entries, the oldest go first.
 *
 * Why: the views draw their tapes again with innerHTML, so the same tape is a new element each time. Keyed by what
 * it says and the box it has, a drawn-again tape gets its size with no measure at all (XTM #84, step 1).
 */
const sizeOf = new Map<string, number>();
/** The max. number of sizes kept. */
const CACHE_MAX = 2000;
/** Keeps `size` for `key`, and drops the oldest when the cache is full. */
const remember = (key: string, size: number) => {
  sizeOf.delete(key);
  sizeOf.set(key, size);
  if (sizeOf.size > CACHE_MAX) sizeOf.delete(sizeOf.keys().next().value!);
};

/** One piece being fitted: its text, the space it has, its measuring copy, and the search for the size. */
interface Fit {
  el: HTMLElement; text: HTMLElement; key: string; W: number; H: number; lo: number; hi: number; m: HTMLElement; lh: number;
  /** The height of the ink of one line, in em (the CSS property --mtape-ink), or 0 when the line box holds the ink. */
  ink: number;
}

/**
 * Gives the box, off the page, where the copies of the letters are measured: fixed, hidden, `contain: strict`.
 *
 * Why: a measure in it lays out only the copies, not the page (XTM #84, step 3). Before, each step of the search
 * laid out the whole document (approx. 50 ms on a full XTM, 12 steps a flush: 0.6 s tasks).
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
const apply = (el: HTMLElement, text: HTMLElement, size: number) => {
  // Keep the words whole, as measured (user, 2026-12-12: "PANTR / Y"). Use a size a little below the largest that
  // fits, so that the layout of the tape (its tilt, the spacing of its letters) never pushes a word onto its own line.
  if (size > 0) {
    text.style.overflowWrap = 'normal'; text.style.wordBreak = 'normal';
    text.style.fontSize = `${Math.floor(size * 0.97 * 10) / 10}px`;
  }
  el.classList.remove('mtape-fitting');
};

/**
 * Sets the font size of the text of every piece in the list to the largest size that fits.
 *
 * Why this way: each measure on the page forces the browser to lay out the page. Here the page is read once (the
 * boxes), and once more to find the pieces that take their height from their text; the search runs on copies in a
 * box off the page (measureBox), and the sizes are written at the end. A piece seen before with the same words and
 * box takes its size from the cache.
 */
function fitTapes(els: HTMLElement[]): void {
  const style = document.documentElement.dataset.tapeStyle ?? '';
  const done = (el: HTMLElement) => el.classList.remove('mtape-fitting');
  // Read: the space of each piece.
  let fits: Fit[] = [];
  for (const el of els) {
    if (!el.isConnected) continue;
    const text = el.querySelector<HTMLElement>(':scope > .mtape-text');
    if (!text || el.querySelector('.mtape-in')) { done(el); continue; }
    const cs = getComputedStyle(el);
    const W = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (W < 4 || H < 4) continue;
    const key = `${text.textContent}|${W.toFixed(1)}|${H.toFixed(1)}|${style}`;
    if (fitKey.get(el) === key) { done(el); continue; }
    const known = sizeOf.get(key);
    if (known !== undefined) { fitKey.set(el, key); apply(el, text, known); continue; }
    fits.push({ el, text, key, W, H, lo: 4, hi: 4, m: text, lh: 0, ink: 0 });
  }
  if (!fits.length) return;
  // Does each piece have its own height? Without the text, it keeps it. A piece that gets its size from its text has
  // nothing to fill. Write (hide all), read (all), write (show all).
  const was = fits.map((f) => f.text.style.display);
  for (const f of fits) f.text.style.display = 'none';
  const bare = fits.map((f) => { const cs = getComputedStyle(f.el); return f.el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom); });
  fits.forEach((f, i) => { f.text.style.display = was[i]!; });
  fits = fits.filter((f, i) => {
    if (bare[i]! < f.H * 0.6) { fitKey.set(f.el, f.key); remember(f.key, 0); done(f.el); return false; }
    f.H = bare[i]!; f.hi = Math.max(5, f.H);
    return true;
  });
  if (!fits.length) return;
  // The copies: the letters (the spans of masking-tape.ts letters()) with the font, spacing and case of the tape, as
  // wide as the piece, in the box off the page. The line height is kept as a ratio of the size.
  // Read the style of every tape first, then make the copies: a copy put in the page between two reads makes the
  // next getComputedStyle compute the styles again (#40).
  const css = fits.map((f) => {
    const cs = getComputedStyle(f.text), fs = parseFloat(cs.fontSize) || 16, lh = parseFloat(cs.lineHeight);
    f.lh = Number.isFinite(lh) ? lh / fs : 0;
    // MYDO's drawn letters are taller than their line box (masking-tape.css --mtape-ink). Why: fitted to the line box
    // only, the tops and bottoms of the letters were cut off on a thin tape (the router's POD02 tapes).
    f.ink = parseFloat(cs.getPropertyValue('--mtape-ink')) || 0;
    return `position:absolute;left:0;top:0;display:block;box-sizing:content-box;max-width:${f.W}px;font-family:${cs.fontFamily};font-weight:${cs.fontWeight};font-style:${cs.fontStyle};font-stretch:${cs.fontStretch};letter-spacing:${cs.letterSpacing};word-spacing:${cs.wordSpacing};text-transform:${cs.textTransform};padding:${cs.padding};line-height:${f.lh ? f.lh : 'normal'};white-space:normal;overflow-wrap:normal;word-break:normal;overflow:visible`;
  });
  const mb = measureBox();
  fits.forEach((f, i) => {
    const m = document.createElement('div');
    // The copy has the same letters as the tape: its spans and MYDO glyphs, not only its text (user, 2026-12-13: "the
    // label should not be so random in height"). Why: each MYDO glyph letter has a right margin of 0.07em. A copy of
    // the text only was narrower than the tape, so the fitted size was too large. The last letter then went onto a
    // second line, and the first line went up out of the top of the tape.
    m.innerHTML = f.text.innerHTML;
    m.style.cssText = css[i]!;
    mb.appendChild(m);
    f.m = m;
  });
  // Find the largest size whose layout fits: words whole, two lines maximum (the clamp of the tape). Each step writes
  // a size to every copy still searching, then reads them all.
  const measure = (list: Fit[], size: (f: Fit) => number): boolean[] => {
    list.forEach((f) => { f.m.style.fontSize = `${size(f)}px`; });
    return list.map((f) => {
      const s = size(f), lh = f.lh ? f.lh * s : (parseFloat(getComputedStyle(f.m).lineHeight) || s * 1.1);
      const sh = f.m.scrollHeight;
      // The ink of the lines: the line boxes, with the last line as tall as its letters when they are taller.
      const inkH = f.ink ? sh - lh + Math.max(lh, f.ink * s) : sh;
      return f.m.scrollWidth <= f.W + 0.5 && inkH <= f.H + 0.5 && sh <= lh * 2 + 1;
    });
  };
  // The smallest size first: a piece where even that does not fit keeps it.
  const ok0 = measure(fits, (f) => f.lo);
  let open = fits.filter((_, i) => ok0[i]);
  for (let i = 0; i < 9 && open.length; i++) {
    open = open.filter((f) => f.hi - f.lo > 0.4);
    if (!open.length) break;
    const mid = (f: Fit) => (f.lo + f.hi) / 2;
    const ok = measure(open, mid);
    open.forEach((f, j) => { const m = mid(f); if (ok[j]) f.lo = m; else f.hi = m; });
  }
  // Write: the sizes, and drop the copies.
  for (const f of fits) {
    f.m.remove();
    fitKey.set(f.el, f.key);
    remember(f.key, f.lo);
    apply(f.el, f.text, f.lo);
  }
}

/**
 * Starts the watchers that fit each tape: a ResizeObserver on each piece, a MutationObserver for new pieces and new
 * text, and a watch on the tape style and the fonts.
 *
 * Why: masking-tape.ts calls it one time when it loads. Then no rack needs to fit its tapes itself.
 */
export function initTapeFit(): void {
  if (typeof document === 'undefined' || typeof ResizeObserver === 'undefined') return;
  const pending = new Set<HTMLElement>();
  let raf = 0;
  // Lazy off screen (XTM #84, step 2): only the tapes on screen (or near it) are fitted. A tape in a hidden view waits
  // until it shows.
  const shown = new WeakSet<HTMLElement>();
  const waiting = new WeakSet<HTMLElement>();
  const flush = () => { raf = 0; const all = [...pending]; pending.clear(); fitTapes(all); };
  const queue = (t: HTMLElement) => {
    if (typeof IntersectionObserver !== 'undefined' && !shown.has(t)) { waiting.add(t); return; }
    pending.add(t); if (!raf) raf = requestAnimationFrame(flush);
  };
  const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((es) => es.forEach((e) => {
    const t = e.target as HTMLElement;
    if (e.isIntersecting) { shown.add(t); if (waiting.has(t)) { waiting.delete(t); queue(t); } } else shown.delete(t);
  }), { rootMargin: '200px' });
  const ro = new ResizeObserver((es) => es.forEach((e) => queue(e.target as HTMLElement)));
  const seen = new WeakSet<HTMLElement>();
  const take = (root: ParentNode) => {
    const list = root instanceof HTMLElement && root.matches('.mtape') ? [root] : [];
    root.querySelectorAll?.<HTMLElement>('.mtape').forEach((t) => list.push(t));
    // The letters of a new piece stay hidden until the fit is done (user, 2026-12-12: "these get drawn twice small
    // THEN expanded", "just wait until everything is drawn... then overlay the expanded").
    for (const t of list) { if (!seen.has(t)) { seen.add(t); ro.observe(t); io?.observe(t); if (!fitKey.has(t)) { t.classList.add('mtape-fitting'); setTimeout(() => t.classList.remove('mtape-fitting'), 1500); } } queue(t); }
  };
  const start = () => {
    take(document.body);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((n) => { if (n instanceof HTMLElement) take(n); });
          // New text in a tape that stays.
          const t = (m.target as HTMLElement).closest?.<HTMLElement>('.mtape');
          if (t) queue(t);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
    // A different tape style, or the marker font arrives: fit all tapes again.
    // The cached sizes go too: they were measured with the old style or font.
    const all = () => { sizeOf.clear(); document.querySelectorAll<HTMLElement>('.mtape').forEach((t) => { fitKey.delete(t); queue(t); }); };
    new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tape-style'] });
    document.fonts?.ready.then(all).catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
