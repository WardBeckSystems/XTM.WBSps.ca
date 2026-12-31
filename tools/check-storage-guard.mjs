/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests that a blocked localStorage does not stop src/app/bpm-feed.ts from loading (issue #92).
 *
 * Why: when the browser blocks storage (sandboxed iframe, some private modes), each localStorage call throws a
 * SecurityError. bpm-feed.ts reads its key when it loads, so an unguarded call stops the BPM module and the Loudness
 * dBFS minute markers.
 *
 * How: lsGet and lsSet (src/app/lamp-mode.ts) run against a localStorage that throws. Then the text of bpm-feed.ts
 * must have no direct localStorage call (it imports files with no extension, so Node cannot load it here). Last, the
 * guard first in index.html runs on pretend stores: unanswered, nothing is kept between visits (#172).
 *
 * Usage: node tools/check-storage-guard.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assemblePage, readPage } from './page-parts.mjs';

/** Throws as a blocked browser storage does. Why: the guarded helpers must catch it. */
const blocked = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };

test('lsGet gives null and lsSet does nothing when storage is blocked', async () => {
  globalThis.localStorage = { getItem: blocked, setItem: blocked };
  const { lsGet, lsSet } = await import('../src/app/lamp-mode.ts');
  assert.equal(lsGet('xtm.bpm.flow'), null);
  assert.doesNotThrow(() => lsSet('xtm.bpm.flow', 'x'));
});

test('lsGet and lsSet use storage when it works', async () => {
  const store = {};
  globalThis.localStorage = { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = value; } };
  const { lsGet, lsSet } = await import('../src/app/lamp-mode.ts');
  lsSet('k', 'v');
  assert.equal(lsGet('k'), 'v');
});

test('bpm-feed.ts reads and writes its key only through lsGet and lsSet', () => {
  const feedSource = readFileSync(new URL('../src/app/bpm-feed.ts', import.meta.url), 'utf8');
  const code = feedSource.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, /localStorage\s*\./);
  assert.match(code, /lsGet\(STORE\)/);
  assert.match(code, /lsSet\(STORE, flow\)/);
});

/**
 * Runs the storage guard first in index.html's head on two pretend stores (disk and session), as a fresh tab does.
 * Why (#172): with the consent unanswered nothing may be kept between visits but the consent and LOGIC's programs.
 */
function guardTab(disk) {
  const html = readPage(fileURLToPath(new URL('..', import.meta.url)));
  const guardSource = html.match(/<script>\s*(\(function \(\) \{\s*var diskStore, sessionStore, prototype = Storage\.prototype[\s\S]*?)<\/script>/)[1];
  class Storage {
    constructor(entries) { this.entries = entries; }
    getItem(key) { return this.entries.has(String(key)) ? this.entries.get(String(key)) : null; }
    setItem(key, value) { this.entries.set(String(key), String(value)); }
    removeItem(key) { this.entries.delete(String(key)); }
    key(position) { return [...this.entries.keys()][position] ?? null; }
    clear() { this.entries.clear(); }
    get length() { return this.entries.size; }
  }
  const listeners = [];
  const window = { localStorage: new Storage(disk), sessionStorage: new Storage(new Map()), addEventListener: (_name, listener) => listeners.push(listener) };
  /** Brings the news of a write by another window. */
  window.hear = (key) => listeners.forEach((listener) => listener({ key }));
  new Function('window', 'Storage', guardSource)(window, Storage);
  return window;
}

test('unanswered: nothing written is kept on the disk, an older visit is read but not wiped (#172)', () => {
  const disk = new Map([['xtm.old', '1']]);
  const guarded = guardTab(disk);
  assert.equal(guarded.localStorage.getItem('xtm.old'), '1');
  guarded.localStorage.setItem('xtm.hoverLens', '1');
  guarded.localStorage.setItem('xtm.logic.prog', 'p');
  guarded.localStorage.removeItem('xtm.old');
  assert.equal(guarded.localStorage.getItem('xtm.hoverLens'), '1');
  assert.equal(guarded.localStorage.getItem('xtm.old'), null);
  assert.deepEqual([...disk.keys()].sort(), ['xtm.logic.prog', 'xtm.old']);
  const next = guardTab(disk); // next day: a new session
  assert.equal(next.localStorage.getItem('xtm.hoverLens'), null);
});

test('ALLOW MEMORY moves only the guarded keys back; SESSION ONLY moves off the disk', () => {
  const disk = new Map([['xtm.old', '1'], ['xtm.gone', 'g']]);
  const guarded = guardTab(disk);
  guarded.sessionStorage.setItem('xtm.reloadedForBuild', 'x'); // the page's own session key
  guarded.localStorage.setItem('xtm.zoom', 'z');
  guarded.localStorage.removeItem('xtm.gone');
  disk.set('wbs_storage_consent', 'allowed');
  guarded.wbsSessionOnly(false);
  assert.deepEqual(Object.fromEntries(disk), { 'xtm.old': '1', 'xtm.zoom': 'z', wbs_storage_consent: 'allowed' });
  guarded.localStorage.setItem('xtm.after', 'a');
  assert.equal(disk.get('xtm.after'), 'a');
  disk.set('wbs_storage_consent', 'session_only');
  const nextTab = guardTab(disk);
  assert.equal(nextTab.localStorage.getItem('xtm.zoom'), 'z');
  assert.deepEqual([...disk.keys()], ['wbs_storage_consent']);
});

test('an answer in another window counts here at once, and its settings stay (#304)', () => {
  const disk = new Map();
  const left = guardTab(disk), right = guardTab(disk);
  left.localStorage.setItem('xtm.theme', 'left');
  right.localStorage.setItem('xtm.theme', 'right');
  right.localStorage.setItem('xtm.zoom', '2');
  right.hear('xtm.other');
  assert.equal(disk.size, 0, 'other news allows nothing');
  left.wbsSessionOnly(false);
  disk.set('wbs_storage_consent', 'allowed');
  right.hear('wbs_storage_consent');
  assert.deepEqual(Object.fromEntries(disk), { 'xtm.theme': 'left', wbs_storage_consent: 'allowed', 'xtm.zoom': '2' });
  right.localStorage.setItem('xtm.later', '1');
  assert.equal(disk.get('xtm.later'), '1');
  disk.delete('wbs_storage_consent'); // CHANGE in the left window
  right.hear('wbs_storage_consent');
  right.localStorage.setItem('xtm.after', '1');
  assert.equal(disk.has('xtm.after'), false, 'nothing more is kept');
  disk.set('wbs_storage_consent', 'session_only');
  right.hear('wbs_storage_consent');
  assert.deepEqual([...disk.keys()], ['wbs_storage_consent']);
});

test('CHANGE leaves the kept settings on the disk; FORGET (SESSION ONLY) removes them in every window (#304)', () => {
  const disk = new Map([['wbs_storage_consent', 'allowed'], ['xtm.theme', 'dark'], ['xtm.recent.changes', '[]'], ['xtm.logic.prog', 'p'], ['xtm.audio.notice', '1']]);
  const left = guardTab(disk), right = guardTab(disk);
  disk.delete('wbs_storage_consent'); // CHANGE in the left window (src/config/consent.ts clearConsent)
  left.wbsSessionOnly(true, true);
  right.hear('wbs_storage_consent');
  assert.equal(disk.get('xtm.theme'), 'dark', 'CHANGE alone removes nothing');
  left.localStorage.setItem('wbs_storage_consent', 'session_only'); // FORGET in the left window (writeConsent)
  left.wbsSessionOnly(true);
  assert.deepEqual([...disk.keys()].sort(), ['wbs_storage_consent', 'xtm.audio.notice', 'xtm.logic.prog']);
  assert.equal(left.localStorage.getItem('xtm.theme'), 'dark', 'this window keeps its settings until it closes');
  right.hear('wbs_storage_consent');
  assert.equal(right.localStorage.getItem('xtm.theme'), 'dark');
  right.localStorage.setItem('xtm.zoom', '2');
  assert.equal(disk.has('xtm.zoom'), false, 'nothing more is kept');
  const next = guardTab(disk); // the next visit
  assert.equal(next.localStorage.getItem('xtm.theme'), null);
});

test('the automation editor has the guard of index.html, before its script', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const page = assemblePage(readFileSync(new URL('../automation.html', import.meta.url), 'utf8'), root);
  const guard = page.indexOf('window.wbsSessionOnly');
  assert.ok(guard > 0 && guard < page.indexOf('type="module"'));
});
