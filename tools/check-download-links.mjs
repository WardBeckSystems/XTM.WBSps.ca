/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The download links of the pages and documents name files that the releases have.
 *
 * Why: the Audio Tap for Windows became the `dos` package and its uninstall script went, and the live console linked
 * both old names, which answered 404 (WardBeckSystems/WBSps.ca-Site-building-tools#132). A nightly package is not
 * tested, so no page may send a visitor to one.
 *
 * Reads:  html/, src/, docs/, README.md and the pages of the root folder. With --online also the network (HEAD only).
 * Exit:   1 with a list of the wrong links.
 * Usage:
 *     node tools/check-download-links.mjs             the names (part of test:units)
 *     node tools/check-download-links.mjs --online    also asks for each literal link, before a deploy
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The packages of a Tap release (release.yml of Ward-Beck-Audio-Tap). Change it when a package gets a new name. */
const TAP_PACKAGES = ['linux.tar.gz', 'linux-site.tar.gz', 'macos.zip', 'macos-site.zip', 'dos.zip', 'dos-site.zip'];
const TAP_PACKAGE = /ward-beck-audio-tap-([a-z0-9_-]+\.(?:tar\.gz|zip))/g;
/** A link to a file that a visitor takes: a release file, a raw file or an archive of a repository. */
const DOWNLOAD = /https:\/\/(?:github\.com\/[\w.-]+\/[\w.-]+\/(?:releases\/(?:latest\/)?download|archive)\/|raw\.githubusercontent\.com\/)[^\s"'`<>)|\\&]+/g;

/** Gives the faults of one line of text. */
function faultsOf(line) {
  const faults = [];
  for (const [name, ending] of line.matchAll(TAP_PACKAGE)) if (!TAP_PACKAGES.includes(ending)) faults.push(`${name}: no Tap release has this file`);
  if (/audio-tap-windows/.test(line) && !faults.length) faults.push('audio-tap-windows: the Windows package is ward-beck-audio-tap-dos');
  if (/releases\/(?:download|tag)\/nightly/.test(line)) faults.push('a nightly build: link the latest release');
  if (/Ward-Beck-Audio-Tap\/(?:(?:blob|raw|tree)\/)?main\/windows\//.test(line)) faults.push('the windows/ folder of the Tap is gone: link dos/');
  return faults;
}

const TAP = 'https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap';
assert.equal(faultsOf(`${TAP}/releases/latest/download/ward-beck-audio-tap-windows.zip`).length, 1);
assert.equal(faultsOf(`${TAP}/releases/latest/download/ward-beck-audio-tap-windows-site.zip`).length, 1);
assert.equal(faultsOf('unpack ward-beck-audio-tap-windows').length, 1);
assert.equal(faultsOf(`${TAP}/releases/download/nightly/ward-beck-audio-tap-dos.zip`).length, 1);
assert.equal(faultsOf('https://raw.githubusercontent.com/WardBeckSystems/Ward-Beck-Audio-Tap/main/windows/uninstall.ps1').length, 1);
assert.deepEqual(faultsOf(`${TAP}/releases/latest/download/ward-beck-audio-tap-dos-site.zip ${TAP}/blob/main/dos/README.md#remove`), []);
// the plug-ins do have a Windows package of this name
assert.deepEqual(faultsOf('https://github.com/WardBeckSystems/Ward-Beck-Plugin-Core/releases/download/plugins/ward-beck-plugins-windows.zip'), []);

const files = execFileSync('git', ['-C', ROOT, 'ls-files', '-z', 'html', 'src', 'docs', 'README.md', ':(glob)*.html'], { encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\0').filter((file) => /\.(?:html|ts|js|mjs|json|md|css)$/.test(file) && existsSync(join(ROOT, file)));
const faults = [];
const links = new Map();
for (const file of files) {
  readFileSync(join(ROOT, file), 'utf8').split('\n').forEach((line, lineIndex) => {
    for (const fault of faultsOf(line)) faults.push(`${file}:${lineIndex + 1}: ${fault}`);
    for (const [link] of line.matchAll(DOWNLOAD)) if (!link.includes('${')) links.set(link.replace(/[.,;]+$/, ''), `${file}:${lineIndex + 1}`);
  });
}

if (process.argv.includes('--online')) {
  await Promise.all([...links].map(async ([link, place]) => {
    const status = await fetch(link, { method: 'HEAD', signal: AbortSignal.timeout(30_000) }).then((answer) => answer.status, (error) => error.message);
    if (status !== 200) faults.push(`${place}: ${link} answers ${status}`);
  }));
}
if (faults.length) { console.error(faults.join('\n')); process.exit(1); }
console.log(`download links: ${files.length} files, ${links.size} links${process.argv.includes('--online') ? ', each answers 200' : ''}`);
