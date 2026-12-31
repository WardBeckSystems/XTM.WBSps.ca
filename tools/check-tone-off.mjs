#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-tone-off.mjs: the TONE OFF key of the footer (XTM (Ward-Beck XTM console) issue 403).
 *
 *   answer     the answer of GET /api/faders/tone is read with care; anything else is no answer
 *   words      a press says what it closed, what is left, or NO TONE
 *   look       lit while a press would change something or tone is left; disabled with no Tap
 *   first show the key is made when the Tap first answers, not at launch; an older Tap (404) has no key
 *   press      one press sends POST /api/faders {"tone_off": true}, also while a show is ON AIR
 *
 * Why: the key closes channels on a live console. Runs the page's own file with a stub page and a stub Tap.
 *
 * Usage: node tools/check-tone-off.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'rolldown';

/** A stub element: enough of the page for the key and the foot line. */
class StubElement {
  constructor(tag) { this.tag = tag; this.children = []; this.attributes = {}; this.listeners = {}; this.className = ''; this.hidden = false; this.disabled = false; this.textContent = ''; this.title = ''; this.isConnected = true; this.style = {}; }
  get classList() {
    const element = this;
    const names = () => element.className.split(' ').filter(Boolean);
    return {
      contains: (name) => names().includes(name),
      toggle: (name, on) => { const kept = names().filter((existing) => existing !== name); if (on) kept.push(name); element.className = kept.join(' '); },
      add: (name) => { if (!names().includes(name)) element.className = [...names(), name].join(' '); },
      remove: (name) => { element.className = names().filter((existing) => existing !== name).join(' '); },
    };
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  append(...children) { for (const child of children) { child.parentNode = this; this.children.push(child); } }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((child) => child !== this); this.parentNode = null; }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  querySelector(selector) {
    const wanted = selector.replace(/^\./, '');
    for (const child of this.children) {
      if (child.className.split(' ').includes(wanted)) return child;
      const deeper = child.querySelector(selector);
      if (deeper) return deeper;
    }
    return null;
  }
  click() { for (const listener of this.listeners.click ?? []) listener({}); }
}

const body = new StubElement('body');
globalThis.document = { hidden: false, body, createElement: (tag) => new StubElement(tag), getElementById: () => null, querySelector: (selector) => body.querySelector(selector) };
globalThis.window = new EventTarget();
// The screen reader line (announce.ts) clears itself with a timer of the window: not run here.
globalThis.window.setTimeout = () => 0;
globalThis.window.clearTimeout = () => {};
globalThis.location ??= { protocol: 'http:', hostname: 'localhost', port: '5173', origin: 'http://localhost:5173', pathname: '/', search: '', hash: '' };
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

/** The stub Tap: what GET /api/faders/tone answers now, and the POSTs that it got. */
const tap = { status: 200, tone: null, posts: [] };
globalThis.fetch = async (address, options = {}) => {
  if (tap.status === 0) throw new Error('no Tap');
  if (options.method === 'POST') {
    tap.posts.push({ address: String(address), body: JSON.parse(options.body) });
    return { ok: true, status: 200, json: async () => ({}) };
  }
  return { ok: tap.status === 200, status: tap.status, json: async () => tap.tone };
};
/** The timers of the page, run by hand: the key asks again when the test says so. */
const timers = [];
globalThis.setTimeout = (run) => { timers.push(run); return timers.length; };
globalThis.clearTimeout = () => {};
/** Lets the promises of the page settle. */
const settle = async () => { for (let turn = 0; turn < 20; turn++) await Promise.resolve(); };
/** Runs the next ask of the key. */
const nextAsk = async () => { const waiting = timers.splice(0); for (const run of waiting) run(); await settle(); };

const root = decodeURIComponent(new URL('..', import.meta.url).pathname);
const bundled = join(mkdtempSync(join(tmpdir(), 'tone-off-')), 'tone-off.mjs');
const noStyles = { name: 'no-styles', resolveId: (id) => (id.endsWith('.css') ? { id: 'empty-style', external: false } : null), load: (id) => (id === 'empty-style' ? '' : null) };
await build({ input: `${root}src/app/tone-off-key.ts`, plugins: [noStyles], output: { file: bundled }, logLevel: 'silent' });
const page = await import(bundled);

const TONE = { on_console: true, channels: [3, 7], groups: [2], left: [], looked: true };
const NONE = { on_console: false, channels: [], groups: [], left: [], looked: true };
const TALK = { on_console: true, channels: [], groups: [], left: ['AUX 2: INTERCOM'], looked: true };

test('answer: read with care', () => {
  assert.deepEqual(page.parseTone(TONE), TONE);
  assert.deepEqual(page.parseTone({ on_console: true, channels: [3, 'x', 2.5], groups: null, left: [4, 'AUX 1: INTERCOM'] }), { on_console: true, channels: [3], groups: [], left: ['AUX 1: INTERCOM'], looked: false });
  for (const bad of [null, 3, 'tone', {}, { channels: [1] }, { on_console: 'yes' }]) assert.equal(page.parseTone(bad), null);
});

test('words: what a press closed, what is left, or NO TONE', () => {
  assert.equal(page.pressWords(TONE), 'TONE OFF: CH 3, CH 7, SUB 2');
  assert.equal(page.pressWords(NONE), 'NO TONE');
  assert.equal(page.pressWords(TALK), 'STILL TONE ON AUX 2: INTERCOM');
  assert.equal(page.pressWords({ ...TONE, groups: [], left: ['AUX 2: INTERCOM'] }), 'TONE OFF: CH 3, CH 7. STILL TONE ON AUX 2: INTERCOM');
  assert.equal(page.pressWords(null), 'TONE OFF: NO TAP');
});

test('look: lit while a press would change something or tone is left', () => {
  assert.deepEqual([page.keyLook(TONE).lit, page.keyLook(TONE).disabled], [true, false]);
  assert.match(page.keyLook(TONE).title, /CH 3, CH 7, SUB 2/);
  assert.deepEqual([page.keyLook(NONE).lit, page.keyLook(NONE).disabled], [false, false]);
  assert.deepEqual([page.keyLook(TALK).lit, page.keyLook(TALK).disabled], [true, false]);
  assert.match(page.keyLook(TALK).title, /AUX 2: INTERCOM/);
  assert.deepEqual([page.keyLook(null).lit, page.keyLook(null).disabled], [false, true]);
  assert.match(page.keyLook(null).title, /NO TAP/);
  assert.equal(page.keyLook({ ...TONE, looked: false }).lit, false, 'before the first look nothing is said');
});

test('first show, older Tap, no Tap, and one press', async () => {
  const host = new StubElement('span');
  host.className = 'footer-changes-column';
  body.append(host);
  // No Tap at launch: no key.
  tap.status = 0;
  page.mountToneOffKey(host);
  await settle();
  assert.equal(host.querySelector('.tone-off-key'), null, 'no key at launch with no Tap');
  // The Tap answers: the key is made, lit.
  tap.status = 200;
  tap.tone = TONE;
  await nextAsk();
  const key = host.querySelector('.tone-off-key');
  assert.ok(key, 'the key is made on the first answer');
  assert.equal(key.textContent, 'TONE OFF');
  assert.equal(key.classList.contains('active'), true);
  // One press: one POST, and the foot line says what was closed. No second press is asked for.
  key.click();
  await settle();
  assert.deepEqual(tap.posts.map((post) => [new URL(post.address).pathname, post.body]), [['/api/faders', { tone_off: true }]]);
  const line = body.querySelector('.rewindle-line');
  assert.equal(line.children[0].textContent, 'TONE OFF: CH 3, CH 7, SUB 2');
  // The tone is gone: the key is out, and a press says NO TONE.
  tap.tone = NONE;
  await nextAsk();
  assert.equal(key.classList.contains('active'), false);
  key.click();
  await settle();
  assert.equal(line.children[0].textContent, 'NO TONE');
  assert.equal(tap.posts.length, 2, 'the press is sent: the Tap looks one time more');
  // The Tap goes away: the key stays, disabled.
  tap.status = 0;
  await nextAsk();
  assert.equal(key.disabled, true);
  // An older Tap has no route: the key goes.
  tap.status = 404;
  await nextAsk();
  assert.equal(host.querySelector('.tone-off-key'), null, 'an older Tap has no key');
  // A second mount in the same place adds nothing.
  tap.status = 200;
  tap.tone = TONE;
  await nextAsk();
  page.mountToneOffKey(host);
  await settle();
  assert.equal(host.children.filter((child) => child.className.includes('tone-off-key')).length, 1);
});
