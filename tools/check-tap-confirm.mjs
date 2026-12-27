/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/core/tap-confirm.ts: a POST that the Audio Tap holds gives the caller the route's answer after the user
 * confirms it, and says so when it did not run.
 *
 * Usage: node tools/check-tap-confirm.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchConfirmed } from '../src/core/tap-confirm.ts';

const identifier = '0123456789abcdef0123456789abcdef';
const held = { confirm: { identifier, page: 'http://127.0.0.1:8467/tap/confirm', expires_seconds: 5 }, error: 'confirm on the Audio Tap' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

/** Makes fetch() give `answers` in turn, and notes the addresses asked. */
function answering(...answers) {
  const asked = [];
  globalThis.fetch = async (address) => {
    asked.push(String(address));
    const next = answers.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return asked;
}

const post = () => fetchConfirmed('http://localhost:8467/api/profile', { method: 'POST' }, 1);

test('an answer that is not 428 is given at once', async () => {
  const asked = answering(json({ test_mode: true }));
  assert.deepEqual(await (await post()).json(), { test_mode: true });
  assert.equal(asked.length, 1);
});

test('held, then confirmed: the route’s status and body', async () => {
  const asked = answering(json(held, 428), json({ state: 'waiting' }), new TypeError('restarting'), json({ state: 'done', status: 409, body: { refused: 'profile' } }));
  const response = await post();
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { refused: 'profile' });
  assert.equal(asked[1], `http://localhost:8467/api/confirm/${identifier}`);
});

test('refused on the Tap, or forgotten: 428 with the reason', async () => {
  for (const [answer, words] of [[json({ state: 'refused' }), /refused on the Tap/], [json({ error: 'x' }, 404), /no longer knows/]]) {
    answering(json(held, 428), answer);
    const response = await post();
    assert.equal(response.status, 428);
    assert.match((await response.json()).error, words);
  }
});

test('a confirmation page that is not the Tap on this computer is not followed', async () => {
  const asked = answering(json({ confirm: { ...held.confirm, page: 'https://evil.example/tap/confirm' } }, 428));
  assert.equal((await post()).status, 428);
  assert.equal(asked.length, 1);
});
