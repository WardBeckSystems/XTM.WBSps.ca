/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The cast brand badges: the McCurdy badge and the Ward-Beck.ca badge, each cast (chrome bezel, enamel, raised chrome
 * lettering) and flat (one colour, for small sizes and favicons).
 *
 * Why: the McCurdy badge is the user's drawing (2027/McCurdy Radio/svg/McCurdy-Badge-cast.svg, user 2026-12-20: "it's
 * lovely"), used as it is, its ids prefixed (mccurdyBadge-…) so copies on one page do not clash. The Ward-Beck.ca badge is
 * the WBS (Ward-Beck Systems) logo (wbs-logo.ts: its own outline and letters) cast the same way, the light from the same side, the enamel in
 * the Ward-Beck orange (wardBeckBadge-…). Each is one file in public/, so the opening screen, the footer's logo keys and
 * the favicons show the same badge.
 *
 * The small "m CURDY" badge that module faces draw stays on the faces: the cast badge is the brand mark of the looks.
 *
 * Used by: src/app/audio-notice.ts (the question's badge when the opening screen is not there). The same files by name:
 * index.html (the opening screen #xtmSplash, the footer's Ward-Beck.ca and McCurdyRadio.ca keys),
 * tools/badge-splash-plugin.mjs (the opening screen's badges, written into index.html), public/favicon-mccurdy-dark.svg,
 * public/favicon-mccurdy-light.svg and public/favicon-wbs-ca.svg (the flat badges in a square).
 */

/** A badge's two files in public/: cast (large) and flat (small sizes, silk-screens). */
export interface BrandBadge {
  /** The cast badge: 800 × 320, sidewall, chrome bezel, enamel, gloss, raised chrome lettering. */
  readonly cast: string;
  /** The flat badge: 800 × 320, one colour on its field. */
  readonly flat: string;
  /** Its name, for the alternative text of a picture. */
  readonly name: string;
}

/** The McCurdy Radio badge: chrome on navy enamel. */
export const MCCURDY_BADGE: BrandBadge = { cast: 'mccurdy-badge.svg', flat: 'mccurdy-badge-flat.svg', name: 'McCurdy Radio' };

/** The Ward-Beck.ca badge. Cast: the WBS logo in chrome on orange enamel (the opening screen turns it green). Flat: dark grey
 * letters on cream in an orange ring (user, 2026-12-30: the Ward-Beck.ca scheme). */
export const WARD_BECK_BADGE: BrandBadge = { cast: 'wbs-ca-badge.svg', flat: 'wbs-ca-badge-flat.svg', name: 'Ward-Beck.ca' };

/**
 * The badge of a look (src/core/looks.ts names): McCurdy for the two McCurdy looks, Ward-Beck.ca for the others.
 * Why: the opening screen and the headers follow the look. index.html's opening screen script holds the same rule.
 */
export const brandBadgeOfLook = (look: string | null | undefined): BrandBadge =>
  look === 'mccurdy-dark' || look === 'mccurdy-light' ? MCCURDY_BADGE : WARD_BECK_BADGE;
