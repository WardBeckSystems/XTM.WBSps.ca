#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-tap-refusals.mjs: a request that the Audio Tap does not run says why, on the control that sent it.
 *
 *   SITE UPDATE  the prompt stays with the reason, its keys work again, and Close puts it away
 *   COMPANIONS   the screen shows the reason of the Tap, else the number of its answer
 *
 * Why: the Tap holds some requests of a hosted page until a person confirms them (src/core/tap-confirm.ts, answer 428).
 * A prompt that goes away, or a bare number, reads as if the request ran. A stand-in answers here, never a Tap.
 *
 * Usage: node tools/check-tap-refusals.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json, load, openPage, until } from './stand-in-page.mjs';

const TAP = 'http://localhost:8467';
openPage('', `${TAP}/`);
const page = await load(`
  export { initialiseSiteUpdate } from './src/app/site-update';
  export { companions } from './MXL-Video/COMPANIONS/web/companions';
`);

/** What was sent: `POST /path body`. */
const sent = [];
/** Answers each GET from `reads` (a path to a body), and each POST with `reply()`. */
function answer(reads, reply) {
  sent.length = 0;
  globalThis.fetch = async (address, request = {}) => {
    const { pathname } = new URL(String(address), TAP);
    if ((request.method ?? 'GET') === 'GET') return pathname in reads ? json(reads[pathname]) : json({}, 404);
    sent.push(`${request.method} ${pathname} ${request.body ?? ''}`.trim());
    return reply();
  };
}
const NOT_CONFIRMED = () => json({ error: 'refused on the <b>Tap</b>' }, 428);
const NO_WORDS = () => new Response('', { status: 500 });
const NO_TAP = () => { throw new TypeError('Failed to fetch'); };
const prompt = () => document.querySelector('.pg-fix-backdrop');
const key = (selector) => prompt().querySelector(selector);

test('SITE UPDATE: a refusal keeps the prompt, with the reason', async () => {
  const offer = { available: true, current: '1.0', latest: '1.1', notes_url: null, state: 'idle', error: null };
  answer({ '/api/site/update': offer }, NOT_CONFIRMED);
  page.initialiseSiteUpdate();
  assert.ok(await until(prompt), 'no prompt');
  assert.equal(key('[data-su="close"]'), null, 'a prompt with no refusal has no Close');

  for (const [reply, reason] of [[NOT_CONFIRMED, 'refused on the <b>Tap</b>'], [NO_WORDS, 'the Tap answered 500'], [NO_TAP, 'no Audio Tap answers']]) {
    for (const [what, words] of [['now', 'The site was not updated'], ['later', 'Later was not saved'], ['never', 'Never ask was not saved']]) {
      answer({ '/api/site/update': offer }, reply);
      key(`[data-su="${what}"]`).click();
      assert.ok(await until(() => prompt()?.textContent.includes(`${words}: ${reason}.`)), `${what}: "${prompt()?.textContent.replace(/\s+/g, ' ')}"`);
      assert.deepEqual(sent, [`POST /api/site/update {"do":"${what}"}`]);
      assert.equal(prompt().querySelector('b'), null, 'the reason is text, not markup');
      assert.ok([...prompt().querySelectorAll('button')].every((button) => !button.disabled), 'the keys work again');
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.ok(prompt(), 'no later read takes the reason away');
  key('[data-su="close"]').click();
  assert.equal(prompt(), null);
});

test('SITE UPDATE: a choice that ran closes the prompt', async () => {
  const offer = { available: true, current: '1.0', latest: '1.1', notes_url: null, state: 'idle', error: null };
  answer({ '/api/site/update': offer }, () => json({ ...offer, available: false }));
  page.initialiseSiteUpdate();
  assert.ok(await until(prompt));
  key('[data-su="later"]').click();
  assert.ok(await until(() => !prompt()));
});

test('COMPANIONS: the reason of the Tap is on the screen', async () => {
  for (const [reply, words, tap] of [[() => json({ error: 'not confirmed in time' }, 428), 'REFUSED: not confirmed in time', true], [NO_WORDS, 'REFUSED: 500', true], [() => json({ error: 7 }, 400), 'REFUSED: 400', true], [() => json({}, 404), 'REFUSED: 404', 'old']]) {
    answer({}, reply);
    await page.companions.ask('import');
    assert.equal(page.companions.refusal, words);
    assert.equal(page.companions.tap, tap);
  }
});
