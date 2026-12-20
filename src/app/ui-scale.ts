/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The scale of the page chrome: the CSS variable --ui-z.
 *
 * Why: the user asked for controls that grow with the window (user, 2026-12-05: "when zoomed to this tiny
 * resolutions, I want to see the buttons and controls grow and shrink so they are a little more proportional to the
 * size of the window no fixed height" … "huge window").
 * - The footer bar, its drop-ups, the GUIDES side bar and the banners keep the part of the window that they have at
 *   1920 × 1080.
 * - A bigger window (or a browser zoomed out) makes them bigger. The scale is never less than 1.
 * - The racks and the meters set their own size (rack-ratio.ts, the meter bridge).
 *
 * The CSS that reads --ui-z is css/components/ui-scale.css. Used by: src/app.ts.
 */
/** The reference window size, in CSS (Cascading Style Sheets) pixels. Why: at this size, the scale is 1. */
const REFERENCE_WIDTH = 1920, REFERENCE_HEIGHT = 1080;

/** Sets --ui-z from the window size. Why: it writes the variable only when it changes, so that CSS does not recalculate. */
function apply(): void {
  const zoom = Math.max(1, Math.min(innerWidth / REFERENCE_WIDTH, innerHeight / REFERENCE_HEIGHT));
  const zoomText = zoom.toFixed(3);
  if (document.documentElement.style.getPropertyValue('--ui-z') !== zoomText) document.documentElement.style.setProperty('--ui-z', zoomText);
}

/** Sets the scale now and at each resize. Why: src/app.ts calls it once at start-up. */
export function initialiseUiScale(): void {
  apply();
  addEventListener('resize', apply);
}
