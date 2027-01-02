#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * build-manuals.mjs: one manual.json for each module folder gives the README of that folder and the help in the console.
 *
 * Why: the manual on the front page of a repository and the help over the module are one text (user, 2026-12-31: "they
 * should be one and the same text and context"). A person writes manual.json; nothing else has words of its own.
 *
 * manual.json: { "modules": [ entry … ] }. The fields of an entry are in src/modules/manual-text.ts. An entry is for each
 * card of module.json with its model and name; `view` or `foot` narrows that. A folder without a module.json says the
 * `view` of each entry itself. The XTM itself has its entries in docs/manuals/*.json.
 *
 * Reads:   manual.json and module.json of each module repository, of the folders in the XTM (Ward-Beck XTM console) that hold modules, and of
 *          the XTM itself
 * Writes:  <folder>/README.md, only between `<!-- made:manual -->` (the XTM itself: docs/MANUAL.md), and the same in the
 *          README of each place (SUB MODULE - Placements.WBSps.ca/Places);
 *          The help in the console has no file here: tools/module-manuals-plugin.mjs takes helpFiles() into the build
 * Status:  active
 * Rerun:   safe: the same input gives the same files
 *
 * Usage:
 *     node tools/build-manuals.mjs                 # write all
 *     node tools/build-manuals.mjs --check         # write nothing; exit 1 when a fault is found or a file is not up to date
 *     node tools/build-manuals.mjs --check Trim    # only the faults of these folders (a folder name or a part after "SUB MODULE - ")
 *
 * Related: tools/check-manuals.mjs (the faces), tools/module-readme.mjs, docs/MODULE-PCB.md
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, moduleRepositories } from './build-module-cards.mjs';
import { shortName } from './module-name.mjs';
import { manualText, withManual } from './module-readme/manual.mjs';

const FIELDS = { entry: ['model', 'name', 'view', 'foot', 'purpose', 'works', 'controls', 'tasks', 'faults', 'notes'], control: ['name', 'does', 'where', 'match'], task: ['title', 'steps', 'result'], fault: ['sign', 'cause', 'remedy'] };
/** The most words of a sentence, of a step (docs/DOCUMENTATION.md, section 1). */
const SENTENCE_WORDS = 25, STEP_WORDS = 20;
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** True for a folder that git leaves out: a private clone. Its text must not go into the public console. */
const isPrivate = (path) => spawnSync('git', ['check-ignore', '-q', path], { cwd: ROOT }).status === 0;
/** The folders that hold modules and are no repositories: those of the XTM, and the video modules, which share one repository. */
function ownFolders() {
  const inside = (parent) => (existsSync(join(ROOT, parent)) ? readdirSync(join(ROOT, parent), { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => join(parent, item.name)) : []);
  return [...inside('.').filter((path) => !/^(SUB MODULE|node_modules|dist|src|tools|docs|public|css|html|\.)/.test(path)), ...inside('SUB MODULE - MXL-Video.WBSps.ca')]
    .filter((path) => existsSync(join(ROOT, path, 'module.json')) || existsSync(join(ROOT, path, 'manual.json')))
    .filter((path) => !isPrivate(path));
}
/** Each folder that has modules: { path, key }. `key` is the name of its file in the build (manuals/<key>.json). */
export function manualFolders() {
  return [...moduleRepositories().map(({ path }) => path), ...ownFolders()]
    .map((path) => ({ path, key: path === '.' ? 'XTM' : shortName(path).replace(/\.WBSps\.ca$/, '') }))
    .filter(({ path }) => existsSync(join(ROOT, path, 'module.json')) || existsSync(join(ROOT, path, 'manual.json')));
}
const cardsOf = (path) => { const file = join(ROOT, path, 'module.json'); return existsSync(file) ? readJson(file).modules : null; };
const sameFoot = (entry, card) => [card.foot ?? []].flat().includes(entry.foot);
/** The place of the entry for a card, or -1. An entry that names the view or the foot wins over one that does not. */
export function entryFor(entries, card) {
  const fits = entries.map((entry, place) => ({ entry, place })).filter(({ entry }) => entry.model === card.model && entry.name === card.name
    && (!entry.view || entry.view === card.view) && (!entry.foot || sameFoot(entry, card)));
  return (fits.find(({ entry }) => entry.view || entry.foot) ?? fits[0])?.place ?? -1;
}

const countWords = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
/** What is wrong with one text: empty, or a sentence with too many words. */
function textFaults(label, text, most = SENTENCE_WORDS) {
  if (typeof text !== 'string' || !text.trim()) return [`${label}: no text`];
  return text.split(/(?<=[.!?:;])\s+/).filter((sentence) => countWords(sentence) > most).map((sentence) => `${label}: ${countWords(sentence)} words (${most} at most): ${sentence}`);
}
const unknownFields = (label, value, fields) => Object.keys(value).filter((key) => !fields.includes(key)).map((key) => `${label}: unknown field "${key}"`);
function listFaults(label, list, least) {
  return Array.isArray(list) && list.length >= least ? [] : [`${label}: ${least} or more are necessary`];
}
/** What is wrong with one entry. */
export function entryFaults(entry) {
  const name = `${entry.model ?? ''} ${entry.name}`.trim();
  const list = (key) => (Array.isArray(entry[key]) ? entry[key] : []);
  return [
    ...unknownFields(name, entry, FIELDS.entry), ...textFaults(`${name}, purpose`, entry.purpose), ...textFaults(`${name}, works`, entry.works),
    ...listFaults(`${name}, controls`, entry.controls, 1), ...listFaults(`${name}, tasks`, entry.tasks, 1), ...listFaults(`${name}, faults`, entry.faults, 1),
    ...list('controls').flatMap((control) => [...unknownFields(`${name}, ${control.name}`, control, FIELDS.control), ...textFaults(`${name}, control`, control.name), ...textFaults(`${name}, ${control.name}`, control.does)]),
    ...list('tasks').flatMap((task) => [...unknownFields(`${name}, ${task.title}`, task, FIELDS.task), ...textFaults(`${name}, task`, task.title), ...listFaults(`${name}, ${task.title}, steps`, task.steps, 2),
      ...(task.steps ?? []).flatMap((step) => textFaults(`${name}, ${task.title}`, step, STEP_WORDS)), ...textFaults(`${name}, ${task.title}, result`, task.result)]),
    ...list('faults').flatMap((fault) => [...unknownFields(`${name}, fault`, fault, FIELDS.fault), ...['sign', 'cause', 'remedy'].flatMap((key) => textFaults(`${name}, ${key}`, fault[key]))]),
    ...list('notes').flatMap((note) => textFaults(`${name}, note`, note)),
  ];
}

/** The manual files of a folder. The XTM itself has many modules: one file for each group, in docs/manuals. */
function manualFiles(path) {
  if (path !== '.') return [join(ROOT, path, 'manual.json')].filter(existsSync);
  const folder = join(ROOT, 'docs/manuals');
  return existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.json')).sort().map((name) => join(folder, name)) : [];
}
let elsewhere = null;
/** True when a folder of the XTM without a module.json has the manual of this card of the XTM. */
function coveredElsewhere(card) {
  elsewhere ??= ownFolders().filter((path) => !cardsOf(path)).flatMap((path) => manualFiles(path)).flatMap((file) => { try { return readJson(file).modules; } catch { return []; } });
  return entryFor(elsewhere, card) >= 0;
}

/** Reads one folder: its entries, the index rows of its faces, its faults. */
export function readFolder({ path, key }) {
  const files = manualFiles(path), cards = path === '.' ? cardsOf(path).filter((card) => !coveredElsewhere(card)) : cardsOf(path);
  if (!files.length) return { path, key, entries: [], rows: [], faults: cards?.length ? ['no manual.json'] : [] };
  let entries;
  try { entries = files.flatMap((file) => readJson(file).modules); } catch (parseError) { return { path, key, entries: [], rows: [], faults: [`manual.json: ${parseError.message}`] }; }
  const faults = entries.flatMap(entryFaults);
  const row = (card, place) => ({ model: card.model, name: card.name, ...(card.foot ? { foot: card.foot } : {}), view: card.view, file: key, at: place });
  if (!cards?.length) {
    faults.push(...entries.filter((entry) => !entry.view).map((entry) => `${entry.name}: no view, and no module.json that says it`));
    return { path, key, entries, faults, rows: entries.map(row) };
  }
  const places = cards.map((card) => entryFor(entries, card));
  cards.forEach((card, index) => { if (places[index] < 0) faults.push(`no entry for the card ${card.model ?? ''} ${card.name} (${card.view})`); });
  entries.forEach((entry, place) => { if (!places.includes(place)) faults.push(`no card for the entry ${entry.model ?? ''} ${entry.name}`); });
  return { path, key, entries, faults, rows: cards.map((card, index) => row(card, places[index])).filter((item) => item.at >= 0) };
}

const MANUAL_HEAD = '# The manual of the modules in this repository\n\nThe other modules have their manual in the README of their own repository.\n';
const PLACES = 'SUB MODULE - Placements.WBSps.ca/Places';
/**
 * The README of each place (HOCKEY, STUDIO …) with its manual: the place, the picked position and the return.
 *
 * Why: each place has a repository of its own, but its card and its text are in the Placements repository.
 */
function placePages(folders) {
  const entries = folders.find(({ key }) => key === 'Placements')?.entries ?? [];
  const plainName = (name) => name.replace(/[^a-z]/gi, '').toLowerCase();
  const shared = entries.filter((entry) => ['M456B', 'M477'].includes(entry.model));
  return existsSync(join(ROOT, PLACES)) ? readdirSync(join(ROOT, PLACES)).flatMap((folder) => {
    const place = /PLACE\.(\w+)\.WBSps\.ca$/.exec(folder)?.[1], page = join(PLACES, folder, 'README.md');
    const own = entries.find((entry) => entry.model === 'M456' && plainName(entry.name) === place?.toLowerCase());
    return own && existsSync(join(ROOT, page)) ? [[page, withManual(readFileSync(join(ROOT, page), 'utf8'), manualText([own, ...shared]))]] : [];
  }) : [];
}
/** The files that these folders give: path → text. */
function filesOf(folders) {
  const files = new Map();
  for (const { path, entries } of folders.filter((folder) => folder.entries.length)) {
    const page = path === '.' ? 'docs/MANUAL.md' : join(path, 'README.md');
    const now = existsSync(join(ROOT, page)) ? readFileSync(join(ROOT, page), 'utf8') : path === '.' ? MANUAL_HEAD : `# ${basename(path)}\n`;
    files.set(page, withManual(now, manualText(entries)));
  }
  for (const [page, text] of placePages(folders)) files.set(page, text);
  return files;
}
/** The files that the help reads, in the build only: path → text. manuals/<key>.json has the entries, manuals/index.json which face has which entry. */
export function helpFiles(folders) {
  const files = folders.filter((folder) => folder.entries.length).map(({ key, entries }) => [`manuals/${key}.json`, `${JSON.stringify({ modules: entries })}\n`]);
  return new Map([...files, ['manuals/index.json', `${JSON.stringify({ faces: folders.flatMap((folder) => folder.rows) })}\n`]]);
}

function main() {
  const names = process.argv.slice(2).filter((argument) => !argument.startsWith('-')), check = process.argv.includes('--check');
  const wanted = manualFolders().filter(({ path, key }) => !names.length || names.some((name) => [path, key].some((own) => own.toLowerCase() === name.replace(/\/$/, '').toLowerCase())));
  if (names.length > wanted.length) { console.error(`not a folder with modules: one of ${names.join(', ')}`); process.exit(2); }
  const folders = wanted.map(readFolder);
  let faults = 0;
  for (const folder of folders) for (const fault of folder.faults) { console.log(`✘ ${folder.path}: ${fault}`); faults++; }
  const entries = folders.reduce((sum, folder) => sum + folder.entries.length, 0), faces = folders.reduce((sum, folder) => sum + folder.rows.length, 0);
  if (!names.length) {
    const files = filesOf(folders);
    for (const [file, text] of files) {
      const full = join(ROOT, file);
      if (existsSync(full) && readFileSync(full, 'utf8') === text) continue;
      if (check) { console.log(`✘ ${file} is out of date: run node tools/build-manuals.mjs`); faults++; } else writeFileSync(full, text);
    }
  }
  console.log(`manuals: ${folders.length} folders, ${entries} entries for ${faces} faces, ${faults} faults`);
  process.exitCode = faults ? 1 : 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
