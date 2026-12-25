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

const KEYS = ['m', 's', 'd', 'u', 'h', 'p', 't', 'ArrowUp', 'ArrowDown'];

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
    dispatchEvent: (customEvent) => calls.push(customEvent.type),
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
  const faceKey = { getAttribute: () => name, closest: () => faceKey };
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
