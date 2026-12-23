#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-readme.mjs: the README of each module repository says how to use the module, how to build with it and how to reuse it.
 *
 * Why: the same headings in the same order in each repository (docs/MODULE-PCB.md, "The README of each module repository"; XTM (Ward-Beck XTM console) #167).
 * The tool writes only between its markers (`<!-- made:NAME -->`). The text that a person wrote stays.
 *
 * Where the made parts come from:
 *   top, How to use      the cards (module.json of the repository)
 *   Front, In its bucket, Its board   docs/front.png, docs/bucket.png, docs/pcb.png (--shots). No file: no heading
 *   Inputs and outputs, API (Application Programming Interface), Parameters     tools/module-readme/facts.json, made from a test Tap (--facts)
 *   Hooks and handles    the source: the public Rust items with their document comments, the exports and data-* hooks of the face
 *   Build with it        the example file of the repository: rust/examples/use_it.rs, docs/example.rs or docs/example.ts (a person writes it,
 *                        --compile builds it)
 *   Reuse it             the crates, the list of inserts, the plugin bundles and src/app.ts
 *
 * Reads:   .gitmodules; each repository's module.json, sources, docs/ and test/module-test.json; facts.json;
 *          public/module-lineage.json; with --facts the Tap's checkout and the folder of the other clones
 * Writes:  <repo>/README.md; with --shots <repo>/docs/*.png and the controls in facts.json; with --facts facts.json
 * Status:  active
 * Rerun:   safe: the same input gives the same README
 * Needs:   Node 22+; --shots: Chrome and a build of the XTM, pngquant; --facts: Linux (unshare) and a built Tap
 *
 * Usage:
 *     node tools/module-readme.mjs Trim                        # write the README of one repository
 *     node tools/module-readme.mjs --all                       # … of each module repository
 *     node tools/module-readme.mjs --all --check               # write nothing; exit 1 when one is out of date
 *     node tools/module-readme.mjs Trim --shots --build `DIR`    # take front.png and bucket.png, then write
 *     node tools/module-readme.mjs --all --shots pcb --build `DIR`   # add only docs/pcb.png (the board), then write
 *     node tools/module-readme.mjs --facts --tap `DIR` --repos `DIR`   # read a test Tap and the sources elsewhere again
 *     node tools/module-readme.mjs --all --names NAMES.tsv     # the repositories got new names: refresh every link
 *     node tools/module-readme.mjs --all --compile --tap `DIR`   # build each example (cargo, tsc)
 *
 * Tutorial:
 *     1. A new module repository: write module.json and the example file, then run it with --shots.
 *     2. A changed route or parameter: build the Tap, run --facts, then --all. Look at the difference of the READMEs.
 *        --facts runs a whole Tap for some minutes and takes the processor: run it once, not while a Tap is on air here.
 *     3. --check says which repository is out of date; run the tool on it and commit the README there.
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

const commandLine = process.argv.slice(2).map((argument) => (argument === '--shots' ? '--shots=front,bucket,pcb' : argument));
const { values: options, positionals } = parseArgs({ args: commandLine, allowPositionals: true, options: {
  all: { type: 'boolean' }, check: { type: 'boolean' }, shots: { type: 'string' }, build: { type: 'string' }, facts: { type: 'boolean' }, cores: { type: 'boolean' },
  tap: { type: 'string' }, repos: { type: 'string' }, compile: { type: 'boolean' }, cards: { type: 'string' }, names: { type: 'string' }, answers: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (options.help || (!options.all && !options.facts && !options.cores && !positionals.length)) { console.log(HELP); process.exit(options.help ? 0 : 2); }

const CARDS = resolve(options.cards ?? XTM);
const TAP = resolve(options.tap ?? join(XTM, '../Ward-Beck-Audio-Tap'));
const REPOSITORIES = resolve(options.repos ?? join(XTM, '..'));

/** The module repositories: { path, repository (owner/name) } of each submodule, and of the place repositories and the simulator inside them that have a card. */
function moduleRepositories(directory = '.') {
  const file = join(XTM, directory, '.gitmodules');
  if (!existsSync(file)) return [];
  const get = (what) => execFileSync('git', ['config', '-f', file, '--get-regexp', `^submodule\\..*\\.${what}$`], { encoding: 'utf8' }).trim().split('\n').map((line) => { const space = line.indexOf(' '); return [line.slice(10, line.lastIndexOf(`.${what} `)), line.slice(space + 1)]; });
  const url = new Map(get('url'));
  return get('path').map(([name, path]) => ({ path: join(directory, path), repo: url.get(name).replace(/^.*github\.com[:/]/, '').replace(/\.git$/, '') }));
}
const all = moduleRepositories();
for (const repository of [...all]) all.push(...moduleRepositories(repository.path).filter((name) => existsSync(join(CARDS, name.path, 'module.json'))));
const base = (repository) => repository.path.split('/').pop();
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const cardsOf = (repository) => { const file = join(CARDS, repository.path, 'module.json'); return existsSync(file) ? read(file) : null; };
let picked = options.all ? all.filter(cardsOf) : positionals.map((path) => all.find((repository) => repository.path === path.replace(/\/$/, '')) ?? all.find((repository) => base(repository).toLowerCase() === path.toLowerCase()) ?? all.find((repository) => base(repository).toLowerCase() === `${path}.wbsps.ca`.toLowerCase()) ?? (() => { console.error(`not a module repo: ${path}`); process.exit(2); })());

const facts = existsSync(FACTS) ? read(FACTS) : { plugins: {}, inserts: {}, cores: {}, faces: {} };
/** Writes the keys `keep` of the facts, the others as the file has them now. Why: --facts and --shots can run at the same time. */
const save = (keep) => writeFileSync(FACTS, `${JSON.stringify({ ...facts, ...(existsSync(FACTS) ? read(FACTS) : {}), ...Object.fromEntries(keep.map((key) => [key, facts[key]])) }, null, 1)}\n`);
const lineage = read(existsSync(join(CARDS, 'public/module-lineage.json')) ? join(CARDS, 'public/module-lineage.json') : join(XTM, 'public/module-lineage.json')).modules;

if (options.facts || options.cores) {
  const { tapFacts } = await import('./module-readme/facts.mjs');
  const { snapshot } = await import('./module-readme/parts.mjs');
  if (options.facts) {
    const got = tapFacts(join(TAP, 'target/debug/ward-beck-audio-tap'));
    Object.assign(facts, got.facts);
    if (options.answers) writeFileSync(options.answers, JSON.stringify(got.answers));
  }
  const cards = all.flatMap((repository) => (cardsOf(repository)?.modules ?? []).map((card) => ({ ...card, home: repository.repo })));
  facts.cores = snapshot(cards, REPOSITORIES, TAP, Object.fromEntries(all.map((repository) => [repository.repo, join(XTM, repository.path)])));
  facts.plugin = { core: snapshot.core(REPOSITORIES) };
  save(Object.keys(facts).filter((key) => key !== 'faces'));
  console.log(`facts.json: Tap ${facts.tap}, ${Object.keys(facts.plugins).length} plugins, ${Object.keys(facts.inserts).length} inserts, ${Object.keys(facts.cores).length} cores elsewhere`);
}

if (options.shots) {
  if (!options.build) { console.error('--shots wants --build DIR (vite build --outDir DIR)'); process.exit(2); }
  const { shoot } = await import('./module-readme/shoot.mjs');
  const faces = {}; // only the new ones: several runs, each with its own repositories, can go at the same time
  const bad = await shoot({ xtm: XTM, build: options.build, repos: picked.map((repository) => ({ ...repository, cards: cardsOf(repository)?.modules ?? [] })), want: options.shots.split(','), answers: options.answers ? read(options.answers) : {}, faces });
  facts.faces = { ...(existsSync(FACTS) ? read(FACTS) : facts).faces, ...faces };
  save(['faces']);
  for (const picture of bad) console.log(`picture: ${picture}`);
}

if (options.names) {
  // the made parts take the names from .gitmodules; this is for the text of a person, TEST.md and the cards
  const names = readFileSync(options.names, 'utf8').split('\n').map((line) => line.split('\t')).filter((fields) => fields[0] && fields[1] && fields[0] !== 'repo' && fields[0] !== fields[1]);
  const escapeDots = (text) => text.replace(/[.]/g, '\\.');
  // a name like WebRouter is a word too, so without its ending it counts only in a link or a path
  const rules = names.map(([from, to]) => [new RegExp(`${/\./.test(from) ? '(?<![\\w-])' : '(?<=WardBeckSystems/|modules/)'}${escapeDots(from)}(?![\\w-])`, 'g'), to]);
  for (const repository of picked) for (const name of ['README.md', 'TEST.md', 'module.json']) {
    const file = join(XTM, repository.path, name);
    if (!existsSync(file)) continue;
    const was = readFileSync(file, 'utf8'), now = rules.reduce((text, [from, to]) => text.replace(from, to), was);
    if (now !== was && !options.check) { writeFileSync(file, now); console.log(`${repository.path}/${name}: new names`); } else if (now !== was) console.log(`${repository.path}/${name}: an old name`);
  }
}

let stale = 0;
for (const repository of picked) {
  const directory = join(XTM, repository.path), card = cardsOf(repository);
  if (!card) { console.log(`${repository.path}: no module.json yet`); if (options.check) stale++; continue; }
  const file = join(directory, 'README.md');
  const was = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const parts = made({ xtm: XTM, dir: directory, path: repository.path, repo: repository.repo, card, facts, lineage });
  const now = compose(was, parts, base(repository));
  if (compose(now, parts, base(repository)) !== now) { console.error(`${repository.path}: a second run would change it again (a fault of this tool)`); stale++; }
  if (was === now) continue;
  if (options.check) { console.log(`${repository.path}: README.md is out of date (node tools/module-readme.mjs ${base(repository)})`); stale++; continue; }
  writeFileSync(file, now);
  console.log(`${repository.path}: wrote README.md`);
}
if (options.compile) {
  const { compile } = await import('./module-readme/compile.mjs');
  stale += await compile({ xtm: XTM, tap: TAP, picked });
}
if (options.check) console.log(stale ? `${stale} out of date` : `${picked.length} READMEs up to date`);
process.exit(stale ? 1 : 0);
