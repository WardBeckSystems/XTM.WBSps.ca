#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-module-interface.mjs: the check commands of a module are read rightly (tools/check-command.mjs), and
 * tools/module-interface.mjs takes from them only what the module uses from outside itself.
 *
 * It runs the tool on a small stand-in of the console in a temporary folder.
 *
 * Usage: node tools/check-module-interface.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCheckCommand } from './check-command.mjs';

const OWN = 'SUB MODULE - One.WBSps.ca';

test('the script and its arguments', () => {
  const script = `${OWN}/test/a.test.mjs`;
  for (const [command, argumentList] of [
    [`node ${script}`, [script]], [`node "${script}"`, [script]], [`node '${script}'`, [script]],
    [`node --test ${script}`, ['--test', script]], [`node --test "${script}" --deep 'two words'`, ['--test', script, '--deep', 'two words']],
    [`node ${script} --deep 2`, [script, '--deep', '2']],
  ]) assert.deepEqual(readCheckCommand(command), { program: 'node', script, argumentList }, command);
  assert.equal(readCheckCommand(`node --test "${OWN}/test/*.test.mjs"`).script, `${OWN}/test/*.test.mjs`);
  assert.equal(readCheckCommand('node Folder.js.parts/run.mjs').script, 'Folder.js.parts/run.mjs');
  assert.deepEqual(readCheckCommand('node'), { program: 'node', script: '', argumentList: [] });
});

/** Runs `module-interface.mjs --check` on a module with these check commands and this declaration. */
function checked(checks, declared) {
  const folder = mkdtempSync(join(tmpdir(), 'xtm-module-interface-'));
  try {
    mkdirSync(join(folder, 'tools'));
    for (const name of ['module-interface.mjs', 'check-command.mjs']) cpSync(join(dirname(fileURLToPath(import.meta.url)), name), join(folder, 'tools', name));
    writeFileSync(join(folder, '.gitmodules'), [OWN, 'SUB MODULE - Two.WBSps.ca'].map((path) => `[submodule "${path}"]\n\tpath = "${path}"\n`).join(''));
    for (const path of [OWN, 'SUB MODULE - Two.WBSps.ca']) { mkdirSync(join(folder, path, 'test'), { recursive: true }); execFileSync('git', ['init', '-q', join(folder, path)]); }
    writeFileSync(join(folder, OWN, 'test/module-test.json'), JSON.stringify({ checks }));
    writeFileSync(join(folder, OWN, 'module-interface.json'), JSON.stringify({ takes: declared }));
    return spawnSync(process.execPath, [join(folder, 'tools/module-interface.mjs'), '--check', OWN], { encoding: 'utf8' }).stdout.trim().split('\n');
  } finally { rmSync(folder, { recursive: true, force: true }); }
}
const NONE = ['1 module interfaces, 0 fault(s)'];
const EMPTY = { shell: [], otherModules: [] };

test('a check of the module itself takes nothing', () => {
  assert.deepEqual(checked([`node ${OWN}/test/a.mjs`, `node "${OWN}/test/b.mjs"`, `node --test '${OWN}/test/c.mjs'`], EMPTY), NONE);
});

test('the declarations of before stay valid', () => {
  assert.deepEqual(checked([`node ${OWN}/test/a.mjs`, `node --test ${OWN}/test/b.mjs`], { ...EMPTY, shell: ['--test', 'SUB'] }), NONE);
});

test('a check of the shell or of another module must be declared', () => {
  const commands = ['node tools/check-places.mjs', 'node "SUB MODULE - Two.WBSps.ca/test/two words.mjs"'];
  assert.deepEqual(checked(commands, EMPTY), [`${OWN}: takes and does not declare (shell): tools/check-places.mjs`, `${OWN}: takes and does not declare (otherModules): SUB MODULE - Two.WBSps.ca/test/two words.mjs`, '1 module interfaces, 2 fault(s)']);
  assert.deepEqual(checked(commands, { shell: ['tools/check-places.mjs'], otherModules: ['SUB MODULE - Two.WBSps.ca/test/two words.mjs'] }), NONE);
});
