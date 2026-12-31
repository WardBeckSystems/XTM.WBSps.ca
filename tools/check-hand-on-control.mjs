#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-hand-on-control.mjs: checks what the console says to the automation editor about a hand on a fader or a knob
 * (src/core/hand-on-control.ts, XTM (Ward-Beck XTM console) issue 348).
 *
 *   a pointer     down on a control says "down"; up says "up"; two pointers say "up" when both are up
 *   the wheel     a turn over a control says "down", and "up" after the quiet time; more turns keep it down
 *   the keys      an arrow key on a control says "down", and "up" after the quiet time that follows the key coming up
 *   left alone    a pointer, a turn or a key that is not on a control; a key that moves nothing
 *
 * Why: TOUCH and LATCH record while a control is held. A wheel and a keyboard have no release, so the editor never
 * heard of them and recorded nothing. Runs the module in jsdom with timers of its own.
 *
 * Usage: node tools/check-hand-on-control.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';

const dom = new JSDOM('<!doctype html><body><input id="fader" type="range"><div id="knob" role="slider" tabindex="0"><span id="cap"></span></div><button id="key">KEY</button></body>', { url: 'http://localhost/' });
const page = dom.window;
const out = await build({ input: 'src/core/hand-on-control.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { watchHands, STORAGE, QUIET_MILLISECONDS } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

/** Timers of the test: `pass` lets the time go by. */
let clock = 0;
let timers = [];
const later = (work, milliseconds) => { const timer = { work, at: clock + milliseconds }; timers.push(timer); return timer; };
const cancel = (timer) => { timers = timers.filter((each) => each !== timer); };
const pass = (milliseconds) => {
  clock += milliseconds;
  for (const timer of timers.filter((each) => each.at <= clock)) { cancel(timer); timer.work(); }
};

/** Every word said, in order. */
const said = [];
const setItem = page.Storage.prototype.setItem;
page.Storage.prototype.setItem = function (key, value) { if (key === STORAGE) said.push(value.split(' ')[0]); return setItem.call(this, key, value); };
const releaseAll = watchHands({ window: page, later, cancel });

const element = (id) => page.document.getElementById(id);
const pointer = (type, id, pointerIdentifier) => {
  const event = new page.Event(type, { bubbles: true });
  event.pointerId = pointerIdentifier;
  element(id).dispatchEvent(event);
};
const wheel = (id) => element(id).dispatchEvent(new page.Event('wheel', { bubbles: true }));
const key = (type, id, name) => element(id).dispatchEvent(new page.KeyboardEvent(type, { key: name, bubbles: true }));
let checks = 0;
const expect = (words, what) => { assert.deepEqual(said.splice(0), words, what); checks++; };

// A pointer.
pointer('pointerdown', 'fader', 1);
expect(['down'], 'a pointer down on a fader is a touch');
pointer('pointerdown', 'cap', 2);
expect([], 'a second pointer, on the cap inside a knob, says nothing new');
pointer('pointerup', 'fader', 1);
expect([], 'one of two pointers up: still held');
pointer('pointerup', 'cap', 2);
expect(['up'], 'both pointers up: let go');
pointer('pointerdown', 'key', 3);
pointer('pointerup', 'key', 3);
expect([], 'a pointer on a key is no touch');

// The wheel.
wheel('fader');
expect(['down'], 'a turn of the wheel over a fader is a touch');
pass(QUIET_MILLISECONDS - 100);
wheel('fader');
pass(QUIET_MILLISECONDS - 100);
expect([], 'more turns inside the quiet time keep the touch');
pass(100);
expect(['up'], 'the quiet time after the last turn lets go');
wheel('key');
pass(QUIET_MILLISECONDS);
expect([], 'a turn that is not over a control is no touch');

// The keys.
key('keydown', 'knob', 'ArrowUp');
expect(['down'], 'an arrow key on a knob is a touch');
for (let repeat = 0; repeat < 40; repeat++) { pass(50); key('keydown', 'knob', 'ArrowUp'); }
expect([], 'a held key repeats and stays a touch');
key('keyup', 'knob', 'ArrowUp');
pass(QUIET_MILLISECONDS - 1);
expect([], 'the key is up, the quiet time is not over');
pass(1);
expect(['up'], 'the quiet time after the key lets go');
key('keydown', 'knob', 'Tab');
key('keydown', 'key', 'ArrowUp');
key('keyup', 'key', 'ArrowUp');
pass(QUIET_MILLISECONDS);
expect([], 'a key that moves nothing, and an arrow key off a control, are no touch');

// The wheel while a pointer holds: one touch, released when both are done.
pointer('pointerdown', 'fader', 4);
wheel('knob');
pass(QUIET_MILLISECONDS);
expect(['down'], 'the wheel ends, the pointer still holds');
pointer('pointerup', 'fader', 4);
expect(['up'], 'the pointer comes up');

// The page goes away while the wheel holds.
wheel('fader');
releaseAll();
pass(QUIET_MILLISECONDS);
expect(['down', 'up'], 'a page that goes away lets go once');

console.log(`check-hand-on-control: ${checks} checks passed`);
