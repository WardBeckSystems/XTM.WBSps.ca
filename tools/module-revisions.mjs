#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-revisions.mjs: gives every module its revision, from a hash of the module's own files (XTM (Ward-Beck XTM console) #396).
 *
 * Why: the site has one version for everything, so a module that did not change for months had the number of one that was
 * rewritten an hour ago. Nobody writes a revision by hand: the deploy (deploy.py, deploylib/revisions.py) calls `assign`
 * before the build and `settle` after the checks. A deploy that stops puts the ledger back.
 *
 * One card (tools/build-module-cards.mjs) is one module, so each variant has its own revision. Its own files are:
 *   - its entry in module.json;
 *   - the files of its repository, without documents, tests, tools and declarations (NOT_OWN). In a repository with more
 *     than one card, a face file named after a model number or a view (M462.ts, venue.arena.json) belongs only to the
 *     cards of that name and to the cards whose own named files import it;
 *   - for a face that the XTM itself draws: the files of SHELL_FACES for its view;
 *   - the code of `core`, when its repository is in this checkout. The engines of the Audio Tap are not (phase 2 of #396).
 * Version numbers that a release writes (package.json, Cargo.toml, Cargo.lock, index.html) are not part of the hash.
 * Everything else that goes into the build is shared code. It has one revision of its own (`shared`); a change of it
 * revises no module.
 *
 * What the tool cannot read never stops a deploy: it is a note in the log, and the deploy goes on.
 *   - a repository that is not checked out: its modules keep the revisions that they have;
 *   - a card with no file of its own (a new view of the XTM that SHELL_FACES does not name): its revision follows its card;
 *   - two cards with one key: they share one revision.
 * Only this stops a deploy: after the build, a module whose files are not those of its newest revision.
 *
 * The ledger, public/module-revisions.json (committed; the page reads it, src/modules/module-revision.ts):
 *   rules.buildsForPoint   the number of later deploys that gives the last point of the build strength
 *   builds                 the deploys counted since the ledger began
 *   shared, modules[key]   the revisions, the newest first: { revision, hash, time, site, commit, moduleCommit, build, proven }
 *     time          when the build gave the revision; `baseline`: the first ledger, then the last commit of those files
 *     site, commit  the version and the XTM commit of the first deploy that carried it; null: no deploy yet
 *     build         the number of that deploy: the later deploys that it survived are `builds - build`
 *     proven        { build, unit, golden, tap }: only what a check on this computer passed for this hash. `build` is the
 *                   version of the build; the others are the dates of the runs that tools/proofs.mjs stored
 *   A module that has no card any more keeps its history, with `retired`.
 *
 * Reads:   each module.json, the files above, git, the stored test results (tools/proofs.mjs)
 * Writes:  public/module-revisions.json (assign, settle)
 * Rerun:   safe: `assign` changes nothing when no file changed; with --site each run counts one deploy
 * Needs:   Node 22+; the submodules checked out (also those inside the submodules), see the notes above
 *
 * Usage:
 *     node tools/module-revisions.mjs --check                 # exit 1: a changed module has no new revision
 *     node tools/module-revisions.mjs assign [--site 26.12.31]  # new revisions for what changed; --site: this deploy carries them
 *     node tools/module-revisions.mjs settle --site 26.12.31  # after the checks: --check, then record what they proved
 *     node tools/module-revisions.mjs files M462              # the own files of the modules of this model number
 *
 * Related: deploylib/revisions.py, tools/check-module-revisions.mjs (its test), docs/MODULE-PCB.md
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { NO_FACE, ROOT, moduleRepositories, readCards } from './build-module-cards.mjs';
import { createProofs } from './proofs.mjs';

export const LEDGER = 'public/module-revisions.json';
const SHELL = 'WardBeckSystems/XTM.WBSps.ca';
/** The later deploys that a revision survives for the last point of its strength. The owner can change it here. */
const BUILDS_FOR_POINT = 5;

/** Files of a module repository that are not the module: documents, tests, tools, declarations (midi/ is one: no build reads it) and built output. */
const NOT_OWN = /(^|\/)(test|tests|docs|examples|\.github|dist)\/|^(tools|midi)\/|\.md$|(^|\/)(LICENSE|NOTICE|\.gitignore|\.gitmodules|module\.json|module-interface\.json|blocks\.json|sbom\.cdx\.json)$/;
/** Files of the XTM that are not its shared code: also what the build or a tool makes from other files. */
const NOT_SHARED = /^(deploylib|public\/module-(cards|revisions)\.json$|public\/meter-dsp\.|deploy\.(py|sh)$)/;
/** The files of the faces that the XTM itself draws, for each view, when `core` of the card is not that face. */
const SHELL_FACES = {
  data: ['src/views/data-stream-view.ts', 'src/modules/nielsen-rack.ts'],
  nielsen: ['src/modules/nielsen-rack.ts', 'src/modules/nielsen-sources.ts'],
  logic: ['src/modules/logic'],
  timing: ['src/views/timing-view.ts'],
  logging: ['src/views/logging-view.ts', 'src/views/bpm-module.ts'],
  discovery: ['src/views/discovery-view.ts'],
  tap: ['src/tap/cbc-apps.ts', 'src/tap/cbc.css'],
  pipeline: ['src/views/pipeline-graph.ts', 'src/views/pipeline-domains.ts'],
  level: ['Multiband-Limiter/web'],
  changeover: ['Changeover/web'],
  telephone: ['Telephone/web'],
  assets: ['Asset-Catalogue/web'],
  transportstream: ['TransportStream/web'],
};

const sha = (content) => createHash('sha256').update(content).digest('hex');
const git = (directory, ...argumentList) => execFileSync('git', ['-C', directory, ...argumentList], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const within = (file, folder) => folder === '.' || file === folder || file.startsWith(`${folder}/`);

/** The name of a repository as a key begins with it. */
const repositoryName = (repository) => repository.split('/').pop().replace(/\.WBSps\.ca$/, '');
/** The key of a card in the ledger. src/modules/module-revision.ts makes the same one (revisionKey). */
export const revisionKey = (card) => [repositoryName(card.repo), card.model ?? '', card.name, card.view, [card.foot ?? ''].flat()[0]].join(' | ');

/** The content of a file without the version numbers that a release writes into it. */
export function withoutVersion(path, content) {
  const name = path.split('/').pop();
  if (name === 'Cargo.toml') return content.toString('utf8').replace(/(\[package\](?:\n(?!\[).*)*?\nversion\s*=\s*)"[^"]*"/, '$1"VERSION"');
  // (a package without a source is one of the repository itself)
  if (name === 'Cargo.lock') return content.toString('utf8').replace(/(\nname = "[^"]*"\nversion = )"[^"]*"(?!\nsource)/g, '$1"VERSION"');
  if (name === 'package.json') return content.toString('utf8').replace(/("version"\s*:\s*)"[^"]*"/, '$1"VERSION"');
  if (name === 'package-lock.json') return content.toString('utf8').replace(/("name": "xtm\.wbsps\.ca",\s*"version": )"[^"]*"/g, '$1"VERSION"');
  if (name === 'index.html') return content.toString('utf8').replace(/(<span class="build-stamp"[^>]*>)[^<]*/, '$1VERSION');
  return content;
}

/** The files that a face file imports, among `files`. */
function importsOf(directory, file, files) {
  if (!/\.(ts|js|mjs|css)$/.test(file)) return [];
  const text = readFileSync(join(directory, file), 'utf8');
  return [...text.matchAll(/(?:from|import|@import|url)\s*\(?\s*['"](\.[^'"?]+)/g)].map((match) => posix.normalize(posix.join(posix.dirname(file), match[1])))
    .flatMap((path) => [path, `${path}.ts`, `${path}.js`, `${path}/index.ts`]).filter((path) => files.includes(path));
}

/** The words of a path that can name a card: Places/ARENA/venue.arena.json → places, arena, venue, json. */
const pathWords = (file) => new Set(file.toLowerCase().split(/[/._-]/));

/**
 * The own files of each card of one repository: a list for each card, in the same order (the rule: the head of this file).
 * `files` are the files of the repository without NOT_OWN.
 */
export function shareFiles(cards, files, directory) {
  const namesOf = (card) => [card.model, card.view].filter(Boolean).map((name) => String(name).toLowerCase());
  const faceFiles = files.filter((file) => /\.(ts|js|css|json|svg)$/.test(file)).map((file) => [file, pathWords(file)]);
  const named = cards.map((card) => faceFiles.filter(([, fileWords]) => namesOf(card).some((name) => fileWords.has(name))).map(([file]) => file));
  const ofSomeCard = new Set(named.flat());
  return cards.map((_card, cardIndex) => {
    if (cards.length < 2 || !named[cardIndex].length) return files; // nothing tells its files apart: all of them are its own
    const own = new Set(named[cardIndex]);
    for (const file of own) for (const imported of importsOf(directory, file, files)) own.add(imported); // (a set grows while it is read)
    return files.filter((file) => own.has(file) || !ofSomeCard.has(file));
  });
}

/** Reads one checkout: the files of a repository and their hashes, each read one time. */
function reader(root) {
  const lists = new Map(), hashes = new Map();
  /** The files of a repository that git tracks, or would track, and that are there. A submodule in it is not a file. */
  const filesOf = (path) => {
    if (!lists.has(path)) {
      const directory = join(root, path);
      lists.set(path, [...new Set(git(directory, 'ls-files', '-z', '-co', '--exclude-standard').split('\0'))].filter((file) => file && lstatSync(join(directory, file), { throwIfNoEntry: false })?.isFile()).sort());
    }
    return lists.get(path);
  };
  const hashOf = (path, file) => {
    const place = join(root, path, file);
    if (!hashes.has(place)) hashes.set(place, sha(withoutVersion(file, readFileSync(place))));
    return hashes.get(place);
  };
  return { filesOf, hashOf };
}

/** One hash over a list of { repository, path, file } and a text. The folder of a submodule is not in it: a move there is no change. */
const hashAll = (read, files, text = '') => sha([text, ...files.map(({ repository, path, file }) => `${repository} ${file} ${read.hashOf(path, file)}`).sort()].join('\n')).slice(0, 20);

/** The own files of a card that are not in its own repository's folder list: a face of the XTM, and a core elsewhere in this checkout. */
function filesElsewhere(card, read, folders) {
  const take = (repository, wanted) => {
    const path = folders.get(repository);
    return path === undefined ? [] : read.filesOf(path).filter((file) => !NOT_OWN.test(file) && wanted.some((folder) => within(file, folder))).map((file) => ({ repository, path, file }));
  };
  const core = card.core.repo === card.repo && card.repo !== SHELL ? [] : take(card.core.repo, [card.core.path.replace(/\/$/, '')]);
  return card.repo === SHELL ? [...core, ...take(SHELL, SHELL_FACES[card.view] ?? [])] : core;
}

/** Whether a stored snapshot shows the face of this card. Why: a repository passes with the snapshots it has, also when a face is in none. */
export const inGolden = (card, snapshots) => snapshots.some((snapshot) => String(snapshot.view).split(/[-+]/)[0] === card.view
  && (snapshot.modules ?? []).some(({ model }) => (card.model ? model === card.model || String(model ?? '').replace(/(?:[ -]?\d+|[ -][A-Z])$/, '') === card.model : !model)));

/**
 * The modules and the shared code as they are in the checkout now:
 * { modules: Map of key → { hash, files, owner, inGolden }, shared: { hash, files }, notes, absent }.
 *   notes    what could not be read as the rule says; nothing of it stops a deploy
 *   absent   the names (the first part of a key) of the repositories that are not checked out: their modules are left alone
 */
export function readNow(root = ROOT) {
  const listed = moduleRepositories(root), repositories = listed.filter(({ path }) => existsSync(join(root, path, '.git')));
  const folders = new Map(repositories.map(({ repo: repository, path }) => [repository, path]));
  const absent = new Set(listed.filter((entry) => !repositories.includes(entry)).map((entry) => repositoryName(entry.repo)));
  const read = reader(root), modules = new Map(), notes = [...absent].map((name) => `${name}: not checked out, its modules keep their revisions`), owned = new Set();
  const goldenOf = (path) => read.filesOf(path).filter((file) => /^test\/golden\/.*\.json$/.test(file)).map((file) => JSON.parse(readFileSync(join(root, path, file), 'utf8')));
  const { modules: cards, missing } = readCards(root);
  notes.push(...missing.filter((entry) => !absent.has(repositoryName(entry.repo))).map((entry) => `${entry.path}: ${entry.why}`));
  for (const [repository, path] of folders) {
    const own = cards.filter((card) => card.repo === repository);
    if (!own.length) continue;
    const files = repository === SHELL ? [] : read.filesOf(path).filter((file) => !NOT_OWN.test(file));
    const shares = shareFiles(own, files, join(root, path));
    own.forEach((card, cardIndex) => {
      const key = revisionKey(card), all = [...shares[cardIndex].map((file) => ({ repository, path, file })), ...filesElsewhere(card, read, folders)];
      const ownFiles = [...new Map(all.map((entry) => [join(entry.path, entry.file), entry])).values()];
      if (!ownFiles.length) notes.push(`${key}: no file of its own is known, so its revision follows its card only: add its view to SHELL_FACES (tools/module-revisions.mjs)`);
      for (const entry of ownFiles) owned.add(join(entry.path, entry.file));
      const one = { hash: hashAll(read, ownFiles, JSON.stringify(card)), files: ownFiles, owner: path, inGolden: inGolden(card, goldenOf(path)) };
      const twin = modules.get(key);
      if (twin) notes.push(`${key}: two cards have this key, they share one revision`);
      // (the second card of one key: one revision for the files and the cards of both)
      modules.set(key, twin ? { ...twin, hash: sha(`${twin.hash}\n${one.hash}`).slice(0, 20), files: [...twin.files, ...one.files], inGolden: twin.inGolden || one.inGolden } : one);
    });
  }
  const shell = repositories.find((repository) => repository.repo === SHELL);
  const shared = [shell, ...repositories.filter((repository) => NO_FACE[repository.path])]
    .flatMap(({ repo: repository, path }) => read.filesOf(path).filter((file) => !NOT_OWN.test(file) && !NOT_SHARED.test(file) && !owned.has(join(path, file))).map((file) => ({ repository, path, file })));
  return { modules, shared: { hash: hashAll(read, shared), files: shared, owner: '.' }, notes, absent };
}

// ---------------------------------------------------------------- the ledger

export const emptyLedger = () => ({ format: 1, rules: { buildsForPoint: BUILDS_FOR_POINT }, builds: 0, shared: { revisions: [] }, modules: {} });

/** The text of the ledger: one module on a line, so that a new revision is a change of one line. */
export const ledgerText = ({ format, rules, builds, shared, modules }) => `{"format": ${format}, "rules": ${JSON.stringify(rules)}, "builds": ${builds},
"shared": ${JSON.stringify(shared)},
"modules": {
${Object.keys(modules).sort().map((key) => `${JSON.stringify(key)}: ${JSON.stringify(modules[key])}`).join(',\n')}
}}\n`;

export const readLedger = (root = ROOT) => (existsSync(join(root, LEDGER)) ? JSON.parse(readFileSync(join(root, LEDGER), 'utf8')) : emptyLedger());

/** What does not fit between the ledger and the files: each module that changed and has no new revision. */
export function revisionFaults(ledger, now) {
  const wrong = (entry, current) => (!entry?.revisions?.length ? 'has no revision' : entry.revisions[0].hash !== current.hash ? `changed after revision ${entry.revisions[0].revision}, and has no new revision` : null);
  const out = [], absent = (key) => now.absent?.has(key.split(' | ')[0]);
  for (const [key, current] of [...now.modules, ['shared code', now.shared]]) {
    const why = wrong(key === 'shared code' ? ledger.shared : ledger.modules[key], current);
    if (why) out.push(`${key}: ${why}`);
  }
  for (const [key, entry] of Object.entries(ledger.modules)) if (!now.modules.has(key) && !entry.retired && !absent(key)) out.push(`${key}: it has no card any more, and is not retired`);
  return out;
}

/**
 * Gives a new revision to each entry whose hash changed. A revision that no deploy carried yet is written again in its
 * place, so there is at most one new revision for each deploy. Changes `ledger`; gives the keys with a new revision.
 *   facts.time(current, first)   the time of the revision; first: the ledger begins with it
 *   facts.moduleCommit(current)  the commit of the module's repository
 *   facts.site, facts.commit     the deploy that carries it, when there is one: then it counts
 */
export function assignRevisions(ledger, now, facts) {
  const changed = [], begins = !Object.keys(ledger.modules).length;
  if (facts.site) ledger.builds++;
  const one = (entry, current, key) => {
    const last = entry.revisions[0];
    if (last?.hash !== current.hash) {
      const fresh = { revision: last ? last.revision + 1 : 1, hash: current.hash, time: facts.time(current, begins), site: null, commit: null, moduleCommit: facts.moduleCommit(current), build: null, proven: {}, ...(begins ? { baseline: true } : {}) };
      if (last && last.site === null) entry.revisions[0] = { ...fresh, revision: last.revision };
      else entry.revisions.unshift(fresh);
      changed.push(key);
    }
    if (facts.site && entry.revisions[0].site === null) Object.assign(entry.revisions[0], { site: facts.site, commit: facts.commit, build: ledger.builds });
    delete entry.retired;
  };
  one(ledger.shared, now.shared, 'shared code');
  for (const [key, current] of now.modules) one(ledger.modules[key] ??= { revisions: [] }, current, key);
  // (a repository that is not checked out says nothing about its modules: they are not retired)
  for (const [key, entry] of Object.entries(ledger.modules)) if (!now.modules.has(key) && !now.absent?.has(key.split(' | ')[0])) entry.retired ??= facts.site ?? true;
  return changed;
}

/** The parts of a module's stored test results (tools/module-test.mjs) that give each point. */
const POINT_PARTS = { unit: ['rust', 'checks'], golden: ['golden'], tap: ['api'] };

/**
 * Records what the checks proved for the revision of today's files. `resultOf(owner, part)` gives the stored result of
 * exactly these files, or null. A pass gives the point, a failure takes it away. A part that was skipped or not run gives
 * nothing, and leaves a point that the same hash earned before. The results are those of the whole repository; the golden
 * one counts only for a card that a snapshot shows.
 */
export function recordProofs(ledger, now, site, resultOf) {
  for (const [key, { owner, inGolden: shown }] of now.modules) {
    const { proven } = ledger.modules[key].revisions[0];
    proven.build ??= site;
    for (const [point, parts] of Object.entries(POINT_PARTS)) {
      const results = parts.map((part) => resultOf(owner, part)).filter(Boolean);
      const passed = results.filter((result) => result.status === 'pass');
      if (results.some((result) => result.status === 'fail')) delete proven[point];
      else if (passed.length && (point !== 'golden' || shown)) proven[point] ??= passed.map((result) => result.date).sort().at(-1);
    }
  }
}

// ---------------------------------------------------------------- the command

/** The time and the commits of new revisions, from git and the clock. */
function factsOf(root, site) {
  const head = (path) => git(join(root, path), 'rev-parse', '--short=12', 'HEAD').trim(), started = new Date().toISOString().replace(/\.\d+Z$/, 'Z'), times = new Map();
  /** The last commit of these files: the best that is known of a module older than the ledger. */
  const lastCommit = ({ files }) => {
    const byFolder = Map.groupBy(files, (entry) => entry.path);
    return [...byFolder].map(([path, entries]) => {
      const names = entries.map((entry) => entry.file), place = `${path}\n${names.join('\n')}`;
      if (!times.has(place)) times.set(place, git(join(root, path), 'log', '-1', '--format=%ct', '--', ...names.map((name) => `:(literal)${name}`)).trim());
      return Number(times.get(place));
    }).sort((first, second) => second - first)[0];
  };
  return {
    site, commit: head('.'), moduleCommit: ({ owner }) => head(owner),
    time: (current, begins) => { const seconds = begins && lastCommit(current); return seconds ? new Date(seconds * 1000).toISOString().replace('.000Z', 'Z') : started; },
  };
}

const say = (list, limit = 40) => [...list.slice(0, limit).map((line) => `  ${line}`), ...(list.length > limit ? [`  … and ${list.length - limit} more`] : [])].join('\n');

/** Prints what could not be read as the rule says. It stops nothing. */
const sayNotes = (now) => { if (now.notes.length) console.log(`module revisions: ${now.notes.length} notes (they stop nothing):\n${say(now.notes)}`); };

/** Prints the faults. True when there are none. */
function check(ledger, now) {
  const faults = revisionFaults(ledger, now);
  sayNotes(now);
  if (!faults.length) { console.log(`module revisions: ${now.modules.size} modules and the shared code have the revision of their files`); return true; }
  console.error(`✘ module revisions: ${faults.length} not right:\n${say(faults)}\nThe deploy gives the new revisions; by hand: node tools/module-revisions.mjs assign`);
  return false;
}

function assign(ledger, now, site) {
  sayNotes(now);
  const changed = assignRevisions(ledger, now, factsOf(ROOT, site));
  writeFileSync(join(ROOT, LEDGER), ledgerText(ledger));
  console.log(`module revisions: ${changed.length} new of ${now.modules.size} modules and the shared code${changed.length ? `:\n${say(changed)}` : ''}`);
  return 0;
}

function settle(ledger, now, site) {
  if (!check(ledger, now)) return 1;
  const proofs = createProofs({ root: ROOT });
  recordProofs(ledger, now, site, (owner, part) => (owner === '.' ? null : proofs.known(owner, part, 'source')));
  writeFileSync(join(ROOT, LEDGER), ledgerText(ledger));
  const count = (point) => [...now.modules.keys()].filter((key) => ledger.modules[key].revisions[0].proven[point]).length;
  console.log(`module revisions: proven of ${now.modules.size}: build ${count('build')}, unit tests ${count('unit')}, golden faces ${count('golden')}, Audio Tap ${count('tap')}`);
  return 0;
}

function files(now, model) {
  for (const [key, { hash, files: own }] of now.modules) if (key.split(' | ')[1].toLowerCase() === String(model).toLowerCase()) console.log(`${key}: ${hash}\n${say(own.map((entry) => join(entry.path, entry.file)), Infinity)}`);
  return 0;
}

function main() {
  const { values: options, positionals: [action, model] } = parseArgs({ allowPositionals: true, options: { check: { type: 'boolean' }, site: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
  const usage = 'usage: node tools/module-revisions.mjs --check | assign [--site <version>] | settle --site <version> | files <model>';
  const known = options.check || action === 'assign' || (action === 'settle' && options.site) || (action === 'files' && model);
  if (options.help || !known) { console.log(usage); return options.help ? 0 : 2; }
  const ledger = readLedger(), now = readNow();
  if (options.check) return check(ledger, now) ? 0 : 1;
  if (action === 'assign') return assign(ledger, now, options.site);
  return action === 'settle' ? settle(ledger, now, options.site) : files(now, model);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(); } catch (failure) { console.error(`✘ module revisions: ${failure.message}`); process.exitCode = 1; }
}
