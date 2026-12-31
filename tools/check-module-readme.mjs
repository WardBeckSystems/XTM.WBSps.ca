#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-module-readme.mjs: the test of module-readme.mjs, module-name.mjs and module-links.mjs. No Tap, no browser.
 *
 * It copies three module repositories and the tool to a temporary folder, writes the READMEs there, and runs `--check`
 * on them. So it says that the tool works; whether the README of each repository is up to date says `module-readme.mjs --all --check`.
 *
 * Usage:   node tools/check-module-readme.mjs
 * Reads:   tools/, src/, .gitmodules, public/module-lineage.json, the three repositories (not checked out: that part is skipped)
 * Writes:  only a temporary folder, which it removes
 */
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brokenLinks } from './module-links.mjs';
import { findModule, shortName } from './module-name.mjs';
import { cut } from './module-readme/facts.mjs';
import { compose } from './module-readme/render.mjs';

const XTM = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** An insert with diagrams, a Tap plugin with an API (Application Programming Interface), and an insert with one face. */
const THREE = ['Trim', 'Sprockets', 'Graphic-EQ'];

function checkNames() {
  const paths = ['SUB MODULE - Trim.WBSps.ca', 'SUB MODULE - Place.WBSps.ca/SUB MODULE - Arena.WBSps.ca', 'Plain.WBSps.ca'];
  for (const name of ['Trim', 'trim', 'Trim.WBSps.ca', 'SUB MODULE - Trim.WBSps.ca', 'SUB MODULE - Trim.WBSps.ca/']) assert.equal(findModule(paths, name), paths[0], name);
  assert.equal(findModule(paths, 'Arena'), paths[1]);
  assert.equal(findModule(paths, 'Plain'), paths[2]);
  assert.equal(findModule(paths, 'Tri'), undefined, 'a part of a name is not a name');
  assert.equal(shortName(paths[1]), 'Arena.WBSps.ca');
}

function checkOtherParts() {
  const diagrams = '<!-- made:blocks -->\n## Block diagrams\n\ntext\n<!-- /made:blocks -->';
  const parts = { top: 'new top' };
  const now = compose(`# Name\n\n${diagrams}\n\n<!-- made:top -->\nold top\n<!-- /made:top -->\n\nBy hand.\n`, parts, 'Name');
  assert.ok(now.startsWith(`# Name\n\n${diagrams}\n\n<!-- made:top -->\nnew top\n`), 'the part of another tool stays under the title');
  assert.ok(now.includes('By hand.') && !now.includes('old top'));
  assert.equal(compose(now, parts, 'Name'), now, 'a second run changes nothing');
}

function checkCut() {
  const answer = Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`key${index}`, index]));
  assert.deepEqual(Object.keys(cut(answer)).slice(-2), ['key13', '…']);
  assert.equal(cut(answer)['…'], '6 more keys');
  const kept = cut(answer, 0, ['key19']);
  assert.equal(kept.key19, 19);
  assert.equal(kept['…'], '5 more keys');
}

function checkLinks(folder) {
  const page = join(folder, 'links.html');
  writeFileSync(page, '<a href="${address}">1</a> <a href="docs/${name}.html">2</a> <a href="missing.html">3</a> <a href="links.html">4</a>');
  assert.deepEqual(brokenLinks(folder, [page]), ['links.html → missing.html']);
}

/** Writes and checks the READMEs of the three repositories in a copy. */
function checkTool(folder) {
  const paths = THREE.map((name) => `SUB MODULE - ${name}.WBSps.ca`);
  const missing = paths.filter((path) => !existsSync(join(XTM, path, 'module.json')));
  if (missing.length) { console.log(`module readme: not checked out, so the tool did not run: ${missing.join(', ')}`); return; }
  mkdirSync(join(folder, 'public'));
  const wanted = (source) => !/[\\/](?:\.git|node_modules|target)$/.test(source);
  for (const path of ['.gitmodules', 'tools', 'src', 'public/module-lineage.json', ...paths]) cpSync(join(XTM, path), join(folder, path), { recursive: true, filter: wanted });
  const run = (...options) => spawnSync(process.execPath, [join(folder, 'tools/module-readme.mjs'), ...THREE, ...options], { encoding: 'utf8' });
  const readme = (index) => join(folder, paths[index], 'README.md');
  const wrote = run();
  assert.equal(wrote.status, 0, wrote.stdout + wrote.stderr);
  const checked = run('--check');
  assert.equal(checked.status, 0, checked.stdout + checked.stderr);
  const trim = readFileSync(readme(0), 'utf8'), sprockets = readFileSync(readme(1), 'utf8');
  assert.ok(trim.includes('<!-- made:blocks -->'), 'the block diagrams stay');
  assert.ok(trim.includes('\nnode tools/module-test.mjs Trim.WBSps.ca\n'), 'the test command has no space in the name');
  assert.ok(/^ {2}"av": \{/m.test(sprockets) && sprockets.includes('\n{"av":false}\n'), 'the API part shows `av`');
  // Sprockets is a plugin of the Tap that also builds alone; Trim is a crate with no host
  assert.ok(sprockets.includes('It builds there, and alone in a clone of this repository.') && !sprockets.includes('not alone'), 'a plugin that builds alone says so');
  assert.ok(sprockets.includes('\ncargo test --manifest-path rust/Cargo.toml\n') && sprockets.includes('\ncargo test -p wbs-sprockets\n'), 'both test commands');
  assert.ok(sprockets.includes('**As a Tap plugin**: `wbs-sprockets`') && !sprockets.includes('depends on no host'), 'a plugin is not called a crate with no host');
  assert.ok(!trim.includes('member of the workspace') && trim.includes('depends on no host'), 'a crate with no host');
  const manifest = join(folder, paths[1], 'rust/Cargo.toml'), manifestText = readFileSync(manifest, 'utf8');
  writeFileSync(manifest, manifestText.replace(/^edition = .*$/m, 'edition.workspace = true'));
  assert.equal(run().status, 0);
  const bound = readFileSync(readme(1), 'utf8');
  assert.ok(bound.includes('It builds there, not alone.') && !bound.includes('and alone in a clone'), 'a crate that needs the workspace says so');
  writeFileSync(manifest, manifestText);
  assert.equal(run().status, 0);
  writeFileSync(readme(0), trim.replace('<!-- made:test -->\n', '<!-- made:test -->\nold\n'));
  const stale = run('--check');
  assert.equal(stale.status, 1, 'an old README fails');
  assert.ok(stale.stdout.includes('node tools/module-readme.mjs Trim.WBSps.ca)') && stale.stdout.includes('1 out of date'), stale.stdout);
}

checkNames();
checkOtherParts();
checkCut();
const temporary = mkdtempSync(join(tmpdir(), 'check-module-readme-'));
try {
  mkdirSync(join(temporary, 'links'));
  checkLinks(join(temporary, 'links'));
  mkdirSync(join(temporary, 'site'));
  checkTool(join(temporary, 'site'));
} finally { rmSync(temporary, { recursive: true, force: true }); }
console.log('module readme: the names, the parts of other tools, the API examples, the links and --check are right');
