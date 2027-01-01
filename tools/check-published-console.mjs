// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
/**
 * Tests that visiting a published console's address leaves the visitor's own layout and console name alone
 * (security M15, src/views/members/console-page.ts).
 *
 * Why: opening `ward-beck.ca/<Name>` wrote the published layout over the saved one (data loss).
 *
 * How: console-page.ts runs against pretend browser stores, address and site. A link and a console file are each
 * visited; the visitor's localStorage must come out as it went in, and the published layout must be in this tab's
 * sessionStorage. Then a reload, the ordinary page after it, and a module alone. Last, the text of members-view.ts
 * must reach the layout only through console-page.ts.
 *
 * Usage: node tools/check-published-console.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { consoleLink, loadPublishedConsole, publishedConsoleName, readLayout, writeLayout } from '../src/views/members/console-page.ts';

const OWN = JSON.stringify([{ name: 'MINE' }]);
const THEIRS = [{ name: 'PAULINE MONITOR' }];

/** Gives a pretend browser store over `entries`. */
const store = (entries) => ({
  getItem: (key) => entries.get(key) ?? null,
  setItem: (key, value) => { entries.set(key, String(value)); },
  removeItem: (key) => { entries.delete(key); },
});

/** A visitor with a saved layout: what the browser keeps (`disk`) and what the tab keeps (`tab`). */
function visitor() {
  const disk = new Map([['xtm.members.screens', OWN], ['xtm.console.name', 'STUDIO A']]);
  const tab = new Map();
  globalThis.localStorage = store(disk);
  globalThis.sessionStorage = store(tab);
  return { disk, tab };
}

/** Opens `address` as a page load does; the site holds the console files of `files`. */
async function open(address, files = {}) {
  const url = new URL(address);
  globalThis.location = { pathname: url.pathname, search: url.search, hash: url.hash, origin: url.origin };
  globalThis.history = { replaceState: (_state, _title, next) => { globalThis.location.hash = new URL(next, url).hash; } };
  globalThis.fetch = async (asked) => {
    const file = files[new URL(asked).pathname];
    return new Response(file ?? '<!doctype html>', { status: file ? 200 : 404, headers: { 'content-type': file ? 'application/json' : 'text/html' } });
  };
  await loadPublishedConsole();
}

/** The visitor's own layout and name are as they were. */
function untouched(disk) {
  assert.deepEqual(Object.fromEntries(disk), { 'xtm.members.screens': OWN, 'xtm.console.name': 'STUDIO A' });
}

test('a console link: its layout is kept for the tab, the saved layout and name stay, also after a second visit', async () => {
  const { disk } = visitor();
  const link = await consoleLink('Pauline', THEIRS);
  for (const visit of [1, 2]) {
    await open(link);
    assert.equal(publishedConsoleName(), 'Pauline', `visit ${visit}`);
    assert.deepEqual(JSON.parse(readLayout()), THEIRS);
    assert.equal(readLayout(true), OWN);
    untouched(disk);
  }
  writeLayout(JSON.stringify([{ name: 'FITTED' }]));
  untouched(disk);
});

test('a console file: the same, and a reload of a linked tab without the file keeps the console', async () => {
  const { disk } = visitor();
  await open('https://ward-beck.ca/Pauline', { '/consoles/Pauline.json': JSON.stringify({ name: 'Pauline', screens: THEIRS }) });
  assert.equal(publishedConsoleName(), 'Pauline');
  untouched(disk);
  await open('https://ward-beck.ca/Pauline#members');
  assert.equal(publishedConsoleName(), 'Pauline');
  assert.deepEqual(JSON.parse(readLayout()), THEIRS);
  untouched(disk);
});

test('the monitor windows see the console; the ordinary page after it shows the visitor\'s own', async () => {
  const { disk } = visitor();
  await open(await consoleLink('Pauline', THEIRS));
  await open('https://ward-beck.ca/Pauline?popout&model=M5211#members');
  await open('https://ward-beck.ca/Pauline?popout&screen=0&active#members');
  assert.equal(publishedConsoleName(), 'Pauline');
  assert.deepEqual(JSON.parse(readLayout()), THEIRS);
  await open('https://ward-beck.ca/');
  assert.equal(publishedConsoleName(), '');
  assert.equal(readLayout(), OWN);
  await open('https://ward-beck.ca/?popout&screen=0&active#members');
  assert.equal(publishedConsoleName(), '');
  untouched(disk);
});

test('a link with a meter bridge opens with its bridge; a link from before opens unchanged (#454)', async () => {
  const { load } = await import('./stand-in-page.mjs');
  const { readScreens } = await load("export { readScreens } from './src/views/members/screen-layout';");
  const rows = [{ rack: 'A', slots: ['M462B', null] }, { rack: 'B', slots: [null, 'M475A'] }];
  const before = [{ name: 'MAIN', w: 1920, h: 1080, x: 0, y: 0, rows }];
  const bridged = [
    { name: 'MAIN', w: 1920, h: 1080, x: 0, y: 0, rows, bridge: { height: 15, cells: [{ column: 0, width: 4, part: 'meters', settings: { flow: 'source' } }, { column: 4, width: 2, part: 'clock' }] } },
    { name: 'RIGHT', w: 1920, h: 1080, x: 1920, y: 0, rows, bridge: { height: 20, cells: [{ column: 0, width: 4, part: 'talk' }, { column: 6, width: 1, part: 'hologram' }] } }];
  const { disk } = visitor();
  await open(await consoleLink('Pauline', before));
  assert.deepEqual(readScreens(readLayout()), before, 'a link from before the bridge');
  assert.ok(!('bridge' in readScreens(readLayout())[0]));
  await open(await consoleLink('Pauline', bridged));
  assert.deepEqual(readScreens(readLayout()), bridged, 'each monitor has its own bridge, an unknown part kept');
  // the monitor windows and the one folded window read the same layout
  await open('https://ward-beck.ca/Pauline?popout&screen=1&active#members');
  assert.deepEqual(readScreens(readLayout())[1].bridge, bridged[1].bridge);
  untouched(disk);
});

test('members-view.ts reaches the layout only through console-page.ts', () => {
  const view = readFileSync(new URL('../src/views/members/members-view.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(view, /(local|session)Storage\.(get|set)Item\(KEY/);
  assert.match(view, /loadScreens\(true\)/);
  assert.match(view, /keepScreens\(screens, true\)/);
});
