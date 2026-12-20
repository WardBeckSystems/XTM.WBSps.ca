/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The edges between monitors in a window that is on more than one monitor.
 *
 * Why it is a separate file: the screen geometry is one job. lower-unit-switcher.ts uses it to keep racks off the
 * edges. Used by: lower-unit-switcher.ts.
 */

/**
 * Gives the edge between two monitors inside the window, in page (CSS (Cascading Style Sheets)) pixels from the left of the window. It gives
 * null when the window is on one monitor.
 *
 * Why: the user asked for it (user, 2026-12-04: "the screens should be monitor aware … it should not cut meters
 * across two monitors"). The function uses the screen that holds most of the window (its left edge and width) and
 * the window position. It asks for no permission. The ratio inner / outer width removes the page zoom.
 */
export function monitorSeam(): number | null {
  const screen = window.screen as Screen & { availLeft?: number; left?: number };
  const left = screen.availLeft ?? screen.left ?? 0;
  const outerWidth = window.outerWidth;
  if (!outerWidth || !screen.width) return null;
  const scale = window.innerWidth / outerWidth;
  const mid = outerWidth / 2;
  const edges = [left, left + screen.width]
    .map((edge) => edge - window.screenX)
    // A window that is only a little over the edge is on one monitor. The edge counts when each side holds a
    // quarter of the window (user, 2026-12-04: a window 150 pixels over the edge split its racks 150 | 1550, "WOWzers that is weird").
    .filter((distance) => distance > outerWidth / 4 && distance < (outerWidth * 3) / 4)
    .sort((first, second) => Math.abs(first - mid) - Math.abs(second - mid));
  return edges.length ? Math.round(edges[0]! * scale) : null;
}

/**
 * Calls `cb` when the monitor edges in the window change.
 *
 * Why: the browser has no event when the user moves the window to another monitor. Thus this function looks each
 * 1 s while the page is visible.
 */
export function watchMonitorSeam(callback: () => void): void {
  const at = () => `${monitorSeam()}|${monitorStarts().join()}`;
  let last = at();
  window.setInterval(() => {
    if (document.hidden) return;
    const now = at();
    if (now !== last) { last = now; callback(); }
  }, 1000);
}

/**
 * Gives the start of each monitor that the window covers, in page pixels from the left of the window: 0, then each
 * monitor edge inside the window.
 *
 * Why: the user asked for it (user, 2026-12-06: "this should repeat every monitor width", "every monitor width should
 * detect a start so there are no half modules").
 * - All monitors have the width of the monitor that holds most of the window, side by side.
 * - An edge counts when a quarter of a monitor is on each side of it.
 * - For tests, ?monitors=N divides the window into N parts (1: one monitor).
 */
export function monitorStarts(): number[] {
  const test = +(new URLSearchParams(location.search).get('monitors') ?? 0);
  if (test === 1) return [0]; // One monitor. The screen of a headless browser is smaller than its window.
  if (test > 1) return Array.from({ length: Math.floor(test) }, (_, monitorIndex) => Math.round((window.innerWidth / Math.floor(test)) * monitorIndex));
  const screen = window.screen as Screen & { availLeft?: number; left?: number };
  const left = screen.availLeft ?? screen.left ?? 0, screenWidth = screen.width, outerWidth = window.outerWidth;
  if (!outerWidth || !screenWidth) return [0];
  const scale = window.innerWidth / outerWidth, windowLeft = window.screenX, windowRight = windowLeft + outerWidth;
  const out = [0];
  // Look at the edges of the monitors on each side of this one, as far as the window goes.
  for (let monitorIndex = Math.floor((windowLeft - left) / screenWidth) - 1; monitorIndex <= Math.ceil((windowRight - left) / screenWidth) + 1; monitorIndex++) {
    const edge = left + monitorIndex * screenWidth;
    if (edge - windowLeft > screenWidth / 4 && windowRight - edge > screenWidth / 4) out.push(Math.round((edge - windowLeft) * scale));
  }
  return [...new Set(out)].sort((first, second) => first - second);
}
