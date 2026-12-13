/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Paint first, then work: `afterPaint(fn)` runs fn in a new task after the browser paints the next frame.
 *
 * Why it is a separate file: issue #75 (INP 302 ms, of which 289 ms was presentation delay): a click handler that
 * returns fast but leaves a rack switch in the same task, or in a requestAnimationFrame, keeps the click's frame from
 * the screen until that work is done. A click handler lights its key at once and gives the rest to afterPaint: the
 * lit key paints, then the switch runs. Any shell or module file can use it; it imports nothing.
 *
 * Use: `key.classList.add('active'); afterPaint(() => setMode(v));`
 */

/** The browser's task scheduler (Chrome 94+), when it has one. Why: postTask runs before a timer that waits. */
type PostTask = { postTask?: (fn: () => void, o?: { priority?: string }) => Promise<unknown> };

/**
 * Runs fn in a new task after the next frame is painted. Returns a cancel: fn does not run after it.
 *
 * Why: a requestAnimationFrame callback runs before the paint of its frame, so work in it delays the paint. The task
 * that a requestAnimationFrame queues runs after that paint (the browser paints at the end of the frame's task).
 */
export function afterPaint(fn: () => void): () => void {
  let live = true;
  const run = () => { if (live) { live = false; fn(); } };
  const raf = requestAnimationFrame(() => {
    if (!live) return;
    const s = (globalThis as { scheduler?: PostTask }).scheduler;
    // 'user-visible' is the priority of a timer, but it runs before the timers that are already queued
    if (s?.postTask) void s.postTask(run, { priority: 'user-visible' }).catch(() => {});
    else window.setTimeout(run, 0);
  });
  return () => { live = false; cancelAnimationFrame(raf); };
}

/**
 * True when the browser has a click, a key or a touch that waits for the page (Chrome's isInputPending), else false.
 *
 * Why: #75: a poll that runs in the frame of a click delays the click's paint; a poll skips its tick then.
 * Browsers without isInputPending always say false: their polls run as before.
 */
export function inputPending(): boolean {
  const s = (navigator as { scheduling?: { isInputPending?: () => boolean } }).scheduling;
  try { return s?.isInputPending?.() ?? false; } catch { return false; }
}
