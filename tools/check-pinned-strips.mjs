#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-pinned-strips.mjs: tests the list of pinned strips (src/core/pinned-strips.ts) and the room they take
 * (src/app/rack-lay.ts), without a browser (XTM (Ward-Beck XTM console) #441).
 *
 *   list     the limit of four, the order, letting go, a full list refuses
 *   stores   a broken or a wrong stored list is dropped; a blocked store keeps the list in memory; a new window
 *            starts with the last list of a main window, and a window with its own list keeps it
 *   layout   no pins take no room; where the height sets the module size nothing gets smaller; where the width sets it
 *            the bucket and the pins share it; a wide row keeps its banks
 *   rack     rackLay gives the numbers that fit() of rack-ratio.ts used before the function moved
 *
 * Reads:   the two source files (Node 24 reads TypeScript itself)
 * Writes:  nothing
 * Rerun:   safe
 * Usage:   node tools/check-pinned-strips.mjs       Exit 1 on any fault.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PINNED_LIMIT, PINNED_START_KEY, PINNED_WINDOW_KEY, forgetPinnedStrips, isPinned, onPinnedStrips, pinnedChannels, readPinnedList, setPinned } from '../src/core/pinned-strips.ts';
import { PER_RACK, REFERENCE_HEIGHT, REFERENCE_WIDTH, bucketLay, layWithLeast, pinnedLayout, rackLay } from '../src/app/rack-lay.ts';

/** A pretend store of the browser. */
const pretendStore = (start = {}) => { const kept = new Map(Object.entries(start)); return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => { kept.set(key, String(value)); }, removeItem: (key) => { kept.delete(key); }, kept }; };
/** A store that the browser blocks: every call throws. */
const blockedStore = () => { const refuse = () => { throw new Error('SecurityError'); }; return { getItem: refuse, setItem: refuse, removeItem: refuse }; };
/** Starts a window with these stores. */
function windowWith(session, local) {
  globalThis.sessionStorage = session;
  globalThis.localStorage = local;
  forgetPinnedStrips();
}

beforeEach(() => windowWith(pretendStore(), pretendStore()));

test('list: the order of pinning, letting go, and the limit of four', () => {
  assert.equal(PINNED_LIMIT, 4);
  assert.deepEqual(pinnedChannels(), []);
  for (const channel of [25, 1, 128, 7]) assert.equal(setPinned(channel, true), true);
  assert.deepEqual(pinnedChannels(), [25, 1, 128, 7], 'the order they were pinned');
  assert.equal(setPinned(9, true), false, 'full: the fifth is refused');
  assert.equal(setPinned(1, true), true, 'pinned again: nothing changes');
  assert.deepEqual(pinnedChannels(), [25, 1, 128, 7]);
  assert.equal(setPinned(1, false), true);
  assert.deepEqual(pinnedChannels(), [25, 128, 7]);
  assert.equal(isPinned(128), true);
  assert.equal(isPinned(1), false);
  assert.equal(setPinned(9, true), true, 'room again');
  for (const wrong of [0, 129, 2.5, Number.NaN]) assert.equal(setPinned(wrong, true), false, `${wrong} is no channel`);
  assert.deepEqual(JSON.parse(sessionStorage.getItem(PINNED_WINDOW_KEY)), { channels: [25, 128, 7, 9] });
  assert.deepEqual(JSON.parse(localStorage.getItem(PINNED_START_KEY)), { channels: [25, 128, 7, 9] }, 'a main window sets the start list');
});

test('list: each change calls the listeners, until they stop', () => {
  let calls = 0;
  const stop = onPinnedStrips(() => { calls++; });
  setPinned(3, true); setPinned(3, true); setPinned(3, false);
  assert.equal(calls, 2, 'a change that changes nothing calls nobody');
  stop();
  setPinned(4, true);
  assert.equal(calls, 2);
});

test('stores: wrong and double numbers are dropped, a broken list is no list', () => {
  assert.deepEqual(readPinnedList('{"channels":[1,1,"2",0,300,2.5,25,null,3,4,5]}'), [1, 25, 3, 4], 'whole numbers in range, one time each, four at most');
  for (const broken of ['', null, undefined, '{', '[]', '{"channels":7}', '"x"', 'null']) assert.equal(readPinnedList(broken), null, `${broken}`);
  windowWith(pretendStore({ [PINNED_WINDOW_KEY]: '{broken' }), pretendStore({ [PINNED_START_KEY]: '{"channels":[5,5,900]}' }));
  assert.deepEqual(pinnedChannels(), [5], 'a broken window list falls back to the start list, cleaned');
});

test('stores: a new window starts with the last list of a main window; a window with its own list keeps it', () => {
  windowWith(pretendStore(), pretendStore({ [PINNED_START_KEY]: '{"channels":[1,25]}' }));
  assert.deepEqual(pinnedChannels(), [1, 25], 'the start list');
  windowWith(pretendStore({ [PINNED_WINDOW_KEY]: '{"channels":[8]}' }), pretendStore({ [PINNED_START_KEY]: '{"channels":[1,25]}' }));
  assert.deepEqual(pinnedChannels(), [8], 'its own list, kept over a reload');
  windowWith(pretendStore({ [PINNED_WINDOW_KEY]: '{"channels":[]}' }), pretendStore({ [PINNED_START_KEY]: '{"channels":[1,25]}' }));
  assert.deepEqual(pinnedChannels(), [], 'an emptied list stays empty in this window');
});

test('stores: blocked stores keep the list in memory', () => {
  windowWith(blockedStore(), blockedStore());
  assert.deepEqual(pinnedChannels(), []);
  assert.equal(setPinned(12, true), true);
  assert.deepEqual(pinnedChannels(), [12]);
});

test('rack: rackLay is the arithmetic of the fit', () => {
  // the lines that fit() had before the function moved here
  const before = (width, rowHeight, unitHeight, across) => { const widthZoom = width / (across * REFERENCE_WIDTH) * 0.999; const rows = Math.max(1, Math.floor(rowHeight / (unitHeight * widthZoom) + 0.01)); return { n: across, rows, z: Math.min(widthZoom, rowHeight / rows / unitHeight) }; };
  for (const [width, height] of [[1920, 900], [1920, 400], [900, 1400], [3840, 1000], [640, 480]]) for (const across of [PER_RACK, PER_RACK / 2, 20]) {
    assert.deepEqual(rackLay(width, height, REFERENCE_HEIGHT, across), before(width, height, REFERENCE_HEIGHT, across), `${width}x${height}, ${across} across`);
  }
  const lay = rackLay(1920, 400, REFERENCE_HEIGHT, PER_RACK);
  assert.equal(layWithLeast(lay, 0, 1920, 400, REFERENCE_HEIGHT), lay, 'no least: the same lay (the same object, fit() compares it)');
  assert.equal(layWithLeast(lay, PER_RACK, 1920, 400, REFERENCE_HEIGHT), lay, 'a single rack always holds its ten');
});

test('layout: nothing pinned takes no room', () => {
  assert.deepEqual(pinnedLayout(1920, 900, 0), { width: 0, least: 0 });
  assert.deepEqual(pinnedLayout(0, 0, 2), { width: 0, least: 0 }, 'a hidden stage');
});

test('layout: where the width sets the size, the bucket and the pins share the width', () => {
  // 1920 x 900: ten across, the width sets the zoom
  const full = bucketLay(1920, 900);
  assert.equal(full.n, PER_RACK);
  for (const count of [1, 2, 3, 4]) {
    const { width, least } = pinnedLayout(1920, 900, count);
    assert.equal(least, 0, 'a single rack needs no least');
    const zoom = width / (count * REFERENCE_WIDTH), host = rackLay(1920 - width, 900, REFERENCE_HEIGHT, PER_RACK);
    assert.ok(Math.abs(host.z - zoom) / zoom < 0.01, `${count} pinned: the pins have the bucket's module size (${host.z.toFixed(4)} and ${zoom.toFixed(4)})`);
    assert.ok(Math.abs(host.z / full.z - PER_RACK / (PER_RACK + count)) < 0.01, `${count} pinned: the modules are ${Math.round((1 - host.z / full.z) * 100)} % smaller`);
  }
});

test('layout: where the height sets the size and the row has room, nothing gets smaller', () => {
  // 1920 x 400: the height sets the zoom, about fifteen modules fit across, ten are used
  const full = bucketLay(1920, 400), { width, least } = pinnedLayout(1920, 400, 4);
  assert.ok(full.n >= PER_RACK + 4 && full.n < 2 * PER_RACK, `${full.n} across`);
  assert.equal(least, 0);
  assert.equal(width, Math.ceil(4 * REFERENCE_WIDTH * full.z), 'the pins at the full module size');
  assert.equal(rackLay(1920 - width, 400, REFERENCE_HEIGHT, PER_RACK).z, full.z, 'the bucket keeps its size');
});

test('layout: a wide row keeps its banks', () => {
  // 3700 x 600: two racks of ten in a row, with no module to spare
  const full = bucketLay(3700, 600), { width, least } = pinnedLayout(3700, 600, 2);
  assert.equal(full.n, 2 * PER_RACK, `${full.n} across`);
  assert.equal(least, 2 * PER_RACK);
  const plain = rackLay(3700 - width, 600, REFERENCE_HEIGHT, PER_RACK), held = layWithLeast(plain, least, 3700 - width, 600, REFERENCE_HEIGHT);
  assert.ok(Math.floor((3700 - width) / (REFERENCE_WIDTH * plain.z) + 0.01) < least, 'without the least a bank would be lost');
  assert.ok(Math.floor((3700 - width) / (REFERENCE_WIDTH * held.z) + 0.01) >= least, 'twenty modules still fit across');
  assert.equal(held.rows, 1, 'still one row');
  assert.ok(Math.abs(width / (2 * REFERENCE_WIDTH) - held.z) / held.z < 0.01, 'the pins have the bucket\'s module size');
  // 3840 x 520: the row has spare room, so nothing gets smaller and no bank is at risk
  const roomy = pinnedLayout(3840, 520, 2);
  assert.equal(roomy.width, Math.ceil(2 * REFERENCE_WIDTH * bucketLay(3840, 520).z));
});

test('layout: a high, narrow stage (two rows of five)', () => {
  const full = bucketLay(900, 1400), { width, least } = pinnedLayout(900, 1400, 1);
  assert.equal(full.n, PER_RACK / 2);
  assert.equal(least, 0);
  assert.ok(width > 0 && width < 900 / 5, `one pin is narrower than a fifth of the stage (${width})`);
});
