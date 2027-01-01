/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests when the single-key shortcuts of src/app/keyboard-shortcuts.ts act (issue #315), and that Enter, Space and a
 * screen reader's click press the keys of the meter face, src/views/xtm/runtime/face-keys.ts (issue #316).
 *
 * Why: Control+P must print, not switch the meter's power; a key pressed on a control is for that control.
 *
 * How: the module runs against a pretend window, tick box and storage. Each key is sent, and the calls it makes on the
 * pretend console are counted.
 *
 * Usage: node tools/check-keyboard-shortcuts.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const KEYS = ['m', 's', 'd', 'u', 'h', 'p', 't', 'b', 'ArrowUp', 'ArrowDown'];

/** A pretend element. `inside` names the ids and classes that hold it. */
const element = (tagName, inside = []) => ({
  tagName,
  closest: (selector) => (selector.split(', ').some((part) => inside.includes(part)) ? {} : null),
});

/** Starts the shortcuts on a pretend page. Gives the key sender, the list of actions and the tick box. */
async function start(stored = {}) {
  const calls = [];
  let listener;
  let changed;
  const checkbox = { checked: true, addEventListener: (_type, handler) => { changed = handler; } };
  globalThis.localStorage = { getItem: (key) => stored[key] ?? null, setItem: (key, value) => { stored[key] = value; } };
  globalThis.document = { getElementById: (id) => (id === 'chkShortcutKeys' ? checkbox : null) };
  globalThis.window = {
    addEventListener: (_type, handler) => { listener = handler; },
    dispatchEvent: (customEvent) => calls.push(customEvent.detail?.all ? `${customEvent.type} all` : customEvent.type),
  };
  const { initialiseKeyboardShortcuts } = await import('../src/app/keyboard-shortcuts.ts');
  const model = Object.fromEntries(['pressDown', 'pressUp', 'holdMode', 'togglePower'].map((name) => [name, () => calls.push(name)]));
  initialiseKeyboardShortcuts({ model, view: { onButtonPressed: (name) => calls.push(name) } }, {});
  const press = (key, more = {}) => listener({ key, target: element('BODY'), ...more });
  const tick = (on) => { checkbox.checked = on; changed(); };
  return { press, calls, checkbox, tick, stored };
}

test('each shortcut acts from the page body', async () => {
  const { press, calls } = await start();
  for (const key of KEYS) press(key);
  assert.equal(calls.length, KEYS.length);
});

test('nothing changes with Control, Command or Alt held, or when a control used the key', async () => {
  const { press, calls } = await start();
  for (const held of ['ctrlKey', 'metaKey', 'altKey', 'defaultPrevented']) {
    for (const key of KEYS) press(key, { [held]: true });
  }
  assert.deepEqual(calls, []);
});

test('nothing changes with the focus on a control away from the meter face', async () => {
  const { press, calls } = await start();
  const targets = [element('BUTTON'), element('A'), element('DIV'), element('INPUT', ['#visualizerStage']), { ...element('DIV'), isContentEditable: true }];
  for (const target of targets) for (const key of KEYS) press(key, { target });
  assert.deepEqual(calls, []);
});

test('the keys act with the focus on the meter face; T also in the clock window', async () => {
  const { press, calls } = await start();
  press('p', { target: element('g', ['#visualizerStage']) });
  press('m', { target: element('g', ['#pod22Wrap']) });
  press('p', { target: element('BUTTON', ['.clock-modal-overlay']) });
  press('t', { target: element('BUTTON', ['.clock-modal-overlay']) });
  assert.deepEqual(calls, ['togglePower', 'MODE', 'xtm:toggle-clock']);
});

test('B asks for DARK in this window, Shift+B in all; a key repeat asks nothing (#448)', async () => {
  const { press, calls } = await start();
  press('b');
  press('B', { shiftKey: true });
  press('b', { repeat: true });
  assert.deepEqual(calls, ['xtm:dark', 'xtm:dark all']);
});

test('the SETTINGS tick box turns the shortcuts off, and the choice is kept', async () => {
  const first = await start();
  first.tick(false);
  first.press('p');
  assert.deepEqual(first.calls, []);
  const second = await start(first.stored);
  assert.equal(second.checkbox.checked, false);
  second.press('p');
  assert.deepEqual(second.calls, []);
  second.tick(true);
  second.press('p');
  assert.deepEqual(second.calls, ['togglePower']);
});

/** Connects the face keys to a pretend face. Gives the event sender, the names pressed and one pretend key. */
async function startFace(name) {
  const listeners = {};
  const pressed = [];
  const listen = (type, handler) => { (listeners[type] ??= []).push(handler); };
  globalThis.window = { addEventListener: listen };
  const { attachFaceKeys } = await import('../src/views/xtm/runtime/face-keys.ts');
  attachFaceKeys({ addEventListener: listen }, (sent) => pressed.push(sent));
  const faceKey = { getAttribute: () => name, closest: (selector) => (selector.includes('slider') ? null : faceKey) };
  const send = (type, more = {}) => {
    let prevented = false;
    for (const handler of listeners[type] ?? []) handler({ target: faceKey, preventDefault: () => { prevented = true; }, ...more });
    return prevented;
  };
  return { send, pressed };
}

test('Enter and Space press the INPUT keys and the AC lamp once, and Space does not scroll (#316)', async () => {
  for (const name of ['INPUT_1', 'INPUT_2', 'INPUT_3', 'INPUT_4', 'RACKS']) {
    const { send, pressed } = await startFace(name);
    for (const key of ['Enter', ' ']) assert.equal(send('keydown', { key }), true);
    send('keydown', { key: 'Enter', repeat: true });
    send('keydown', { key: 'a' });
    send('keydown', { key: 'Enter', altKey: true });
    assert.deepEqual(pressed, [name, name]);
  }
});

test('Control or Command with Enter on an INPUT key does what Control-click does', async () => {
  const { send, pressed } = await startFace('INPUT_2');
  send('keydown', { key: 'Enter', ctrlKey: true });
  send('keydown', { key: ' ', metaKey: true });
  assert.deepEqual(pressed, ['NEW_INPUT_2', 'NEW_INPUT_2']);
});

test('a click with no pointer presses the key; the click after a pointer press does not press again', async () => {
  const { send, pressed } = await startFace('INPUT_3');
  send('click');
  assert.deepEqual(pressed, ['INPUT_3']);
  send('pointerdown');
  send('pointerup');
  send('click');
  assert.deepEqual(pressed, ['INPUT_3']);
  await new Promise((wake) => setTimeout(wake, 5));
  send('click');
  assert.deepEqual(pressed, ['INPUT_3', 'INPUT_3']);
});

/** Connects the face keys to a pretend knob. Gives the event sender and the names pressed. */
async function startKnob() {
  const listeners = [];
  const pressed = [];
  globalThis.window = { addEventListener: () => {} };
  const { attachFaceKeys } = await import('../src/views/xtm/runtime/face-keys.ts');
  attachFaceKeys({ addEventListener: (type, handler) => { if (type === 'keydown') listeners.push(handler); } }, (sent) => pressed.push(sent));
  const knob = { closest: (selector) => (selector.includes('role="slider"') ? knob : null) };
  const send = (key, more = {}) => {
    let prevented = false;
    for (const handler of listeners) handler({ target: knob, key, preventDefault: () => { prevented = true; }, ...more });
    return prevented;
  };
  return { send, pressed };
}

test('the arrows turn a knob, and Control with Enter sets 0 (#317)', async () => {
  const { send, pressed } = await startKnob();
  for (const key of ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) assert.equal(send(key), true);
  assert.equal(send('Enter', { ctrlKey: true }), true);
  assert.equal(send('ArrowUp', { ctrlKey: true }), false);
  assert.equal(send('ArrowUp', { altKey: true }), false);
  assert.equal(send('Tab'), false);
  assert.deepEqual(pressed, ['UP', 'UP', 'DOWN', 'DOWN', 'SENS_ZERO']);
});

test('UP and DOWN repeat while Enter is held; MODE and SOURCE do not (#317)', async () => {
  for (const [name, times] of [['UP', 2], ['DOWN', 2], ['MODE', 1], ['SOURCE', 1]]) {
    const { send, pressed } = await startFace(name);
    send('keydown', { key: 'Enter' });
    send('keydown', { key: 'Enter', repeat: true });
    assert.equal(pressed.length, times, name);
  }
});

test('each control of the face in #317 has a role, a name and a tab stop', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (path) => readFileSync(new URL(`../src/views/xtm/${path}`, import.meta.url), 'utf8');
  const tags = [
    ['skins/wbs/buttons.ts', 'data-btn="${buttonName}"', 'button'],
    ['skins/wbs/vintage-center.ts', 'data-btn="MODE"', 'button'],
    ['skins/mccurdy/center.ts', 'data-btn="MODE"', 'button'],
    ['controls/mccurdy-dual-channel-center.ts', 'data-btn="MODE"', 'button'],
    ['controls/mccurdy-dual-channel-center.ts', 'data-btn="SOURCE"', 'button'],
    ['skins/wbs/vintage-center.ts', 'class="xtm-knob-slider"', 'slider'],
    ['skins/mccurdy/center.ts', 'class="xtm-knob-slider"', 'slider'],
  ];
  for (const [path, mark, role] of tags) {
    const line = read(path).split('\n').find((text) => text.includes(mark));
    for (const part of [`role="${role}"`, 'tabindex="0"', 'aria-label=']) assert.ok(line.includes(part), `${path} ${mark}: ${part}`);
  }
});

test('one click of − or + moves a knob one step and stops at its ends (#338)', async () => {
  const { stepOfKnob } = await import('../src/modules/knob-step-keys.ts');
  assert.deepEqual(stepOfKnob({ steps: 3 }, 1, 1), { place: 2, change: 1 });
  assert.deepEqual(stepOfKnob({ steps: 3 }, 2, 1), { place: 2, change: 0 });
  assert.deepEqual(stepOfKnob({ steps: Infinity }, 0, -1), { place: -1, change: -1 });
  assert.equal(stepOfKnob({}, 0.5, 1).place, 0.52);
  assert.equal(stepOfKnob({}, 0.01, -1).place, 0);
  assert.equal(stepOfKnob({ quantum: 0.1 }, 0.5, 1).place, 0.6);
  assert.equal(stepOfKnob({ endless: true }, 1, 1).place, 1.02);
});
