#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-camera-follow.mjs: checks the X754 CAMERA FOLLOW face (SUB MODULE - MXL-Video.WBSps.ca/TALLY/web/camera-follow.ts) in jsdom, against
 * a stand-in Tap in this file.
 *
 *   words    what the Tap does not know is shown as '-', never as a number; why AUTO went off is shown
 *   markup   a name from the switcher or the Tap is escaped
 *   auto     the AUTO key sends this page as the controller; it says that it is still there; it tells that it closes; it
 *            stops when AUTO is off
 *   map      a picked input and a typed time go to the Tap
 *   mixer    the switcher key offers each ATEM and the VISION MIXER; an older Tap is not sent the word it refuses
 *   moving   a new level does not draw the keys again
 *   hidden   a Tap without the plugin: the module is not shown
 *
 * Why: AUTO drives what is on air, and a page that is lost must end it.
 *
 * Usage: node tools/check-camera-follow.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><section hidden><div class="tsl-body"></div></section></body>', { url: 'http://127.0.0.1:8467/' });
for (const name of ['window', 'document', 'location', 'localStorage', 'HTMLElement', 'HTMLSelectElement', 'Element', 'Node', 'FocusEvent', 'MutationObserver']) globalThis[name] = name === 'window' ? dom.window : dom.window[name];

/** The repeating timers that the face started. */
const timers = new Map();
let timerNumber = 0;
dom.window.setInterval = (work) => { timers.set(++timerNumber, work); return timerNumber; };
dom.window.clearInterval = (number) => timers.delete(number);

const microphone = (number, changes = {}) => ({ microphone: number, name: `MIC ${number}`, signal_connected: true, signal_on: true, level_decibels: -20.4, talking: false, open: true, input: number, fader: 0, ...changes });
const tapState = {
  auto: false, phase: 'off', stopped: null, error: '', device: 1, mix_effect: 1, connected: true, switcher: 'STUDIO', program: 1, preview: 2, target: null, shot_seconds: 1, inputs: [{ source: 1, name: 'HOST', short: '<b>H' }],
  wide: 9, slate: 0, minimum_shot_seconds: 3, hold_seconds: 2, wide_every_seconds: 0, two_talkers_wide: true, microphones: [microphone(1), microphone(2)],
};
const posts = [];
let there = true;
globalThis.fetch = async (_address, request) => {
  if (!there) return { ok: false, status: 404 };
  if (request.method === 'POST') {
    const body = JSON.parse(request.body);
    posts.push(body);
    if ('auto' in body) tapState.auto = body.auto;
  }
  return { ok: true, json: async () => structuredClone(tapState) };
};

/** What the lists and the keyboard were opened with. Why stand-ins: the real ones bring the whole console with them. */
const opened = globalThis.cameraFollowOpened = [];
const replacements = {
  name: 'stand-ins',
  resolveId: (source) => (/lib\/dot-(select|keyboard)$/.test(source) ? `stand-in:${source}` : undefined),
  load: (identifier) => (identifier.startsWith('stand-in:') ? `export const openDotMenu = (anchor, choices, current, pick) => globalThis.cameraFollowOpened.push({ choices, current, pick });
    export const openDotKeyboard = (keyboard) => globalThis.cameraFollowOpened.push(keyboard);` : undefined),
};
const out = await build({ input: 'SUB MODULE - MXL-Video.WBSps.ca/TALLY/web/camera-follow.ts', plugins: [replacements], write: false, output: { format: 'esm', codeSplitting: false }, logLevel: 'silent' });
const { CameraFollow, cameraFollowHtml, levelWords, stateWords, inputName, switcherWords } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
const settle = () => new Promise((wake) => setTimeout(wake, 20));

check(levelWords(microphone(1)) === '-20 dB', 'words: a level');
check(levelWords(microphone(1, { signal_connected: null, signal_on: null, level_decibels: null })) === '-', 'words: not known');
check(levelWords(microphone(1, { signal_connected: false, signal_on: false, level_decibels: -120 })) === 'NO SOURCE', 'words: no source');
check(levelWords(microphone(1, { signal_on: false, level_decibels: -120 })) === 'NO SIGNAL', 'words: silence');
check(stateWords({ ...tapState, stopped: 'MANUAL CUT' }) === 'AUTO OFF: MANUAL CUT', 'words: why AUTO went off');
check(stateWords({ ...tapState, auto: true, target: 2 }) === 'ON AIR <b>H › 2', 'words: the next shot');
check(inputName(tapState, null) === '-' && inputName(tapState, 0) === 'NONE', 'words: no input');
check(!cameraFollowHtml(tapState).includes('<b>'), 'markup: the name of an input is escaped');

const section = document.querySelector('section');
const face = new CameraFollow(section);
face.poll();
await settle();
check(!section.hidden && section.querySelectorAll('[data-cf-row]').length === 2, 'the module shows with its microphones');
const autoKey = section.querySelector('[data-cf-auto]');
tapState.microphones[0] = microphone(1, { level_decibels: -10, talking: true });
face.poll();
await settle();
check(section.querySelector('[data-cf-auto]') === autoKey, 'moving: the keys stay');
check(section.querySelector('[data-cf-level]').textContent === '-10 dB', 'moving: the level is new');
check(section.querySelector('[data-cf-talks]').className === 'tl-lamp tl-red lit', 'moving: who talks and is on air is red');

autoKey.click();
await settle();
check(posts.length === 1 && posts[0].auto === true && /^page-/.test(posts[0].controller), `auto: the key names this page (${JSON.stringify(posts)})`);
check(timers.size === 1, 'auto: the page says that it is still there');
for (const work of timers.values()) work();
await settle();
check(posts[1]?.controller === posts[0].controller && !('auto' in posts[1]), 'auto: still there');
dom.window.dispatchEvent(new dom.window.Event('pagehide'));
await settle();
check(posts[2]?.gone === true && posts[2].controller === posts[0].controller, 'auto: the page tells that it closes');
Object.assign(tapState, { auto: false, stopped: 'MANUAL CUT' });
face.poll();
await settle();
check(timers.size === 0, 'auto: a manual cut ends the reports');
check(section.querySelector('[data-cf-state]').classList.contains('tsl-fault'), 'auto: the reason is seen');
dom.window.dispatchEvent(new dom.window.Event('pagehide'));
await settle();
check(posts.length === 3, 'auto: a page that does not hold AUTO says nothing');

section.querySelector('[data-cf-input="2"]').click();
check(opened[0]?.current === '2' && opened[0].choices.map((choice) => choice.value).join() === '0,1', 'map: the list of the inputs of the switcher');
opened[0].pick('1');
section.querySelector('[data-cf-time="hold_seconds"]').click();
opened[1].done('4.5');
opened[1].done('X');
await settle();
check(JSON.stringify(posts.slice(3)) === '[{"microphone":2,"input":1},{"hold_seconds":4.5}]', `map: what is picked and typed goes to the Tap (${JSON.stringify(posts.slice(3))})`);

check(switcherWords(tapState) === 'ATEM 1 ME 1' && switcherWords({ ...tapState, device: 0 }) === 'NO SWITCHER' && switcherWords({ ...tapState, mixer: 'vision-mixer', mix_effect: 2 }) === 'VISION MIXER ME 2', 'mixer: the words on the key');
section.querySelector('[data-cf-device]').click();
check(opened[2]?.current === '1 1' && opened[2].choices.length === 1 + 8 * 4 + 4, 'mixer: the list has each ATEM and the VISION MIXER');
opened[2].pick('vision 3');
opened[2].pick('2 1');
tapState.mixer = 'vision-mixer';
face.poll();
await settle();
section.querySelector('[data-cf-device]').click();
check(opened[3]?.current === 'vision 1', 'mixer: the VISION MIXER is the lit choice');
opened[3].pick('2 4');
await settle();
check(JSON.stringify(posts.slice(5)) === '[{"mixer":"vision-mixer","mix_effect":3},{"device":2,"mix_effect":1},{"mixer":"atem","device":2,"mix_effect":4}]', `mixer: what is picked goes to the Tap (${JSON.stringify(posts.slice(5))})`);

there = false;
face.poll();
await settle();
check(section.hidden, 'hidden: no plugin, no module');

console.log(bad ? `${bad} fault(s)` : 'camera-follow: all checks pass');
process.exit(bad ? 1 : 0);
