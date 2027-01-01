#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-console-editors.mjs: two people who save one named console (src/config/consoles.ts, console-conflict.ts;
 * WBSps.ca-Site-building-tools#152: "A test with two editors loses no change").
 *
 * Each editor is a browser window of its own (jsdom) with the real code of the page. The Tap is a few lines of this
 * file that answer as apps/setup consoles.rs does; `revisions: false` makes it an older Tap.
 *
 * Usage: node tools/check-console-editors.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'rolldown';
import { JSDOM, VirtualConsole } from 'jsdom';

const bundle = async (input) => (await build({
  input, write: false, moduleTypes: { '.css': 'empty' }, logLevel: 'silent',
  output: { format: 'iife', name: 'consoles', codeSplitting: false },
})).output[0].code;
const PAGE = await bundle('src/config/consoles.ts');

/** Answers as the Tap of apps/setup consoles.rs. */
function makeTap({ revisions = true } = {}) {
  const saved = new Map();
  let count = 0;
  const reply = (status, body) => new Response(JSON.stringify(body), { status });
  const shown = (record) => { const { revision, who, ...older } = record; return revisions ? { ...older, revision, ...(who ? { who } : {}) } : older; };
  const save = (body, who) => {
    const name = body.name.trim().toUpperCase(), now = saved.get(name);
    if (revisions && 'revision' in body && now && body.revision !== now.revision) return reply(409, { error: 'a newer save', newer: shown(now) });
    const record = { name, saved: 1_800_000_000 + ++count, who, revision: `revision ${count}`, console: body.console };
    saved.set(name, record);
    const { console: _console, who: _who, ...rest } = shown(record);
    return reply(200, rest);
  };
  const consoles = async (address, options, who) => {
    if (options?.method === 'POST') return save(JSON.parse(options.body), who);
    const name = new URL(address).searchParams.get('name');
    if (name === null) return reply(200, { consoles: [...saved.values()].map((record) => { const { console: _console, ...row } = shown(record); return row; }) });
    return saved.has(name) ? reply(200, shown(saved.get(name))) : reply(500, { error: `no console named ${name}` });
  };
  return { consoles, saved };
}

/** Opens a browser window of the editor `who`, with this storage. */
function editor(tap, who, storage = {}, page = PAGE) {
  // the reload after an opened console is not a part of this test: jsdom cannot do it, and says so
  const { window } = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost:5173/', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  Object.assign(window, { structuredClone, Response, scrollTo: () => {} });
  window.sessionStorage.setItem('xtm.rewindle.client', who);
  window.localStorage.setItem('wbs_storage_consent', 'allowed');
  for (const [key, value] of Object.entries(storage)) window.localStorage.setItem(key, value);
  window.fetch = async (address, options) => {
    const { pathname } = new URL(address, window.location.href);
    if (pathname === '/api/consoles') return tap.consoles(String(address), options, who);
    if (pathname === '/api/settings') return new Response(JSON.stringify(options?.method === 'POST' ? {} : { files: { 'router.json': { by: who } } }));
    return new Response('{}', { status: 404 });
  };
  window.eval(`${page};window.consoles = consoles;`);
  const until = async (find) => {
    for (let tries = 0; tries < 400; tries++) { const found = find(); if (found) return found; await new Promise((resolve) => setTimeout(resolve, 5)); }
    throw new Error(`${who}: not on screen`);
  };
  return {
    window,
    save: (name) => window.consoles.saveConsole(name),
    open: (name) => window.consoles.openConsole(name),
    set: (value) => window.localStorage.setItem('xtm.test.fader', value),
    get: () => window.localStorage.getItem('xtm.test.fader'),
    name: () => window.consoles.consoleName(),
    question: () => window.document.querySelector('.pg-fix')?.textContent ?? '',
    /** Waits for the key `words` of the question and presses it. */
    press: async (words) => (await until(() => [...window.document.querySelectorAll('.pg-fix button')].find((key) => key.textContent === words))).click(),
    /** Waits for the line of text; writes `text` when it is given; presses OK. Gives what the line proposed. */
    answer: async (text) => {
      const line = await until(() => window.document.querySelector('.pg-fix-line')), proposed = line.value;
      if (text !== undefined) line.value = text;
      window.document.querySelector('[data-ask="yes"]').click();
      return proposed;
    },
  };
}

/** Gives the value that the saved console `name` holds. */
const kept = async (tap, name) => {
  const saved = await (await tap.consoles(`http://tap/api/consoles?name=${encodeURIComponent(name)}`)).json();
  return Object.values(saved.console?.browser ?? {}).map((group) => group['xtm.test.fader']).find((value) => value !== undefined);
};

/** Two editors who both opened STUDIO; the first one saved it again since then. */
async function twoEditors(tap = makeTap()) {
  const one = editor(tap, 'xtm#0001'), two = editor(tap, 'xtm#0002');
  one.set('start');
  assert.equal(await one.save('studio'), '');
  assert.equal(await two.open('STUDIO'), '');
  assert.equal(two.get(), 'start');
  one.set('one');
  assert.equal(await one.save('STUDIO'), '', 'a save on the save before it asks nothing');
  two.set('two');
  return { tap, one, two };
}

test('KEEP BOTH: both changes are in the Tap, the second one under a free name', async () => {
  const { tap, one, two } = await twoEditors();
  await one.save('STUDIO 2');
  const save = two.save('STUDIO');
  await two.press('KEEP BOTH');
  assert.equal(await two.answer(), 'STUDIO 3');
  assert.equal(await save, '');
  assert.deepEqual([await kept(tap, 'STUDIO'), await kept(tap, 'STUDIO 3')], ['one', 'two']);
  assert.equal(two.name(), 'STUDIO 3');
  assert.equal(await two.save('STUDIO 3'), '', 'and the next save asks nothing');
});

test('the question says who saved it and when, and starts on CANCEL', async () => {
  const { tap, two } = await twoEditors();
  const save = two.save('STUDIO');
  await two.press('CANCEL');
  assert.match(await save, /STUDIO HAS A NEWER SAVE/);
  assert.equal(await kept(tap, 'STUDIO'), 'one');
  const again = two.save('STUDIO');
  while (!two.question()) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(two.question(), /saved again after this page opened or saved it: on .*20\d\d.* by xtm#0001\./);
  assert.equal(two.window.document.activeElement.textContent, 'CANCEL');
  two.window.document.querySelector('.pg-fix').dispatchEvent(new two.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.match(await again, /NEWER SAVE/);
  assert.deepEqual([two.get(), two.name()], ['two', 'STUDIO'], 'the page keeps its console');
});

test('TAKE THE NEWER: the page has it, and the next save is made on it', async () => {
  const { tap, two } = await twoEditors();
  const save = two.save('STUDIO');
  await two.press('TAKE THE NEWER');
  assert.match(await save, /THE NEWER STUDIO IS OPEN/);
  assert.equal(two.get(), 'one');
  assert.equal(await two.save('STUDIO'), '');
  assert.equal(await kept(tap, 'STUDIO'), 'one');
});

test('OVERWRITE replaces only the save that the user was told of', async () => {
  const { tap, one, two } = await twoEditors();
  const save = two.save('STUDIO');
  while (!two.question()) await new Promise((resolve) => setTimeout(resolve, 5));
  one.set('one again');
  assert.equal(await one.save('STUDIO'), '');
  await two.press('OVERWRITE');
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(await kept(tap, 'STUDIO'), 'one again', 'a third save in the meantime is asked about too');
  await two.press('OVERWRITE');
  assert.equal(await save, '');
  assert.equal(await kept(tap, 'STUDIO'), 'two');
});

test('two saves at the same moment: one is asked, no change is lost', async () => {
  const { tap, one, two } = await twoEditors();
  await two.open('STUDIO');
  one.set('left'); two.set('right');
  const saves = [one.save('STUDIO'), two.save('STUDIO')];
  while (!one.question() && !two.question()) await new Promise((resolve) => setTimeout(resolve, 5));
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.notEqual(!!one.question(), !!two.question(), 'only one is asked');
  const asked = one.question() ? one : two;
  await asked.press('KEEP BOTH');
  await asked.answer('OTHER');
  assert.deepEqual(await Promise.all(saves), ['', '']);
  assert.deepEqual([await kept(tap, 'STUDIO'), await kept(tap, 'OTHER')].sort(), ['left', 'right']);
});

test('SAVE pressed twice does not ask about its own save', async () => {
  const { two, tap } = await twoEditors();
  await two.open('STUDIO');
  two.set('two');
  assert.deepEqual(await Promise.all([two.save('STUDIO'), two.save('STUDIO')]), ['', '']);
  assert.equal(await kept(tap, 'STUDIO'), 'two');
});

test('SAVE AS with a name that is taken asks, and CANCEL keeps the console in use', async () => {
  const { tap, one, two } = await twoEditors();
  await one.save('NEWS');
  const save = two.save('NEWS');
  await two.press('CANCEL');
  assert.match(await save, /NEWS HAS A NEWER SAVE/);
  assert.equal(two.name(), 'STUDIO');
  assert.equal(await kept(tap, 'NEWS'), 'one');
});

test('an older page saves as before, and a newer page sees that save', async () => {
  const { tap, one } = await twoEditors();
  const older = await tap.consoles('http://tap/api/consoles', { method: 'POST', body: JSON.stringify({ name: 'STUDIO', console: { browser: { selectors: { 'xtm.test.fader': 'older page' } } } }) }, '10.0.0.4');
  assert.equal(older.status, 200);
  const save = one.save('STUDIO');
  while (!one.question()) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(one.question(), /by 10\.0\.0\.4/);
  await one.press('KEEP BOTH');
  await one.answer();
  assert.equal(await save, '');
  assert.equal(await kept(tap, 'STUDIO'), 'older page');
});

test('an older Tap: the page saves and opens as before, and keeps no revision', async () => {
  const { tap, two } = await twoEditors(makeTap({ revisions: false }));
  assert.equal(await two.save('STUDIO'), '');
  assert.equal(two.question(), '');
  assert.equal(await kept(tap, 'STUDIO'), 'two');
  assert.equal(two.window.localStorage.getItem('xtm.console.base'), '');
});

test('a page that knows no revision (just updated) asks one time', async () => {
  const { tap } = await twoEditors();
  const updated = editor(tap, 'xtm#0003', { 'xtm.console.name': 'STUDIO' });
  updated.set('updated');
  const save = updated.save('STUDIO');
  while (!updated.question()) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(updated.question(), /this page did not start from it/);
  await updated.press('OVERWRITE');
  assert.equal(await save, '');
  assert.equal(await updated.save('STUDIO'), '');
});

test('the revision stays in the browser: it is not in a saved console and does not come back from one', async () => {
  const { tap, two } = await twoEditors();
  const saved = await (await tap.consoles('http://tap/api/consoles?name=STUDIO')).json();
  assert.doesNotMatch(JSON.stringify(saved.console), /xtm\.console\.base/);
  saved.console.browser.selectors['xtm.console.base'] = 'old';
  await tap.consoles('http://tap/api/consoles', { method: 'POST', body: JSON.stringify({ name: 'STUDIO', console: saved.console }) }, 'file');
  await two.open('STUDIO');
  assert.match(two.window.localStorage.getItem('xtm.console.base'), /"revision"/);
});

test('a damaged console offers no TAKE THE NEWER, and names stay text', async () => {
  const { tap, two } = await twoEditors();
  const { revision } = await (await tap.consoles('http://tap/api/consoles?name=STUDIO')).json();
  const damaged = { ...tap, consoles: async (address, options, who) => (options?.method === 'POST' && JSON.parse(options.body).revision !== revision
    ? new Response(JSON.stringify({ error: 'x', newer: { name: '<b id="bad">', revision } }), { status: 409 }) : tap.consoles(address, options, who)) };
  const page = editor(damaged, 'xtm#0004', { 'xtm.console.name': 'STUDIO' });
  const save = page.save('STUDIO');
  while (!page.question()) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(page.question(), /at a time that is not known, it is not known by whom.*damaged/s);
  assert.equal(page.window.document.querySelector('#bad'), null);
  assert.doesNotMatch(page.question(), /TAKE THE NEWER/);
  await page.press('OVERWRITE');
  assert.equal(await save, '');
  assert.equal(two.question(), '');
});
