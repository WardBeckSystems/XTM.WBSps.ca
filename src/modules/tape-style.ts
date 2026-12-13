/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TAPE STYLE setting: one style for all tapes on the page.
 *
 * Why: the user asked for it (user, 2026-12-10: "an option of masking tape types"). The style is an attribute on
 * <html> (data-tape-style). The CSS reads it, so no rack draws its tapes in a different way.
 * - HANDWRITTEN: torn masking tape with marker letters (the default).
 * - MYDO: 1960s embossed plastic label tape, green / red / black / blue vinyl. Raised white capitals from a wheel
 *   that turns by hand (each letter a little off the line). The ends are cut square.
 * - SISTER: the tape of a desktop label printer. White laminate, sharp black machine print, rounded corners.
 * The keys are in Settings → Display for Meters → Tape Style (index.html #tapeStyleKeys). The style is kept as
 * xtm.tapeSkin (a "look" setting in the whole-console .WBS, config-whole.ts).
 *
 * Why a separate file: this is a page setting, not the drawing of a tape. masking-tape.ts starts it and re-exports
 * TAPE_STYLES, TapeStyle, tapeStyle and setTapeStyle.
 */

/** The tape styles, in the order of the keys. */
export const TAPE_STYLES = ['HANDWRITTEN', 'MYDO', 'SISTER'] as const;
/** One tape style. */
export type TapeStyle = (typeof TAPE_STYLES)[number];
/** The localStorage key of the style. */
const STYLE_KEY = 'xtm.tapeSkin';
/** The text of the sample piece on each key. */
const TAPE_SAMPLE: Record<TapeStyle, string> = { HANDWRITTEN: 'HOST MIC', MYDO: 'PGM OUT', SISTER: 'CAM 1' };

/** Changes a stored or typed value into a tape style. An unknown value gives HANDWRITTEN. */
const asStyle = (v: string | null | undefined): TapeStyle => {
  const u = (v ?? '').toUpperCase();
  return (TAPE_STYLES as readonly string[]).includes(u) ? (u as TapeStyle) : 'HANDWRITTEN';
};

/** Gives the picked tape style (HANDWRITTEN when SETTINGS has no other style). Why: the page starts with the stored style. */
export function tapeStyle(): TapeStyle {
  try { return asStyle(localStorage.getItem(STYLE_KEY)); } catch { return 'HANDWRITTEN'; }
}

/** Shows style `s`: the attribute on <html> and the lit key in SETTINGS. */
function showTapeStyle(s: TapeStyle): void {
  document.documentElement.dataset.tapeStyle = s.toLowerCase();
  document.querySelectorAll<HTMLElement>('#tapeStyleKeys [data-tape-key]').forEach((b) => {
    const on = b.dataset.tapeKey === s;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

/** Sets all tapes on the page to style `s` and keeps it. Why: the keys in SETTINGS call it. */
export function setTapeStyle(s: TapeStyle): void {
  try { localStorage.setItem(STYLE_KEY, s); } catch { /* A private window: this page only. */ }
  showTapeStyle(s);
}

/**
 * Wires the three latching keys in SETTINGS and shows the style from the first frame. `sample(text, seed)` draws the
 * sample piece of tape on each key.
 *
 * Why: masking-tape.ts calls it one time when it loads, so each page that shows a tape has the setting.
 */
export function initTapeStyle(sample: (text: string, seed: string) => string): void {
  if (typeof document === 'undefined') return;
  showTapeStyle(tapeStyle());
  const wire = () => {
    const keys = document.getElementById('tapeStyleKeys');
    if (keys && !keys.dataset.wired) {
      keys.dataset.wired = '1';
      // Each key shows its own sample piece (user, 2026-12-12: "there should be examples here to choose from"). The
      // sample is in the style of the key, whatever the style of the page (masking-tape.css scopes each style to its
      // nearest data-tape-style).
      // A microtask: masking-tape.ts calls this function while it loads, before its constants below the call exist.
      queueMicrotask(() => keys.querySelectorAll<HTMLElement>('[data-tape-key]').forEach((b) => {
        const s = asStyle(b.dataset.tapeKey);
        b.innerHTML = `<span class="tape-eg" data-tape-style="${s.toLowerCase()}" aria-hidden="true">${
          sample(TAPE_SAMPLE[s], s)}</span><span class="tape-eg-name">${s}</span>`;
      }));
      keys.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tape-key]');
        if (b) setTapeStyle(asStyle(b.dataset.tapeKey));
      });
    }
    showTapeStyle(tapeStyle());
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire, { once: true });
  else wire();
  // Another window of this console picked a style.
  window.addEventListener('storage', (e) => { if (e.key === STYLE_KEY) showTapeStyle(tapeStyle()); });
}
