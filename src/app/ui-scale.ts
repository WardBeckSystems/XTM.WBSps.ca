/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The chrome grows with the window (user, 2026-12-05: "when zoomed to this tiny resolutions, I want to see the
 * buttons and controls grow and shrink so they are a little more proportional to the size of the window no fixed
 * height" … "huge window"): the footer bar and its drop-ups, the GUIDES side bar, the banners keep the share of
 * the window they have at 1920 × 1080; a bigger window (or the browser zoomed out) zooms them up, never below 1.
 * The racks and meters size themselves already (rack-ratio.ts, the meter bridge). css: --ui-z (css/components/ui-scale.css).
 */
const REF_W = 1920, REF_H = 1080;

function apply(): void {
  const z = Math.max(1, Math.min(innerWidth / REF_W, innerHeight / REF_H));
  const v = z.toFixed(3);
  if (document.documentElement.style.getPropertyValue('--ui-z') !== v) document.documentElement.style.setProperty('--ui-z', v);
}

export function initUiScale(): void {
  apply();
  addEventListener('resize', apply);
}
