#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Modularity check for the XTM's (Ward-Beck XTM console) module repositories (docs/DOCUMENTATION.md §4).
 *
 * What: for each submodule in .gitmodules, it reads every .ts file and finds each import that goes into another
 * submodule. It prints each one and exits with 1 if it finds one that is not in ALLOWED.
 *
 * Why: a module repository must stand alone. It can import the shell (the XTM's src/), but not another module.
 * When a module imports another module, the two cannot be built, tested or removed alone.
 *
 * It also finds each literal Tap address (http://localhost:8467, http://127.0.0.1:8467) in code outside
 * src/core/tap-base.ts, and exits with 1 for each one. Why: a page that a Tap served must call only its own origin, so
 * every call takes the address from tapBase() (issue #47). Comment lines do not count.
 *
 * Usage: node tools/modular-check.mjs [--list]    (--list: print the allowed exceptions too)
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative, sep } from 'node:path';
import { readPage } from './page-parts.mjs';

const ROOT = resolve(dirname(decodeURIComponent(new URL(import.meta.url).pathname)), '..');

/**
 * Imports between modules that are permitted for now, with the reason. Each line is "<from repository> -> <to repository>".
 * Why: some faces use another module's art or data until it moves into the shell. The list makes each one visible.
 */
const ALLOWED = new Map([
  // filled in as the modularity work finds them: '<from> -> <to>': 'reason'
  ['SUB MODULE - Studio-Clock.WBSps.ca -> SUB MODULE - LTC.WBSps.ca', 'the clocks read the house time code through the LTC reader (ltc, TCR) until it moves into the shell'],
  ['SUB MODULE - Studio-Clock.WBSps.ca -> SUB MODULE - Timer.WBSps.ca', 'the LEITCH CLOCKS bucket shows the UDT-5701 after the analog clock (user, 2026-12-18: "the other 2 spare modules shift left then add this"): U57Face and the Tap timers'],
  ['SUB MODULE - Faders.WBSps.ca -> SUB MODULE - Status.WBSps.ca', 'the FADERS and FADER ROUTE buckets show the STATUS faces beside the strips (M526 CHANNEL STATUS, M524A) until the buckets are put together by the shell'],
  ['SUB MODULE - Status.WBSps.ca -> SUB MODULE - Faders.WBSps.ca', 'the STATUS faces (M526, M524A) show the faders\' state (faders, CHANNELS) until it moves into the shell'],
  ['SUB MODULE - Performers.WBSps.ca -> SUB MODULE - Visualizers.WBSps.ca', 'the lab report makes the spectrum of a voice with the Fourier transform of the visualizers (web/fft.ts): one copy of the calculation'],
  ['SUB MODULE - AudioAutomation.WBSps.ca -> SUB MODULE - Scanalyzers.WBSps.ca', 'the NOTES tracks of the automation editor run the CM-2 note finder (web/engine.ts in web/worker.ts) on one flow of the Tap until the finder moves into the shell'],
  ['SUB MODULE - Time-Frame.WBSps.ca -> SUB MODULE - LTC.WBSps.ca', 'TIME FRAME compares against the LTC reader and its speaker (ltc, TCR, ltc-speaker) until they move into the shell'],
]);

/** The submodules' folders, from .gitmodules. Why: only these are module repositories; src/ is the shell. */
function submodules() {
  const text = readFileSync(join(ROOT, '.gitmodules'), 'utf8');
  return [...text.matchAll(/^\s*path\s*=\s*(.+)$/gm)].map((match) => match[1].trim()).filter((path) => existsSync(join(ROOT, path)));
}

/** Every .ts file under `directory`, without node_modules, the build output folder and nested git repositories. */
function typescriptFiles(directory, top = true) {
  const out = [];
  for (const name of readdirSync(directory)) {
    if (name === 'node_modules' || name === 'dist' || name === 'target' || name.startsWith('.')) continue;
    const path = join(directory, name);
    const stats = statSync(path);
    if (stats.isDirectory()) {
      if (!top && existsSync(join(path, '.git'))) continue; // a nested repository is checked as its own
      out.push(...typescriptFiles(path, false));
    } else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) out.push(path);
  }
  return out;
}

const mods = submodules();
/** The submodule that holds `file`, or null (the shell). */
const owner = (file) => {
  const relativePath = relative(ROOT, file);
  return mods.filter((modulePath) => relativePath === modulePath || relativePath.startsWith(modulePath + sep)).sort((first, second) => second.length - first.length)[0] ?? null;
};

const found = [];
for (const modulePath of mods) {
  for (const file of typescriptFiles(join(ROOT, modulePath))) {
    const source = readFileSync(file, 'utf8');
    for (const [, specifier] of source.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      if (!specifier || !specifier.startsWith('.')) continue;
      const to = owner(resolve(dirname(file), specifier));
      if (to && to !== modulePath) found.push({ from: modulePath, to, file: relative(ROOT, file), specifier });
    }
  }
}

const list = process.argv.includes('--list');
let bad = 0;
for (const edge of found) {
  const key = `${edge.from} -> ${edge.to}`;
  const ok = ALLOWED.has(key);
  if (!ok) bad++;
  if (!ok || list) console.log(`${ok ? 'allowed' : 'NOT ALLOWED'}  ${key}  (${edge.file}: ${edge.specifier})${ok ? `  — ${ALLOWED.get(key)}` : ''}`);
}
console.log(`${mods.length} module repositories, ${found.length} imports between modules, ${bad} not allowed`);

/** A literal Tap address in code. */
const TAP_LITERAL = /https?:\/\/(localhost|127\.0\.0\.1):8467\b/;
/** The one file that may hold the Tap address. */
const TAP_BASE = join('src', 'core', 'tap-base.ts');
/**
 * Files whose words to read name the Tap's address, with the reason. Why: a sentence that tells someone to open
 * http://localhost:8467/ is not a call; only a literal inside a sentence of these files (a space before it in the same
 * string) passes, so a fetch to the address is still found there.
 */
const TAP_WORDS = new Map([
  [join('src', 'app', 'settings-modules.ts'), 'the install steps of the DOWNLOADS module (where to open the Tap)'],
]);
const IN_SENTENCE = /['"`][^'"`]*\s[^'"`]*https?:\/\/(localhost|127\.0\.0\.1):8467\b/;
let literals = 0;
for (const file of [...typescriptFiles(join(ROOT, 'src')), ...mods.flatMap((modulePath) => typescriptFiles(join(ROOT, modulePath)))]) {
  if (relative(ROOT, file) === TAP_BASE) continue;
  readFileSync(file, 'utf8').split('\n').forEach((line, lineIndex) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*') || !TAP_LITERAL.test(line)) return;
    if (TAP_WORDS.has(relative(ROOT, file)) && IN_SENTENCE.test(line)) return;
    literals++;
    console.log(`TAP ADDRESS  ${relative(ROOT, file)}:${lineIndex + 1}: use tapBase() from src/core/tap-base.ts`);
  });
}
console.log(`${literals} literal Tap addresses outside src/core/tap-base.ts`);
// Every footer view key written in index.html has its lettering and its end tag (user, 2026-12-25: a key of the LOGIC
// drop-up showed as a bare bar: an inserted key had taken its end).
const nameless = [...readPage(ROOT).matchAll(/<button type="button" class="footer-view-btn" id="(btnView\w+)"[\s\S]*?(?=<button|<\/button>)/g)]
  .filter((found) => !/class="footer-view-name">[^<]+</.test(found[0]));
for (const found of nameless) console.log(`NO LETTERING  index.html ${found[1]}: a footer view key needs its name`);
console.log(`${nameless.length} footer view keys without lettering`);
// Every one says in a line what it is (#332: the explanations were in tooltips only, which a finger never reaches).
const unsaid = [...readPage(ROOT).matchAll(/<button type="button" class="footer-view-btn[^"]*" id="(btnView\w+)"[^>]*>/g)]
  .filter((found) => !/ data-does="[^"]+"/.test(found[0]));
for (const found of unsaid) console.log(`NO DESCRIPTION  index.html ${found[1]}: a footer view key needs data-does`);
console.log(`${unsaid.length} footer view keys without a description`);
process.exit(bad || literals || nameless.length || unsaid.length ? 1 : 0);
