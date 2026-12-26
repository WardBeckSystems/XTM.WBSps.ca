#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The test of the API (Application Programming Interface) reference's exports: the CSV (comma-separated values) is
 * quoted and a spreadsheet runs no cell of it as a formula, the JSON (JavaScript Object Notation) holds the same
 * entries, a filter exports only what it shows, and each Tap address carries its method and parameters.
 *
 * Why: the user asked for the exports (user, 2026-12-26: "In the reference there should be exports for CSV and JSON").
 *
 * Reads:   src/views/reference-entries.ts, public/reference.json
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22.18+ (it runs the TypeScript file as it is)
 *
 * Usage:
 *     npm run test:reference-export
 *
 * Exit: 0 all good, 1 a case failed.
 * Related: tools/check-documentation.mjs (the same in the browser)
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIELDS, csvCell, filtered, sectionsOf, toCsv, toJson } from '../src/views/reference-entries.ts';

/** Gives the lines of cells of a CSV file, read as RFC (Request For Comments) 4180 says. */
export function readCsv(text) {
  const lines = [[]];
  let cell = '', quoted = false;
  for (let place = text.charCodeAt(0) === 0xfeff ? 1 : 0; place < text.length; place++) {
    const character = text[place];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (text[place + 1] === '"') { cell += '"'; place++; }
      else quoted = false;
    } else if (character === '"') quoted = true;
    else if (character === ',') { lines.at(-1).push(cell); cell = ''; }
    else if (character === '\r' && text[place + 1] === '\n') { lines.at(-1).push(cell); cell = ''; lines.push([]); place++; }
    else cell += character;
  }
  assert.equal(quoted, false, 'every quotation mark is closed');
  return lines.filter((line) => line.length);
}

for (const risky of ['=1+1', '+1', '-10', '@SUM(A1)', '\tx', '\rx', ' =1', '＝1']) assert.equal(csvCell(risky)[1], "'", `an apostrophe before ${JSON.stringify(risky)}`);
for (const plain of ['mix', 'a = b', '/api/faders', '']) assert.equal(csvCell(plain), `"${plain}"`);
assert.equal(csvCell('say "go", then\nstop'), '"say ""go"", then\nstop"');
const awkward = { group: 'G', kind: 'button', name: '=HYPERLINK("x","y")', method: '', path: '', parameters: 'a,b', description: 'one\r\ntwo "three"' };
assert.deepEqual(readCsv(toCsv([awkward])), [[...FIELDS], FIELDS.map((field) => (field === 'name' ? `'${awkward.name}` : awkward[field]))]);
assert.equal(JSON.parse(toJson([awkward], '')).entries[0].name, awkward.name, 'JSON keeps the text as it is');

const reference = JSON.parse(readFileSync(new URL('../public/reference.json', import.meta.url), 'utf8'));
const sections = sectionsOf(reference);
const entries = sections.flatMap((section) => section.rows.map((row) => row.entry));
assert.ok(sections.every((section) => section.rows.every((row) => !section.head.length || row.cells.length === section.head.length || section.title.startsWith('Rules'))), 'each row fills its table');
const lines = readCsv(toCsv(entries));
assert.equal(lines.length, entries.length + 1);
assert.ok(lines.every((line) => line.length === FIELDS.length), 'seven cells in every line');
assert.ok(lines.slice(1).every((line) => line.every((cell) => !/^\s*[=+\-@]|^[\t\r]/.test(cell))), 'no cell starts a formula');
const answer = JSON.parse(toJson(entries, ''));
assert.equal(answer.count, entries.length);
assert.deepEqual(Object.keys(answer.entries[0]), [...FIELDS]);

const calls = entries.filter((entry) => entry.kind === 'Tap address');
assert.ok(calls.every((entry) => entry.path.startsWith('/api') && entry.group === 'Tap addresses' && entry.description));
assert.ok(calls.some((entry) => entry.method === 'POST' && entry.parameters), 'the calls of the source are in it');
assert.ok(calls.some((entry) => entry.method === 'GET'));

const some = filtered(sections, '/api/shepard').flatMap((section) => section.rows);
assert.ok(some.length && some.length < entries.length);
assert.ok(some.every((row) => row.cells.join(' ').toLowerCase().includes('/api/shepard')));
assert.equal(filtered(sections, '  ').length, sections.length);
console.log(`✔ reference export: ${entries.length} entries, ${calls.length} calls of the Tap (${calls.filter((entry) => entry.method).length} with their method)`);
