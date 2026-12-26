#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-file-length.mjs: no new long source file, and the long ones do not grow without end
 * (WardBeckSystems/WBSps.ca-Site-building-tools#51).
 *
 * A source file may have LIMIT lines. A file that was longer when the check was made has its own ceiling in
 * docs/file-length-baseline.json (its length then, rounded up to the next STEP lines). Split a file rather than raise
 * its ceiling.
 *
 * Usage:
 *     node tools/check-file-length.mjs            # exit 1: a file is over its limit
 *     node tools/check-file-length.mjs --write    # write the ceilings again (after files have been split)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, lstatSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT = 800;
const STEP = 200;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = join(ROOT, 'docs', 'file-length-baseline.json');
/** Built output, third-party files, a repository the XTM (Ward-Beck XTM console) only reads, and generated types. */
const SKIPPED = /(^|\/)(dist|vendor|node_modules|target)\/|^Microphones\.Like\.audio\/|\.min\.js$|\.d\.ts$|api-types\.ts$/;

const files = execFileSync('git', ['-C', ROOT, 'ls-files', '--recurse-submodules', '-z', '*.ts', '*.tsx', '*.js', '*.mjs', '*.rs', '*.py'], { encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\0').filter((file) => file && !SKIPPED.test(file) && existsSync(join(ROOT, file)) && lstatSync(join(ROOT, file)).isFile()).sort();
const lengths = files.map((file) => [file, readFileSync(join(ROOT, file), 'utf8').split('\n').length - 1]);

if (process.argv.includes('--write')) {
  const ceilings = Object.fromEntries(lengths.filter(([, length]) => length > LIMIT).map(([file, length]) => [file, Math.ceil(length / STEP) * STEP]));
  writeFileSync(BASELINE, `${JSON.stringify(ceilings, null, 2)}\n`);
  console.log(`${Object.keys(ceilings).length} long files written`);
} else {
  const ceilings = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const faults = lengths.filter(([file, length]) => length > (ceilings[file] ?? LIMIT)).map(([file, length]) => `${file}: ${length} lines, limit ${ceilings[file] ?? LIMIT}`);
  if (faults.length) { console.error(`${faults.join('\n')}\nSplit the file (docs/file-length-baseline.json holds the ceilings of the old long files).`); process.exit(1); }
  console.log(`file length: ${files.length} files within their limits`);
}
