#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-equaliser-pair.mjs: the A and B settings of an equaliser on the page (src/modules/insert-pair.ts,
 * src/audio/engine/racks.ts; XTM (Ward-Beck XTM console) issue 445). A stand-in answers as the Tap does
 * (Audio Tap apps/racks/src/pair.rs); no Tap runs.
 *
 *   key       the face of an equaliser has the key when the Tap tells of the pair; it shows the letter in use
 *   place     the key is at the right end of the IN row, on the panel, for each of the equaliser faces given
 *   press     a press sends the other letter, one POST; the face shows the Tap's answer
 *   board     A, B and COPY on the circuit board; COPY takes two presses and names the other letter
 *   older     a Tap from before the pairs, and a model that has none: no key, no POST
 *   redraw    a change of the pair that another window made draws the faces again
 *
 * Why: the key must never show what the Tap does not have, and COPY must not lose a setting with one press.
 *
 * Usage: node tools/check-equaliser-pair.mjs   Exit 1 on any fault.
 */
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage('<div id="rack"></div><div id="board"></div>');
globalThis.document = window.document;
// (the module DSP (Digital Signal Processing) of the page is not in this test: its load fails, and says so at length)
for (const level of ['error', 'warn']) {
  const loud = console[level];
  console[level] = (...words) => { if (!String(words[0]).startsWith('[inserts]')) loud(...words); };
}
const code = await load(`export { racks, otherLetter } from './src/audio/engine/racks'; export * from './src/modules/insert-pair';
  export { panelHtml } from './src/modules/insert-panel';
  export { M462B } from './SUB MODULE - Filters.WBSps.ca/web/M462B'; export { M462A } from './SUB MODULE - Filters.WBSps.ca/web/M462A';
  export { M462 } from './SUB MODULE - Filters.WBSps.ca/web/M462'; export { M402B } from './SUB MODULE - Filters.WBSps.ca/web/M402B';
  export { M462N, M462D, M462S, M462T } from './SUB MODULE - Filters.WBSps.ca/web/McCurdy'; export { m462p } from './SUB MODULE - Parametric-EQ.WBSps.ca/web/M462P';
  export { GRAPHIC_EQUALISER_FACES } from './SUB MODULE - Graphic-EQ.WBSps.ca/web/index';`);

let bad = 0;
/** Prints a result and counts a fault. */
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };

/** The stand-in Tap: two equalisers and a compressor, and what was posted to it. */
const posted = [];
let withPairs = true;
const tap = {
  M462B: { settings: { A: { lf_gain_db: 3, eq_in: true }, B: null }, in_use: 'A' },
  'M462B.2': { settings: { A: { lf_gain_db: 0, eq_in: true }, B: { lf_gain_db: -2, eq_in: true } }, in_use: 'B' },
};
/** Gives one module as GET /api/racks tells it. */
const told = (id) => {
  const module = tap[id];
  const entry = { id, module: id.split('.')[0], on: true, source: 'flow-1', source_label: 'PROGRAM', channels: 2, rate: 48000, settings: { ...(module?.settings[module.in_use] ?? { threshold_db: -20 }) }, meters: {}, out_flow: null, out_label: null, in_dbfs: [], out_dbfs: [], error: '' };
  if (module && withPairs) entry.pair = { in_use: module.in_use, made: !!module.settings.B, same: JSON.stringify(module.settings.A) === JSON.stringify(module.settings.B) };
  return entry;
};
globalThis.fetch = window.fetch = async (address, options = {}) => {
  const path = new URL(String(address)).pathname;
  if (path === '/api/racks/flows') return json({ flows: [] });
  if (path !== '/api/racks') return json({}, 404);
  if (options.method === 'POST') {
    const body = JSON.parse(options.body);
    posted.push(body);
    const module = tap[body.id];
    if ((body.use || body.copy_to) && (!module || !withPairs)) return json({ error: `${body.id} has no A and B settings` }, 400);
    if (body.use && body.use !== module.in_use) {
      if (!module.settings.B) module.settings.B = { ...module.settings.A };
      module.in_use = body.use;
    }
    if (body.copy_to) {
      if (body.copy_to === module.in_use) return json({ error: 'in use' }, 400);
      module.settings[body.copy_to] = { ...module.settings[module.in_use] };
    }
    return json(told(body.id));
  }
  return json({ modules: [], racks: { M462B: told('M462B'), 'M462B.2': told('M462B.2'), M466: told('M466') }, max_channels: 64 });
};

const { racks } = code;
/** Reads the Tap as the poll of a shown rack does. */
const poll = async () => { await until(() => !racks.busy); await racks.poll(true); };
/** Draws the panel of a face with its key, as insert-rack.ts does. */
const draw = (face, id = face.id) => {
  const shown = { ...face, id };
  window.document.getElementById('rack').innerHTML = code.panelHtml(shown, shown.panel, racks.settingsOf(id), undefined, code.pairKeyHtml(shown, id));
  return window.document.querySelector('#rack button[data-pair-mod]');
};
const board = (id) => { window.document.getElementById('board').innerHTML = code.pairBoardHtml(id); return window.document.getElementById('board'); };
const press = (element) => element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

await poll();
let key = draw(code.M462B);
check(!!key && key.textContent === 'A' && key.dataset.pairUse === 'B', 'key: the M462B shows A, and a press asks for B');
check(/setting A in use/.test(key?.getAttribute('aria-label') ?? ''), 'key: its words say the letter in use');
check(!key?.hasAttribute('data-ir-mod') && !key?.hasAttribute('data-ir-key'), 'key: the rack does not read it as a setting of the DSP');
check(draw(code.M462B, 'M462B.2')?.textContent === 'B', 'key: the second M462B shows B');

// the place: on the panel of each of the ten equalisers, and on nothing else of it (text and lamps by their middle)
const KEY_HALF = 2.7;
const halfOf = (item) => (item.kind === 'html' ? (item.width ?? 0) / 2 : item.kind === 'push' || item.kind === 'knob' ? (item.diameter ?? 0) / 2 : item.kind === 'led' ? (item.size ?? 4.6) / 2 : 1.5);
const faces = [code.M402B, code.GRAPHIC_EQUALISER_FACES[0], code.M462, code.M462A, code.M462B, code.M462D, code.M462N, code.m462p('M462P'), code.M462S, code.M462T];
check(faces.map((face) => face.id).join(' ') === 'M402B M402G M462 M462A M462B M462D M462N M462P M462S M462T', 'place: the ten equalisers of the Tap (apps/racks/src/pair.rs MODELS)');
for (const face of faces) {
  const at = code.pairKeyAt(face), panel = face.panel;
  const under = panel.items.filter((item) => 'at' in item && Math.abs(item.at[0] - at[0]) < KEY_HALF + halfOf(item) && Math.abs(item.at[1] - at[1]) < KEY_HALF + (item.kind === 'html' ? 2.5 : halfOf(item)));
  check(at[0] - KEY_HALF > 0 && at[0] + KEY_HALF < panel.width && at[1] - KEY_HALF > panel.bottom && at[1] + KEY_HALF < panel.top, `place: on the panel of the ${face.id} (${at.join(', ')} of ${panel.width} wide)`);
  check(under.length === 0, `place: nothing of the ${face.id} is under the key${under.length ? `: ${under.map((item) => `${item.kind} ${item.key ?? item.text ?? ''}`).join(', ')}` : ''}`);
}
check(JSON.stringify(code.pairKeyAt({ ...code.M462B, pairAt: [4, 30] })) === '[4,30]', 'place: a face can name its own');

key = draw(code.M462B);
let drawn = 0;
const stop = racks.onChange(() => { drawn++; });
press(key);
check(posted.length === 1 && JSON.stringify(posted[0]) === '{"id":"M462B","use":"B"}', `press: one POST with the other letter (${JSON.stringify(posted)})`);
check(racks.pairOf('M462B').in_use === 'B' && drawn >= 1, 'press: the letter shows at once');
await until(() => racks.pairOf('M462B')?.made === true && racks.pairOf('M462B')?.same === true);
check(racks.pairOf('M462B').same === true && racks.settingsOf('M462B').lf_gain_db === 3, 'press: the first B is a copy of A, from the Tap');
check(draw(code.M462B)?.textContent === 'B', 'press: the face shows B');

// the board
posted.length = 0;
let keys = board('M462B.2');
check([...keys.querySelectorAll('[data-pair-use]')].map((button) => `${button.textContent}${button.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' ') === 'A B*', 'board: A and B, the letter in use lit');
check(keys.querySelector('[data-pair-copy]')?.textContent === 'COPY B → A' && /A AND B DIFFER/.test(keys.textContent), 'board: COPY names the other letter');
press(keys.querySelector('[data-pair-copy]'));
check(posted.length === 0, 'board: the first press of COPY sends nothing');
keys = board('M462B.2');
check(/PRESS AGAIN: A IS LOST/.test(keys.querySelector('[data-pair-copy]')?.textContent ?? ''), 'board: it asks for the second press');
press(keys.querySelector('[data-pair-copy]'));
check(JSON.stringify(posted) === '[{"id":"M462B.2","copy_to":"A"}]', `board: the second press copies (${JSON.stringify(posted)})`);
await until(() => tap['M462B.2'].settings.A.lf_gain_db === -2);
check(tap['M462B.2'].settings.A.lf_gain_db === -2, 'board: A is now what B was');
posted.length = 0;
press(board('M462B.2').querySelector('[data-pair-copy]'));
press(board('M462B.2').querySelector('[data-pair-use="A"]'));
check(JSON.stringify(posted) === '[{"id":"M462B.2","use":"A"}]', 'board: a press of a letter ends the wait of COPY, and uses the letter');
press(board('M462B.2').querySelector('[data-pair-copy]'));
check(posted.length === 1 && /PRESS AGAIN/.test(board('M462B.2').textContent), 'board: COPY waits again after that');
check(racks.copyPair('M462B.2', racks.pairOf('M462B.2').in_use) !== null, 'board: the letter in use is refused on the page too');

// a change from another window
await poll();
drawn = 0;
tap.M462B.in_use = 'A';
await poll();
check(drawn >= 1 && draw(code.M462B)?.textContent === 'A', 'redraw: a letter that another window changed shows here');
stop();

// another model, and a Tap from before the pairs
posted.length = 0;
check(draw(code.M462B, 'M466') === null && board('M466').innerHTML === '', 'older: a model with no pair has no key');
check(racks.usePair('M466', 'B') !== null && posted.length === 0, 'older: and sends nothing');
withPairs = false;
await poll();
check(draw(code.M462B) === null && board('M462B').innerHTML === '', 'older: a Tap from before the pairs gives no key');
check(racks.usePair('M462B', 'B') !== null && racks.copyPair('M462B', 'B') !== null && posted.length === 0, 'older: and the page sends nothing to it');

console.log(bad ? `check-equaliser-pair: ${bad} FAULT(S)` : 'check-equaliser-pair: PASS');
process.exit(bad ? 1 : 0);
