#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * proofs.mjs: stored test results ("proofs"), so that a check runs again only when something it depends on changed.
 *
 * A unit is one check of one thing: the face of a module repository, a view in a look, the module cards of a view.
 * Its proof holds the result, the date, the commits, the tool versions, the source files that the page loaded
 * (from tools/build-graph-plugin.mjs) and one fingerprint over those files and the check's own tools.
 * A proof is reused only when it is a pass and the fingerprint made from today's files is the stored one.
 * A failure is stored as a failure and never reused. A dependency that cannot be named means: run, store nothing.
 *
 * Two places, neither cleared by a deploy (deploylib/clean.py --self-test):
 *   the store    ${XTM_PROOFS_DIR:-~/.local/state/xtm-proofs}/<repository or _shell>/<unit>.json: every run writes it
 *   committed    <repository>/test/results/proof.json and RESULTS.md: written by --write-results runs and by `publish`
 * The format is documented in docs/SDK.md (module tests); FORMAT below is its version.
 *
 * Usage:
 *     node tools/proofs.mjs publish [<repository>...]   # copy passing and failing results of the store into the repositories
 *     node tools/proofs.mjs status  [<repository>...]   # what each repository has proved for today's files
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { partFiles } from './page-parts.mjs';
import { THEMES } from './theme-css-plugin.mjs';

export const FORMAT = 1;
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const storeDirectory = () => resolve(process.env.XTM_PROOFS_DIR || join(homedir(), '.local', 'state', 'xtm-proofs'));

/** A committed proof.json names each list of dependencies once (`sets`); these two write and read that form. */
const readProof = (file) => {
  const proof = readJson(file);
  if (!proof?.units) return null;
  for (const record of Object.values(proof.units)) if (typeof record.dependencies === 'string') record.dependencies = proof.sets?.[record.dependencies] ?? null;
  return proof;
};
const proofText = (proof) => {
  const sets = {};
  const units = Object.fromEntries(Object.entries(proof.units).sort(([first], [second]) => first.localeCompare(second)).map(([unit, record]) => {
    const name = hash((record.dependencies ?? []).join('\n')).slice(0, 12);
    sets[name] = record.dependencies ?? [];
    return [unit, { ...record, dependencies: name }];
  }));
  return `${JSON.stringify({ format: FORMAT, units, sets: Object.fromEntries(Object.entries(sets).sort()) }, null, 1)}\n`;
};

/**
 * A committed proof (its text, or null) with these records put in: { json, markdown }, or null when nothing changes.
 * A record changes only with its fingerprint or its result, and an older run never replaces a newer one.
 */
export function mergedProof(owner, text, records) {
  let proof = null;
  try { proof = text ? JSON.parse(text) : null; } catch { proof = null; }
  if (!proof?.units) proof = { units: {} };
  for (const record of Object.values(proof.units)) if (typeof record.dependencies === 'string') record.dependencies = proof.sets?.[record.dependencies] ?? null;
  let changed = false;
  for (const [unit, record] of records) {
    const was = proof.units[unit];
    if (was && ((was.fingerprint === record.fingerprint && was.status === record.status) || String(was.date) > String(record.date))) continue;
    proof.units[unit] = record; changed = true;
  }
  if (!changed) return null;
  proof.format = FORMAT;
  proof.units = Object.fromEntries(Object.entries(proof.units).sort(([first], [second]) => first.localeCompare(second)));
  return { json: proofText(proof), markdown: resultsText(owner, proof) };
}

/** view → the module repository whose test/module-test.json lists it (the first by name): where its look results are kept. */
export function viewOwners(root = ROOT) {
  const owners = {};
  const paths = ['', 'SUB MODULE - Placements.WBSps.ca/'].flatMap((parent) => {
    const file = join(root, parent, '.gitmodules');
    return existsSync(file) ? [...readFileSync(file, 'utf8').matchAll(/^\s*path\s*=\s*"?(.+?)"?\s*$/gm)].map((match) => parent + match[1]) : [];
  });
  for (const path of paths.sort()) for (const view of readJson(join(root, path, 'test', 'module-test.json'))?.views ?? []) owners[view.view] ??= path;
  return owners;
}

/** The files that decide how a check judges, for each kind of unit. A change of one: every unit of that kind runs. */
const BUILD_TOOLS = ['vite.config.ts', 'tsconfig.json', 'tools/proofs.mjs', 'tools/build-graph-plugin.mjs', 'tools/theme-css-plugin.mjs',
  'tools/view-css-plugin.mjs', 'tools/placement-listing-plugin.mjs', 'tools/menu-card-plugin.mjs', 'tools/badge-splash-plugin.mjs', 'tools/member-recipe.mjs', 'tools/member-build-plugin.mjs'];
const KIND_TOOLS = {
  face: ['tools/module-test.mjs', 'tools/check-command.mjs', 'tools/module-page.mjs', 'tools/module-links.mjs', 'tools/check-looks.mjs', 'tools/no-tap.mjs'],
  look: ['tools/check-looks.mjs', 'tools/check-looks-warning.mjs', 'tools/check-looks.allow.json', 'tools/no-tap.mjs'],
  cards: ['tools/check-module-cards.mjs', 'tools/build-module-cards.mjs', 'tools/check-looks.mjs', 'tools/no-tap.mjs'],
  source: [],
};
/** Files that carry the XTM (Ward-Beck XTM console) version, which each deploy changes: the version is taken out before the hash. */
const VERSIONED = new Set(['index.html', 'automation.html', 'controls.html', 'package.json', 'package-lock.json', 'public/sw.js']);
const hash = (content) => createHash('sha256').update(content).digest('hex');
const posix = (path) => path.split(sep).join('/');
const readJson = (file) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; } };
const output = (command, argumentList, directory) => { try { return execFileSync(command, argumentList, { cwd: directory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return 'unknown'; } };

export function createProofs({ root = ROOT, build = null, reuse = true, writeResults = false, store = storeDirectory() } = {}) {
  const hashes = new Map(), counts = { reused: 0, ran: 0, failed: 0 };
  // the units that ran in this process, with their last result: a repository tested again alone counts once
  const run = new Map();
  const version = readJson(join(root, 'package.json'))?.version;
  let graph;
  const buildGraphFile = () => (graph ??= build ? readJson(`${resolve(build)}.graph.json`) : null);

  const fileHash = (path) => {
    const file = join(root, path);
    if (!existsSync(file) || !statSync(file).isFile()) return 'absent';
    let content = readFileSync(file);
    if (VERSIONED.has(path) && version) content = content.toString('utf8').replaceAll(version, 'VERSION');
    return hash(content);
  };
  /** A dependency's hash of today. `list:` the names that a glob finds, `tree:` the names and contents of its JSON (JavaScript Object Notation) files. */
  const dependencyHash = (dependency) => {
    if (!hashes.has(dependency)) {
      if (dependency.startsWith('list:')) hashes.set(dependency, hash(globSync(dependency.slice(5), { cwd: root }).map(posix).sort().join('\n')));
      else if (dependency.startsWith('tree:')) hashes.set(dependency, hash(globSync(`${dependency.slice(5)}/**/*.json`, { cwd: root, exclude: (name) => /node_modules|test[\\/]results/.test(String(name.name ?? name)) })
        .map(posix).sort().map((path) => `${path} ${fileHash(path)}`).join('\n')));
      else hashes.set(dependency, fileHash(dependency));
    }
    return hashes.get(dependency);
  };

  let versions;
  const toolVersions = () => (versions ??= {
    node: process.versions.node.split('.').slice(0, 2).join('.'),
    chrome: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', ...(process.env.CHROME ? [process.env.CHROME] : [])]
      .map((binary) => output(binary, ['--version'], root)).find((text) => text !== 'unknown')?.replace(/^\D+(\d+).*$/, '$1') ?? 'unknown',
    vite: readJson(join(root, 'package-lock.json'))?.packages?.['node_modules/vite']?.version ?? 'unknown',
  });
  const tools = (kind) => hash([FORMAT, JSON.stringify(toolVersions()),
    ...[...BUILD_TOOLS, ...KIND_TOOLS[kind], 'package-lock.json'].map((path) => `${path} ${dependencyHash(path)}`)].join('\n'));

  const fingerprintOf = (kind, dependencies, settings) => hash([tools(kind), settings, ...dependencies.map((dependency) => `${dependency} ${dependencyHash(dependency)}`)].join('\n'));

  /** The files a source file pulls in that the build graph does not list: CSS (Cascading Style Sheets) imports, URL (Uniform Resource Locator) references, globs. */
  const expanded = new Map();
  const expand = (source, seen) => {
    if (seen.has(source)) return;
    seen.add(source);
    if (!expanded.has(source)) {
      const found = [], file = join(root, source);
      const text = /\.(css|ts|tsx|js|mjs|html)$/.test(source) && existsSync(file) ? readFileSync(file, 'utf8') : '';
      const from = (specifier) => posix(relative(root, specifier.startsWith('/') ? join(root, specifier) : resolve(dirname(file), specifier)));
      const withExtension = (path) => [path, `${path}.ts`, `${path}.js`, `${path}/index.ts`].find((candidate) => existsSync(join(root, candidate)) && statSync(join(root, candidate)).isFile()) ?? path;
      if (source.endsWith('.css')) {
        for (const match of text.matchAll(/(?:@import\s+(?:url\()?|url\()\s*["']?([^"')\s;]+)/g)) if (!/^(data:|https?:|#|\/)/.test(match[1])) found.push(from(match[1].split(/[?#]/)[0]));
      } else if (!source.endsWith('.html')) {
        for (const match of text.matchAll(/new URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url/g)) found.push(withExtension(from(match[1])));
        for (const match of text.matchAll(/import\.meta\.glob[^(]*\(\s*['"](\.[^'"]+)['"]/g)) found.push(`list:${from(match[1])}`);
        // a worker's own static imports are in its own graph when it was requested; this also covers a worker that was not
        if (/worker|processor|worklet/i.test(basename(source))) for (const match of text.matchAll(/(?:from|import)\s+['"](\.[^'"?]+)/g)) found.push(withExtension(from(match[1])));
      }
      expanded.set(source, found);
    }
    for (const next of expanded.get(source)) if (next.startsWith('list:')) seen.add(next); else expand(next, seen);
  };

  /** The sources of the build's files that a page loaded (paths from the server's root), or null: not every one is known. */
  const dependenciesOfRequests = (requests) => {
    const files = buildGraphFile()?.files;
    if (!files) return null;
    const seen = new Set();
    for (const request of new Set(['index.html', ...requests])) {
      const name = decodeURIComponent(request.split(/[?#]/)[0]).replace(/^\//, '') || 'index.html';
      if (name === 'version.json' || name.startsWith('api/')) continue;
      // (a build's hash can hold a hyphen: the look is found by its whole name, not by where the last hyphen is)
      const theme = Object.keys(THEMES).find((mode) => name.startsWith(`assets/theme-${mode}-`) && /^[\w-]{8}\.css$/.test(name.slice(`assets/theme-${mode}-`.length)));
      let sources = null;
      if (name === 'index.html') sources = ['index.html', ...partFiles(root), 'public/mccurdy-badge.svg', 'public/wbs-ca-badge.svg'];
      else if (files[name]) sources = files[name];
      else if (theme) sources = [`css/themes/${THEMES[theme]}`];
      else if (/^assets\/xtm-tail-/.test(name)) sources = ['css/xtm-tail.css'];
      else if (/^assets\/xtm-critical-/.test(name)) sources = ['css/critical.json', 'css/xtm.css', 'css/xtm-tail.css'];
      else if (name.endsWith('.html') && existsSync(join(root, name))) sources = [name]; // another page of the build (automation.html)
      else if (existsSync(join(root, 'public', name))) sources = [`public/${name}`];
      else if (existsSync(join(root, name)) && name.startsWith('assets/')) sources = [name];
      else if (!existsSync(join(build, name))) sources = [`public/${name}`]; // asked and not there: 'absent' until it is
      else return null;
      for (const source of sources) {
        if (source.includes('node_modules/') || /^virtual:(vite\/|rolldown)/.test(source) || source.startsWith('virtual:\0')) continue;
        if (source === 'virtual:virtual:placement-listing') seen.add('tree:Placements.WBSps.ca');
        else if (source.startsWith('virtual:')) return null;
        else expand(source.startsWith('../') ? source.replace(/^(\.\.\/)+/, '') : source, seen);
      }
    }
    // a worker's own fetches are not among the page's requests: every page depends on the engines' WebAssembly
    seen.add('list:public/**/*.wasm');
    for (const path of globSync('public/**/*.wasm', { cwd: root })) seen.add(posix(path));
    return [...seen].sort();
  };

  const directoryOf = (owner) => join(store, owner || '_shell');
  const unitFile = (owner, unit) => join(directoryOf(owner), `${unit.replace(/[^\w.-]+/g, '~')}.json`);
  const committedFile = (owner) => join(root, owner, 'test', 'results', 'proof.json');

  /** The stored proof of this unit that still holds, or null. The newest of the store and the committed one counts. */
  const lookup = (owner, unit, kind, settings = '') => {
    if (!reuse) return null;
    const holding = [readJson(unitFile(owner, unit)), readProof(committedFile(owner))?.units?.[unit]]
      .filter((record) => record?.format === FORMAT && record.dependencies && record.fingerprint === fingerprintOf(kind, record.dependencies, settings))
      .sort((first, second) => String(second.date).localeCompare(String(first.date)));
    return holding[0]?.status === 'pass' ? holding[0] : null;
  };

  const writeAtomic = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.${process.pid}`, text); renameSync(`${file}.${process.pid}`, file); };
  const commitOf = (directory) => output('git', ['rev-parse', 'HEAD'], directory);

  /** Puts records into a repository's committed proof (the files only: no git). */
  const commitRecords = (owner, records) => {
    const file = committedFile(owner), merged = mergedProof(owner, existsSync(file) ? readFileSync(file, 'utf8') : null, records);
    if (!merged) return false;
    writeAtomic(file, merged.json);
    writeAtomic(join(dirname(file), 'RESULTS.md'), merged.markdown);
    return true;
  };

  /** The stored record of a unit that is of today's files, pass or not, or null. */
  const known = (owner, unit, kind, settings = '') => [readJson(unitFile(owner, unit)), readProof(committedFile(owner))?.units?.[unit]]
    .find((record) => record?.format === FORMAT && record.dependencies && record.fingerprint === fingerprintOf(kind, record.dependencies, settings)) ?? null;

  /** The store's records of a repository that are of today's files, as [unit, record]. */
  const storedRecords = (owner) => {
    const directory = directoryOf(owner);
    const kindOf = (unit) => (unit.startsWith('look ') ? 'look' : unit.startsWith('cards ') ? 'cards' : unit === 'face' ? 'face' : 'source');
    return (existsSync(directory) ? readdirSync(directory) : []).filter((file) => file.endsWith('.json'))
      .map((file) => readJson(join(directory, file)))
      .filter((record) => record?.format === FORMAT && record.fingerprint === fingerprintOf(kindOf(record.unit), record.dependencies, record.settings ?? ''))
      .map((record) => [record.unit, record]);
  };

  /**
   * Stores a result that a real run gave. status: pass, fail or skipped. dependencies null: nothing can be stored as proof.
   * counted: a unit that could have been reused (the summary counts these only).
   */
  const record = (owner, unit, kind, { status, dependencies, why = '', payload, settings = '', counted = true }) => {
    if (counted) {
      run.set(`${owner} ${unit}`, status);
      counts.ran = run.size;
      counts.failed = [...run.values()].filter((result) => result === 'fail').length;
    }
    if (!dependencies) return;
    const reason = String(why).replace(/; shot \S+/g, '').replace(/ \(\d+ s\)/g, '');
    const entry = { format: FORMAT, unit, status, why: reason, date: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), fingerprint: fingerprintOf(kind, dependencies, settings),
      shellCommit: commitOf(root), ...(owner ? { moduleCommit: commitOf(join(root, owner)) } : {}), tools: toolVersions(), ...(settings ? { settings } : {}), dependencies, ...(payload === undefined ? {} : { payload }) };
    writeAtomic(unitFile(owner, unit), `${JSON.stringify(entry)}\n`);
    if (writeResults) commitRecords(owner, [[unit, entry]]);
  };

  const reused = (owner, unit, entry) => { counts.reused++; if (writeResults) commitRecords(owner, [[unit, entry]]); };
  const summary = () => `Proofs: reused ${counts.reused}, run ${counts.ran}, failed ${counts.failed}`;
  return { root, build, reuse, dependenciesOfRequests, lookup, known, record, reused, summary, counts, commitRecords, storedRecords };
}

/** The readable half of a committed proof. */
function resultsText(owner, proof) {
  const units = Object.entries(proof.units);
  const count = (status) => units.filter(([, record]) => record.status === status).length;
  return [`# Test results: ${owner || 'XTM shell views'}`, '',
    `Written by a real run of the tests (tools/proofs.mjs, format ${proof.format}). Do not edit. A result counts only while its fingerprint matches the files; a skipped check is not a pass.`, '',
    `**${count('pass')} passed, ${count('fail')} failed, ${count('skipped')} skipped (not tested).**`, '',
    '| Check | Result | Date (UTC) | Fingerprint | XTM commit | Note |', '|---|---|---|---|---|---|',
    ...units.map(([unit, record]) => `| ${unit.replaceAll('|', ' ')} | ${record.status.toUpperCase()} | ${record.date} | ${record.fingerprint.slice(0, 12)} | ${record.shellCommit.slice(0, 10)} | ${String(record.why ?? '').replaceAll('|', ' ').replace(/; shot \S+/, '').slice(0, 120)} |`),
    '', `Tool versions of the last run: ${JSON.stringify(units.map(([, record]) => record).sort((first, second) => second.date.localeCompare(first.date))[0]?.tools ?? {})}`, ''].join('\n');
}

function main([action, ...names]) {
  if (!['publish', 'status'].includes(action)) { console.log('usage: node tools/proofs.mjs publish|status [<repository>...]'); return 2; }
  const proofs = createProofs({});
  const store = storeDirectory();
  const owners = names.length ? names : existsSync(store) ? readdirSync(store, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json')).map((entry) => posix(relative(store, entry.parentPath))) : [];
  for (const name of [...new Set(owners)].sort()) {
    const owner = name === '_shell' ? '' : name;
    const records = proofs.storedRecords(owner);
    if (action === 'status') console.log(`${name}: ${records.filter(([, record]) => record.status === 'pass').length} passed, ${records.filter(([, record]) => record.status === 'fail').length} failed in the store`);
    else if (proofs.commitRecords(owner, records)) console.log(`wrote ${join(owner || '.', 'test/results')}`);
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
