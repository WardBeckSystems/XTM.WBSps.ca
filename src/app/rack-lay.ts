/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The arithmetic of a rack: how many modules go across a stage and how big they are, and the room the pinned strips take.
 *
 * Why a separate file: rack-ratio.ts fits the stages on the page; these functions are pure (numbers in, numbers out),
 * so that tools/check-pinned-strips.mjs runs them without a browser (XTM (Ward-Beck XTM console) #441). rack-ratio.ts
 * uses the same functions, so the two cannot differ.
 *
 * Used by: rack-ratio.ts, src/app/switcher/pinned-dock.ts.
 */

/** The width / height ratio of a module. */
const RATIO = 1.6 / 5.25;
/** The drawn width of one module at zoom 1, in pixels. Why: the module CSS (Cascading Style Sheets) and the other racks use the same size. */
export const REFERENCE_WIDTH = 175;
/** The drawn height of one module at zoom 1: 574.2 pixels. */
export const REFERENCE_HEIGHT = REFERENCE_WIDTH / RATIO;
/**
 * The number of modules in a rack: 10.
 *
 * Why: user, 2026-12-03: "10 modules per rack the normal … anything above spills to a new tab".
 * - The Rack is ten modules wide. When the window is high enough for one more rack of ten, the next rack is under it.
 * - What the racks of a tab cannot hold goes to the next tab ("routing 2" …). The footer gets a key for each tab
 *   (lower-unit-switcher.ts, from the 'rack-pages' event).
 * - A piece wider than a rack (the router's crosspoint table) has its own rack and scrolls sideways.
 */
export const PER_RACK = 10;


/**
 * Gives the lay of `across` modules in a stage `width` wide whose racks may be `rowHeight` high in all: a very small
 * amount less than the width, so that they always fit in one line; as many racks down as fit at that size, and never
 * higher than the stage. `unitHeight` is the height of one module at zoom 1.
 */
export function rackLay(width: number, rowHeight: number, unitHeight: number, across: number) {
  const widthZoom = width / (across * REFERENCE_WIDTH) * 0.999;
  const rows = Math.max(1, Math.floor(rowHeight / (unitHeight * widthZoom) + 0.01));
  return { n: across, rows, z: Math.min(widthZoom, rowHeight / rows / unitHeight) };
}

/** A way to lay a stage out: `n` modules across, `rows` racks down, at zoom `z` (the names that the fit of rack-ratio.ts has used from its start). */
export type RackLay = ReturnType<typeof rackLay>;

/**
 * Gives the lay a bucket of racks of ten gets in a stage: racks of ten, or their halves in a high, narrow stage when the
 * halves are bigger (rows in pairs), and then as many modules across as fit at that size.
 */
export function bucketLay(width: number, height: number, unitHeight = REFERENCE_HEIGHT): RackLay {
  let lay = rackLay(width, height, unitHeight, PER_RACK);
  const half = rackLay(width, height, unitHeight, PER_RACK / 2);
  if (half.rows >= 2) {
    half.rows -= half.rows % 2;
    if (half.z > lay.z) lay = half;
  }
  return { ...lay, n: Math.max(lay.n, Math.floor(width / (REFERENCE_WIDTH * lay.z) + 0.01)) };
}

/**
 * Gives the lay of a stage that must still hold `least` modules across: `lay` when it holds them, else the lay of
 * `least` across (the modules a little smaller). `least` 0: `lay` as it is.
 *
 * Why: the pinned strips take room at the right of the console bucket. A wide window shows several banks in a row, and
 * one module less across would lose a whole bank: the bucket makes its modules smaller in place of that.
 */
export function layWithLeast(lay: RackLay, least: number, width: number, rowHeight: number, unitHeight: number): RackLay {
  if (!(least > PER_RACK) || Math.floor(width / (REFERENCE_WIDTH * lay.z) + 0.01) >= least) return lay;
  return rackLay(width, rowHeight, unitHeight, least);
}

/** The room of the pinned strips beside a bucket: its width in pixels, and the modules the bucket must still hold across. */
export interface PinnedLayout { width: number; least: number }

/**
 * Gives the room of `count` pinned strips beside a bucket whose stage is `width` by `height` (without the pins).
 * The pins get the bucket's module size. Where the height sets that size and the row has spare room, nothing gets
 * smaller; where the width sets it, the bucket's modules and the pins share the width. `least` keeps the banks of a
 * wide row (whole racks of ten); 0 for a single rack, which always holds its ten.
 */
export function pinnedLayout(width: number, height: number, count: number): PinnedLayout {
  if (!(count > 0) || !(width > 0) || !(height > 0)) return { width: 0, least: 0 };
  const full = bucketLay(width, height);
  const kept = full.n >= 2 * PER_RACK ? Math.floor(full.n / PER_RACK) * PER_RACK : Math.min(full.n, PER_RACK);
  const zoom = Math.min(full.z, width / ((kept + count) * REFERENCE_WIDTH) * 0.999);
  return { width: Math.ceil(count * REFERENCE_WIDTH * zoom), least: kept > PER_RACK ? kept : 0 };
}
