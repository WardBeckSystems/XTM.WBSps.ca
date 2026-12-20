/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TAPE STYLE setting: one style for all tapes on the page.
 *
 * Why: the user asked for it (user, 2026-12-10: "an option of masking tape types"). The style is an attribute on
 * <html> (data-tape-style). The CSS (Cascading Style Sheets) reads it, so no rack draws its tapes in a different way.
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
const asStyle = (value: string | null | undefined): TapeStyle => {
  const upperCase = (value ?? '').toUpperCase();
  return (TAPE_STYLES as readonly string[]).includes(upperCase) ? (upperCase as TapeStyle) : 'HANDWRITTEN';
};

/** Gives the picked tape style (HANDWRITTEN when SETTINGS has no other style). Why: the page starts with the stored style. */
export function tapeStyle(): TapeStyle {
  try { return asStyle(localStorage.getItem(STYLE_KEY)); } catch { return 'HANDWRITTEN'; }
}

/** Shows style `s`: the attribute on <html> and the lit key in SETTINGS. */
function showTapeStyle(style: TapeStyle): void {
  document.documentElement.dataset.tapeStyle = style.toLowerCase();
  document.querySelectorAll<HTMLElement>('#tapeStyleKeys [data-tape-key]').forEach((key) => {
    const on = key.dataset.tapeKey === style;
    key.classList.toggle('active', on);
    key.setAttribute('aria-pressed', String(on));
  });
}

/** Sets all tapes on the page to style `s` and keeps it. Why: the keys in SETTINGS call it. */
export function setTapeStyle(style: TapeStyle): void {
  try { localStorage.setItem(STYLE_KEY, style); } catch { /* A private window: this page only. */ }
  showTapeStyle(style);
}

/**
 * Wires the three latching keys in SETTINGS and shows the style from the first frame. `sample(text, seed)` draws the
 * sample piece of tape on each key.
 *
 * Why: masking-tape.ts calls it one time when it loads, so each page that shows a tape has the setting.
 */
export function initialiseTapeStyle(sample: (text: string, seed: string) => string): void {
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
      queueMicrotask(() => keys.querySelectorAll<HTMLElement>('[data-tape-key]').forEach((key) => {
        const style = asStyle(key.dataset.tapeKey);
        key.innerHTML = `<span class="tape-eg" data-tape-style="${style.toLowerCase()}" aria-hidden="true">${
          sample(TAPE_SAMPLE[style], style)}</span><span class="tape-eg-name">${style}</span>`;
      }));
      keys.addEventListener('click', (clickEvent) => {
        const key = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-tape-key]');
        if (key) setTapeStyle(asStyle(key.dataset.tapeKey));
      });
    }
    showTapeStyle(tapeStyle());
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire, { once: true });
  else wire();
  // Another window of this console picked a style.
  window.addEventListener('storage', (storageEvent) => { if (storageEvent.key === STYLE_KEY) showTapeStyle(tapeStyle()); });
}
