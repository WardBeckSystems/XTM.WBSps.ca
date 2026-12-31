#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-newer-tap.mjs: the words NEEDS A NEWER AUDIO TAP on a view whose endpoint the Tap does not have
 * (src/app/newer-tap.ts).
 *
 *   words     only the answer 404 writes them; an answer takes them away; no Tap and a fault write nothing
 *   order     the page watches after the switcher made the stages of the video buckets
 *   left out  a Tap that leaves modules out by choice gets words that do not say it is too old
 *
 * Why: the console is deployed ahead of the Tap, and a view with no words looks empty. A stand-in answers, never a Tap.
 *
 * Usage: node tools/check-newer-tap.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage('<section id="changeoverStage"></section><section id="telephoneStage"></section>');
const { watchNewerTap } = await load("export * from './src/app/newer-tap';");

/** What a stand-in Tap answers: a path to an answer, or an Error for no Tap. */
let answers = {};
const asked = [];
globalThis.fetch = async (address) => {
  const { pathname } = new URL(String(address));
  asked.push(pathname);
  const reply = answers[pathname] ?? answers.any;
  if (reply instanceof Error) throw reply;
  return json(...(reply ?? [{}, 404]));
};
/** Watches the view again, as when it comes on screen, and waits for its answer. Gives the words. */
async function wordsOf(selector, given) {
  answers = given;
  asked.length = 0;
  const element = document.querySelector(selector);
  const fresh = element.cloneNode(true);
  element.replaceWith(fresh); // the watch of the element before ends with it
  watchNewerTap(selector);
  assert.ok(await until(() => asked.length), 'the endpoint was not asked');
  await new Promise((resolve) => setTimeout(resolve, 30));
  return fresh.dataset.newerTap;
}

test('only the answer 404 writes the words', async () => {
  assert.equal(await wordsOf('#changeoverStage', { '/api/version': [{ modules: null }] }), 'THE A/V CHANGEOVER: NEEDS A NEWER AUDIO TAP. The Tap that runs has no /api/changeover.');
  assert.deepEqual(asked, ['/api/changeover', '/api/version']);
  // the words of before go away with the first answer
  assert.equal(await wordsOf('#changeoverStage', { '/api/changeover': [{}] }), undefined);
  assert.deepEqual(asked, ['/api/changeover']);
  assert.equal(await wordsOf('#changeoverStage', { any: new TypeError('Failed to fetch') }), undefined);
  assert.equal(await wordsOf('#changeoverStage', { '/api/changeover': [{}, 503] }), undefined);
});

test('a Tap of before /api/version is an old Tap', async () => {
  assert.match(await wordsOf('#telephoneStage', {}), /^TELEPHONE: NEEDS A NEWER AUDIO TAP\./);
});

test('a Tap that leaves modules out is not called too old', async () => {
  const words = await wordsOf('#telephoneStage', { '/api/version': [{ tap_version: '99.0', modules: { hidden_views: ['telephone'] } }] });
  assert.equal(words, 'TELEPHONE: NOT IN THIS AUDIO TAP. The Tap that runs has no /api/telephone: its choice of modules leaves it out, or it needs a newer Tap.');
});

test('the page watches after its stages exist', () => {
  // the switcher makes the stages of the video buckets; a watch before it finds none of them, and says nothing
  const source = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8');
  const [stages, watch] = ['initialiseLowerUnitSwitcher', 'initialiseNewerTapNotices'].map((name) => source.search(new RegExp(`^\\s*${name}\\(\\);`, 'm')));
  assert.ok(stages > 0 && watch > stages, `the stages at ${stages}, the watch at ${watch}`);
});

test.after(() => window.close());
