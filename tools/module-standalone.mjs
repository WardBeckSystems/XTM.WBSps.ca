#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-standalone.mjs: tests one module repository's clone inside this checkout of the shell, and writes its report.
 *
 * A module's test/run.mjs fetches the shell at the commit in module-interface.json and calls this. The clone takes the
 * place of the module in the shell; its test/results/ comes back to the clone. Extra options go to module-test.mjs.
 *
 * Usage: node tools/module-standalone.mjs --module <folder of the clone> [--bless]
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [flag, folder, ...rest] = process.argv.slice(2);
if (flag !== '--module' || !folder) { console.error('usage: node tools/module-standalone.mjs --module <folder> [--bless]'); process.exit(2); }
const clone = resolve(folder);
const { path } = JSON.parse(readFileSync(join(clone, 'module-interface.json'), 'utf8'));
if (!existsSync(join(clone, '.git')) || !statSync(join(clone, '.git')).isDirectory()) {
  console.error(`${clone} is not a clone of its own (inside the XTM, run: node tools/module-test.mjs ${path} --golden --write-results)`);
  process.exit(2);
}
const place = join(ROOT, path);
rmSync(place, { recursive: true, force: true });
cpSync(clone, place, { recursive: true, filter: (source) => !/[\\/](node_modules|target)$/.test(source) });
const node = (argumentList) => spawnSync(process.execPath, argumentList, { cwd: ROOT, stdio: 'inherit' }).status ?? 1;
// its own scratch folder: another run on this computer may be using the default one
const scratch = mkdtempSync(join(tmpdir(), 'xtm-module-alone-'));
const declared = node(['tools/module-interface.mjs', '--check', path]);
const tested = node(['tools/module-test.mjs', path, '--golden', '--no-api', '--write-results', '--scratch', scratch, ...rest]);
// the log and the screenshot stay when something failed
if (!tested) rmSync(scratch, { recursive: true, force: true }); else console.log(`logs and screenshot: ${scratch}`);
for (const part of ['test/results', ...(rest.includes('--bless') ? ['test/golden'] : [])]) if (existsSync(join(place, part))) cpSync(join(place, part), join(clone, part), { recursive: true });
console.log(`report: ${join(clone, 'test', 'results', 'RESULTS.md')}`);
process.exit(declared || tested);
