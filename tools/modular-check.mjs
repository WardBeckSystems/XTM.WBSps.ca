#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Modularity check for the XTM's module repositories (docs/DOCUMENTATION.md §4).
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

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');

/**
 * Imports between modules that are permitted for now, with the reason. Each line is "<from repo> -> <to repo>".
 * Why: some faces use another module's art or data until it moves into the shell. The list makes each one visible.
 */
const ALLOWED = new Map([
  // filled in as the modularity work finds them: '<from> -> <to>': 'reason'
  ['Studio-Clock.WBSps.ca -> LTC.WBSps.ca', 'the clocks read the house time code through the LTC reader (ltc, TCR) until it moves into the shell'],
  ['Studio-Clock.WBSps.ca -> Timer.WBSps.ca', 'the LEITCH CLOCKS bucket shows the UDT-5701 after the analog clock (user, 2026-12-18: "the other 2 spare modules shift left then add this"): U57Face and the Tap timers'],
  ['Faders.WBSps.ca -> Status.WBSps.ca', 'the FADERS and FADER ROUTE buckets show the STATUS faces beside the strips (M526 CHANNEL STATUS, M524A) until the buckets are put together by the shell'],
  ['Status.WBSps.ca -> Faders.WBSps.ca', 'the STATUS faces (M526, M524A) show the faders\' state (faders, CHANNELS) until it moves into the shell'],
  ['Time-Frame.WBSps.ca -> LTC.WBSps.ca', 'TIME FRAME compares against the LTC reader and its speaker (ltc, TCR, ltc-speaker) until they move into the shell'],
]);

/** The submodules' folders, from .gitmodules. Why: only these are module repositories; src/ is the shell. */
function submodules() {
  const text = readFileSync(join(ROOT, '.gitmodules'), 'utf8');
  return [...text.matchAll(/^\s*path\s*=\s*(.+)$/gm)].map((m) => m[1].trim()).filter((p) => existsSync(join(ROOT, p)));
}

/** Every .ts file under `dir`, without node_modules, dist and nested git repositories. */
function tsFiles(dir, top = true) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === 'target' || name.startsWith('.')) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!top && existsSync(join(p, '.git'))) continue; // a nested repository is checked as its own
      out.push(...tsFiles(p, false));
    } else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

const mods = submodules();
/** The submodule that holds `file`, or null (the shell). */
const owner = (file) => {
  const rel = relative(ROOT, file);
  return mods.filter((m) => rel === m || rel.startsWith(m + sep)).sort((a, b) => b.length - a.length)[0] ?? null;
};

const found = [];
for (const m of mods) {
  for (const f of tsFiles(join(ROOT, m))) {
    const src = readFileSync(f, 'utf8');
    for (const [, spec] of src.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      if (!spec || !spec.startsWith('.')) continue;
      const to = owner(resolve(dirname(f), spec));
      if (to && to !== m) found.push({ from: m, to, file: relative(ROOT, f), spec });
    }
  }
}

const list = process.argv.includes('--list');
let bad = 0;
for (const e of found) {
  const key = `${e.from} -> ${e.to}`;
  const ok = ALLOWED.has(key);
  if (!ok) bad++;
  if (!ok || list) console.log(`${ok ? 'allowed' : 'NOT ALLOWED'}  ${key}  (${e.file}: ${e.spec})${ok ? `  — ${ALLOWED.get(key)}` : ''}`);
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
for (const f of [...tsFiles(join(ROOT, 'src')), ...mods.flatMap((m) => tsFiles(join(ROOT, m)))]) {
  if (relative(ROOT, f) === TAP_BASE) continue;
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith('*') || t.startsWith('//') || t.startsWith('/*') || !TAP_LITERAL.test(line)) return;
    if (TAP_WORDS.has(relative(ROOT, f)) && IN_SENTENCE.test(line)) return;
    literals++;
    console.log(`TAP ADDRESS  ${relative(ROOT, f)}:${i + 1}: use tapBase() from src/core/tap-base.ts`);
  });
}
console.log(`${literals} literal Tap addresses outside src/core/tap-base.ts`);
process.exit(bad || literals ? 1 : 0);
