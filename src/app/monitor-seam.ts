/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * Where a window spread over two monitors crosses from one to the other (user, 2026-12-04: "the screens should be
 * monitor aware … it should not cut meters across two monitors"). From the screen the window is mostly on (its left
 * edge and width) and where the window stands; no permission asked. In page (CSS) pixels from the window's left,
 * or null when the window is on one monitor. The page zoom is undone by inner / outer width.
 */
export function monitorSeam(): number | null {
  const s = window.screen as Screen & { availLeft?: number; left?: number };
  const left = s.availLeft ?? s.left ?? 0;
  const ow = window.outerWidth;
  if (!ow || !s.width) return null;
  const k = window.innerWidth / ow;
  const mid = ow / 2;
  const edges = [left, left + s.width]
    .map((e) => e - window.screenX)
    .filter((d) => d > 80 && d < ow - 80)
    .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  return edges.length ? Math.round(edges[0]! * k) : null;
}

/** Call back when the seam moves (the window dragged to other monitors has no event: looked at once a second) */
export function watchMonitorSeam(cb: () => void): void {
  let last = `${monitorSeam()}`;
  window.setInterval(() => {
    if (document.hidden) return;
    const now = `${monitorSeam()}`;
    if (now !== last) { last = now; cb(); }
  }, 1000);
}
