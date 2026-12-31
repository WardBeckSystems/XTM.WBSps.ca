/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-declarations.mjs — checks what Performers/web/declarations.ts sends to the Audio Tap, with a pretend Tap.
 * No network and no Tap. Run: node tools/check-declarations.mjs (Node 24: it runs the TypeScript directly).
 */
import assert from 'node:assert/strict';
import { sendDeclarations, SENT_KEY } from '../Performers/web/declarations.ts';

const stored = new Map();
const storage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => void stored.set(key, value) };
const performer = (name, microphone, declare) => ({ name, microphone, declare, auxiliary: 0, microphoneFrequency: '', earFrequency: '' });
let performers = [performer('Invented Person', 'flow-one'), performer('Other Person', 'flow-two', 'yes')];
let requests = [];
let answer = () => new Response('{}');
const environment = {
  tap: 'http://pretend-tap', storage, performers: () => [{ name: 'CAST', performers }],
  request: async (address, options) => {
    requests.push({ address, body: options?.body && JSON.parse(options.body) });
    return address.endsWith('/api/faders') ? new Response(JSON.stringify({ channels: [{ ch: 3, flow: 'flow-one' }] })) : answer();
  },
};
const send = async () => { requests = []; return sendDeclarations(environment); };
const declared = () => requests.find((request) => request.body)?.body.declare;
const sent = () => JSON.parse(stored.get(SENT_KEY))[environment.tap];
stored.set('xtm.faders.mics', JSON.stringify({ 3: { maker: 'Invented Maker', model: 'Model 1' } }));

// off by default: no request at all
assert.equal((await send()).state, 'idle');
assert.equal(requests.length, 0);

// switched on: the name and the microphone of the channel that plays the flow
performers[0].declare = true;
assert.equal((await send()).state, 'sent');
assert.deepEqual(declared(), { 'flow-one': { name: 'Invented Person', microphone: 'Invented Maker Model 1' } });
assert.doesNotMatch(JSON.stringify(requests), /verified|signed/i);

// no answer at switch-off: it stays to be taken off, and is taken off later
performers[0].declare = false;
answer = () => { throw new Error('no answer'); };
assert.equal((await send()).state, 'unreachable');
assert.deepEqual(sent(), ['flow-one']);
answer = () => new Response('{}');
assert.equal((await send()).state, 'sent');
assert.deepEqual(declared(), { 'flow-one': {} });
assert.deepEqual(sent(), []);
assert.equal((await send()).state, 'idle');

// two declared performers on one microphone: neither is stated
performers = [performer('Invented Person', 'flow-one', true), performer('Second Person', 'flow-one', true)];
assert.deepEqual(await send(), { state: 'idle', count: 0, shared: 1 });
assert.equal(declared(), undefined);

// a Tap without declarations
performers = [performer('Invented Person', 'flow-two', true)];
answer = () => new Response('{"error":"flow_id or all required"}', { status: 400 });
assert.equal((await send()).state, 'unsupported');
assert.deepEqual(declared(), { 'flow-two': { name: 'Invented Person' } });
assert.deepEqual(sent(), []);

console.log('declarations: all checks passed');
