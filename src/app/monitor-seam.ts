/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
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
    // a window that only pokes over the edge is on one monitor: the seam counts when each side holds a quarter of it
    // (user, 2026-12-04: a window 150 px over the edge split its racks 150 | 1550, "WOWzers that is weird")
    .filter((d) => d > ow / 4 && d < (ow * 3) / 4)
    .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  return edges.length ? Math.round(edges[0]! * k) : null;
}

/** Call back when the seam moves (the window dragged to other monitors has no event: looked at once a second) */
export function watchMonitorSeam(cb: () => void): void {
  const at = () => `${monitorSeam()}|${monitorStarts().join()}`;
  let last = at();
  window.setInterval(() => {
    if (document.hidden) return;
    const now = at();
    if (now !== last) { last = now; cb(); }
  }, 1000);
}

/**
 * Where every monitor the window covers starts, in page pixels from the window's left (user, 2026-12-06: "this should
 * repeat every monitor width", "every monitor width should detect a start so there are no half modules"): 0, then each
 * monitor edge inside the window, the monitors taken as the one the window is mostly on (its width), side by side.
 * An edge counts when a quarter of a monitor stands on each side of it. ?monitors=N (testing) splits the window in N (1: one monitor).
 */
export function monitorStarts(): number[] {
  const test = +(new URLSearchParams(location.search).get('monitors') ?? 0);
  if (test === 1) return [0]; // one monitor (a headless browser's screen is smaller than its window)
  if (test > 1) return Array.from({ length: Math.floor(test) }, (_, i) => Math.round((window.innerWidth / Math.floor(test)) * i));
  const s = window.screen as Screen & { availLeft?: number; left?: number };
  const left = s.availLeft ?? s.left ?? 0, sw = s.width, ow = window.outerWidth;
  if (!ow || !sw) return [0];
  const k = window.innerWidth / ow, x0 = window.screenX, x1 = x0 + ow;
  const out = [0];
  // the edges of monitors that many widths to either side of this one
  for (let m = Math.floor((x0 - left) / sw) - 1; m <= Math.ceil((x1 - left) / sw) + 1; m++) {
    const e = left + m * sw;
    if (e - x0 > sw / 4 && x1 - e > sw / 4) out.push(Math.round((e - x0) * k));
  }
  return [...new Set(out)].sort((a, b) => a - b);
}
