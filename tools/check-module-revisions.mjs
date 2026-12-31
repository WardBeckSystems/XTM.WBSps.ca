#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-module-revisions.mjs: checks the module revisions (tools/module-revisions.mjs, src/modules/module-revision.ts,
 * XTM (Ward-Beck XTM console) #396).
 *
 *   files     a file named after one model belongs to that card and to the ones that import it; any other file to all
 *   checkout  a throwaway XTM with two modules: a changed file of one is a fault until it has a new revision; the other
 *             keeps its revision; a document, a test and a version number change nothing; shared code has its own revision
 *   ledger    one new revision for each deploy, history kept, a module without a card is retired
 *   notes     a card without a file of its own, two cards with one key and a repository that is not checked out stop nothing
 *   strength  only a stored pass gives a point; a skipped part gives none; a failure and a new revision take it away
 *   page      the key, the hours, the points and the text of the board
 *
 * It does not judge the ledger of this checkout: between two deploys a changed module has no new revision yet. The deploy
 * does that (deploylib/revisions.py), and `node tools/module-revisions.mjs --check`.
 *
 * Usage: node tools/check-module-revisions.mjs      Exit 1 on any fault.
 * Writes: a temporary folder, removed at the end
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { build } from 'rolldown';
import { assignRevisions, emptyLedger, ledgerText, readNow, inGolden, recordProofs, revisionFaults, revisionKey, shareFiles, withoutVersion } from './module-revisions.mjs';

const scratch = mkdtempSync(join(tmpdir(), 'check-module-revisions-'));
const write = (path, text) => { mkdirSync(dirname(join(scratch, path)), { recursive: true }); writeFileSync(join(scratch, path), text); };
const TRIM = 'SUB MODULE - Trim.WBSps.ca', PAIR = 'SUB MODULE - Pair.WBSps.ca';
const card = (model, repository, view, path = 'web') => ({ model, name: `${model} Module`, view, core: { repo: `WardBeckSystems/${repository}.WBSps.ca`, path, crate: null } });

function makeCheckout() {
  write('.gitmodules', [TRIM, PAIR].map((path) => `[submodule "${path.slice(13)}"]\n\tpath = ${path}\n\turl = https://github.com/WardBeckSystems/${path.slice(13)}.git\n`).join(''));
  write('module.json', JSON.stringify({ modules: [card('M5210', 'XTM', 'settings', 'src/settings.ts')] }));
  write('src/settings.ts', 'settings');
  write('src/kit.ts', 'shared');
  write(`${TRIM}/module.json`, JSON.stringify({ modules: [card('M425', 'Trim', 'trim')] }));
  write(`${TRIM}/web/M425.ts`, 'trim');
  write(`${TRIM}/rust/Cargo.toml`, '[package]\nname = "trim"\nversion = "1.0.0"\n');
  write(`${PAIR}/module.json`, JSON.stringify({ modules: [card('M1', 'Pair', 'pair'), card('M1A', 'Pair', 'pair')] }));
  write(`${PAIR}/web/M1.ts`, 'one');
  write(`${PAIR}/web/M1A.ts`, 'its variant');
  write(`${PAIR}/web/kit.ts`, 'for both');
  for (const path of ['.', TRIM, PAIR]) execFileSync('git', ['init', '-q', join(scratch, path)]);
}

const facts = (site) => ({ site, commit: site ? 'abc' : null, moduleCommit: () => 'def', time: () => '2026-12-31T00:00:00Z' });
const key = (model, repository, view) => revisionKey({ ...card(model, repository, view), repo: `WardBeckSystems/${repository}.WBSps.ca` });
const M425 = key('M425', 'Trim', 'trim'), M1 = key('M1', 'Pair', 'pair'), M1A = key('M1A', 'Pair', 'pair'), M5210 = key('M5210', 'XTM', 'settings');

function checkFiles() {
  write('share/M1.ts', '');
  write('share/M2.ts', "import { face } from './M1';");
  const files = ['M1.ts', 'M2.ts', 'kit.ts'];
  write('share/kit.ts', '');
  const shares = shareFiles([{ model: 'M1' }, { model: 'M2' }, { model: 'M3' }], files, join(scratch, 'share'));
  assert.deepEqual(shares, [['M1.ts', 'kit.ts'], files, files]);
  rmSync(join(scratch, 'share'), { recursive: true });
  const lock = (own, other) => Buffer.from(`\n[[package]]\nname = "own"\nversion = "${own}"\n\n[[package]]\nname = "other"\nversion = "${other}"\nsource = "registry"\n`);
  assert.equal(withoutVersion('rust/Cargo.lock', lock('1', '1')), withoutVersion('rust/Cargo.lock', lock('2', '1')));
  assert.notEqual(withoutVersion('rust/Cargo.lock', lock('1', '1')), withoutVersion('rust/Cargo.lock', lock('1', '2')));
}

function checkLedger() {
  const ledger = emptyLedger(), revision = (name) => ledger.modules[name].revisions[0].revision;
  assert.deepEqual(readNow(scratch).notes, []);
  assert.equal(revisionFaults(ledger, readNow(scratch)).length, 5); // four modules and the shared code
  assignRevisions(ledger, readNow(scratch), facts('1'));
  assert.deepEqual(revisionFaults(ledger, readNow(scratch)), []);
  assert.ok(ledger.modules[M425].revisions[0].baseline);

  // what is not the module
  write(`${TRIM}/README.md`, 'a document');
  write(`${TRIM}/test/golden/trim.json`, '{"view": "trim", "modules": [{"model": "M425"}]}');
  write(`${TRIM}/rust/Cargo.toml`, '[package]\nname = "trim"\nversion = "1.0.1"\n');
  assert.deepEqual(revisionFaults(ledger, readNow(scratch)), []);

  // one changed file is a fault of that module only
  appendFileSync(join(scratch, TRIM, 'web/M425.ts'), ' changed');
  assert.deepEqual(revisionFaults(ledger, readNow(scratch)), [`${M425}: changed after revision 1, and has no new revision`]);
  assert.deepEqual(assignRevisions(ledger, readNow(scratch), facts('2')), [M425]);
  assert.deepEqual([revision(M425), revision(M1), ledger.modules[M425].revisions.map((entry) => entry.site)], [2, 1, ['2', '1']]);

  // a variant, then the file of both
  appendFileSync(join(scratch, PAIR, 'web/M1A.ts'), ' changed');
  assert.deepEqual(assignRevisions(ledger, readNow(scratch), facts('3')), [M1A]);
  appendFileSync(join(scratch, PAIR, 'web/kit.ts'), ' changed');
  assert.deepEqual(assignRevisions(ledger, readNow(scratch), facts('4')), [M1, M1A]);

  // shared code: its own revision, no module's
  appendFileSync(join(scratch, 'src/kit.ts'), ' changed');
  assert.match(revisionFaults(ledger, readNow(scratch)).join(), /^shared code: changed/);
  assert.deepEqual(assignRevisions(ledger, readNow(scratch), facts('5')), ['shared code']);
  assert.equal(ledger.shared.revisions.length, 2);

  // two changes before one deploy are one revision
  for (const change of [' first', ' second']) { appendFileSync(join(scratch, 'src/settings.ts'), change); assignRevisions(ledger, readNow(scratch), facts(null)); }
  assignRevisions(ledger, readNow(scratch), facts('6'));
  assert.deepEqual(ledger.modules[M5210].revisions.map((entry) => [entry.revision, entry.site, entry.build]), [[2, '6', 6], [1, '1', 1]]);

  // a module without a card keeps its history
  write(`${PAIR}/module.json`, JSON.stringify({ modules: [card('M1', 'Pair', 'pair')] }));
  assert.ok(revisionFaults(ledger, readNow(scratch)).some((fault) => fault.startsWith(`${M1A}: it has no card`)));
  assignRevisions(ledger, readNow(scratch), facts('7'));
  assert.deepEqual([ledger.modules[M1A].retired, ledger.modules[M1A].revisions.length], ['7', 3]);
  assert.deepEqual(revisionFaults(ledger, readNow(scratch)), []);
  assert.deepEqual(JSON.parse(ledgerText(ledger)), ledger);
  checkNothingElseStops(ledger);
  return ledger;
}

/**
 * What another change can bring, and the tool cannot read as the rule says: none of it is a fault, so none stops a deploy.
 * Each case is put back, and the ledger is a copy.
 */
function checkNothingElseStops(ledger) {
  const copy = () => structuredClone(ledger), shell = JSON.stringify({ modules: [card('M5210', 'XTM', 'settings', 'src/settings.ts')] });
  // a new view of the XTM that SHELL_FACES does not name, with a core that is not in this checkout
  write('module.json', JSON.stringify({ modules: [card('M5210', 'XTM', 'settings', 'src/settings.ts'), card('M9', 'Elsewhere', 'newview')] }));
  let now = readNow(scratch), trial = copy();
  assert.match(now.notes.join(), /M9 Module \| newview \| : no file of its own/);
  assignRevisions(trial, now, facts('8'));
  assert.deepEqual(revisionFaults(trial, now), []);
  // two cards with one key share one revision, and a change of either gives a new one
  write('module.json', shell);
  const pair = (text) => write(`${PAIR}/module.json`, JSON.stringify({ modules: [card('M1', 'Pair', 'pair'), { ...card('M1', 'Pair', 'pair'), does: text }] }));
  pair('first');
  now = readNow(scratch);
  trial = copy();
  assert.match(now.notes.join(), /two cards have this key/);
  assignRevisions(trial, now, facts('8'));
  pair('second');
  assert.deepEqual(revisionFaults(trial, readNow(scratch)), [`${M1}: changed after revision ${trial.modules[M1].revisions[0].revision}, and has no new revision`]);
  write(`${PAIR}/module.json`, JSON.stringify({ modules: [card('M1', 'Pair', 'pair')] }));
  // a repository that is not checked out: its modules keep their revisions, and are not retired
  renameSync(join(scratch, TRIM), `${scratch}-trim`);
  mkdirSync(join(scratch, TRIM)); // an empty folder, as git leaves it
  now = readNow(scratch);
  trial = copy();
  assert.deepEqual([[...now.absent], now.modules.has(M425)], [['Trim'], false]);
  assert.deepEqual(revisionFaults(trial, now), []);
  assignRevisions(trial, now, facts('8'));
  assert.deepEqual([trial.modules[M425].retired, trial.modules[M425].revisions], [undefined, ledger.modules[M425].revisions]);
  rmSync(join(scratch, TRIM), { recursive: true });
  renameSync(`${scratch}-trim`, join(scratch, TRIM));
  assert.deepEqual([readNow(scratch).notes, revisionFaults(ledger, readNow(scratch))], [[], []]);
}

function checkStrength(ledger) {
  const now = readNow(scratch), proven = () => ledger.modules[M425].revisions[0].proven;
  const results = (status) => (owner, part) => (owner === TRIM ? { status: status[part] ?? 'skipped', date: '2026-12-31' } : null);
  recordProofs(ledger, now, '7', results({}));
  assert.deepEqual(proven(), { build: '7' });
  recordProofs(ledger, now, '8', results({ rust: 'pass', golden: 'pass' }));
  assert.deepEqual(proven(), { build: '7', unit: '2026-12-31', golden: '2026-12-31' });
  recordProofs(ledger, now, '9', results({ rust: 'pass', checks: 'fail' }));
  assert.deepEqual(proven(), { build: '7', golden: '2026-12-31' });
  assert.deepEqual(ledger.modules[M1].revisions[0].proven, { build: '7' });
  // a pass of the repository is no proof of a face that no snapshot shows
  recordProofs(ledger, now, '9', (owner, part) => (owner === PAIR && part === 'golden' ? { status: 'pass', date: '2026-12-31' } : null));
  assert.deepEqual(ledger.modules[M1].revisions[0].proven, { build: '7' });
  const snapshots = [{ view: 'trim', modules: [{ model: 'DA 3' }] }];
  assert.deepEqual([['DA', 'trim'], ['DA', 'other'], ['M1', 'trim'], [null, 'trim']].map(([model, view]) => inGolden({ model, view }, snapshots)), [true, false, false, false]);
}

async function checkPage(ledger) {
  const out = await build({ input: 'src/modules/module-revision.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
  const page = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);
  const named = { ...card('M425', 'Trim', 'trim'), repo: 'WardBeckSystems/Trim.WBSps.ca' }, revision = page.revisionOf(ledger, named);
  assert.equal(page.revisionKey(named), M425);
  assert.equal(page.revisionKey({ ...named, model: null, foot: ['ONE', 'TWO'] }), revisionKey({ ...named, model: null, foot: ['ONE', 'TWO'] }));
  assert.equal(revision.revision, 2);
  assert.equal(page.hoursSince('2026-12-31T00:00:00Z', Date.parse('2027-01-01T01:59:59Z')), 25);
  assert.equal(page.hoursSince('2026-12-31T00:00:00Z', Date.parse('2026-12-30T00:00:00Z')), 0);
  const names = () => page.strengthOf(ledger, revision).filter((point) => point.given).map((point) => point.name);
  assert.deepEqual([page.survived(ledger, revision), names()], [5, ['BUILD', 'FACE', 'TIME']]); // carried by 2, now 7
  ledger.builds = 6;
  assert.deepEqual(names(), ['BUILD', 'FACE']);
  assert.match(page.revisionLine(ledger, named), /^REV 2 · \d+ h · 2\/5$/);
  const html = page.revisionHtml(ledger, named);
  for (const text of ['>2<', ' h<', '>2/5<', '>4 BUILDS<', 'not proven for this revision']) assert.ok(html.includes(text), text);
  assert.deepEqual([page.revisionHtml(null, named), page.revisionHtml(ledger, { ...named, name: 'none' }), page.revisionLine(null, named)], ['', '', '']);
}

try {
  checkFiles();
  makeCheckout();
  const ledger = checkLedger();
  checkStrength(ledger);
  await checkPage(ledger);
  console.log('module revisions: files, ledger, strength and page are right');
} finally { rmSync(scratch, { recursive: true, force: true }); }
