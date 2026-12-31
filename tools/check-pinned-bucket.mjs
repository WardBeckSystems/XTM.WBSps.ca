#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-pinned-bucket.mjs: tests the PINS bucket in headless Chrome, on a build, with a stand-in Audio Tap
 * (XTM (Ward-Beck XTM console) #441).
 *
 *   none      nothing pinned: no bucket, no room taken
 *   banks     channel 1 pinned: it shows beside all eight strips of each of the 16 banks, nothing cut off
 *   same      the pinned fader and the fader in its bank are one channel: moving either moves both caps
 *   held      a pinned fader held while the bank changes goes on being dragged
 *   keys      PIN on the M470B opens the list; a touch pins; with four pinned the others read FULL; UNPIN lets go;
 *             the home bank key turns the console there
 *   kept      a reload keeps the pins; another view hides the bucket and gives the room back
 *   sizes     a wide window, a high and narrow one and a small one keep every strip they showed, nothing cut off
 *
 * Reads:   the build (--dir), in its own headless Chrome (tools/check-looks.mjs); the real Audio Tap is never reached
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     node tools/check-pinned-bucket.mjs --dir /tmp/build
 *
 * Exit: 0 all good, 1 a case failed, 2 a usage or start error.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { openLook, startChrome } from './check-looks.mjs';
import { pageStores, startStandInTap } from './stand-in-tap.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || !options.dir || !existsSync(join(options.dir, 'index.html'))) {
  console.log('usage: node tools/check-pinned-bucket.mjs --dir BUILD');
  process.exit(options.help ? 0 : 2);
}
const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? '✔' : '✘'} ${name}${ok && got === undefined ? '' : `: ${JSON.stringify(got)}`}`); };

/**
 * What the page shows, read in the page: the bucket's box and strips, the host's room, and the strips of the console
 * bucket that are on screen (not on another tab, not an empty panel), with whether each is inside the host's room.
 */
const STATE = `(() => {
  const dock = document.getElementById('pinnedStage'), host = ['fadersStage', 'fadersRouteStage', 'consoleEqStage'].map((id) => document.getElementById(id)).find((stage) => stage.dataset.rackReserve !== undefined) ?? document.getElementById('fadersStage');
  const box = (element) => { const rect = element.getBoundingClientRect(); return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height }; };
  const dockBox = dock.hidden ? null : box(dock), hostBox = box(host), reserve = +(host.dataset.rackReserve || 0);
  const strips = [...host.querySelectorAll('.mf-mod[data-mf-mod]:not([data-mf-shell]):not(.rack-spill)')].filter((strip) => strip.getClientRects().length);
  const pinned = dock.hidden ? [] : [...dock.querySelectorAll('.mf-mod[data-mf-mod]')];
  return { shown: !dock.hidden, dock: dockBox, host: hostBox, hostId: host.id, reserve, least: +(host.dataset.rackLeast || 0), across: +(host.dataset.rackAcross || 0),
    strips: strips.map((strip) => +strip.dataset.mfMod),
    stripsInside: strips.every((strip) => { const rect = box(strip); return rect.left >= hostBox.left - 1 && rect.right <= hostBox.right - reserve + 1 && rect.width > 20; }),
    stripHeight: strips[0] ? box(strips[0]).height : 0,
    pinned: pinned.map((strip) => +strip.dataset.mfMod),
    pinnedInside: pinned.every((strip) => { const rect = box(strip); return dockBox && rect.left >= dockBox.left - 1 && rect.right <= dockBox.right + 1 && rect.top >= dockBox.top - 1 && rect.bottom <= dockBox.bottom + 1 && rect.width > 20; }),
    pinnedHeight: pinned[0] ? box(pinned[0]).height : 0,
    inWindow: !dockBox || (dockBox.left >= 0 && dockBox.right <= innerWidth + 1 && dockBox.bottom <= innerHeight + 1),
    homeKeys: pinned.map((strip) => strip.querySelector('[data-mf-key="home"]')?.textContent ?? ''), stored: sessionStorage.getItem('xtm.window.pinned.v1') };
})()`;
/** The place of the cap of a channel's fader in a stage, 0 … 1. */
const cap = (stage, channel) => `+document.querySelector('#${stage} [data-mf-mod="${channel}"] .pgf').style.getPropertyValue('--pos')`;
const range = (stage, channel) => `#${stage} [data-mf-mod="${channel}"] input[data-mf="lvl"]`;

const standIn = await startStandInTap(options.dir);
let chrome;
try {
  chrome = await startChrome();
  /** Opens FADERS in a new window of `size` with `pins` already in its store, and waits for the faders. */
  const openConsole = async (size, pins) => {
    const page = await openLook(chrome, standIn.base, 'wbs-dark', false, size);
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: pageStores({ session: pins ? { 'xtm.window.pinned.v1': JSON.stringify({ channels: pins }) } : {} }) });
    await page.open('faders');
    /** Waits until the expression is true in the page; gives false after `milliseconds`. */
    page.until = async (expression, milliseconds = 8000) => { for (const end = Date.now() + milliseconds; Date.now() < end; await sleep(60)) if (await page.run(expression)) return true; return false; };
    page.state = async () => { await sleep(350); return page.run(STATE); };
    await page.until(`!!document.querySelector('#fadersStage [data-mf-mod="1"] input[data-mf="lvl"]:not([disabled])')`);
    return page;
  };
  /** Turns the console to a bank and waits until its first strip is on screen. */
  const toBank = async (page, bank) => {
    await page.run(`window.dispatchEvent(new CustomEvent('xtm-console-bank', { detail: { bank: ${bank} } }))`);
    return page.until(`(() => { const strip = document.querySelector('#fadersStage .mf-mod[data-mf-mod="${bank * 8 + 1}"]:not([data-mf-shell]):not(.rack-spill)'); return !!strip && strip.getClientRects().length > 0; })()`);
  };

  // none
  {
    const page = await openConsole({ width: 1920, height: 1080 }, null);
    const state = await page.state();
    check('none: nothing pinned shows no bucket and takes no room', !state.shown && state.reserve === 0 && state.strips.join() === '1,2,3,4,5,6,7,8', { shown: state.shown, reserve: state.reserve, strips: state.strips });
    const plainHeight = state.stripHeight;
    // keys: the PIN key opens the list, a touch pins
    await page.run(`document.querySelector('#fadersStage .mf-banks:not(.rack-spill) [data-pin-menu]').click()`);
    const listed = await page.run(`[...document.querySelectorAll('.dm-menu .dm-opt')].map((line) => line.textContent.trim())`);
    check('keys: PIN opens the list of this bank, each channel with its number', listed.length === 8 && listed[0].startsWith('1') && listed[7].startsWith('8'), listed);
    await page.run(`[...document.querySelectorAll('.dm-menu .dm-opt')][2].click()`);
    await page.until(`!document.getElementById('pinnedStage').hidden && !!document.querySelector('#pinnedStage [data-mf-mod="3"]')`);
    const one = await page.state();
    check('keys: a touch pins channel 3: the bucket shows it beside all eight strips, nothing cut off',
      one.shown && one.pinned.join() === '3' && one.strips.join() === '1,2,3,4,5,6,7,8' && one.stripsInside && one.pinnedInside && one.inWindow && one.reserve > 0,
      { pinned: one.pinned, strips: one.strips, stripsInside: one.stripsInside, pinnedInside: one.pinnedInside, inWindow: one.inWindow, reserve: one.reserve });
    check('keys: the pinned strip has the module size of the bucket', Math.abs(one.pinnedHeight - one.stripHeight) <= 2 && one.stripHeight <= plainHeight + 1, { pinned: one.pinnedHeight, strip: one.stripHeight, without: plainHeight });
    check('keys: the PIN key is lit while a strip is pinned', await page.run(`document.querySelector('#fadersStage .mf-banks:not(.rack-spill) [data-pin-menu]').classList.contains('on') || document.querySelector('#fadersStage .mf-banks:not(.rack-spill) [data-pin-menu]').getAttribute('aria-pressed') === 'true'`));
    // four pinned: the others read FULL
    for (const line of [0, 0, 0]) { await page.run(`document.querySelector('#fadersStage .mf-banks:not(.rack-spill) [data-pin-menu]').click()`); await page.run(`[...document.querySelectorAll('.dm-menu .dm-opt')].filter((option) => !/let it go/.test(option.title))[${line}].click()`); await sleep(250); }
    const four = await page.state();
    check('keys: four pinned, in the order they were pinned, nothing cut off', four.pinned.join() === '3,1,2,4' && four.strips.length === 8 && four.stripsInside && four.pinnedInside && four.inWindow, { pinned: four.pinned, strips: four.strips, stripsInside: four.stripsInside, pinnedInside: four.pinnedInside });
    await page.run(`document.querySelector('#fadersStage .mf-banks:not(.rack-spill) [data-pin-menu]').click()`);
    const full = await page.run(`[...document.querySelectorAll('.dm-menu .dm-opt')].map((line) => ({ text: line.textContent.trim(), off: line.disabled || line.getAttribute('aria-disabled') === 'true' }))`);
    check('keys: with four pinned the others read FULL and cannot be picked', full.length === 8 && full.slice(4).every((line) => /FULL$/.test(line.text) && line.off) && full.slice(0, 4).every((line) => !line.off), full);
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    // UNPIN
    await page.run(`document.querySelector('#pinnedStage [data-mf-mod="1"] [data-mf-key="unpin"]').click()`);
    await page.until(`!document.querySelector('#pinnedStage [data-mf-mod="1"]')`);
    const three = await page.state();
    check('keys: UNPIN lets a strip go; it stays in its bank', three.pinned.join() === '3,2,4' && three.strips.includes(1) && three.stored === '{"channels":[3,2,4]}', { pinned: three.pinned, stored: three.stored });
    // another view hides the bucket and gives the room back
    await page.run(`location.hash = '#routing/wbs-dark'`);
    await page.until(`document.getElementById('pinnedStage').hidden`);
    const away = await page.run(`({ hidden: document.getElementById('pinnedStage').hidden, reserve: document.getElementById('fadersStage').dataset.rackReserve ?? null, padding: document.getElementById('fadersStage').style.paddingRight })`);
    check('kept: another view hides the bucket and gives the room back', away.hidden && away.reserve === null && away.padding === '', away);
    await page.run(`location.hash = '#faders/wbs-dark'`);
    check('kept: back with the console', await page.until(`!document.getElementById('pinnedStage').hidden`) && (await page.state()).pinned.join() === '3,2,4');
    // a reload keeps the pins
    await page.open('faders');
    await page.until(`!document.getElementById('pinnedStage').hidden && document.querySelectorAll('#pinnedStage [data-mf-mod]').length === 3`);
    check('kept: a reload keeps the pins', (await page.state()).pinned.join() === '3,2,4', (await page.state()).pinned);
    check('no script error', page.errors.length === 0, page.errors);
    await page.close();
  }

  // banks, same, held
  {
    const page = await openConsole({ width: 1920, height: 1080 }, [1, 25]);
    await page.until(`document.querySelectorAll('#pinnedStage [data-mf-mod]').length === 2`);
    const start = await page.state();
    check('banks: the home bank of each pinned strip is on its key', start.homeKeys.join() === '1-8,25-32', start.homeKeys);
    const bad = [];
    for (let bank = 0; bank < 16; bank++) {
      const came = await toBank(page, bank), state = await page.state();
      const want = Array.from({ length: 8 }, (_, strip) => bank * 8 + strip + 1).join();
      if (!came || state.strips.join() !== want || state.pinned.join() !== '1,25' || !state.stripsInside || !state.pinnedInside || !state.inWindow) bad.push({ bank, strips: state.strips, pinned: state.pinned, stripsInside: state.stripsInside, pinnedInside: state.pinnedInside });
    }
    check('banks: channel 1 and 25 show beside all eight strips of each of the 16 banks', bad.length === 0, bad);
    // same: in bank 1 the channel shows twice; either fader moves both caps, and the Tap gets the level
    await toBank(page, 0);
    await sleep(600);
    const move = (stage, value) => `(() => { const slider = document.querySelector('${range(stage, 1)}'); slider.value = '${value}'; slider.dispatchEvent(new Event('input', { bubbles: true })); slider.dispatchEvent(new Event('change', { bubbles: true })); })()`;
    standIn.posts.length = 0;
    await page.run(move('pinnedStage', 0.9));
    await sleep(900);
    const afterPinned = { pinned: await page.run(cap('pinnedStage', 1)), bank: await page.run(cap('fadersStage', 1)), level: standIn.state.channels[0].level_db };
    check('same: the pinned fader moves the fader in its bank, and the Tap has the level', Math.abs(afterPinned.pinned - afterPinned.bank) < 0.002 && Math.abs(afterPinned.bank - 0.9) < 0.02 && afterPinned.level > 9, afterPinned);
    await page.run(move('fadersStage', 0.3));
    await sleep(900);
    const afterBank = { pinned: await page.run(cap('pinnedStage', 1)), bank: await page.run(cap('fadersStage', 1)), level: standIn.state.channels[0].level_db };
    check('same: the fader in its bank moves the pinned fader', Math.abs(afterBank.pinned - afterBank.bank) < 0.002 && Math.abs(afterBank.bank - 0.3) < 0.02 && afterBank.level < -15, afterBank);
    check('same: only channel 1 was sent a level', standIn.posts.every((body) => body.ch === 1) && standIn.posts.length >= 2, standIn.posts.slice(0, 4));
    // held: press the pinned fader of channel 25, change the bank, go on dragging
    const place = await page.run(`(() => { const rect = document.querySelector('${range('pinnedStage', 25)}').getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; })()`);
    const mouse = (type, verticalPosition, buttons = 1) => page.send('Input.dispatchMouseEvent', { type, x: place.x, y: verticalPosition, button: 'left', buttons, clickCount: 1 });
    standIn.posts.length = 0;
    await mouse('mouseMoved', place.y, 0);
    await mouse('mousePressed', place.y);
    await mouse('mouseMoved', place.y - 15);
    await sleep(150);
    const sentBefore = standIn.posts.filter((body) => body.ch === 25 && body.level_db !== undefined).length;
    await page.run(`window.dispatchEvent(new CustomEvent('xtm-console-bank', { detail: { bank: 5 } }))`);
    await sleep(700);
    await mouse('mouseMoved', place.y - 40);
    await sleep(120);
    await mouse('mouseMoved', place.y - 70);
    await sleep(120);
    await mouse('mouseReleased', place.y - 70, 0);
    await sleep(400);
    const sentAfter = standIn.posts.filter((body) => body.ch === 25 && body.level_db !== undefined).length, held = await page.state();
    check('held: a pinned fader held while the bank changes goes on being dragged', sentBefore > 0 && sentAfter > sentBefore && held.strips[0] === 41 && held.pinned.join() === '1,25', { sentBefore, sentAfter, strips: held.strips, pinned: held.pinned });
    // the home bank key
    await page.run(`document.querySelector('#pinnedStage [data-mf-mod="25"] [data-mf-key="home"]').click()`);
    const home = await page.until(`(() => { const strip = document.querySelector('#fadersStage .mf-mod[data-mf-mod="25"]:not([data-mf-shell]):not(.rack-spill)'); return !!strip && strip.getClientRects().length > 0; })()`);
    check('keys: the home bank key turns the console to 25-32', home);
    check('no script error', page.errors.length === 0, page.errors);
    await page.close();
  }

  // sizes: a wide window keeps its banks in a row; a high, narrow window keeps its bank
  for (const [name, size] of [['a wide window', { width: 3700, height: 760 }], ['a very wide window', { width: 3840, height: 1000 }], ['a high, narrow window', { width: 900, height: 1500 }], ['a small console', { width: 1280, height: 720 }]]) {
    const plain = await openConsole(size, null), without = await plain.state();
    await plain.close();
    const page = await openConsole(size, [9, 10, 11, 12]);
    await page.until(`document.querySelectorAll('#pinnedStage [data-mf-mod]').length === 4`);
    const state = await page.state();
    // (a high, narrow window lays its bank in two rows of five; with the pins beside them the modules get much smaller, and a second bank can come into sight)
    check(`sizes: ${name} (${size.width} x ${size.height}) keeps its ${without.strips.length} strips with four pinned, nothing cut off`,
      state.shown && without.strips.every((strip) => state.strips.includes(strip)) && state.stripsInside && state.pinnedInside && state.inWindow && state.pinned.length === 4,
      { without: without.strips.length, with: state.strips.length, least: state.least, stripsInside: state.stripsInside, pinnedInside: state.pinnedInside, inWindow: state.inWindow, smaller: `${Math.round((1 - state.stripHeight / without.stripHeight) * 100)} %` });
    check(`sizes: ${name}: no script error`, page.errors.length === 0, page.errors);
    await page.close();
  }
} finally { await chrome?.close(); standIn.close(); }
process.exitCode = failed ? 1 : 0;
