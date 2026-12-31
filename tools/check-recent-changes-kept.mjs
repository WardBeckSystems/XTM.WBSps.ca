#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-recent-changes-kept.mjs: checks that a change made yesterday can be found, and only when the user allows memory
 * (src/app/recent-changes-store.ts, XTM (Ward-Beck XTM console) issue 304).
 *
 * Why: the list was for one window. A list that is kept must also be bounded, survive a full or damaged storage, stay
 * right with two windows, and go for good when the user clears it.
 *
 * How: each window is a jsdom page with the real storage guard (html/boot/storage-guard.js) on pretend stores. The
 * windows of one browser share the disk and tell each other of a write, as a browser does.
 *
 * Usage: node tools/check-recent-changes-kept.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const LIST = 'xtm.recent.changes';
const CONSENT = 'wbs_storage_consent';
const DAY = 24 * 60 * 60 * 1000;
/** Noon here on 2026-12-29. Why: a day later is yesterday in every time zone. */
const YESTERDAY = new Date(2026, 11, 29, 12, 0, 0).getTime();

const guardSource = readFileSync(new URL('../html/boot/storage-guard.js', import.meta.url), 'utf8');
const bundle = await build({ input: 'src/app/recent-changes.ts', write: false, output: { format: 'iife', name: 'recentChangesModule', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
const moduleSource = `${bundle.output[0].code}\nreturn recentChangesModule;`;

/** Makes a browser: its disk, its clock, its Tap and its windows. `consent`: the stored answer, or none. */
function makeBrowser(consent) {
  const browser = { disk: new Map(consent ? [[CONSENT, consent]] : []), now: YESTERDAY, log: [], windows: [], full: false, blocked: false };
  /** Tells every other window of a write to the disk. */
  const tell = (source, key, newValue) => browser.windows.filter((other) => other !== source).forEach((other) => {
    other.page.dispatchEvent(Object.assign(new other.page.Event('storage'), { key, newValue }));
  });
  /** Opens a window. Give `session` to load a window again. */
  browser.open = (session = new Map()) => {
    const opened = { session };
    class Storage {
      constructor(entries) { this.entries = entries; }
      getItem(key) { if (browser.blocked) throw new DOMException('refused', 'SecurityError'); return this.entries.get(String(key)) ?? null; }
      setItem(key, value) {
        if (browser.blocked) throw new DOMException('refused', 'SecurityError');
        if (browser.full && this.entries === browser.disk) throw new DOMException('full', 'QuotaExceededError');
        this.entries.set(String(key), String(value));
        if (this.entries === browser.disk) tell(opened, key, String(value));
      }
      removeItem(key) { if (this.entries.delete(String(key)) && this.entries === browser.disk) tell(opened, key, null); }
      key(position) { return [...this.entries.keys()][position] ?? null; }
      clear() { this.entries.clear(); }
      get length() { return this.entries.size; }
    }
    const page = new JSDOM('<!doctype html><body><button id="btnRecentChanges" aria-expanded="false">CHANGES</button></body>', { url: 'http://localhost:5173/' }).window;
    const stores = { localStorage: new Storage(browser.disk), sessionStorage: new Storage(session) };
    for (const [name, value] of Object.entries(stores)) Object.defineProperty(page, name, { value });
    new Function('window', 'Storage', guardSource)(page, Storage);
    page.fetch = async () => ({ ok: true, status: 200, json: async () => structuredClone({ rev: 0, changes: browser.log }) });
    class Clock extends Date {
      constructor(...parts) { if (parts.length) super(...parts); else super(browser.now); }
      static now() { return browser.now; }
    }
    const names = { window: page, document: page.document, location: page.location, addEventListener: page.addEventListener.bind(page), ...stores, fetch: page.fetch, Date: Clock, setInterval: () => 0, clearInterval: () => {} };
    opened.page = page;
    opened.changes = new Function(...Object.keys(names), moduleSource)(...Object.values(names));
    opened.key = page.document.getElementById('btnRecentChanges');
    opened.text = () => page.document.getElementById('recentChanges')?.textContent ?? '';
    opened.clear = () => page.document.querySelector('.recent-changes-clear');
    opened.labels = () => opened.changes.recentChanges().map((change) => change.label);
    /** Answers the memory question as src/config/consent.ts does. */
    opened.answer = (answer) => { stores.localStorage.setItem(CONSENT, answer); page.wbsSessionOnly(answer === 'session_only'); opened.changes.recentChangesConsent(); };
    opened.close = () => { browser.windows = browser.windows.filter((other) => other !== opened); };
    browser.windows.push(opened);
    opened.changes.wireRecentChanges();
    return opened;
  };
  browser.stored = () => JSON.parse(browser.disk.get(LIST) ?? '[]');
  return browser;
}
/** Lets the answers of the Tap arrive. */
const settle = () => new Promise((done) => setTimeout(done, 10));
/** A change of the log of the Tap. */
const tapChange = (rev, at) => ({ rev, path: `eq/${rev}/gain`, label: `EQ ${rev} · GAIN`, old: 0, new: rev, at, who: 'tap', undone: false });

test('memory allowed: the change of yesterday is in the window of today, with its date', async () => {
  const browser = makeBrowser('allowed');
  const first = browser.open();
  first.changes.noteChange('ROUTE · Meter Input 3', 'OFF', 'Soundcard In');
  first.key.click();
  assert.match(first.text(), /TODAY · 2026-12-29.*Soundcard InTHIS WINDOW/);
  first.close();
  browser.now += DAY;
  const next = browser.open();
  next.changes.noteChange('ROUTE · Speakers', 'OFF', 'Soundcard In');
  next.key.click();
  await settle();
  assert.match(next.text(), /RECENT CHANGES.*TODAY · 2026-12-30.*Speakers.*YESTERDAY · 2026-12-29\d\d:\d\d:\d\dROUTE · Meter Input 3: OFF → Soundcard InOTHER WINDOW/);
  assert.match(next.text(), /Kept in this browser: the last 200 changes, up to 7 days/);
});

for (const consent of [undefined, 'session_only']) {
  test(`memory ${consent ?? 'not asked'}: ten, for this window only, and nothing on the disk`, () => {
    const browser = makeBrowser(consent);
    const first = browser.open();
    for (let count = 1; count <= 12; count++) { browser.now += 1000; first.changes.noteChange(`ROUTE · ${count}`, 'OFF', 'ON'); }
    first.key.click();
    assert.equal(first.labels().length, 10);
    assert.match(first.text(), /LAST TEN CHANGES.*NOT KEPT/);
    assert.equal(browser.disk.has(LIST), false);
    first.close();
    assert.equal(browser.open(first.session).labels().length, 10, 'a reload keeps the ten');
    assert.deepEqual(browser.open().labels(), [], 'a new window starts its own');
  });
}

test('at most 200 changes and 7 days; a time far in the future goes', () => {
  const browser = makeBrowser('allowed');
  const first = browser.open();
  for (let count = 1; count <= 205; count++) { browser.now += 1000; first.changes.noteChange(`ROUTE · ${count}`, 'OFF', 'ON'); }
  assert.equal(browser.stored().length, 200);
  assert.equal(browser.stored()[0].label, 'ROUTE · 205');
  browser.now += 8 * DAY;
  first.close();
  assert.deepEqual(browser.open().labels(), []);
  assert.deepEqual(browser.stored(), [], 'the old changes also leave the disk');
  browser.disk.set(LIST, JSON.stringify([{ at: browser.now + 30 * DAY, label: 'later', from: '', to: '', who: '' }]));
  assert.deepEqual(browser.open().labels(), []);
});

test('a damaged stored value: the good lines stay, the list works', () => {
  const good = { at: YESTERDAY, label: 'good', from: 'OFF', to: 'ON', who: 'tap' };
  for (const damaged of ['{"at":', 'null', '7', '"text"', '{}', JSON.stringify([null, 3, {}, { ...good, at: 1e99 }, { ...good, at: 'x' }, { ...good, label: { a: 1 } }, good])]) {
    const browser = makeBrowser('allowed');
    browser.disk.set(LIST, damaged);
    browser.disk.set('xtm.recent.cleared', 'not a number');
    const opened = browser.open();
    opened.changes.noteChange('new', 'OFF', 'ON');
    opened.key.click();
    assert.deepEqual(opened.labels(), damaged.includes('good') ? ['good', 'new'].sort((one) => (one === 'new' ? -1 : 1)) : ['new'], damaged);
    assert.match(opened.text(), /new: OFF → ON/);
  }
});

test('storage full: the list works, says so, and a reload of the window keeps it', () => {
  const browser = makeBrowser('allowed');
  const first = browser.open();
  first.changes.noteChange('before', 'OFF', 'ON');
  browser.full = true;
  browser.now += 1000;
  first.changes.noteChange('during', 'OFF', 'ON');
  first.key.click();
  assert.deepEqual(first.labels(), ['during', 'before']);
  assert.match(first.text(), /NOT KEPT: the storage of this browser is full or blocked/);
  first.close();
  const again = browser.open(first.session);
  assert.deepEqual(again.labels(), ['during', 'before']);
  browser.full = false;
  browser.now += 1000;
  again.changes.noteChange('after', 'OFF', 'ON');
  assert.deepEqual(browser.stored().map((change) => change.label), ['after', 'during', 'before'], 'space again: all is kept');
  assert.equal(first.session.has(LIST), false, 'one copy');
});

test('storage refused: the list works in this window', () => {
  const browser = makeBrowser('allowed');
  browser.blocked = true;
  const opened = browser.open();
  opened.changes.noteChange('one', 'OFF', 'ON');
  browser.now += 1000;
  opened.changes.noteChange('two', 'OFF', 'ON');
  opened.key.click();
  assert.deepEqual(opened.labels(), ['two', 'one']);
  assert.match(opened.text(), /full or blocked/);
});

test('two windows: each lists the changes of both, and a change of the Tap one time', async () => {
  const browser = makeBrowser('allowed');
  const left = browser.open();
  const right = browser.open();
  right.key.click();
  left.changes.noteChange('left', 'OFF', 'ON');
  assert.match(right.text(), /left: OFF → ONOTHER WINDOW/, 'an open list shows it at once');
  browser.now += 1000;
  right.changes.noteChange('right', 'OFF', 'ON');
  browser.log = [tapChange(1, browser.now + 1)];
  await left.changes.readTapLog();
  await right.changes.readTapLog();
  for (const opened of [left, right]) assert.deepEqual(opened.labels(), ['EQ 1 · GAIN', 'right', 'left']);
  assert.equal(browser.stored().length, 3);
});

test('CLEAR takes two presses, clears every window, and the log of the Tap does not bring it back', async () => {
  const browser = makeBrowser('allowed');
  const left = browser.open();
  const right = browser.open();
  browser.log = [tapChange(1, browser.now)];
  await right.changes.readTapLog(); // the left window has not read this change of the Tap itself
  left.key.click();
  left.clear().click();
  assert.equal(left.labels().length, 1, 'one press clears nothing');
  left.clear().click();
  assert.equal(browser.disk.has(LIST), false);
  for (const opened of [left, right]) {
    await opened.changes.readTapLog();
    assert.deepEqual(opened.labels(), []);
  }
  assert.ok(left.clear().hidden);
  browser.log.push(tapChange(2, browser.now + 1));
  await left.changes.readTapLog();
  assert.deepEqual(left.labels(), ['EQ 2 · GAIN'], 'a new change is listed');
});

test('CLEAR with the consent not asked also removes what an older visit left on the disk', () => {
  const browser = makeBrowser();
  browser.disk.set(LIST, JSON.stringify([{ at: YESTERDAY, label: 'older', from: 'OFF', to: 'ON', who: 'tap' }]));
  const opened = browser.open();
  assert.deepEqual(opened.labels(), ['older']);
  opened.key.click();
  opened.clear().click();
  opened.clear().click();
  assert.equal(browser.disk.has(LIST), false);
  assert.deepEqual(browser.open().labels(), []);
});

test('ALLOW MEMORY keeps what the window lists; SESSION ONLY takes it off the disk, also for another open window', () => {
  const browser = makeBrowser();
  const left = browser.open();
  left.changes.noteChange('left', 'OFF', 'ON');
  left.answer('allowed');
  assert.deepEqual(browser.stored().map((change) => change.label), ['left']);
  const right = browser.open();
  left.answer('session_only');
  assert.equal(browser.disk.has(LIST), false);
  right.changes.noteChange('right', 'OFF', 'ON'); // its storage guard does not know the new answer
  assert.equal(browser.disk.has(LIST), false);
  assert.deepEqual(left.labels(), ['left']);
});
