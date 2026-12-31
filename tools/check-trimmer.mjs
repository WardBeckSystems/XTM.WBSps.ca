#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-trimmer.mjs: checks the multi-turn trimmer of a module panel (PanelKnob.trimmer, issue 362) in a rack.
 *
 *   drawing       a screw head with a slot that is upright at the centre
 *   wheel, keys   one step for each notch and each arrow key, also for a trimmer with no step (one hundredth)
 *   screen        the value shows while the trimmer turns, and the normal text returns after the readout time
 *   two screens   a second trimmer with its own screen gives the first screen its normal text back
 *   double-click  the centre of the range
 *   double tap    a finger's second tap on the touch bar centres it too; an ordinary knob goes to its default
 *   drag          the mouse turns it over ten times the pixels of an ordinary knob, and a press alone changes nothing
 *   held          the value stays on the screen while the hand holds the trimmer still, and goes after the hand lets go
 *   touch bar     closed with no value, it ends the turn: the rack draws again
 *   meter module  a face that follows another one keeps the readout when the rack is drawn again
 *
 * Why: no module that the console holds needs to declare a trimmer for this control to break. Runs
 * src/modules/insert-rack.ts in jsdom, with faces that have no DSP (Digital Signal Processing). jsdom has no
 * layout and no pointer capture, so the size of the pointer's target is not checked here.
 *
 * Usage: node tools/check-trimmer.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="rack"></div></body>', { url: 'http://localhost/', pretendToBeVisual: true });
/** Stands in for an observer that jsdom does not have. */
class Observer { observe() {} unobserve() {} disconnect() {} }
/** Says that each watched element is on screen, so that the rack draws again when asked. */
class OnScreen extends Observer {
  constructor(report) { super(); this.report = report; }
  observe(target) { this.report([{ target, isIntersecting: true }]); }
}
dom.window.ResizeObserver = Observer;
dom.window.IntersectionObserver = OnScreen;
dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
dom.window.CSS = { escape: (text) => text };
globalThis.window = dom.window;
for (const globalName of Object.getOwnPropertyNames(dom.window)) if (!(globalName in globalThis)) globalThis[globalName] = dom.window[globalName];
for (const globalName of ['Event', 'EventTarget', 'addEventListener', 'removeEventListener']) globalThis[globalName] = globalName.endsWith('Listener') ? dom.window[globalName].bind(dom.window) : dom.window[globalName];

const out = await build({ input: 'src/modules/insert-rack.ts', write: false, platform: 'browser', output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
const { InsertRack } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let faults = 0;
// (the module DSP and the TAP are not here: their warnings are not faults of this check)
console.warn = () => {};
/** Prints a fault and counts it. */
const check = (passed, what) => { if (!passed) { console.log(`FAIL ${what}`); faults++; } };
/** Waits. */
const wait = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

const settings = { left: 0, right: 0, plain: 0.5 };
const trimmer = (key, screen, at, extra) => ({ kind: 'knob', key, label: key, at, diameter: 8, minimum: -1, maximum: 1, scale: [], trimmer: { turns: 10, screen }, ...extra });
const panel = (items) => ({ width: 55, top: 196, bottom: 20, items });
const reading = (key, values, adjusting) => (adjusting === key ? `${key} ${values[key].toFixed(2)}` : 'rest');
const face = {
  id: 'M900', label: 'TEST', groups: [],
  own: { standalone: true, settings: () => settings, set: (key, value) => { settings[key] = value; }, defaults: { plain: -0.25 } },
  panel: panel([{ kind: 'html', key: 'first', at: [27, 170], width: 50 }, { kind: 'html', key: 'second', at: [27, 150], width: 50 }, trimmer('left', 'first', [7, 120], { step: 0.01 }), trimmer('right', 'second', [48, 120]), { ...trimmer('plain', '', [27, 100]), trimmer: undefined }]),
  html: (values, adjusting) => ({ first: reading('left', values, adjusting), second: reading('right', values, adjusting) }),
};
const meter = {
  id: 'M901', label: 'METER', groups: [], follows: 'M902', local: { left: 0 },
  panel: panel([{ kind: 'html', key: 'first', at: [27, 170], width: 50 }, trimmer('left', 'first', [7, 120], { step: 0.01 })]),
  html: (values, adjusting) => ({ first: reading('left', values, adjusting) }),
};

const host = document.getElementById('rack');
const rack = new InsertRack(host, [face, meter]).build();
const part = (id, selector) => host.querySelector(`[data-ir-face="${id}"] ${selector}`);
const knob = (id, key) => part(id, `[data-ir-key="${key}"]`);
const screen = (id, slot) => part(id, `[data-ir-slot="${slot}"]`).textContent;
const angle = (id, key) => knob(id, key).querySelector('.ir-rot').getAttribute('transform');
const notch = (id, key, lines) => knob(id, key).dispatchEvent(new window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaMode: 1, ['deltaY']: lines }));
const arrow = (id, key, name) => knob(id, key).dispatchEvent(new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name }));

check(knob('M900', 'left').querySelector('.ir-trim-head') && angle('M900', 'left') === 'rotate(0.0)', 'drawing: no screw head with an upright slot');
notch('M900', 'left', -3);
check(settings.left === 0.01 && angle('M900', 'left') === 'rotate(18.0)', `wheel: ${settings.left} ${angle('M900', 'left')}, not 0.01 and 18 degrees`);
check(screen('M900', 'first') === 'left 0.01', `screen: "${screen('M900', 'first')}" while the trimmer turns`);
arrow('M900', 'right', 'ArrowUp');
check(Math.abs(settings.right - 0.02) < 1e-9, `keys: a trimmer with no step went to ${settings.right}, not one hundredth of its travel`);
check(screen('M900', 'first') === 'rest' && screen('M900', 'second') === 'right 0.02', `two screens: "${screen('M900', 'first')}" and "${screen('M900', 'second')}"`);
notch('M900', 'right', 3);
check(Math.abs(settings.right) < 1e-9, `wheel: a trimmer with no step stayed at ${settings.right}`);
await wait(1700);
check(screen('M900', 'second') === 'rest', `screen: "${screen('M900', 'second')}" after the readout time`);
knob('M900', 'left').dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
check(settings.left === 0 && angle('M900', 'left') === 'rotate(0.0)' && screen('M900', 'first') === 'left 0.00', `double-click: ${settings.left} ${angle('M900', 'left')} "${screen('M900', 'first')}"`);

notch('M901', 'left', -3);
check(screen('M901', 'first') === 'left 0.01', `meter module: "${screen('M901', 'first')}" while the trimmer turns`);
host.replaceChildren(); // the whole rack is drawn anew
rack.redraw();
check(screen('M901', 'first') === 'left 0.01', `meter module: "${screen('M901', 'first')}" after the rack was drawn again`);

/** A press of a finger. */
const press = () => Object.assign(new window.MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }), { pointerType: 'touch', pointerId: 1 });
notch('M900', 'left', -3);
/** The finger leaves the glass: a finger that rests is the fine mode of each other turn. */
const lift = () => window.dispatchEvent(Object.assign(new window.MouseEvent('pointerup', { bubbles: true }), { pointerType: 'touch', pointerId: 1 }));
knob('M900', 'left').dispatchEvent(press());
document.querySelector('.touch-bar').dispatchEvent(press());
lift();
check(!document.querySelector('.touch-bar') && settings.left === 0 && angle('M900', 'left') === 'rotate(0.0)', `double tap: ${settings.left} ${angle('M900', 'left')}, not the centre`);

// an ordinary smooth knob: the second tap is its double-click, and does not put the value where the finger is
knob('M900', 'plain').dispatchEvent(press());
document.querySelector('.touch-bar').dispatchEvent(press());
lift();
check(!document.querySelector('.touch-bar') && settings.plain === -0.25, `double tap: an ordinary knob went to ${settings.plain}, not to its default`);

/** A mouse on the knob: down, then each move to a height, then up when asked. */
const mouse = (type, height) => Object.assign(new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: 5, clientY: height }), { pointerType: 'mouse', pointerId: 9 });
const hold = (key, ...heights) => { knob('M900', key).dispatchEvent(mouse('pointerdown', 500)); for (const height of heights) window.dispatchEvent(mouse('pointermove', height)); };
const letGo = () => window.dispatchEvent(mouse('pointerup', 0));
settings.left = 0; settings.plain = 0; rack.redraw();
hold('left', 495); // past the slop: the turn counts from here
check(settings.left === 0, `drag: a press and the slop turned the trimmer to ${settings.left}`);
window.dispatchEvent(mouse('pointermove', 395)); // 100 of 2000 pixels: a twentieth of the travel of 2
check(Math.abs(settings.left - 0.1) < 1e-9 && angle('M900', 'left') === 'rotate(180.0)', `drag: 100 pixels turned the trimmer to ${settings.left} ${angle('M900', 'left')}, not 0.1 and half a turn`);
await wait(1800);
check(screen('M900', 'first') === 'left 0.10', `held: "${screen('M900', 'first')}" while the hand holds the trimmer still`);
letGo();
check(screen('M900', 'first') === 'left 0.10', `held: "${screen('M900', 'first')}" as the hand lets go`);
await wait(1700);
check(screen('M900', 'first') === 'rest', `held: "${screen('M900', 'first')}" after the hand let go`);
// taken again while its value still shows: the time of before does not run on
notch('M900', 'left', -3);
hold('left');
await wait(1700);
check(screen('M900', 'first') === 'left 0.11', `held: "${screen('M900', 'first')}" when the trimmer is taken again and held`);
letGo();
hold('plain', 495, 395);
letGo();
check(Math.abs(settings.plain - 1) < 1e-9, `drag: 100 pixels turned an ordinary knob to ${settings.plain}, not half its travel`);

// a touch bar that closes with no value: the turn is over, so the rack draws again
await wait(20); // the click that follows a drag is eaten
knob('M900', 'left').dispatchEvent(press());
lift();
document.querySelector('.touch-bar button').click();
settings.left = -0.5;
rack.redraw();
check(knob('M900', 'left').getAttribute('aria-valuenow') === '-0.5', `touch bar: closed with no value, the rack still shows ${knob('M900', 'left').getAttribute('aria-valuenow')}`);

console.log(faults ? `trimmer: ${faults} fault(s)` : 'trimmer: passed');
process.exit(faults ? 1 : 0);
