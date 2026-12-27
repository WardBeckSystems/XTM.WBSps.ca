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

/** Gives just enough of a document for the notice: what it shows, its two keys, and where the focus is. */
function fakeDocument() {
  const element = () => {
    const listeners = {};
    const node = {
      listeners, textContent: '',
      addEventListener: (name, listener) => { listeners[name] = listener; },
      focus: () => { page.activeElement = node; },
    };
    return node;
  };
  const sender = element();
  const shown = [];
  const page = {
    activeElement: sender,
    createElement: () => {
      const parts = { a: element(), button: element(), p: element() };
      const box = Object.assign(element(), { parts, querySelector: (selector) => parts[selector], remove: () => { shown.splice(shown.indexOf(box), 1); } });
      return box;
    },
    body: { appendChild: (box) => { shown.push(box); } },
  };
  return { page, sender, shown };
}

/** Sends the held request with a document, and lets `look` see the notice at the first read of the outcome. */
async function withNotice(look, ...answers) {
  const { page, sender, shown } = fakeDocument();
  globalThis.document = page;
  answering(json(held, 428), ...answers);
  const fetchAnswer = globalThis.fetch;
  let reads = -1;
  globalThis.fetch = async (address) => {
    if (++reads === 1) look(shown[0], page);
    return fetchAnswer(address);
  };
  try {
    const response = await post();
    assert.equal(shown.length, 0, 'the notice goes away');
    assert.equal(page.activeElement, sender, 'the focus goes back');
    return response;
  } finally {
    delete globalThis.document;
  }
}

const key = (name) => ({ key: name, preventDefault: () => undefined, stopPropagation: () => undefined });

test('the notice takes the focus, holds it, and links the Tap page', async () => {
  await withNotice((box, page) => {
    assert.equal(box.parts.a.href, held.confirm.page);
    assert.equal(page.activeElement, box.parts.a);
    box.listeners.keydown(key('Tab'));
    assert.equal(page.activeElement, box.parts.button);
    box.listeners.keydown(key('Tab'));
    assert.equal(page.activeElement, box.parts.a);
  }, json({ state: 'done', body: {} }));
});

test('Stop waiting and Escape end the wait', async () => {
  for (const stop of [(box) => box.parts.button.listeners.click(), (box) => box.listeners.keydown(key('Escape'))]) {
    const response = await withNotice(stop, json({ state: 'waiting' }));
    assert.match((await response.json()).error, /still waits/);
  }
});

/** A held request that expires after 40 milliseconds, then `answer` at each read until `until` reads. */
function shortLife(answer, until = Infinity) {
  let reads = -1;
  globalThis.fetch = async () => {
    if (++reads === 0) return json({ confirm: { ...held.confirm, expires_seconds: 0.04 } }, 428);
    return reads < until ? answer() : json({ state: 'done', body: { late: true } });
  };
}

test('a request that only waits expires, also when the reads fail', async () => {
  for (const answer of [() => json({ state: 'waiting' }), () => json({ state: 'done' }, 500)]) {
    shortLife(answer);
    assert.match((await (await post()).json()).error, /not confirmed in time/);
  }
});

test('a request that runs is waited for after its expiry time', async () => {
  shortLife(() => json({ state: 'running' }), 100);
  assert.deepEqual(await (await post()).json(), { late: true });
});

test('a running request whose Tap goes silent is not called "not confirmed"', async () => {
  let reads = 0;
  shortLife(() => {
    if (++reads > 1) throw new TypeError('gone');
    return json({ state: 'running' });
  });
  assert.match((await (await post()).json()).error, /confirmed on the Tap, but no result/);
});

test('a wrong identifier or a wrong path on this computer is not followed', async () => {
  for (const wrong of [{ identifier: '../abandon' }, { page: 'http://127.0.0.1:8467/tap/confirm/x' }, { page: 'http://127.0.0.1:8467/tap' }]) {
    const asked = answering(json({ confirm: { ...held.confirm, ...wrong } }, 428));
    assert.equal((await post()).status, 428);
    assert.equal(asked.length, 1);
  }
});
