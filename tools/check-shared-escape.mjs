#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-shared-escape.mjs: there is one escape for text put into markup, src/core/escape-markup.ts
 * (WardBeckSystems/WBSps.ca-Site-building-tools#48, #51).
 *
 * Fails when a file of this repository or of a module repository writes its own, and tests what the shared one gives.
 * A page that is served as it is (no build, so it can import nothing) may keep its own, but that one escapes all five
 * characters too.
 *
 * Usage:
 *     node tools/check-shared-escape.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, lstatSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeMarkup } from '../src/core/escape-markup.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHARED = 'src/core/escape-markup.ts';
/** Pages served without a build. */
const STAND_ALONE = ['SUB MODULE - Placements.WBSps.ca/editor/editor.js', 'SUB MODULE - Rosetta.WBSps.ca/rosetta.html', 'SUB MODULE - SMPTE-ST2138.WBSps.ca/web/st2138.html'];
/** Not the shell's code: built output, third-party files, a repository the XTM (Ward-Beck XTM console) only reads, and the build tools. */
const SKIPPED = /(^|\/)(dist|vendor|node_modules|tools)\/|^SUB MODULE - Microphones\.Like\.audio\//;
/** A hand-written escape: a character table or a replacement that makes a character reference. */
const OWN_ESCAPE = /['"]<['"]\s*:\s*['"]&lt;|\.replace(?:All)?\([^\n]*['"`]&(?:amp|lt|quot|#39|#\$\{)/;

assert.equal(escapeMarkup(`<a href="x" title='y'>&`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;');
assert.equal(escapeMarkup('&lt;'), '&amp;lt;');
assert.equal(escapeMarkup(null) + escapeMarkup(undefined), '');
assert.equal(escapeMarkup(0) + escapeMarkup(false), '0false');

const files = execFileSync('git', ['-C', ROOT, 'ls-files', '--recurse-submodules', '-z', '*.ts', '*.tsx', '*.js', '*.mjs', '*.html'], { encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\0').filter((file) => file && file !== SHARED && !SKIPPED.test(file) && existsSync(join(ROOT, file)) && lstatSync(join(ROOT, file)).isFile());
const faults = [];
for (const file of files) {
  const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
  lines.forEach((line, lineIndex) => {
    if (!OWN_ESCAPE.test(line)) return;
    if (!STAND_ALONE.includes(file)) faults.push(`${file}:${lineIndex + 1}: its own escape; import escapeMarkup from ${SHARED}`);
    else if (!line.includes('&#39;')) faults.push(`${file}:${lineIndex + 1}: does not escape the single quote`);
  });
}
if (faults.length) { console.error(faults.join('\n')); process.exit(1); }
console.log(`shared escape: ${files.length} files, one escape`);
