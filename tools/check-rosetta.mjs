#!/usr/bin/env node
/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * check-rosetta.mjs — the Rosetta Stone's languages, checked, and their list for the guide.
 *
 * Reads   src/app/locales.ts (the languages and their countries), public/rosetta.json (the English words and the
 *         first five languages), public/rosetta/<code>.json (each other language).
 * Writes  public/rosetta/languages.json: every language, its own name, its countries and so its addresses
 *         (/fr-CA …), for the Rosetta guide (public/rosetta.html).
 * Reports each language's words missing (a word added to rosetta.json since: it shows in English until added) and
 *         words it has that rosetta.json no longer does. Fails only when a language's file is missing or broken.
 *
 * Usage   node tools/check-rosetta.mjs           (run by npm run build)
 *         node tools/check-rosetta.mjs --missing fr-CA|hr   the words that language still lacks, one per line
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(ROOT, 'src/app/locales.ts'), 'utf8');
const langs = [...src.matchAll(/\{ code: '([a-z]+)', en: '([^']+)', countries: \[([^\]]*)\](, rtl: true)? \}/g)]
  .map((m) => ({ code: m[1], en: m[2], countries: [...m[3].matchAll(/'([A-Z]{2})'/g)].map((c) => c[1]), rtl: !!m[4] }));
const BUILT_IN = ['en', 'fr', 'de', 'nl', 'uk'];
const stone = JSON.parse(readFileSync(join(ROOT, 'public/rosetta.json'), 'utf8'));
const english = stone.words.map((w) => w.en);
const only = process.argv.includes('--missing') ? process.argv[process.argv.indexOf('--missing') + 1]?.split('-')[0] : null;

let bad = 0;
const out = [];
for (const l of langs) {
  let name = l.en, have;
  if (BUILT_IN.includes(l.code)) {
    name = stone.languages.find((x) => x.code === l.code)?.name ?? l.en;
    have = new Set(stone.words.filter((w) => w[l.code] !== undefined).map((w) => w.en));
  } else {
    const f = join(ROOT, 'public/rosetta', `${l.code}.json`);
    if (!existsSync(f)) { console.error(`rosetta: ${l.code} (${l.en}) has no file public/rosetta/${l.code}.json`); bad++; continue; }
    let d;
    try { d = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.error(`rosetta: ${l.code}.json is not JSON: ${e.message}`); bad++; continue; }
    name = d.name ?? l.en;
    have = new Set(Object.keys(d.words ?? {}));
    const gone = [...have].filter((w) => !english.includes(w));
    if (gone.length && !only) console.log(`rosetta: ${l.code} has ${gone.length} word(s) no longer in rosetta.json`);
  }
  const missing = english.filter((w) => !have.has(w));
  if (only === l.code) { console.log(missing.join('\n')); process.exit(0); }
  if (missing.length) console.log(`rosetta: ${l.code} (${l.en}) lacks ${missing.length} word(s) — shown in English; node tools/check-rosetta.mjs --missing ${l.code}`);
  out.push({ code: l.code, name, en: l.en, countries: l.countries, ...(l.rtl ? { dir: 'rtl' } : {}) });
}
writeFileSync(join(ROOT, 'public/rosetta/languages.json'), JSON.stringify({
  about: 'Written by tools/check-rosetta.mjs from src/app/locales.ts: every language of the Rosetta Stone and its countries; each language-country pair is an address of the console (/fr-CA).',
  languages: out,
}, null, 1) + '\n');
if (!only) console.log(`rosetta: ${out.length} languages, ${out.reduce((n, l) => n + l.countries.length, 0)} addresses, ${english.length} words`);
process.exit(bad ? 1 : 0);
