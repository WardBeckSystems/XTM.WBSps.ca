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

/** One piece being fitted: its text, the space it has, and the search for the size. */
interface Fit { el: HTMLElement; text: HTMLElement; was: string; key: string; W: number; H: number; lo: number; hi: number; }

/**
 * Sets the font size of the text of every piece in the list to the largest size that fits.
 *
 * Why all pieces at once: each measure forces the browser to lay out the page. Measured one piece at a time (about
 * 12 measures a piece), a page of tapes cost seconds of layout and froze the clicks (INP 8 s, 2026-12-12). Here every
 * step first writes to all pieces and then reads all of them, so the page is laid out about 12 times in all, however
 * many tapes there are.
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
    fits.push({ el, text, was: text.style.cssText, key, W, H, lo: 4, hi: 4 });
  }
  if (!fits.length) return;
  // Does each piece have its own height? Without the text, it keeps it. A piece that gets its size from its text has
  // nothing to fill. Write (hide all), read (all), write (show all).
  for (const f of fits) f.text.style.display = 'none';
  const bare = fits.map((f) => { const cs = getComputedStyle(f.el); return f.el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom); });
  fits.forEach((f, i) => { f.text.style.cssText = f.was; if (bare[i] < f.H * 0.6) { fitKey.set(f.el, f.key); done(f.el); } else { f.H = bare[i]; f.hi = Math.max(5, f.H); } });
  fits = fits.filter((f) => fitKey.get(f.el) !== f.key);
  if (!fits.length) return;
  // Find the largest size whose layout fits: words whole, two lines maximum (the clamp of the tape). Each step writes
  // a size to every piece still searching, then reads them all.
  for (const f of fits) f.text.style.cssText = `${f.was};-webkit-line-clamp:unset;line-clamp:none;overflow-wrap:normal;word-break:normal;overflow:visible;max-width:${f.W}px;display:block`;
  const measure = (list: Fit[], size: (f: Fit) => number): boolean[] => {
    list.forEach((f) => { f.text.style.fontSize = `${size(f)}px`; });
    return list.map((f) => {
      const s = size(f);
      const lh = parseFloat(getComputedStyle(f.text).lineHeight) || s * 1.1;
      const sh = f.text.scrollHeight;
      return f.text.scrollWidth <= f.W + 0.5 && sh <= f.H + 0.5 && sh <= lh * 2 + 1;
    });
  };
  // The smallest size first: a piece where even that does not fit keeps it.
  let open = fits.filter((_, i) => measure(fits, (f) => f.lo)[i]);
  for (let i = 0; i < 9 && open.length; i++) {
    open = open.filter((f) => f.hi - f.lo > 0.4);
    if (!open.length) break;
    const mid = (f: Fit) => (f.lo + f.hi) / 2;
    const ok = measure(open, mid);
    open.forEach((f, j) => { const m = mid(f); if (ok[j]) f.lo = m; else f.hi = m; });
  }
  // Write: the sizes. Keep the words whole, as measured (user, 2026-12-12: "PANTR / Y"). Use a size a little below the
  // largest that fits, so that the layout of the tape (its tilt, the spacing of its letters) never pushes a word onto
  // its own line.
  for (const f of fits) {
    f.text.style.cssText = f.was;
    f.text.style.overflowWrap = 'normal'; f.text.style.wordBreak = 'normal';
    f.text.style.fontSize = `${Math.floor(f.lo * 0.97 * 10) / 10}px`;
    fitKey.set(f.el, f.key);
    done(f.el);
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
  const flush = () => { raf = 0; const all = [...pending]; pending.clear(); fitTapes(all); };
  const queue = (t: HTMLElement) => { pending.add(t); if (!raf) raf = requestAnimationFrame(flush); };
  const ro = new ResizeObserver((es) => es.forEach((e) => queue(e.target as HTMLElement)));
  const seen = new WeakSet<HTMLElement>();
  const take = (root: ParentNode) => {
    const list = root instanceof HTMLElement && root.matches('.mtape') ? [root] : [];
    root.querySelectorAll?.<HTMLElement>('.mtape').forEach((t) => list.push(t));
    // The letters of a new piece stay hidden until the fit is done (user, 2026-12-12: "these get drawn twice small
    // THEN expanded", "just wait until everything is drawn... then overlay the expanded").
    for (const t of list) { if (!seen.has(t)) { seen.add(t); ro.observe(t); if (!fitKey.has(t)) { t.classList.add('mtape-fitting'); setTimeout(() => t.classList.remove('mtape-fitting'), 1500); } } queue(t); }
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
    const all = () => document.querySelectorAll<HTMLElement>('.mtape').forEach((t) => { fitKey.delete(t); queue(t); });
    new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tape-style'] });
    document.fonts?.ready.then(all).catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
