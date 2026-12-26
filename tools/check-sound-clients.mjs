#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-sound-clients.mjs: checks the words of the card that M8467 opens (src/app/sound-clients.ts).
 *
 * Why: the card must say only what the Tap says. No Tap, an older Tap and a full answer each have their own words,
 * and a name from the sound server must not become HTML (HyperText Markup Language).
 *
 * Usage: node tools/check-sound-clients.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';

globalThis.location ??= { port: '', hostname: 'localhost', origin: 'http://localhost', search: '', hash: '' };
const out = await build({ input: 'src/app/sound-clients.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { soundClientsContent } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let faults = 0;
/** Prints a fault and counts it. */
const check = (passed, what) => { if (!passed) { console.log(`FAIL ${what}`); faults++; } };

check(soundClientsContent('none').body.includes('No Audio Tap answers'), 'no Tap says so');
check(soundClientsContent('old').body.includes('newer Audio Tap'), 'a Tap with no /api/sound says so');
const older = soundClientsContent({ ok: true, connected: true, clients: 36, max_clients: 256, near_limit: false });
check(older.title === '36 of 256 sound server clients in use', `an older Tap gives the count (${older.title})`);
check(older.body.includes('count only') && !older.body.includes('This Tap:') && !older.body.includes('connected to the Tap now'), 'an older Tap gives no groups and no pages');
const group = (owner, count, more = {}) => ({ owner, program: 'pactl', task: 'watches', device: '', part: '', test: false, count, ...more });
const full = soundClientsContent({
  ok: true, connected: true, clients: 36, max_clients: 256, near_limit: false,
  client_list: { total: 36, limit_source: 'user', default_limit: 64, near_at: 218, cleanup: 'kill 11 12',
    groups: [group('this_tap', 18, { program: 'parec', task: 'records', device: '<b>', part: 'wb-engine' }), group('left_over', 14), group('other_program', 4, { program: 'chrome', task: '' })] },
  pages: [{ origin: 'https://ward-beck.ca', headless: false, open_s: 7500, streams: { meters: 1 } }],
});
for (const words of ['36 = 18 this Tap + 14 left over + 4 other programs.', 'This Tap: 18', 'Left over: 14', 'kill 11 12', 'records from &lt;b&gt;', 'set in your own copy', 'from 218 clients', 'it is not lit now', '1 page connected to the Tap now', 'for 2 h 5 min', 'live streams: 1 meters']) {
  check(full.body.includes(words), `the full answer says "${words}"`);
}
check(!full.body.includes('<b><b>'), 'a device name does not become HTML');
console.log(faults ? `${faults} fault(s)` : 'sound clients: OK');
process.exit(faults ? 1 : 0);
