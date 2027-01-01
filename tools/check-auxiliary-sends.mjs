#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-auxiliary-sends.mjs: tests the auxiliary sends bucket in headless Chrome, on a build, with a stand-in Audio Tap
 * (XTM (Ward-Beck XTM console) #431).
 *
 *   one       one bucket: SENDS on the M470B turns FADERS to auxiliary sends, SENDS again gives FADERS back
 *   banks     the banks move together: a bank picked on auxiliary sends is the bank of FADERS afterwards
 *   send      a dragged cap writes `{ch, aux, level_db}` only: no channel level changes
 *   start     a new start never opens on auxiliary sends; its address does; the pick is not in the settings of the console file
 *   number    a touch on the printed A3 of an M470R opens the bucket on auxiliary 3
 *   two       two buckets (the look of APK (APK.audio (the two-rack APK.audio layout and site))): from FADERS the other bucket turns and FADERS stays; SENDS again gives it back
 *
 * Reads:   the build (--dir), in its own headless Chrome (tools/check-looks.mjs); the real Audio Tap is never reached
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     node tools/check-auxiliary-sends.mjs --dir /tmp/build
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
  console.log('usage: node tools/check-auxiliary-sends.mjs --dir BUILD');
  process.exit(options.help ? 0 : 2);
}
const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? '✔' : '✘'} ${name}${ok && got === undefined ? '' : `: ${JSON.stringify(got)}`}`); };

/** What the page shows: which console stages are on screen, the strips of auxiliary sends and of FADERS on the shown tab, the bus. */
const STATE = `(() => {
  const shown = (id) => { const stage = document.getElementById(id); return !!stage && stage.style.display !== 'none' && !stage.classList.contains('xtm-parked') && stage.getClientRects().length > 0; };
  const strips = (id) => [...document.querySelectorAll('#' + id + ' .mf-mod[data-mf-mod]:not([data-mf-shell]):not(.rack-spill)')].filter((strip) => strip.getClientRects().length).map((strip) => +strip.dataset.mfMod);
  return { sends: shown('auxiliarySendsStage'), faders: shown('fadersStage'), route: shown('fadersRouteStage'), equalisers: shown('consoleEqStage'),
    sendStrips: strips('auxiliarySendsStage'), faderStrips: strips('fadersStage'),
    bus: document.querySelector('#auxiliarySendsStage .sends-mod:not([data-mf-shell]) .sends-screen b')?.textContent ?? '',
    lastView: localStorage.getItem('xtm.last.view'), address: location.hash };
})()`;
const SENDS_KEY = (stage) => `document.querySelector('#${stage} .mf-banks:not([data-mf-shell]):not(.rack-spill) [data-auxiliary-sends]')`;

const standIn = await startStandInTap(options.dir);
let chrome;
try {
  chrome = await startChrome();
  /** Opens a view in a new window of a look, and waits for a control of `stage` that the stand-in Tap has enabled. */
  const openConsole = async (look, view, stage, control) => {
    const page = await openLook(chrome, standIn.base, look, false, { width: 1920, height: 1080 });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: pageStores() });
    await page.open(view);
    page.until = async (expression, milliseconds = 15000) => { for (const end = Date.now() + milliseconds; Date.now() < end; await sleep(60)) if (await page.run(expression)) return true; return false; };
    page.state = async () => { await sleep(400); return page.run(STATE); };
    check(`${look} ${view}: the page has the stand-in Tap`, await page.until(`!!document.querySelector('#${stage} ${control}:not([disabled])')`));
    return page;
  };

  // one bucket
  {
    const page = await openConsole('wbs-dark', 'faders', 'fadersStage', '[data-mf-mod="1"] input[data-mf="lvl"]');
    check('one: FADERS has a SENDS key, not lit', await page.run(`${SENDS_KEY('fadersStage')}?.getAttribute('aria-pressed')`) === 'false');
    await page.run(`${SENDS_KEY('fadersStage')}.click()`);
    await page.until(`!!document.querySelector('#auxiliarySendsStage [data-mf-mod="1"] input[data-mf-send]:not([disabled])')`);
    const turned = await page.state();
    check('one: SENDS turns the bucket to AUX SENDS, on AUX 1, the eight strips of the bank', turned.sends && !turned.faders && turned.bus === 'AUX 1' && turned.sendStrips.join() === '1,2,3,4,5,6,7,8', turned);
    check('one: its SENDS key is lit', await page.run(`${SENDS_KEY('auxiliarySendsStage')}?.getAttribute('aria-pressed')`) === 'true');
    check('start: the view to open at the next start is not AUX SENDS', !/auxiliarysends/.test(turned.lastView ?? ''), turned.lastView);

    // send: a real drag of the cap of channel 3
    const place = await page.run(`(() => { const box = document.querySelector('#auxiliarySendsStage [data-mf-mod="3"] input[data-mf-send]').getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`);
    const mouse = (type, verticalPosition, buttons = 1) => page.send('Input.dispatchMouseEvent', { type, x: place.x, y: verticalPosition, button: 'left', buttons, clickCount: 1 });
    const levelBefore = standIn.state.channels[2].level_db;
    standIn.posts.length = 0;
    await mouse('mouseMoved', place.y, 0); await mouse('mousePressed', place.y);
    for (const step of [1, 2, 3, 4]) { await mouse('mouseMoved', place.y - step * 25); await sleep(90); }
    await mouse('mouseReleased', place.y - 100, 0);
    await sleep(400);
    const mine = standIn.posts.filter((body) => body.ch === 3);
    check('send: a dragged cap writes the send of its channel to the picked bus', mine.length > 0 && mine.every((body) => body.aux === 1 && typeof body.level_db === 'number'), mine.slice(0, 3));
    check('send: no channel level changed', standIn.state.channels[2].level_db === levelBefore && standIn.posts.every((body) => body.aux !== undefined || body.level_db === undefined), { level: standIn.state.channels[2].level_db });

    // banks
    await page.run(`window.dispatchEvent(new CustomEvent('xtm-console-bank', { detail: { bank: 2 } }))`);
    await page.until(`(() => { const strip = document.querySelector('#auxiliarySendsStage .sends-mod[data-mf-mod="17"]:not([data-mf-shell]):not(.rack-spill)'); return !!strip && strip.getClientRects().length > 0; })()`);
    const banked = await page.state();
    check('banks: a bank picked on AUX SENDS shows its eight strips', banked.sendStrips.join() === '17,18,19,20,21,22,23,24', banked.sendStrips);
    await page.run(`${SENDS_KEY('auxiliarySendsStage')}.click()`);
    await page.until(`(() => { const strip = document.querySelector('#fadersStage .mf-mod[data-mf-mod="17"]:not([data-mf-shell]):not(.rack-spill)'); return !!strip && strip.getClientRects().length > 0; })()`);
    const back = await page.state();
    check('one: SENDS again gives FADERS back, at the same bank', back.faders && !back.sends && back.faderStrips.join() === '17,18,19,20,21,22,23,24', back);
    check('one: no script error', page.errors.length === 0, page.errors);
    await page.close();
  }

  // start: the address opens it; number: the printed A3
  {
    const page = await openConsole('wbs-dark', 'auxiliarysends', 'auxiliarySendsStage', '[data-mf-mod="1"] input[data-mf-send]');
    const opened = await page.state();
    check('start: the address #auxiliarysends opens the bucket', opened.sends && opened.sendStrips.length === 8, opened);
    await page.run(`document.querySelector('#auxiliarySendsStage .sends-m479s:not([data-mf-shell]) [data-sends-pick="5"]').click()`);
    await page.until(`document.querySelector('#auxiliarySendsStage .sends-mod:not([data-mf-shell]) .sends-screen b')?.textContent === 'AUX 5'`);
    const stores = await page.run(`({ session: sessionStorage.getItem('xtm.window.auxiliarysends.v1'), local: Object.keys(localStorage).filter((key) => /auxiliarysends/.test(key) && key !== 'xtm.last.view') })`);
    check('start: the picked bus is kept in the window only', stores.session === '{"auxiliary":5}' && stores.local.length === 0, stores);
    await page.close();
  }
  {
    const page = await openConsole('wbs-dark', 'fadersroute', 'fadersRouteStage', '[data-mf-mod="1"] [data-auxiliary-open="3"]');
    await page.run(`document.querySelector('#fadersRouteStage [data-mf-mod="1"] [data-auxiliary-open="3"]').click()`);
    await page.until(`document.querySelector('#auxiliarySendsStage .sends-mod:not([data-mf-shell]) .sends-screen b')?.textContent === 'AUX 3'`);
    const numbered = await page.state();
    check('number: a touch on the printed A3 of an M470R opens AUX SENDS on AUX 3', numbered.sends && numbered.bus === 'AUX 3', numbered);
    await page.close();
  }

  // two buckets
  {
    const page = await openConsole('apk', 'faders', 'fadersStage', '[data-mf-mod="1"] input[data-mf="lvl"]');
    const start = await page.state();
    check('two: the APK look shows FADER ROUTE and FADERS', start.faders && start.route, start);
    await page.run(`${SENDS_KEY('fadersStage')}.click()`);
    await page.until(`!!document.querySelector('#auxiliarySendsStage [data-mf-mod="1"] input[data-mf-send]:not([disabled])')`);
    const turned = await page.state();
    check('two: from FADERS the other bucket turns to AUX SENDS, and FADERS stays', turned.sends && turned.faders && !turned.route && turned.sendStrips.join() === turned.faderStrips.join(), turned);
    await page.run(`${SENDS_KEY('auxiliarySendsStage')}.click()`);
    await page.until(`document.getElementById('auxiliarySendsStage').style.display === 'none'`);
    const back = await page.state();
    check('two: SENDS again gives the bucket back FADER ROUTE', back.route && back.faders && !back.sends, back);
    check('two: no script error', page.errors.length === 0, page.errors);
    await page.close();
  }
} catch (error) {
  failed++;
  console.error(`✘ the check stopped: ${error?.stack ?? error}`);
} finally {
  await chrome?.close();
  standIn.close();
}
process.exit(failed ? 1 : 0);
