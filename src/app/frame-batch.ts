/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One read phase and one write phase each frame: `measure(fn)` queues a layout read, `mutate(fn)` queues a style
 * write. One requestAnimationFrame runs all the reads first, then all the writes.
 *
 * Why it is a separate file: a fitter that reads a size, writes a style, then reads again makes the browser lay out
 * the whole page for each read (issue #40: up to 55 s of forced layouts in one trace). With this queue, any number
 * of fitters cause one layout a frame. Any shell or module file can use it; it imports nothing.
 *
 * Use: `measure(() => { w = el.clientWidth; mutate(() => { el.style.width = w + 'px'; }); });`
 * A write queued during the read phase runs in the same frame. A read queued during the write phase runs in the
 * next frame, so that it never forces a layout.
 */

/** A queued job. */
type Job = () => void;

/** The reads that wait for the next frame. */
let reads: Job[] = [];
/** The writes that wait for the next frame. */
let writes: Job[] = [];
/** The requestAnimationFrame id, or 0 when no frame is requested. */
let frame = 0;
/**
 * Asks for one animation frame if none is requested.
 *
 * Why: all queued jobs share one frame, however many fitters queue them.
 */
function ask(): void {
  if (!frame) frame = requestAnimationFrame(flush);
}

/**
 * Runs each job of a list; one job that throws does not stop the others.
 *
 * Why: the queue holds jobs of different fitters. One fault must not stop the layout of all the other racks.
 */
function runAll(jobs: Job[]): void {
  for (const job of jobs) {
    try { job(); } catch (failure) { console.error('[frame-batch]', failure); }
  }
}

/**
 * Runs all the queued reads, then all the queued writes (also the writes that the reads queued).
 *
 * Why: reads first, writes last, is the order that lets the browser lay out the page one time for the frame.
 */
function flush(): void {
  // `frame` stays set until the end: a job queued during this frame asks for no other frame.
  // The reads that run can queue more reads (for example a fit in two steps): they run in this read phase too.
  while (reads.length) {
    const now = reads;
    reads = [];
    runAll(now);
  }
  while (writes.length) {
    const now = writes;
    writes = [];
    runAll(now);
  }
  frame = 0;
  // A read queued by a write runs in the next frame. If it ran now, it would force a layout.
  if (reads.length) ask();
}

/**
 * Queues a layout read (`clientWidth`, `getBoundingClientRect`, `getComputedStyle` …) for the read phase of the
 * next frame.
 *
 * Why: the read then sees a layout that no write of this frame has made dirty, so it costs no forced layout.
 */
export function measure(job: Job): void {
  reads.push(job);
  ask();
}

/**
 * Queues a style or DOM (Document Object Model) write for the write phase of the next frame (or of this frame, during its read phase).
 *
 * Why: all writes run after all reads, so that a write never makes the next read lay out the page again.
 */
export function mutate(job: Job): void {
  writes.push(job);
  ask();
}
