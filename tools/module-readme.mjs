#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-readme.mjs: the README of each module repo says how to use the module, how to build with it and how to reuse it.
 *
 * Why: the same headings in the same order in each repo (docs/MODULE-PCB.md, "The README of each module repo"; XTM #167).
 * The tool writes only between its markers (`<!-- made:NAME -->`). The text that a person wrote stays.
 *
 * Where the made parts come from:
 *   top, How to use      the cards (module.json of the repo)
 *   Front, In its bucket, Its board   docs/front.png, docs/bucket.png, docs/pcb.png (--shots). No file: no heading
 *   Ins and outs, API, Parameters     tools/module-readme/facts.json, made from a test Tap (--facts)
 *   Hooks and handles    the source: the public Rust items with their doc comments, the exports and data-* hooks of the face
 *   Build with it        the example file of the repo: rust/examples/use_it.rs, docs/example.rs or docs/example.ts (a person writes it,
 *                        --compile builds it)
 *   Reuse it             the crates, the list of inserts, the plugin bundles and src/app.ts
 *
 * Reads:   .gitmodules; each repo's module.json, sources, docs/ and test/module-test.json; facts.json;
 *          public/module-lineage.json; with --facts the Tap's checkout and the folder of the other clones
 * Writes:  <repo>/README.md; with --shots <repo>/docs/*.png and the controls in facts.json; with --facts facts.json
 * Status:  active
 * Rerun:   safe: the same input gives the same README
 * Needs:   Node 22+; --shots: Chrome and a build of the XTM, pngquant; --facts: Linux (unshare) and a built Tap
 *
 * Usage:
 *     node tools/module-readme.mjs Trim                        # write the README of one repo
 *     node tools/module-readme.mjs --all                       # … of each module repo
 *     node tools/module-readme.mjs --all --check               # write nothing; exit 1 when one is out of date
 *     node tools/module-readme.mjs Trim --shots --build DIR    # take front.png and bucket.png, then write
 *     node tools/module-readme.mjs --all --shots pcb --build DIR   # add only docs/pcb.png (the board), then write
 *     node tools/module-readme.mjs --facts --tap DIR --repos DIR   # read a test Tap and the sources elsewhere again
 *     node tools/module-readme.mjs --all --names NAMES.tsv     # the repos got new names: refresh every link
 *     node tools/module-readme.mjs --all --compile --tap DIR   # build each example (cargo, tsc)
 *
 * Tutorial:
 *     1. A new module repo: write module.json and the example file, then run it with --shots.
 *     2. A changed route or parameter: build the Tap, run --facts, then --all. Look at the diff of the READMEs.
 *        --facts runs a whole Tap for some minutes and takes the processor: run it once, not while a Tap is on air here.
 *     3. --check says which repo is out of date; run the tool on it and commit the README there.
 *
 * Related: tools/module-test.mjs, tools/build-module-cards.mjs, docs/MODULE-PCB.md
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { compose } from './module-readme/render.mjs';
import { made } from './module-readme/parts.mjs';

const XTM = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FACTS = join(XTM, 'tools/module-readme/facts.json');
const HELP = `usage: node tools/module-readme.mjs <Repo>... | --all [options]
  <Repo>         a module repo (Trim.WBSps.ca; "Trim" works too)
  --all          each module repo in .gitmodules that has a module.json
  --check        write nothing; exit 1 when a README is out of date
  --shots [pcb]  take the pictures first ("--shots=pcb": only the board)
  --build DIR    the XTM build for the pictures (vite build --outDir DIR)
  --facts        read a test Tap again into tools/module-readme/facts.json
  --cores        read again only the sources in other repos (the core of a card), without a Tap; --facts does it too
  --tap DIR      the Audio Tap's checkout, built (default ../Ward-Beck-Audio-Tap)
  --repos DIR    the folder with the other clones (Ward-Beck-Plugin-Core, MODULES.*; default ..)
  --answers FILE with --facts: write the whole answers of the test Tap there; with --shots: the faces get them (a
                 simulated Tap). Without it a face shows NO TAP
  --compile      build the example of each repo
  --names FILE   the repos got new names: a table of "old TAB new" lines. Changes the links and the folder names in the
                 README.md, TEST.md and module.json of each repo, then writes the READMEs
  --cards DIR    read module.json and the lineage from this XTM checkout in place of this one`;

const argv = process.argv.slice(2).map((a) => (a === '--shots' ? '--shots=front,bucket,pcb' : a));
const { values: o, positionals } = parseArgs({ args: argv, allowPositionals: true, options: {
  all: { type: 'boolean' }, check: { type: 'boolean' }, shots: { type: 'string' }, build: { type: 'string' }, facts: { type: 'boolean' }, cores: { type: 'boolean' },
  tap: { type: 'string' }, repos: { type: 'string' }, compile: { type: 'boolean' }, cards: { type: 'string' }, names: { type: 'string' }, answers: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (o.help || (!o.all && !o.facts && !o.cores && !positionals.length)) { console.log(HELP); process.exit(o.help ? 0 : 2); }

const CARDS = resolve(o.cards ?? XTM);
const TAP = resolve(o.tap ?? join(XTM, '../Ward-Beck-Audio-Tap'));
const REPOS = resolve(o.repos ?? join(XTM, '..'));

/** The module repos: { path, repo (owner/name) } of each submodule, and of the place repos and the simulator inside them that have a card. */
function moduleRepos(dir = '.') {
  const f = join(XTM, dir, '.gitmodules');
  if (!existsSync(f)) return [];
  const get = (what) => execFileSync('git', ['config', '-f', f, '--get-regexp', `^submodule\\..*\\.${what}$`], { encoding: 'utf8' }).trim().split('\n').map((l) => { const i = l.indexOf(' '); return [l.slice(10, l.lastIndexOf(`.${what} `)), l.slice(i + 1)]; });
  const url = new Map(get('url'));
  return get('path').map(([n, p]) => ({ path: join(dir, p), repo: url.get(n).replace(/^.*github\.com[:/]/, '').replace(/\.git$/, '') }));
}
const all = moduleRepos();
for (const r of [...all]) all.push(...moduleRepos(r.path).filter((n) => existsSync(join(CARDS, n.path, 'module.json'))));
const base = (r) => r.path.split('/').pop();
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const cardsOf = (r) => { const f = join(CARDS, r.path, 'module.json'); return existsSync(f) ? read(f) : null; };
let picked = o.all ? all.filter(cardsOf) : positionals.map((p) => all.find((r) => r.path === p.replace(/\/$/, '')) ?? all.find((r) => base(r).toLowerCase() === p.toLowerCase()) ?? all.find((r) => base(r).toLowerCase() === `${p}.wbsps.ca`.toLowerCase()) ?? (() => { console.error(`not a module repo: ${p}`); process.exit(2); })());

const facts = existsSync(FACTS) ? read(FACTS) : { plugins: {}, inserts: {}, cores: {}, faces: {} };
/** Writes the keys `keep` of the facts, the others as the file has them now. Why: --facts and --shots can run at the same time. */
const save = (keep) => writeFileSync(FACTS, `${JSON.stringify({ ...facts, ...(existsSync(FACTS) ? read(FACTS) : {}), ...Object.fromEntries(keep.map((k) => [k, facts[k]])) }, null, 1)}\n`);
const lineage = read(existsSync(join(CARDS, 'public/module-lineage.json')) ? join(CARDS, 'public/module-lineage.json') : join(XTM, 'public/module-lineage.json')).modules;

if (o.facts || o.cores) {
  const { tapFacts } = await import('./module-readme/facts.mjs');
  const { snapshot } = await import('./module-readme/parts.mjs');
  if (o.facts) {
    const got = tapFacts(join(TAP, 'target/debug/ward-beck-audio-tap'));
    Object.assign(facts, got.facts);
    if (o.answers) writeFileSync(o.answers, JSON.stringify(got.answers));
  }
  const cards = all.flatMap((r) => (cardsOf(r)?.modules ?? []).map((c) => ({ ...c, home: r.repo })));
  facts.cores = snapshot(cards, REPOS, TAP, Object.fromEntries(all.map((r) => [r.repo, join(XTM, r.path)])));
  facts.plugin = { core: snapshot.core(REPOS) };
  save(Object.keys(facts).filter((k) => k !== 'faces'));
  console.log(`facts.json: Tap ${facts.tap}, ${Object.keys(facts.plugins).length} plugins, ${Object.keys(facts.inserts).length} inserts, ${Object.keys(facts.cores).length} cores elsewhere`);
}

if (o.shots) {
  if (!o.build) { console.error('--shots wants --build DIR (vite build --outDir DIR)'); process.exit(2); }
  const { shoot } = await import('./module-readme/shoot.mjs');
  const faces = {}; // only the new ones: several runs, each with its own repos, can go at the same time
  const bad = await shoot({ xtm: XTM, build: o.build, repos: picked.map((r) => ({ ...r, cards: cardsOf(r)?.modules ?? [] })), want: o.shots.split(','), answers: o.answers ? read(o.answers) : {}, faces });
  facts.faces = { ...(existsSync(FACTS) ? read(FACTS) : facts).faces, ...faces };
  save(['faces']);
  for (const b of bad) console.log(`picture: ${b}`);
}

if (o.names) {
  // the made parts take the names from .gitmodules; this is for the text of a person, TEST.md and the cards
  const names = readFileSync(o.names, 'utf8').split('\n').map((l) => l.split('\t')).filter((x) => x[0] && x[1] && x[0] !== 'repo' && x[0] !== x[1]);
  const esc = (s) => s.replace(/[.]/g, '\\.');
  // a name like WebRouter is a word too, so without its ending it counts only in a link or a path
  const rules = names.map(([a, b]) => [new RegExp(`${/\./.test(a) ? '(?<![\\w-])' : '(?<=WardBeckSystems/|modules/)'}${esc(a)}(?![\\w-])`, 'g'), b]);
  for (const r of picked) for (const n of ['README.md', 'TEST.md', 'module.json']) {
    const f = join(XTM, r.path, n);
    if (!existsSync(f)) continue;
    const was = readFileSync(f, 'utf8'), now = rules.reduce((t, [a, b]) => t.replace(a, b), was);
    if (now !== was && !o.check) { writeFileSync(f, now); console.log(`${r.path}/${n}: new names`); } else if (now !== was) console.log(`${r.path}/${n}: an old name`);
  }
}

let stale = 0;
for (const r of picked) {
  const dir = join(XTM, r.path), card = cardsOf(r);
  if (!card) { console.log(`${r.path}: no module.json yet`); if (o.check) stale++; continue; }
  const file = join(dir, 'README.md');
  const was = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const parts = made({ xtm: XTM, dir, path: r.path, repo: r.repo, card, facts, lineage });
  const now = compose(was, parts, base(r));
  if (compose(now, parts, base(r)) !== now) { console.error(`${r.path}: a second run would change it again (a fault of this tool)`); stale++; }
  if (was === now) continue;
  if (o.check) { console.log(`${r.path}: README.md is out of date (node tools/module-readme.mjs ${base(r)})`); stale++; continue; }
  writeFileSync(file, now);
  console.log(`${r.path}: wrote README.md`);
}
if (o.compile) {
  const { compile } = await import('./module-readme/compile.mjs');
  stale += await compile({ xtm: XTM, tap: TAP, picked });
}
if (o.check) console.log(stale ? `${stale} out of date` : `${picked.length} READMEs up to date`);
process.exit(stale ? 1 : 0);
