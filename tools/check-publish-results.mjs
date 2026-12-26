#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-publish-results.mjs: tools/publish-results.mjs of the XTM (Ward-Beck XTM console) on throwaway repositories in a temporary folder. No network, no
 * browser, no build: a few git commands. It proves what a deploy relies on.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publish } from './publish-results.mjs';

const scratch = mkdtempSync(join(tmpdir(), 'xtm-publish-'));
Object.assign(process.env, { GIT_AUTHOR_NAME: 'check', GIT_AUTHOR_EMAIL: 'check@invalid', GIT_COMMITTER_NAME: 'check', GIT_COMMITTER_EMAIL: 'check@invalid', XTM_PROOFS_DIR: join(scratch, 'store') });
const git = (directory, ...argumentList) => execFileSync('git', ['-C', directory, '-c', 'protocol.file.allow=always', ...argumentList], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const repository = (name) => {
  const bare = join(scratch, `${name}.git`), work = join(scratch, `${name}-work`);
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare]);
  execFileSync('git', ['clone', '-q', bare, work], { stdio: 'ignore' });
  writeFileSync(join(work, 'README.md'), `${name}\n`);
  git(work, 'checkout', '-q', '-B', 'main'); git(work, 'add', '.'); git(work, 'commit', '-qm', 'start'); git(work, 'push', '-q', 'origin', 'main');
  return { bare, work };
};

try {
  const xtm = repository('xtm'), atTip = repository('at-tip'), behind = repository('behind'), refusing = repository('refusing');
  for (const [name, module] of [['AtTip', atTip], ['Behind', behind], ['Refusing', refusing]]) git(xtm.work, 'submodule', 'add', '-q', module.bare, name);
  git(xtm.work, 'commit', '-qm', 'modules'); git(xtm.work, 'push', '-q', 'origin', 'main');
  // one branch moves on after the XTM recorded it; one remote refuses every push
  writeFileSync(join(behind.work, 'later.txt'), 'later\n'); git(behind.work, 'add', '.'); git(behind.work, 'commit', '-qm', 'later'); git(behind.work, 'push', '-q', 'origin', 'main');
  writeFileSync(join(refusing.bare, 'hooks', 'pre-receive'), '#!/bin/sh\necho denied >&2\nexit 1\n'); chmodSync(join(refusing.bare, 'hooks', 'pre-receive'), 0o755);
  let status = 'pass', date = '2026-01-01T00:00:00Z';
  const records = (owner) => (owner ? [['face', { unit: 'face', status, why: 'w', date, fingerprint: 'f'.repeat(64), shellCommit: 'a'.repeat(40), tools: {}, dependencies: ['index.html'] }]] : []);
  const lines = [], run = () => publish({ root: xtm.work, records, say: (line) => lines.push(line) });
  const pointer = (name) => git(xtm.work, 'rev-parse', `HEAD:${name}`);
  const before = { Behind: pointer('Behind'), Refusing: pointer('Refusing') };

  const first = run();
  assert.deepEqual(first.moved, ['AtTip'], lines.join('\n'));
  assert.equal(first.refused, 1, lines.join('\n'));
  assert.equal(pointer('AtTip'), git(atTip.bare, 'rev-parse', 'main'));
  assert.deepEqual(git(atTip.bare, 'diff', '--name-only', 'main~1', 'main').split('\n'), ['test/results/RESULTS.md', 'test/results/proof.json']);
  assert.equal(pointer('Behind'), before.Behind, 'a module that was not at its tip keeps its pointer');
  assert.ok(git(behind.bare, 'show', 'main:test/results/proof.json') && git(behind.bare, 'show', 'main:later.txt'));
  assert.equal(pointer('Refusing'), before.Refusing);
  assert.equal(git(xtm.bare, 'rev-parse', 'main'), git(xtm.work, 'rev-parse', 'HEAD'), 'the XTM commit is pushed');
  assert.equal(git(join(xtm.work, 'AtTip'), 'status', '--porcelain'), '');

  // the same results again, with a later date: nothing is written
  date = '2026-02-02T00:00:00Z';
  const heads = () => [atTip.bare, behind.bare, xtm.bare].map((bare) => git(bare, 'rev-parse', 'main'));
  const stored = heads();
  run();
  assert.deepEqual(heads(), stored, 'unchanged results are not rewritten');

  // a failure of the same files is stored as a failure
  status = 'fail';
  run();
  assert.equal(JSON.parse(git(atTip.bare, 'show', 'main:test/results/proof.json')).units.face.status, 'fail');
  assert.match(readFileSync(join(xtm.work, 'AtTip', 'test', 'results', 'RESULTS.md'), 'utf8'), /FAIL/);
  // add/add: the branch already holds newer results of a unit, and the checkout has its own, not committed, files
  const newer = join(scratch, 'newer');
  execFileSync('git', ['clone', '-q', behind.bare, newer], { stdio: 'ignore' });
  const proofFile = join(newer, 'test', 'results', 'proof.json'), proof = JSON.parse(readFileSync(proofFile, 'utf8'));
  Object.assign(proof.units.face, { date: '2027-01-01T00:00:00Z', status: 'pass', fingerprint: 'e'.repeat(64) });
  writeFileSync(proofFile, JSON.stringify(proof)); git(newer, 'commit', '-qam', 'newer results'); git(newer, 'push', '-q', 'origin', 'main');
  mkdirSync(join(xtm.work, 'Behind', 'test', 'results'), { recursive: true });
  writeFileSync(join(xtm.work, 'Behind', 'test', 'results', 'proof.json'), '{"format":1,"units":{}}\n');
  const kept = git(behind.bare, 'rev-parse', 'main');
  run();
  assert.equal(git(behind.bare, 'rev-parse', 'main'), kept, 'newer results on the branch are not replaced');

  // the checkout has a results commit of its own that the branch never took: still published, no failure
  const local = join(xtm.work, 'Behind');
  rmSync(join(local, 'test'), { recursive: true, force: true });
  mkdirSync(join(local, 'test', 'results'), { recursive: true });
  writeFileSync(join(local, 'test', 'results', 'proof.json'), 'conflicting\n'); git(local, 'add', '.'); git(local, 'commit', '-qm', 'own results');
  date = '2028-01-01T00:00:00Z';
  lines.length = 0;
  run();
  assert.equal(JSON.parse(git(behind.bare, 'show', 'main:test/results/proof.json')).units.face.status, 'fail', lines.join('\n'));

  // someone else moved the same pointer on the XTM's origin: theirs stands, and no rebase is left half done
  const other = join(scratch, 'other-xtm');
  execFileSync('git', ['clone', '-q', xtm.bare, other], { stdio: 'ignore' });
  git(other, 'update-index', '--cacheinfo', `160000,${git(behind.bare, 'rev-parse', 'main')},AtTip`); git(other, 'commit', '-qm', 'theirs'); git(other, 'push', '-q', 'origin', 'main');
  status = 'pass'; date = '2029-01-01T00:00:00Z';
  const ours = git(xtm.work, 'rev-parse', 'HEAD');
  assert.deepEqual(run().moved, [], lines.join('\n'));
  assert.equal(git(xtm.work, 'rev-parse', 'HEAD'), ours);
  assert.doesNotMatch(git(xtm.work, 'status'), /rebase in progress|Unmerged/);
  console.log('publish results: all checks pass');
} finally { rmSync(scratch, { recursive: true, force: true }); }
