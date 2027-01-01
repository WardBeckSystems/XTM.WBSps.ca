#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-own-controls-bucket.mjs: tests the OWN CONTROLS bucket in headless Chrome, on a build, with a stand-in Audio
 * Tap (XTM (Ward-Beck XTM console) #442).
 *
 *   free      eight free knobs and eight free keys at the start
 *   pick      a free knob, then a real press on PAN of channel 3 on FADERS: copied; the source did not move and
 *             nothing was sent to the faders
 *   kind      a switch touched for a free knob says why and the picking goes on; Escape, or the same free place
 *             again, ends it; another free place takes the picking over
 *   use       the copied knob sets the parameter; the copied key turns the switch; a value changed at the Tap shows
 *   edit      EDIT, then CLEAR frees a place
 *   kept      a reload keeps the choices; broken storage gives free places
 *   missing   a parameter that is gone shows OFFLINE and its control cannot be pressed
 *
 * Reads:   the build (--dir), in its own headless Chrome (tools/check-looks.mjs); the real Audio Tap is never reached
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     npx vite build --outDir /tmp/build --emptyOutDir
 *     node tools/check-own-controls-bucket.mjs --dir /tmp/build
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
  console.log('usage: node tools/check-own-controls-bucket.mjs --dir BUILD');
  process.exit(options.help ? 0 : 2);
}
const sleep = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? '✔' : '✘'} ${name}${ok && got === undefined ? '' : `: ${JSON.stringify(got)}`}`); };

/** The parameters of channel 3 of the stand-in Tap, as the registry of a Tap gives them. */
const parameter = (end, label, more) => ({ path: `faders/3/${end}`, label: `FADERS 3 · ${label}`, module: 'faders', on_air: true, rev: 1, ...more });
const REGISTRY = [
  parameter('pan', 'PAN', { kind: 'number', min: -1, max: 1, value: 0, set: { path: '/api/faders', body: '{"ch": 3, "pan": $v}' } }),
  parameter('level', 'LEVEL', { kind: 'number', min: -80, max: 15, unit: 'dB', value: 0, set: { path: '/api/faders', body: '{"ch": 3, "level_db": $v}' } }),
  parameter('on', 'CH ON', { kind: 'bool', value: true, set: { path: '/api/faders', body: '{"ch": 3, "on": $v}' } }),
];
/** What the bucket shows, read in the page. */
const STATE = `(() => {
  const place = (element) => ({ free: element.classList.contains('own-free'), offline: element.classList.contains('own-offline'), picking: element.classList.contains('own-picking'), name: element.querySelector('.own-window b')?.textContent ?? '', value: element.querySelector('.own-value')?.textContent ?? '', off: !!element.querySelector('input:disabled, .own-key:disabled') });
  return { knobs: [...document.querySelectorAll('#ownControlsStage .own-knobs')].map(place), keys: [...document.querySelectorAll('#ownControlsStage .own-keys')].map(place),
    shield: !!document.querySelector('.control-pick-shield'), stored: localStorage.getItem('xtm.own-controls.v1'), foot: document.querySelector('#ownControlsStage .wbs-mod-does')?.textContent ?? '',
    line: document.querySelector('.rewindle-line:not([hidden])')?.textContent ?? '' };
})()`;

const standIn = await startStandInTap(options.dir);
standIn.parameters.push(...REGISTRY.map((entry) => ({ ...entry })));
let chrome;
try {
  chrome = await startChrome();
  const page = await openLook(chrome, standIn.base, 'wbs-dark', false, { width: 1920, height: 1080 });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: pageStores() });
  const until = async (expression, milliseconds = 15000) => { for (const end = Date.now() + milliseconds; Date.now() < end; await sleep(60)) if (await page.run(expression)) return true; return false; };
  const state = async () => { await sleep(450); return page.run(STATE); };
  // after the view shows, the rack still lays itself out: a press too soon would land beside its control
  const toView = async (button, ready) => { await page.run(`document.getElementById('${button}').click()`); const shown = await until(ready); await sleep(600); return shown; };
  const press = async (selector) => {
    const place = await page.run(`(() => { const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`);
    for (const [type, buttons] of [['mouseMoved', 0], ['mousePressed', 1], ['mouseReleased', 0]]) await page.send('Input.dispatchMouseEvent', { type, x: place.x, y: place.y, button: 'left', buttons, clickCount: 1 });
    await sleep(300);
  };
  const PAN = '#fadersStage [data-mf-mod="3"] input[data-mf="pan"]', ON = '#fadersStage [data-mf-mod="3"] [data-mf-key="on"]';
  const FADERS_READY = `!!document.querySelector('${PAN}:not([disabled])') && document.querySelector('${PAN}').getClientRects().length > 0`;
  const OWN_READY = `document.querySelectorAll('#ownControlsStage .own-place').length === 16 && document.querySelector('#ownControlsStage .own-place').getClientRects().length > 0`;

  await page.open('owncontrols');
  check('free: the bucket opens with eight free knobs and eight free keys', await until(OWN_READY) && await page.run(`document.querySelectorAll('#ownControlsStage .own-knobs.own-free').length === 8 && document.querySelectorAll('#ownControlsStage .own-keys.own-free').length === 8`));

  // pick: free knob 1, then PAN of channel 3 on FADERS
  await page.run(`document.querySelector('#ownControlsStage [data-own-place="knobs:0"] .own-add').click()`);
  const waiting = await state();
  check('pick: the free knob waits, a shield lies over the racks, the foot line says what to do', waiting.shield && waiting.knobs[0].picking && /Touch the control/.test(waiting.line), { shield: waiting.shield, line: waiting.line });
  check('pick: the footer still works: FADERS opens under the shield', await toView('btnViewFaders', FADERS_READY));
  // kind: a switch for a free knob
  standIn.posts.length = 0;
  await press(ON);
  const refused = await state();
  check('kind: a switch touched for a free knob says why, and the picking goes on', refused.shield && /switch/.test(refused.line), refused.line);
  const panBefore = await page.run(`document.querySelector('${PAN}').value`);
  await press(PAN);
  await until(`!document.querySelector('.control-pick-shield')`);
  const picked = await state();
  check('pick: PAN of channel 3 is copied to knob 1', !picked.shield && JSON.parse(picked.stored ?? '{}').knobs?.[0]?.path === 'faders/3/pan', picked.stored);
  check('pick: the source did not move and nothing was sent', standIn.posts.length === 0 && standIn.parameterPosts.length === 0 && await page.run(`document.querySelector('${PAN}').value`) === panBefore && standIn.state.channels[2].on === true, { posts: standIn.posts, parameterPosts: standIn.parameterPosts });

  // a free key, then the ON key of the channel; then Escape on a third pick
  await toView('btnViewOwnControls', OWN_READY);
  const shown = await state();
  check('use: the knob shows the name and the value of its source', !shown.knobs[0].free && shown.knobs[0].name === 'FADERS 3 · PAN' && shown.knobs[0].value === '0', shown.knobs[0]);
  await page.run(`document.querySelector('#ownControlsStage [data-own-place="keys:0"] .own-add').click()`);
  await toView('btnViewFaders', FADERS_READY);
  await press(ON);
  await until(`!document.querySelector('.control-pick-shield')`);
  await toView('btnViewOwnControls', OWN_READY);
  await page.run(`document.querySelector('#ownControlsStage [data-own-place="knobs:1"] .own-add').click()`);
  await sleep(200);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  const ended = await state();
  check('kind: Escape ends the picking and the place stays free', !ended.shield && ended.knobs[1].free && !ended.knobs[1].picking, { shield: ended.shield, place: ended.knobs[1] });
  await page.run(`document.querySelector('#ownControlsStage [data-own-place="knobs:1"] .own-add').click()`);
  await sleep(200);
  await press('#ownControlsStage [data-own-place="knobs:2"] .own-add');
  const moved = await state();
  await press('#ownControlsStage [data-own-place="knobs:2"] .own-add');
  const same = await state();
  check('kind: another free place takes the picking over; the same free place again ends it', moved.shield && moved.knobs[2].picking && !moved.knobs[1].picking && !same.shield && !same.knobs[2].picking, { moved: moved.knobs[2].picking, shield: same.shield });
  check('use: CH ON is on key 1, lit', !ended.keys[0].free && ended.keys[0].value === 'ON', ended.keys[0]);

  // use: the knob and the key write the parameter; a change at the Tap shows
  await page.run(`(() => { const knob = document.querySelector('#ownControlsStage input[data-own-knob="0"]'); knob.value = '0.75'; knob.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(500);
  check('use: the copied knob sets its parameter through the registry', JSON.stringify(standIn.parameterPosts.at(-1)) === '{"path":"faders/3/pan","value":0.5}', standIn.parameterPosts.at(-1));
  await press('#ownControlsStage [data-own-key="0"]');
  await sleep(400);
  check('use: the copied key turns its switch', JSON.stringify(standIn.parameterPosts.at(-1)) === '{"path":"faders/3/on","value":false}', standIn.parameterPosts.at(-1));
  Object.assign(standIn.parameters.find((entry) => entry.path === 'faders/3/pan'), { value: -1, rev: ++standIn.revision });
  await sleep(900);
  const followed = await state();
  check('use: a value changed at the Tap shows in the window', followed.knobs[0].value === '-1' && followed.keys[0].value === 'OFF', { knob: followed.knobs[0].value, key: followed.keys[0].value });

  // missing: the parameter goes
  const gone = standIn.parameters.splice(standIn.parameters.findIndex((entry) => entry.path === 'faders/3/on'), 1);
  standIn.revision = 1;
  await sleep(1500);
  const missing = await state();
  check('missing: a parameter that is gone keeps its name, shows OFFLINE and cannot be pressed', missing.keys[0].offline && missing.keys[0].name === 'FADERS 3 · CH ON' && missing.keys[0].value === 'OFFLINE' && missing.keys[0].off, missing.keys[0]);
  standIn.parameters.push(...gone);
  standIn.revision += 50;
  gone[0].rev = standIn.revision;
  await sleep(1500);
  check('missing: it works again when it returns', !(await state()).keys[0].offline);

  // edit: CLEAR frees the key
  await page.run(`document.querySelector('#ownControlsStage [data-own-edit]').click()`);
  await sleep(200);
  await page.run(`document.querySelector('#ownControlsStage [data-own-place="keys:0"]').click()`);
  await sleep(300);
  const listed = await page.run(`[...document.querySelectorAll('.dm-menu .dm-opt')].map((line) => line.textContent.trim())`);
  check('edit: a used place offers RENAME, PICK AGAIN, FROM LIST and CLEAR', listed.join() === 'RENAME,PICK AGAIN,FROM LIST,CLEAR', listed);
  await page.run(`[...document.querySelectorAll('.dm-menu .dm-opt')].find((line) => line.textContent.trim() === 'CLEAR')?.click()`);
  const cleared = await state();
  check('edit: CLEAR frees the place', cleared.keys[0].free, cleared.keys[0]);

  // kept: a reload keeps the knob; broken storage gives free places
  await page.open('owncontrols');
  await until(OWN_READY);
  const kept = await state();
  check('kept: a reload keeps the choices', !kept.knobs[0].free && kept.knobs[0].name === 'FADERS 3 · PAN' && kept.keys[0].free, kept.knobs[0]);
  await page.run(`localStorage.setItem('xtm.own-controls.v1', '{"knobs": "broken", "keys": [{"path": "<b>"}]}')`);
  await page.open('owncontrols');
  await until(OWN_READY);
  const mended = await state();
  check('kept: broken storage gives free places, and no script error', mended.knobs.every((place) => place.free) && mended.keys.every((place) => place.free) && page.errors.length === 0, page.errors);
  await page.close();
} catch (error) {
  failed++;
  console.error(`✘ the check stopped: ${error?.stack ?? error}`);
} finally {
  await chrome?.close();
  standIn.close();
}
process.exit(failed ? 1 : 0);
