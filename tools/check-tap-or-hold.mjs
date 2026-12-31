#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-tap-or-hold.mjs: tests src/core/tap-or-hold.ts, the one rule of the listen keys and the talk keys (XTM (Ward-Beck
 * XTM console) issue 405): a tap latches, a hold is momentary. Each row of the table at the top of that file is a test,
 * with 299 and 301 milliseconds at the border, for each listen key (SOLO, PFL, AFL) and for a hold-only talk key.
 *
 * The page is jsdom; the clock is the test's own, so that no test waits.
 *
 * Usage: node tools/check-tap-or-hold.mjs   Exit 1 on any fault.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { tapOrHold, TAP_LIMIT_MILLISECONDS } from '../src/core/tap-or-hold.ts';

mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
const { window } = new JSDOM('<!doctype html><body><div id="rack"></div><button id="outside">OUTSIDE</button></body>');
const { document } = window;
const rack = document.getElementById('rack');

/** The console that the keys set: which are on, and every order sent, in turn. */
const lamps = new Map();
const sent = [];
/** The channel that the strip shows. Why: a key is made new from it at each press, as the M524A does. */
let picked = 3;
/** Draws the strip again, as a module does while a key is held: every element is new. */
function draw() {
  rack.innerHTML = ['solo', 'pfl', 'afl'].map((name) => `<button type="button" data-key="${name}" aria-pressed="${lamps.get(`faders/${picked}/${name}`) === true}">${name.toUpperCase()}</button>`).join('')
    + '<button type="button" data-key="pfl" data-dead disabled>PFL</button><button type="button" data-talk="talk">TALK</button><button type="button" data-other>ROUTE</button>';
}
/** Sets a lamp as the Tap would, and notes the order. */
function turn(name, on) {
  sent.push(`${name}=${on}`);
  lamps.set(name, on);
  draw();
}
/** A second press must wait: answered by `mayPress`. */
let allowed = true;
let clicksSeenByTheModule = 0;
rack.addEventListener('click', () => { clicksSeenByTheModule += 1; });
tapOrHold(rack, (target) => {
  const button = target.closest('button');
  if (!button || button.disabled) return null;
  const talk = button.dataset.talk, listen = button.dataset.key;
  if (!talk && !listen) return null;
  const name = talk ? `coms/${talk}` : `faders/${picked}/${listen}`;
  return { name, manner: talk ? 'hold_only' : 'tap_or_hold', lit: lamps.get(name) === true, turn: (on) => turn(name, on), mayPress: () => allowed };
});

const element = (selector) => rack.querySelector(selector);
/** Makes a pointer event with its pointer number (jsdom's MouseEvent has none). */
function pointer(type, pointerId = 1, more = {}) {
  const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...more });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  return event;
}
const down = (selector, pointerId = 1, more = {}) => element(selector).dispatchEvent(pointer('pointerdown', pointerId, more));
/** Lets the pointer go, anywhere on the page, then gives the answers of the orders time to come. */
async function up(pointerId = 1) {
  window.dispatchEvent(pointer('pointerup', pointerId));
  await settle();
}
const settle = () => new Promise((resolve) => setImmediate(resolve));
const wait = (milliseconds) => mock.timers.tick(milliseconds);
/** A press of `milliseconds` on the key at `selector`, with the click that the browser makes after it. */
async function press(selector, milliseconds) {
  down(selector);
  wait(milliseconds);
  await up();
  element(selector)?.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  await settle();
}
/** Starts each test from a dark console. */
function fresh() {
  lamps.clear();
  sent.length = 0;
  picked = 3;
  allowed = true;
  clicksSeenByTheModule = 0;
  wait(1000); // far from the last release: no click is taken for its follower
  draw();
}

for (const name of ['solo', 'pfl', 'afl']) {
  const key = `[data-key="${name}"]:not([data-dead])`, path = `faders/3/${name}`;

  test(`${name}: a dark key is on at once when it goes down`, async () => {
    fresh();
    down(key);
    assert.deepEqual(sent, [`${path}=true`]);
    await up();
  });

  test(`${name}: let go within the limit, it stays on and nothing more is sent`, async () => {
    fresh();
    await press(key, TAP_LIMIT_MILLISECONDS - 1);
    assert.deepEqual(sent, [`${path}=true`]);
    assert.equal(lamps.get(path), true);
    assert.equal(clicksSeenByTheModule, 0, 'the click after the press is stopped');
  });

  test(`${name}: let go later, it goes off`, async () => {
    fresh();
    await press(key, TAP_LIMIT_MILLISECONDS + 1);
    assert.deepEqual(sent, [`${path}=true`, `${path}=false`]);
    assert.equal(lamps.get(path), false);
  });

  test(`${name}: a lit key goes off when it is let go, after any time`, async () => {
    for (const milliseconds of [20, 5000]) {
      fresh();
      lamps.set(path, true);
      draw();
      down(key);
      assert.deepEqual(sent, [], 'nothing at the press: the key is on already');
      wait(milliseconds);
      await up();
      assert.deepEqual(sent, [`${path}=false`]);
    }
  });

  test(`${name}: a cancelled pointer, a hidden page and a closed page turn a held key off at once, and leave a latched key on`, async () => {
    const endings = [
      () => window.dispatchEvent(pointer('pointercancel')),
      () => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new window.Event('visibilitychange')); Object.defineProperty(document, 'hidden', { value: false, configurable: true }); },
      () => window.dispatchEvent(new window.Event('pagehide')),
    ];
    for (const end of endings) {
      fresh();
      down(key);
      wait(50); // even inside the tap time: nobody holds it now
      end();
      assert.deepEqual(sent, [`${path}=true`, `${path}=false`]);
      await up(); // the late release does nothing more
      assert.equal(sent.length, 2);
      fresh();
      lamps.set(path, true);
      draw();
      down(key);
      end();
      await settle();
      assert.deepEqual(sent, [], 'latched before the press: it stays on');
    }
  });

  test(`${name}: Space and Enter press it the same way, and repeats are ignored`, async () => {
    for (const keyboardKey of [' ', 'Enter']) {
      fresh();
      const keyDown = (repeat = false) => element(key).dispatchEvent(new window.KeyboardEvent('keydown', { key: keyboardKey, bubbles: true, cancelable: true, repeat }));
      const keyUp = async () => { window.dispatchEvent(new window.KeyboardEvent('keyup', { key: keyboardKey, bubbles: true, cancelable: true })); await settle(); };
      keyDown();
      keyDown(true);
      keyDown(true);
      assert.deepEqual(sent, [`${path}=true`]);
      wait(TAP_LIMIT_MILLISECONDS - 1);
      await keyUp();
      assert.deepEqual(sent, [`${path}=true`], 'a tap latches');
      wait(1000);
      keyDown();
      wait(40);
      await keyUp();
      assert.deepEqual(sent, [`${path}=true`, `${path}=false`], 'a lit key goes off');
      wait(1000);
      keyDown();
      wait(TAP_LIMIT_MILLISECONDS + 1);
      await keyUp();
      assert.deepEqual(sent.slice(2), [`${path}=true`, `${path}=false`], 'a hold is momentary');
    }
  });

  test(`${name}: the window that loses the focus ends a keyboard press only`, async () => {
    fresh();
    element(key).dispatchEvent(new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    window.dispatchEvent(new window.Event('blur'));
    assert.deepEqual(sent, [`${path}=true`, `${path}=false`]);
    fresh();
    down(key);
    window.dispatchEvent(new window.Event('blur'));
    assert.deepEqual(sent, [`${path}=true`], 'a pointer still holds its key');
    wait(TAP_LIMIT_MILLISECONDS + 1);
    await up();
    assert.equal(lamps.get(path), false);
  });

  test(`${name}: a click without a pointer turns the key over`, async () => {
    fresh();
    const click = () => element(key).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
    click();
    click();
    assert.deepEqual(sent, [`${path}=true`, `${path}=false`]);
    assert.equal(clicksSeenByTheModule, 0);
  });

  test(`${name}: a second finger on the same key is ignored`, async () => {
    fresh();
    down(key, 1);
    down(key, 2);
    assert.deepEqual(sent, [`${path}=true`]);
    wait(TAP_LIMIT_MILLISECONDS + 1);
    await up(2);
    assert.deepEqual(sent, [`${path}=true`], 'the second finger does not hold it');
    await up(1);
    assert.deepEqual(sent, [`${path}=true`, `${path}=false`]);
  });

  test(`${name}: a redraw and another channel picked during the hold do not lose the release`, async () => {
    fresh();
    down(key);
    draw();
    picked = 7; // the strip now shows channel 7: the release still belongs to channel 3
    draw();
    wait(TAP_LIMIT_MILLISECONDS + 1);
    await up();
    assert.deepEqual(sent, [`${path}=true`, `${path}=false`]);
  });

  test(`${name}: held over another latched listen key, only its own key changes`, async () => {
    fresh();
    const other = `faders/3/${name === 'afl' ? 'pfl' : 'afl'}`;
    lamps.set(other, true);
    draw();
    await press(key, TAP_LIMIT_MILLISECONDS + 1);
    assert.deepEqual(sent, [`${path}=true`, `${path}=false`]);
    assert.equal(lamps.get(other), true, 'the latched key stays: the monitor returns to it');
  });
}

test('the release waits for the answer of the press', async () => {
  const order = [];
  let answer;
  const { window: page } = new JSDOM('<!doctype html><body><button id="key">PFL</button></body>');
  tapOrHold(page.document, () => ({ name: 'slow/pfl', manner: 'tap_or_hold', lit: false, turn: (on) => { order.push(on); return on ? new Promise((resolve) => { answer = resolve; }) : undefined; } }));
  const event = (type) => { const made = new page.MouseEvent(type, { bubbles: true, button: 0 }); Object.defineProperty(made, 'pointerId', { value: 4 }); return made; };
  page.document.getElementById('key').dispatchEvent(event('pointerdown'));
  wait(TAP_LIMIT_MILLISECONDS + 1);
  page.dispatchEvent(event('pointerup'));
  await settle();
  assert.deepEqual(order, [true], 'the off waits');
  answer();
  await settle();
  assert.deepEqual(order, [true, false]);
});

test('a hold-only key is on only while it is held, and a click without a pointer does nothing', async () => {
  for (const milliseconds of [TAP_LIMIT_MILLISECONDS - 1, TAP_LIMIT_MILLISECONDS + 1]) {
    fresh();
    await press('[data-talk]', milliseconds);
    assert.deepEqual(sent, ['coms/talk=true', 'coms/talk=false']);
  }
  fresh();
  element('[data-talk]').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
  assert.deepEqual(sent, []);
});

test('a disabled key, a key that is not under the rule, another mouse button and a refused press do nothing', async () => {
  fresh();
  down('[data-dead]');
  down('[data-other]');
  down('[data-key="pfl"]', 1, { button: 2 });
  assert.deepEqual(sent, []);
  element('[data-other]').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(clicksSeenByTheModule, 1, 'the module still hears the click of its other keys');
  allowed = false;
  await press('[data-key="pfl"]:not([data-dead])', 20);
  assert.deepEqual(sent, [], 'mayPress said no');
  const menu = new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  element('[data-key="pfl"]').dispatchEvent(menu);
  assert.equal(menu.defaultPrevented, true, 'no long-press menu over a held key');
});
