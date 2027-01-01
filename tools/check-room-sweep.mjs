#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-room-sweep.mjs: the SWEEP key of CM-6 WATERFALL, end to end against a real Audio Tap with a room made in
 * software (XTM (Ward-Beck XTM console) issue 346). No loudspeaker and no microphone: nothing sounds.
 *
 *   node tools/check-room-sweep.mjs <built XTM folder> <Audio Tap checkout> [folder for a picture]
 *
 * What it does:
 * 1. Starts a test Tap (SUB MODULE - AudioAutomation.WBSps.ca/test/real-tap.mjs: its own port and folders, a dry run)
 *    with the room measurement and the effect racks.
 * 2. The room: the M465E Multi-tap Echo takes the flow `wbs-room-sweep`, wet only, one tap at 20 milliseconds fed back
 *    at 80 percent. Each repeat is 1.94 decibels lower, so the level falls 96.9 decibels each second. Its output is
 *    the microphone.
 * 3. The sweep flow must have its SDP (Session Description Protocol) text before anything is started, and the Tap
 *    must not be measuring.
 * 4. The console's page (headless Chrome, the page of the test Tap) opens SPECTRUM. The microphone key
 *    of the face opens its list of flows, which must hold the family of the room's output; the flow is then named by a
 *    command (the list is not driven here). A real mouse press on the
 *    SWEEP key of CM-6 starts the measurement; the screen of the module counts it.
 * 5. When it is done: the ROOM key is lit and the screen says ROOM; the slices that the Tap gives fall by the
 *    96.9 decibels each second of the room, within 15 percent; the canvas of the waterfall holds a picture.
 *
 * Why here: the Tap tests the arithmetic with a room of its own (apps/room-response/tests), the module tests its
 * drawing. Nothing checked that the key of the face reaches the Tap and that what comes back is shown.
 *
 * Usage: see above. Exit 1 on any fault.
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep, startChrome, startTap, until } from '../SUB MODULE - AudioAutomation.WBSps.ca/test/real-tap.mjs';

const SWEEP_FLOW = 'wbs-room-sweep';
const ECHO = 'M465E';
const TAP_MILLISECONDS = 20;
const FEEDBACK_PERCENT = 80;
/** The fall of the room made here, in decibels each second. */
const ROOM_FALL = -20 * Math.log10(FEEDBACK_PERCENT / 100) / (TAP_MILLISECONDS / 1000);
const TOLERANCE = 0.15;
/** A byte of a slice is this many decibels (0 is -96, 255 is 0). */
const BYTE_DECIBELS = 96 / 255;

const [build, checkout, pictures] = process.argv.slice(2);
assert.ok(build && checkout, 'usage: node tools/check-room-sweep.mjs <built XTM folder> <Audio Tap checkout> [folder for a picture]');

/** The fall of the slices in decibels each second: a straight line through the loudest band of each, while it stands clear of the floor. */
function fallOf(result) {
  const levels = result.full.map((slice) => Math.max(...slice) * BYTE_DECIBELS - 96);
  const clear = levels.findIndex((level) => level < -80);
  const points = levels.slice(0, clear < 0 ? levels.length : clear).map((level, slice) => [slice * result.slice_seconds, level]);
  assert.ok(points.length >= 20, `the decay stands clear of the floor for ${points.length} slices: 20 or more are wanted`);
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const [meanTime, meanLevel] = [mean(points.map(([time]) => time)), mean(points.map(([, level]) => level))];
  const slope = points.reduce((sum, [time, level]) => sum + (time - meanTime) * (level - meanLevel), 0) / points.reduce((sum, [time]) => sum + (time - meanTime) ** 2, 0);
  return { slope, first: levels[0], last: levels.at(-1), slices: points.length };
}

const tap = await startTap({ checkout, site: build, modules: ['room-response', 'filters'] });
let chrome;
try {
  const room = () => tap.get('/api/room-response');
  await until(async () => (await room())?.sweep_flow === SWEEP_FLOW, 120, 'the room measurement answers');
  await until(async () => JSON.stringify(await tap.get('/api/racks') ?? '').includes(ECHO), 120, 'the effect racks answer');

  // The room.
  await tap.post('/api/racks', { id: ECHO, source: SWEEP_FLOW });
  await tap.post('/api/racks', { id: ECHO, on: true });
  await tap.post('/api/racks', { id: ECHO, settings: { tap1_on: true, tap1_ms: TAP_MILLISECONDS, tap1_db: 0, tap2_on: false, tap3_on: false, tap4_on: false, feedback_pct: FEEDBACK_PERCENT, damp_hz: 20000, mix_pct: 100, sync: false } });
  const microphone = await until(async () => ((await room()).flows ?? []).find((flow) => /Echoed/i.test(flow.label) || /echo|m465e/i.test(flow.id)), 60, 'the output of the echo is a flow of the Tap');
  console.log(`the room: ${ECHO} on ${SWEEP_FLOW}, its output ${microphone.id} (${microphone.label}); it falls ${ROOM_FALL.toFixed(1)} decibels each second`);

  // Before anything is started.
  const before = await room();
  assert.equal(before.input, '', 'no microphone is chosen by itself');
  assert.equal(before.state, 'idle', 'nothing is measured by itself');
  assert.equal(before.result, null);
  assert.equal(before.level_decibels, -30, 'the sweep starts at -30 decibels relative to full scale');
  assert.equal(before.seconds, 5, 'the sweep lasts 5 seconds');
  const description = String(before.output?.sdp ?? '');
  console.log(`the SDP of ${SWEEP_FLOW}:\n${description.split(/\r?\n/).map((line) => `    ${line}`).join('\n')}`);
  assert.match(description, /^v=0/, `the flow ${SWEEP_FLOW} has its SDP text`);
  assert.match(description, /m=audio /, 'the SDP names an audio stream');
  assert.match(description, /sweep/i, 'the SDP says that it is a sweep');
  assert.notEqual(before.output.transmitting, true, 'the transmitter of the sweep is off until the operator switches it on');

  // The face.
  chrome = await startChrome(tap.address);
  await chrome.open('/');
  // The footer key of the view, then the key of its SPECTRUM page, as a person presses them.
  const viewKey = `document.querySelector('.fv-group [data-view="scanalyzers"]:not([data-page])')`;
  const pageKey = `[...document.querySelectorAll('[data-view="scanalyzers"][data-page]')].find((key) => (key.querySelector('.footer-view-name') || key).textContent.trim().toUpperCase() === 'SPECTRUM')`;
  const clickKey = (key) => chrome.evaluate(`(() => { const key = ${key}; if (!key) return false; key.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; })()`);
  await until(() => clickKey(viewKey), 120, 'the page has the footer key of the analysers');
  await sleep(2500);
  // The keys of the pages follow the width of the rack, so they can be drawn again: found and pressed in one step.
  await until(() => clickKey(pageKey), 60, 'the analysers have a SPECTRUM page');
  await until(() => chrome.evaluate(`!!document.querySelector('[data-sz-sweep]')`), 60, 'CM-6 WATERFALL has its SWEEP key');
  /** The words on the red screen of CM-6 WATERFALL: the dot matrix keeps them, alone or first in a list. */
  const screen = async () => {
    const kept = await chrome.evaluate(`document.querySelector('[data-sz-screen="waterfall0"] [data-dm]')?.dataset.dm ?? ''`);
    try { const list = JSON.parse(kept); return String(Array.isArray(list) ? list[0] : kept).trim(); } catch { return kept.trim(); }
  };
  const lit = (key) => chrome.evaluate(`(() => { const found = document.querySelector('[${key}]'); return found.classList.contains('active') || found.getAttribute('aria-pressed') === 'true'; })()`);
  const pressKey = async (key) => {
    const place = await chrome.evaluate(`(() => { const found = document.querySelector('[${key}]'); found.scrollIntoView({ block: 'center' }); const box = found.getBoundingClientRect(); return [box.x + box.width / 2, box.y + box.height / 2]; })()`);
    for (const [type, buttons] of [['mouseMoved', 0], ['mousePressed', 1], ['mouseReleased', 0]]) {
      await chrome.send('Input.dispatchMouseEvent', { type, 'x': place[0], 'y': place[1], button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: 1 });
    }
  };

  // The microphone. Its key on the face opens the list of the flows of the Tap in families (the STREAM MANAGER), which
  // must hold EFFECTS, the family of the room's output. The window is not driven here: it is closed, and the flow is named by the command
  // that the window sends.
  await until(async () => {
    const place = () => chrome.evaluate(`JSON.stringify(document.querySelector('[data-sz-microphone]').getBoundingClientRect())`);
    const first = await place();
    await sleep(500);
    return first === await place();
  }, 30, 'the keys of CM-6 stand still');
  await until(async () => {
    if (!await chrome.evaluate(`!!document.querySelector('.dm-menu')`)) { await pressKey('data-sz-microphone'); await sleep(1500); }
    return chrome.evaluate(`(() => { const list = document.querySelector('.dm-menu'); return !!list && /EFFECTS/.test(list.textContent); })()`);
  }, 30, 'the microphone key opens the list of the flows, with the family EFFECTS of the room in it');
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await chrome.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await until(() => chrome.evaluate(`!document.querySelector('.dm-menu')`), 10, 'Escape closes the list');
  await tap.post('/api/room-response', { input: microphone.id });
  await until(async () => (await room()).input === microphone.id, 20, 'the Tap has the microphone');

  // SWEEP. A Tap that the machine holds up stops the sweep at once and says so (that is its rule): the key is then
  // pressed again, two more times at most.
  let done, counted;
  for (let press = 1; press <= 3; press++) {
    await pressKey('data-sz-sweep');
    await until(async () => ['running', 'computing', 'done'].includes((await room()).state), 20, 'the press on SWEEP starts the measurement in the Tap');
    counted = await until(async () => { const words = await screen(); return /SWEEP\s*\d+%/.test(words) ? words : (await room()).state === 'failed' ? 'FAILED' : ''; }, 20, 'the screen of CM-6 counts the sweep');
    if (counted !== 'FAILED') assert.equal(await lit('data-sz-sweep'), true, 'the SWEEP key is lit while it runs');
    done = await until(async () => { const answer = await room(); return answer.state === 'done' || answer.state === 'failed' ? answer : null; }, 90, 'the measurement ends');
    if (done.state === 'done') break;
    console.log(`press ${press} on SWEEP: the Tap stopped the measurement (${done.error})`);
    assert.match(done.error, /stopped|held up|jump|gap/, 'only a Tap that was held up is tried again');
    await sleep(3000);
  }
  assert.equal(done.state, 'done', `the measurement failed three times: ${done.error}`);

  // What came back.
  const fall = fallOf(done.result);
  console.log(`the slices of the Tap: ${done.result.full.length} of ${done.result.slice_seconds * 1000} milliseconds, from ${fall.first.toFixed(1)} to ${fall.last.toFixed(1)} decibels; over ${fall.slices} slices they fall ${(-fall.slope).toFixed(1)} decibels each second (the room: ${ROOM_FALL.toFixed(1)})`);
  assert.ok(Math.abs(-fall.slope - ROOM_FALL) <= TOLERANCE * ROOM_FALL, `the slices fall ${(-fall.slope).toFixed(1)} decibels each second: ${ROOM_FALL.toFixed(1)} within ${TOLERANCE * 100} percent is wanted`);
  await until(() => lit('data-sz-room'), 20, 'the ROOM key lights when the measurement is done');
  await until(async () => (await screen()) === 'ROOM', 20, `the screen says ROOM (it says ${await screen()})`);
  await sleep(600);
  const drawn = await chrome.evaluate(`(() => {
    const canvas = document.querySelector('[data-sz-sweep]').closest('.wbs-mod, section').querySelector('canvas');
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const seen = new Set();
    for (let place = 0; place < pixels.length; place += 4 * 7) seen.add((pixels[place] << 16) | (pixels[place + 1] << 8) | pixels[place + 2]);
    return { width: canvas.width, height: canvas.height, colours: seen.size };
  })()`);
  console.log(`the waterfall: ${drawn.width} by ${drawn.height}, ${drawn.colours} colours; the screen counted "${counted}"`);
  assert.ok(drawn.colours >= 8, 'the canvas of the waterfall holds a picture of the decay');
  if (pictures) {
    mkdirSync(pictures, { recursive: true });
    const { data } = await chrome.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(pictures, 'room-sweep.png'), Buffer.from(data, 'base64'));
    console.log(`picture: ${join(pictures, 'room-sweep.png')}`);
  }
  assert.deepEqual(chrome.errors, [], 'the page had no script error and never asked the installed Tap');
  console.log('ok  SWEEP on CM-6 measures the room of the test Tap and WATERFALL shows its decay (the microphone was named by a command)');
} catch (failure) {
  console.error(tap.log().split('\n').slice(-15).join('\n'));
  // What the page showed when it failed.
  const state = await chrome?.evaluate(`(() => {
    const key = document.querySelector('[data-sz-microphone]');
    const box = key?.getBoundingClientRect();
    const top = box ? document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) : null;
    const list = document.querySelector('.dm-menu');
    return { key: box ? [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)] : null, onTop: top ? top.tagName + '.' + top.className : null,
      list: list ? list.textContent.replace(/\\s+/g, ' ').slice(0, 300) : null, window: [innerWidth, innerHeight] };
  })()`).catch(() => null);
  console.error(`the page at the failure: ${JSON.stringify(state)}`);
  if (pictures && chrome) {
    mkdirSync(pictures, { recursive: true });
    const picture = await chrome.send('Page.captureScreenshot', { format: 'png' }).catch(() => null);
    if (picture) writeFileSync(join(pictures, 'room-sweep-failure.png'), Buffer.from(picture.data, 'base64'));
  }
  throw failure;
} finally {
  chrome?.stop();
  await tap.stop();
}
