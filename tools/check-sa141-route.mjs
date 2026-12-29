/* Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-sa141-route.mjs: the routing of the M488 SA141 reel tape switcher (SUB MODULE - WebRouter/src/sa141-route.ts) follows the
 * McCurdy 1977 block diagram (issue 247 of the XTM (Ward-Beck XTM console)). Run: node tools/check-sa141-route.mjs
 */
import assert from 'node:assert/strict';
import { routesOf, programmeFlow } from '../SUB MODULE - WebRouter/src/sa141-route.ts';

const panel = { telco: false, cartFlow: 'cart', tapeFlow: 'tape', channelFlows: ['one', 'two'], inputSelect: 1, selector: 2,
  programmeGain: -6, power: true, line: 1, lineOutputs: [3, 4], telcoOutput: 7 };
const listed = (changes) => Object.fromEntries(routesOf({ ...panel, ...changes }));

assert.deepEqual(listed({}), { 3: { inputs: ['tape'], gain_decibels: -6 } }, 'TAPE to line 1 with PGM GAIN; nothing to TELCO');
assert.deepEqual(listed({ telco: true }), { 3: { inputs: [], gain_decibels: -6 }, 7: { inputs: ['tape'], gain_decibels: 0 } }, 'TELCO takes TAPE from the selector');
assert.deepEqual(listed({ telco: true, selector: 0, line: 2 }), { 4: { inputs: ['two'], gain_decibels: -6 }, 7: { inputs: ['tape'], gain_decibels: 0 } }, 'programme goes on beside TELCO');
assert.deepEqual(listed({ telco: true, selector: 1, line: 0 }), { 7: { inputs: ['tape'], gain_decibels: 0 } }, 'OUTPUT SEL. OFF leaves TELCO');
assert.deepEqual(listed({ power: false, telco: true }), {}, 'off, nothing is driven');
assert.equal(programmeFlow({ ...panel, telco: true }), '', 'TELCO is never a source');
assert.equal(programmeFlow({ ...panel, telco: true, selector: 1 }), 'cart');
console.log('check-sa141-route: passed');
