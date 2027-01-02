#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-bus-meters.mjs: the tiny VU (Volume Unit) meters under the main bar meter (src/app/bus-meters.ts): SUB 1 to 8 and then
 * the auxiliary buses 1 to 8, the left over the right for a bus of two or more channels, and no level that the Tap did not tell.
 *
 * Usage: node tools/check-bus-meters.mjs   Exit 1 on any fault.
 */
import { load, openPage } from './stand-in-page.mjs';

const window = openPage('<div id="pod22Wrap"><div id="pod22Stage"></div></div>');
globalThis.document = window.document;
globalThis.ResizeObserver = class { observe() {} };
const { busLevels, initialiseBusMeters } = await load("export * from './src/app/bus-meters';");
let faults = 0;
const check = (right, words) => { if (!right) { faults++; console.log(`FAIL ${words}`); } };
const rest = Array(8).fill(-120);
const reply = { groups: [{ group: 1, sub: 1, dbfs: [-20, -30, -40] }, { group: 2, sub: 2, dbfs: [-25] }], buses: { sub: { dbfs: rest }, aux: { dbfs: [-18, ...rest.slice(1)] } } };
const levels = busLevels(reply);
check(levels.map(({ name }) => name).join() === [...Array(8)].map((_, place) => `SUB ${place + 1}`).concat([...Array(8)].map((_, place) => `AUX ${place + 1}`)).join(), 'the order of the buses');
check(levels[0].levels.join() === '-20,-30' && levels[1].levels.join() === '-25', 'a SUB has the left and the right of its sub-group');
check(levels[8].levels.join() === '-18', 'an AUX with one level told has one meter, not the same level two times');
const wide = busLevels({ ...reply, buses: { ...reply.buses, aux: { dbfs: rest, channel_dbfs: [[-10, -12]] } } });
check(wide[8].levels.join() === '-10,-12', 'an AUX has both channels from a Tap that tells them');
const wrap = window.document.getElementById('pod22Wrap');
initialiseBusMeters(wrap);
const row = wrap.querySelector('#pod22Stage + .bus-meters');
check(row?.querySelectorAll('[data-bus]').length === 16, 'sixteen meters under the POD-22');
check([...(row?.querySelectorAll('.ir-vusq-needle') ?? [])].length === 16, 'before the Tap answers each bus has one needle at rest');
console.log(faults ? `${faults} faults` : 'bus meters: all checks pass');
process.exit(faults ? 1 : 0);
