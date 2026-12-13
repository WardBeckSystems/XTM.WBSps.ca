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

/** Sets the font size of the text of one piece to the largest size that fits. */
function fitTape(el: HTMLElement): void {
  const text = el.querySelector<HTMLElement>(':scope > .mtape-text');
  if (!text || el.querySelector('.mtape-in')) { el.classList.remove('mtape-fitting'); return; }
  const cs = getComputedStyle(el);
  const W = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let H = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (W < 4 || H < 4) return;
  const key = `${text.textContent}|${W.toFixed(1)}|${H.toFixed(1)}|${document.documentElement.dataset.tapeStyle ?? ''}`;
  if (fitKey.get(el) === key) { el.classList.remove('mtape-fitting'); return; }
  // Does the piece have its own height? Without the text, it keeps it. A piece that gets its size from its text has
  // nothing to fill.
  const was = text.style.cssText;
  text.style.display = 'none';
  const bare = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  text.style.cssText = was;
  if (bare < H * 0.6) { fitKey.set(el, key); el.classList.remove('mtape-fitting'); return; }
  H = bare;
  // Find the largest size whose layout fits: words whole, two lines maximum (the clamp of the tape).
  text.style.cssText = `${was};-webkit-line-clamp:unset;line-clamp:none;overflow-wrap:normal;word-break:normal;overflow:visible;max-width:${W}px;display:block`;
  const fits = (f: number): boolean => {
    text.style.fontSize = `${f}px`;
    const lh = parseFloat(getComputedStyle(text).lineHeight) || f * 1.1;
    return text.scrollWidth <= W + 0.5 && text.scrollHeight <= H + 0.5 && text.scrollHeight <= lh * 2 + 1;
  };
  let lo = 4, hi = Math.max(5, H);
  if (!fits(lo)) hi = lo;
  else for (let i = 0; i < 9 && hi - lo > 0.4; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
  text.style.cssText = was;
  // Keep the words whole, as measured (user, 2026-12-12: "PANTR / Y"). Use a size a little below the largest that
  // fits, so that the layout of the tape (its tilt, the spacing of its letters) never pushes a word onto its own line.
  text.style.overflowWrap = 'normal'; text.style.wordBreak = 'normal';
  text.style.fontSize = `${Math.floor(lo * 0.97 * 10) / 10}px`;
  fitKey.set(el, key);
  el.classList.remove('mtape-fitting');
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
  const flush = () => { raf = 0; const all = [...pending]; pending.clear(); all.forEach((t) => { if (t.isConnected) fitTape(t); }); };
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
