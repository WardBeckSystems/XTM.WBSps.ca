#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-tap-refusals.mjs: a request that the Audio Tap does not run says why, on the control that sent it.
 *
 *   SITE UPDATE  the prompt stays with the reason, its keys work again, and Close puts it away
 *   COMPANIONS   the screen shows the reason of the Tap, else the number of its answer
 *   TEST MODE    the key keeps its state, and its tooltip has the reason; else its tooltip names the timecode and clock
 *                senders, which TEST MODE does not hold, and (off) the announcements of Discovery, which it does hold
 *   RESTART TAP  the prompt says that the Tap did not restart, and why
 *   TAP MODULES  the line says NOT CHANGED with the reason, and APPLY works again
 *   PROFILE      the screen says REFUSED with the reason, and the profile stays
 *   IMPORT       the import of a whole setup gets the reason
 *
 * Why: the Tap holds some requests of a hosted page until a person confirms them (src/core/tap-confirm.ts, answer 428).
 * A prompt that goes away, or a bare number, reads as if the request ran. A stand-in answers here, never a Tap.
 *
 * Usage: node tools/check-tap-refusals.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { json, load, openPage, until } from './stand-in-page.mjs';

const TAP = 'http://localhost:8467';
openPage('', `${TAP}/`);
const page = await load(`
  export { initialiseSiteUpdate } from './src/app/site-update';
  export { companions } from './SUB MODULE - MXL-Video.WBSps.ca/COMPANIONS/web/companions';
  export { initialiseTestModeKey } from './src/app/test-mode-key';
  export { initialiseRestartPrompt } from './src/app/version-prompt';
  export { tapChoiceFace } from './src/app/tap-choice-face';
  export { restoreTap } from './src/config/config-whole';
  export { ProfileFace } from './SUB MODULE - WebRouter/src/profile-face';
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

test('every caller that a Tap can hold is tested here', () => {
  const callers = execFileSync('grep', ['-rl', '--include=*.ts', '--exclude-dir=node_modules', '--exclude-dir=dist', 'await fetchConfirmed(', 'src', 'SUB MODULE - MXL-Video.WBSps.ca', 'SUB MODULE - Telephone.WBSps.ca', 'SUB MODULE - Lab-Bench.WBSps.ca', 'SUB MODULE - WebRouter/src'], { encoding: 'utf8' }).trim().split('\n').sort();
  assert.deepEqual(callers, ['SUB MODULE - MXL-Video.WBSps.ca/COMPANIONS/web/companions.ts', 'SUB MODULE - WebRouter/src/profile-face.ts', 'src/app/site-update.ts', 'src/app/tap-choice-face.ts', 'src/app/test-mode-key.ts', 'src/app/version-prompt.ts', 'src/config/config-whole.ts']);
});

test('TEST MODE: a refusal keeps the state and says why', async () => {
  document.body.innerHTML = '<div class="drawer-row"><button id="btnOpenMxlTab"></button></div>';
  for (const [on, other] of [[true, 'off'], [false, 'on']]) {
    document.querySelector('.test-mode-key')?.closest('.drawer-row').remove();
    answer({ '/api/profile': { test_mode: on } }, NOT_CONFIRMED);
    page.initialiseTestModeKey();
    const button = document.querySelector('.test-mode-key');
    assert.ok(await until(() => !button.disabled), 'the key does not read the Tap');
    const lit = () => button.getAttribute('aria-pressed') === 'true';
    assert.equal(lit(), on);
    // TEST MODE holds test signals only: an operator who holds them must not think that the timecode stops
    assert.match(button.title, on ? /^TEST MODE on: .*Timecode and clock senders send with TEST MODE on or off\./ : /^TEST MODE off: .*Discovery announces none of its wrapped streams\. Timecode and clock senders keep sending\./);
    button.click();
    assert.ok(await until(() => button.title === 'TEST MODE not switched: refused on the <b>Tap</b>'), button.title);
    assert.equal(lit(), on, `the key went ${other}`);
    assert.deepEqual(sent, [`POST /api/profile {"test_mode":${!on}}`]);
    answer({}, NO_WORDS);
    button.click();
    assert.ok(await until(() => button.title === 'TEST MODE not switched: HTTP 500'), button.title);
    answer({}, () => json({ test_mode: !on }));
    button.click();
    assert.ok(await until(() => lit() === !on), 'the key does not follow the Tap');
  }
});

test('RESTART TAP: a refusal says that nothing restarted', async () => {
  document.body.innerHTML = '';
  sessionStorage.setItem('xtm.restartTap', '1');
  answer({ '/api/version': {} }, NOT_CONFIRMED);
  await page.initialiseRestartPrompt();
  prompt().querySelector('[data-vp="0"]').click();
  assert.ok(await until(() => prompt()?.textContent.includes('THE TAP DID NOT RESTART')), prompt()?.textContent);
  assert.ok(prompt().textContent.includes('refused on the <b>Tap</b>'));
  assert.deepEqual(sent, ['POST /api/processes/upgrade']);
});

test('TAP MODULES: a refusal says NOT CHANGED, and APPLY works again', async () => {
  document.body.innerHTML = '<div></div>';
  const catalogue = [{ process: 'timer', bucket: 'CLOCK', views: [], needs: [] }, { process: 'gate', bucket: 'CLOCK', views: [], needs: [] }];
  answer({ '/api/modules': { catalogue, costs: {}, asked: ['timer'], fixed_by_environment: false } }, NOT_CONFIRMED);
  page.tapChoiceFace(document.querySelector('div'));
  const line = () => document.querySelector('.tc-says').textContent, apply = document.querySelector('.tc-apply');
  assert.ok(await until(() => document.querySelector('[data-tc-toggle="gate"]')), line());
  document.querySelector('[data-tc-toggle="gate"]').click();
  for (const [reply, words] of [[NOT_CONFIRMED, 'NOT CHANGED: refused on the <b>Tap</b>'], [NO_WORDS, 'NOT CHANGED: HTTP 500'], [NO_TAP, 'NOT CHANGED: no Audio Tap answers']]) {
    answer({}, reply);
    apply.click();
    assert.ok(await until(() => line() === words), line());
    assert.equal(sent.length, 1);
    assert.equal(apply.disabled, false);
  }
});

test('PROFILE: a refusal is on the screen, and the profile stays', async () => {
  document.body.innerHTML = '<div></div>';
  answer({ '/api/profile': { profile: 'local', gates: {}, test_mode: false } }, NOT_CONFIRMED);
  const face = new page.ProfileFace(document.querySelector('div'));
  const key = (profile) => document.querySelector(`[data-profile-key="${profile}"]`);
  assert.ok(await until(() => !key('full').disabled), 'the keys do not read the Tap');
  key('full').click();
  const says = () => document.querySelector('[data-profile-screen]').outerHTML;
  assert.ok(await until(() => says().includes('REFUSED: refused on the')), says().slice(0, 400));
  assert.deepEqual(sent, ['POST /api/profile {"profile":"full"}']);
  assert.equal(key('local').getAttribute('aria-pressed'), 'true');
  assert.equal(key('full').getAttribute('aria-pressed'), 'false');
  face.dispose();
});

test('IMPORT: the import of a whole setup gets the reason', async () => {
  for (const [reply, words] of [[NOT_CONFIRMED, 'refused on the <b>Tap</b>'], [NO_WORDS, '500'], [() => json({}), ''], [NO_TAP, /^the TAP is not running/]]) {
    answer({}, reply);
    const reason = await page.restoreTap({ files: { 'tap.json': '{}' } });
    if (words instanceof RegExp) assert.match(reason, words); else assert.equal(reason, words);
    assert.equal(sent.length, 1);
  }
});
