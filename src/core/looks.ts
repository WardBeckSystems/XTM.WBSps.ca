/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The looks by their address names (#faders/wbs-dark), and the theme files' names that a link may use instead.
 *
 * Why: each look had up to four names, and a link with the wrong one opened Ward-Beck.ca (#153). The table is in
 * docs/DESIGN.md §4. index.html holds the same list in its head (it runs before any module and rewrites the address to
 * the one name); tools/check-themes.mjs fails when the two, or css/themes/, differ.
 *
 * Used by: src/app/lower-unit-switcher.ts, src/modules/venue/pick.ts, src/styleguide/controls.ts.
 */

/** The address name of each look: what applyMode takes and the address shows. */
export const LOOKS = ['wbs-ca', 'wbs-dark', 'mxl', 'apk', 'mccurdy-dark', 'mccurdy-light', 'wbs-uk', 'leitch', 'norcy', 'wireframe', 'blueprint', 'autocad', 'winamp', 'realistic'];
/** A theme file's name that is not the address name → the address name. */
export const LOOK_ALIASES: Record<string, string> = { 'wbs-com': 'wbs-dark', 'mccurdy-ca': 'mccurdy-dark', 'mccurdy-com': 'mccurdy-light' };

/** A site's own name in the address → its look (#clocks/leitchclocks-com, user 2026-12-17); the dot may be a dash.
 *  Same list in index.html's head. */
export const SITE_LOOKS: Record<string, string> = { 'leitchclocks-com': 'leitch', leitchclocks: 'leitch', 'mediaexchangelayer-com': 'mxl', 'ward-beck-ca': 'wbs-ca', 'ward-beck-com': 'wbs-dark', 'mccurdyradio-ca': 'mccurdy-dark', 'mccurdyradio-com': 'mccurdy-light' };

/** Gives the address name of a look from that name, its file's name or its site's name, or null when it names no look. */
export const lookOf = (raw: string | null | undefined): string | null => {
  const name = (raw ?? '').toLowerCase().replace(/\./g, '-');
  if (!name) return null;
  if (Object.hasOwn(SITE_LOOKS, name)) return SITE_LOOKS[name]!;
  return Object.hasOwn(LOOK_ALIASES, name) ? LOOK_ALIASES[name]! : LOOKS.includes(name) ? name : null;
};
