#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-screen-dark.mjs: DARK (XTM (Ward-Beck XTM console) issue 448): html/boot/dark-guard.js, src/core/screen-dark.ts,
 * src/app/dark-key.ts and the dark part of src/app/frame-loop.ts.
 *
 *   dark      goDark: the cover opens, the page is marked, the state is stored, the frame loops pause
 *   touch     the first touch lights the screen and presses nothing: a fader, a button and an early window listener
 *             under the cover get no event of the waking gesture
 *   mouse, wheel, key, long press, two fingers: the same; the guard opens 400 milliseconds after the last release
 *   reload    a reload while dark comes back dark
 *   blocked   with the storage blocked the screen still goes dark and wakes
 *   held      a fader held when "all" arrives gets its release first, then the window goes dark
 *   together  windows that went dark together wake together; a window darkened alone wakes alone
 *   lamp      a fault that comes while dark lights the lamp; it goes with the fault; an older fault lights nothing
 *   key       a press of DARK gives the wireframe look and the next one the look before, a hold of 600 milliseconds all windows
 *   drawing   while dark the main loop moves no needle, and the telemetry, the loudness history and the router go on
 *   reload owed  the Tap's version asks for a reload while dark: no reload until the screen is lit
 *
 * Why: the first touch of a dark studio must change nothing. A stand-in page (jsdom) with a stand-in for
 * `showModal`; it cannot prove real touches in a real browser: TEST.md names the checks by hand.
 *
 * Usage: node tools/check-screen-dark.mjs   Exit 1 on any fault.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assemblePage } from './page-parts.mjs';
import { load, openPage, until } from './stand-in-page.mjs';

const GUARD = readFileSync(new URL('../html/boot/dark-guard.js', import.meta.url), 'utf8');
const PAGE = '<span class="footer-changes-column"></span><button id="on">ON</button><input id="fader" type="range" min="0" max="10" value="5"><input id="name" type="text">';
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
let bad = 0;
/** Prints a result and counts a fault. */
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
let loads = 0;

/**
 * Opens a stand-in page as index.html does: the guard first, then an early window listener of the page (as the
 * microphone watchdog has), then the controls, then the DARK code. `kept` is what sessionStorage holds before.
 */
async function page({ kept = '', blocked = false } = {}) {
  const window = openPage(PAGE);
  globalThis.document = window.document;
  Object.defineProperty(globalThis, 'sessionStorage', { value: window.sessionStorage, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: window.localStorage, configurable: true, writable: true });
  if (kept) window.sessionStorage.setItem('xtm.dark', kept);
  if (blocked) {
    Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('blocked'); }, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { get() { throw new Error('blocked'); }, configurable: true });
  }
  window.HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  window.HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  new Function('window', 'document', GUARD)(window, window.document);
  /** What reached the page: one name for each event that a listener of the page heard. */
  const heard = [];
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup', 'wheel', 'touchstart']) {
    window.addEventListener(type, () => heard.push(`window ${type}`), true);
    for (const id of ['on', 'fader']) window.document.getElementById(id).addEventListener(type, () => heard.push(`${id} ${type}`));
  }
  const sent = [];
  globalThis.fetch = window.fetch = async (address) => { sent.push(String(address)); throw new TypeError('no Tap'); };
  // each page gets its own copy of the code, as each window has
  const code = await load(`export * from './src/core/screen-dark'; export * from './src/app/dark-key'; export { pauseFrames, framesPaused, ShownFrames, ShownTimer, onShown } from './src/modules/visible-loop'; export { startFrameLoop } from './src/app/frame-loop'; export const copy = ${++loads};`);
  const element = (id) => window.document.getElementById(id);
  /** Sends one event of a pointer, a mouse, a key or the wheel to `target`. */
  const send = (target, type, more = {}) => {
    const made = type.startsWith('key') ? new window.KeyboardEvent(type, { bubbles: true, cancelable: true, key: 'a', code: 'KeyA', ...more })
      : new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...more });
    if (type.startsWith('pointer')) Object.defineProperty(made, 'pointerId', { value: more.pointerId ?? 1 });
    target.dispatchEvent(made);
    return made;
  };
  const cover = () => window.document.querySelector('.screen-dark-cover');
  const marked = () => window.document.documentElement.classList.contains('xtm-dark');
  return { window, heard, sent, code, element, send, cover, marked };
}

/** One whole waking gesture in a dark window: nothing of it may reach the page, and the next touch must work. */
async function gesture(name, events, { settleAfter = 450 } = {}) {
  const { code, heard, sent, element, send, cover, marked } = await page();
  code.goDark('window'); await wait(5);
  check(marked() && cover()?.hasAttribute('open') && code.screenIsDark(), `${name}: the window is dark`);
  let litAtFirst = null;
  for (const [id, type, more, pause] of events) {
    send(element(id), type, more);
    litAtFirst ??= !marked() && !code.screenIsDark();
    if (pause) await wait(pause);
  }
  check(litAtFirst === true, `${name}: the first event lights the screen at once`);
  check(heard.length === 0, `${name}: nothing of the waking gesture reached the page (${heard.join(', ') || 'nothing'})`);
  check(cover().hasAttribute('open'), `${name}: the cover still takes the touch until the guard opens`);
  await wait(settleAfter);
  check(!cover().hasAttribute('open'), `${name}: the cover closed 400 milliseconds after the last release`);
  send(element('on'), 'click');
  check(heard.includes('on click'), `${name}: the next touch works`);
  check(sent.length === 0, `${name}: no request was sent`);
}

// dark, and the drawing
{
  const { code, window, cover, marked, element, send } = await page();
  let frames = 0, ticks = 0;
  const shown = [];
  const box = window.document.body;
  new code.ShownFrames(() => frames++).watch(box);
  new code.ShownTimer(20, () => ticks++).watch(box);
  code.onShown(box, (on) => shown.push(on));
  await wait(80);
  const states = [];
  code.onScreenDark((dark) => states.push(dark));
  element('name').focus();
  code.goDark('window'); await wait(5);
  check(marked() && cover().hasAttribute('open') && window.sessionStorage.getItem('xtm.dark') === 'window', 'dark: the cover is open, the page is marked, the state is stored');
  check(code.framesPaused(), 'dark: the frame loops are paused');
  const framesAt = frames, ticksAt = ticks;
  await wait(120);
  check(framesAt > 0 && frames === framesAt, `dark: no frame is drawn while dark (${frames - framesAt} more)`);
  check(ticks > ticksAt, `dark: the timers go on (${ticks - ticksAt} more ticks)`);
  check(shown.join() === 'true', `dark: nothing is told that it is hidden (onShown heard ${shown.join()})`);
  send(cover(), 'pointerdown');
  send(cover(), 'pointerup');
  check(!code.framesPaused() && states.join() === 'true,false', 'dark: lit, the frame loops run again and the listeners heard dark and lit');
  await wait(80);
  check(frames > framesAt, 'dark: frames are drawn again');
  await wait(400);
  check(window.document.activeElement === element('name'), 'dark: the focus is back in its place');
  check(window.sessionStorage.getItem('xtm.dark') === null, 'dark: the stored state is cleared');
}

await gesture('touch', [['on', 'pointerdown'], ['on', 'touchstart'], ['on', 'pointerup'], ['on', 'click']]);
await gesture('mouse', [['fader', 'pointerdown'], ['fader', 'mousedown'], ['fader', 'pointerup'], ['fader', 'mouseup'], ['fader', 'click']]);
await gesture('wheel', [['fader', 'wheel']]);
await gesture('key', [['on', 'keydown'], ['on', 'keydown', { repeat: true }], ['on', 'keyup']]);
await gesture('long press', [['on', 'pointerdown', {}, 700], ['on', 'pointerup'], ['on', 'click']]);
await gesture('two fingers', [['on', 'pointerdown', { pointerId: 1 }], ['fader', 'pointerdown', { pointerId: 2 }], ['on', 'pointerup', { pointerId: 1 }, 500], ['fader', 'pointerup', { pointerId: 2 }]]);

// two fingers: the guard stays shut while one finger is still down
{
  const { code, heard, element, send, cover } = await page();
  code.goDark('window'); await wait(5);
  send(element('on'), 'pointerdown', { pointerId: 1 });
  send(element('fader'), 'pointerdown', { pointerId: 2 });
  send(element('on'), 'pointerup', { pointerId: 1 });
  await wait(500);
  send(element('on'), 'click');
  check(cover().hasAttribute('open') && heard.length === 0, 'two fingers: with one finger still down the guard stays shut');
}

// reload
{
  const { code, cover, marked, send, heard, element } = await page({ kept: 'window' });
  check(marked(), 'reload: the page is dark before any code of the console ran');
  send(element('on'), 'pointerdown'); send(element('on'), 'pointerup'); send(element('on'), 'click');
  check(!marked() && heard.length === 0, 'reload: a touch before the code loaded lights the screen and presses nothing');
  const again = await page({ kept: 'all' });
  again.code.startScreenDark();
  check(again.marked() && again.cover()?.hasAttribute('open') && again.code.framesPaused(), 'reload: the cover and the pause are back after the code loaded');
  void code; void cover;
}

// blocked
{
  const { code, cover, marked, send, element, heard } = await page({ blocked: true });
  code.goDark('window'); await wait(5);
  check(marked() && cover()?.hasAttribute('open'), 'blocked: the screen goes dark with the storage blocked');
  send(element('on'), 'pointerdown'); send(element('on'), 'pointerup'); send(element('on'), 'click');
  check(!marked() && heard.length === 0, 'blocked: it wakes, and presses nothing');
}

// held, and together
{
  const { code, marked, send, element, heard } = await page();
  const other = new BroadcastChannel('xtm-dark');
  const told = [];
  other.onmessage = (message) => told.push(message.data.dark);
  code.startScreenDark();
  send(element('fader'), 'pointerdown');
  other.postMessage({ dark: true });
  await wait(100);
  check(!marked(), 'held: "all" arrives while a fader is held: the window is not dark yet');
  send(element('fader'), 'pointerup');
  check(heard.includes('fader pointerup'), 'held: the fader got its release');
  check(marked(), 'held: then the window goes dark');
  heard.length = 0;
  send(element('on'), 'pointerdown'); send(element('on'), 'pointerup');
  await until(() => told.length > 0, 1000);
  check(told.join() === 'false' && heard.length === 0, `together: a window that went dark with others tells them when it is lit (told ${told.join()})`);
  await wait(450);

  told.length = 0;
  code.goDark('all'); await wait(5);
  await until(() => told.length > 0, 1000);
  check(told.join() === 'true' && marked(), 'together: a hold tells each other window to go dark');
  other.postMessage({ dark: false });
  await until(() => !marked(), 1000);
  check(!marked(), 'together: lit by another window of the same "all"');
  await wait(450);

  code.goDark('window'); await wait(5);
  told.length = 0;
  other.postMessage({ dark: false });
  await wait(150);
  check(marked(), 'together: a window darkened alone stays dark when the others are lit');
  send(element('on'), 'pointerdown'); send(element('on'), 'pointerup');
  await wait(150);
  check(!marked() && told.length === 0, 'together: it wakes alone, and tells nobody');
  other.close();
}

// lamp
{
  const { code, cover, send } = await page();
  code.noteFault('an older fault', true);
  code.goDark('window'); await wait(5);
  const lamp = () => cover().querySelector('.screen-dark-lamp');
  check(lamp().hidden, 'lamp: a fault from before the dark lights nothing');
  code.noteFault('the Audio Tap does not answer', true);
  check(!lamp().hidden && lamp().getAttribute('aria-label').includes('Audio Tap'), 'lamp: a new fault lights the lamp, and the screen stays dark');
  check(code.screenIsDark(), 'lamp: the screen stays dark');
  code.noteFault('the Audio Tap does not answer', false);
  check(lamp().hidden, 'lamp: it goes when the fault goes');
  send(cover().querySelector('.screen-dark-show'), 'click', { detail: 0 });
  check(!code.screenIsDark(), 'screen reader: a press of SHOW THE SCREEN (a click that no pointer made) lights the screen');
}

// key
{
  const { code, window, marked, send, element } = await page();
  const other = new BroadcastChannel('xtm-dark');
  const told = [];
  other.onmessage = (message) => told.push(message.data.dark);
  const key = code.wireDarkKey();
  check(key?.textContent === 'DARK' && key.title.includes('ANY TOUCH WAKES') && key.parentElement.className === 'footer-changes-column', 'key: DARK stands in the column of CHANGES, and its tooltip says ANY TOUCH WAKES');
  const press = async () => { send(key, 'pointerdown'); send(key, 'pointerup'); send(key, 'click'); await wait(20); };
  const looks = [];
  window.setMode = (look) => { looks.push(look); window.localStorage.setItem('xtm.look.worn', look); window.document.body.classList.toggle('theme-wireframe', look === 'wireframe'); };
  window.localStorage.setItem('xtm.look.worn', 'apk');
  await press();
  check(looks.join() === 'wireframe' && key.getAttribute('aria-pressed') === 'true' && !marked() && told.length === 0, 'key: a press gives the wireframe look, and no window goes dark');
  await press();
  check(looks.join() === 'wireframe,apk' && key.getAttribute('aria-pressed') === 'false', 'key: the next press gives the look before');
  send(key, 'pointerdown');
  await wait(code.HOLD_FOR_ALL_MILLISECONDS + 80);
  check(!marked(), 'key: during the hold nothing is dark (the key is still down)');
  send(key, 'pointerup');
  await until(() => told.length > 0, 1000);
  await wait(5);
  send(key, 'click', { detail: 1 });
  check(marked() && told.join() === 'true' && window.sessionStorage.getItem('xtm.dark') === 'all', 'key: a hold of 600 milliseconds darkens all windows, after the release');
  send(element('on'), 'pointerdown'); send(element('on'), 'pointerup');
  await wait(450);
  window.dispatchEvent(new window.CustomEvent('xtm:dark', { detail: { all: false } }));
  await wait(5);
  check(marked(), 'key: the shortcut B darkens this window');
  other.close();
}

// drawing
{
  const { code } = await page();
  const calls = { needles: 0, secondary: 0, pod: 0, data: 0, history: 0, router: 0, telemetry: 0 };
  const context = {
    model: { power: true, meterStyle: 'vu' }, audio: null,
    view: { updateNeedles: () => calls.needles++, renderSecondary: () => calls.secondary++ },
    podView: { render: () => calls.pod++ }, dataView: { render: () => calls.data++ },
    dbfsView: { render: () => calls.history++ }, webRouter: { render: () => calls.router++ },
  };
  code.pauseFrames(true);
  code.startFrameLoop(context, { recordTelemetry: () => calls.telemetry++, recordTransientEvent() {} });
  await wait(150);
  check(calls.needles === 0 && calls.secondary === 0 && calls.pod === 0 && calls.data === 0, `drawing: while dark no needle and no display is drawn (${JSON.stringify(calls)})`);
  check(calls.telemetry > 0 && calls.history > 0 && calls.router > 0, 'drawing: the telemetry, the loudness history and the router (its automatic fallback) go on');
  code.pauseFrames(false);
  await wait(100);
  check(calls.needles > 0 && calls.pod > 0, 'drawing: lit, the needles move again');
}

// the loudness view records and does not draw while the frames are paused
{
  const source = readFileSync(new URL('../SUB MODULE - Loudness.WBSps.ca/web/dbfs/render.ts', import.meta.url), 'utf8');
  const push = source.indexOf('view.push('), stop = source.indexOf('framesPaused()');
  check(push > 0 && stop > push && source.indexOf('computeLayout(view)') > stop, 'drawing: the loudness view pushes its history before it asks framesPaused, and draws after');
}

// the pages: the guard is in the head of index.html and automation.html, before any module script
for (const name of ['index.html', 'automation.html']) {
  const served = assemblePage(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'), fileURLToPath(new URL('..', import.meta.url)));
  const guardAt = served.indexOf('window.xtmDarkGuard'), moduleAt = served.indexOf('type="module"');
  check(guardAt > 0 && guardAt < moduleAt && served.includes('html.xtm-dark body > :not(.screen-dark-cover)'), `pages: ${name} has the guard before its code, and the rule that hides the page`);
}

console.log(bad ? `check-screen-dark: ${bad} fault(s)` : 'check-screen-dark: PASS');
process.exit(bad ? 1 : 0);
