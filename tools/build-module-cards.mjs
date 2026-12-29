#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * build-module-cards.mjs: joins the module.json of every module repository into public/module-cards.json.
 *
 * Why: the board behind each model number, the README of each module repository and the checks read the same cards
 * (docs/MODULE-PCB.md, "One source"; XTM (Ward-Beck XTM console) #163). The board gets the one joined file on the first hold.
 *
 * A card (module.json `modules[]`):
 *   model    the model number on the face; null for a face with none (then `name` is the text at its foot)
 *   homage   only for a face with data-homage: the maker's model number that the face is an homage to (that attribute)
 *   name     the name of the module
 *   foot     only when one model number (or none) has more than one face: the text at the foot of this card's faces
 *   does     what it does, in a few words; view: the view that shows it
 *   archive  the key of the same module in public/module-lineage.json; from: the archive module it descends from. A product
 *            that is no console module (a POD (Ward-Beck POD console), an AMS (Ward-Beck AMS-81 fold-down module)) is not in that file: then `{ repo, path }` of its folder on GitHub, or
 *            { page } on wbsps.ca, that anybody can open. archive "unpublished": a product without a public document
 *   core     `{ repo, path, crate }`: the code that does the work, on GitHub; crate null when it is not Rust
 *   engine   { plugin, device }: the entry of GET /api/plugins and a glob (*) on the id of its devices; a glob that ends
 *            in ".*" also takes the first copy, which has no number (M462.* → M462, M462.2; not M462A). device null: the
 *            plugin lists no devices. More than one kind: a list of globs (`["ch*", "bus*"]`). engine null: no engine in the Tap; a module that lives only in the page may then
 *            carry "meter": "page"
 *   io       { in, out }: audio, data or none
 *   guide    the steps (the rule: tools/check-module-cards.mjs)
 *
 * Where the files are: in each module repository, in the repositories inside those (Places/PLACE.*, CM-1 to CM-7, Microcom-Simulator),
 * (there it may be missing: the repository around it can hold the card), and in the XTM itself (module.json at its root) for the
 * faces that src/ draws and that belong to no module repository. A repository without a face of its own stands by name, with the
 * reason, in NO_FACE below; any other repository without a module.json is a fault.
 *
 * Which card a face has (cardFor): the cards with its model number; if there are none, those with the number without
 * its copy at the end, digits or one letter (DA 3 → DA, TCG24 → TCG (Timecode Generator), M752U B → M752U). Of these, the one whose `foot` (or,
 * with no model number, whose `name`) is the text at the foot, the numbers at its end left out; the one of its own view
 * first. Else the one without `foot`. A face whose foot the user can change says its card itself: data-card, the `name` of
 * the card. Then the card of that name and that model number is the one, and nothing else is looked at.
 *
 * Reads:   .gitmodules, also of the module repositories; each module.json; with a repository name also public/module-lineage.json
 * Writes:  public/module-cards.json: { "modules": [ card + `"repo": "WardBeckSystems/X.WBSps.ca"` ] }
 * Status:  active
 * Rerun:   safe: writes the same file again
 * Needs:   Node 22+, the submodules checked out
 *
 * Usage:
 *     node tools/build-module-cards.mjs            # write public/module-cards.json
 *     node tools/build-module-cards.mjs --check    # write nothing; exit 1 when the file is not up to date
 *     node tools/build-module-cards.mjs --check Trim CLD.WBSps.ca   # write nothing; only the cards of these repositories: their
 *                                                  # form, their links in this checkout and the rule of the guides
 *     node tools/build-module-cards.mjs --help
 *
 * Related: tools/check-module-cards.mjs, docs/MODULE-PCB.md
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = 'public/module-cards.json';

/** The repositories that have a module.json: the folder here and the name on GitHub (owner/name). The XTM itself is the last. */
export function moduleRepositories(root = ROOT) {
  const own = { path: '.', repo: 'WardBeckSystems/XTM.WBSps.ca' };
  return [...submodules(root).flatMap((submodule) => [submodule, ...(existsSync(join(root, submodule.path, '.gitmodules')) ? submodules(join(root, submodule.path)).map((nested) => ({ ...nested, path: join(submodule.path, nested.path), inside: submodule.path })) : [])]), own];
}

/** The submodules of one repository: the folder in it and the name on GitHub. */
function submodules(directory) {
  const get = (pattern) => execFileSync('git', ['config', '-f', join(directory, '.gitmodules'), '--get-regexp', pattern], { encoding: 'utf8' }).trim().split('\n').map((line) => {
    const at = line.indexOf(' '), key = line.slice(0, at);
    return [key.slice('submodule.'.length, key.lastIndexOf('.')), line.slice(at + 1)];
  });
  const url = new Map(get('^submodule\\..*\\.url$'));
  return get('^submodule\\..*\\.path$').map(([name, path]) => ({ path, repo: url.get(name).replace(/^.*github\.com[:/]/, '').replace(/\.git$/, '') }));
}

/** The text at the foot of a module as it is compared: letters and signs only, no spaces, no numbers at the end. */
export const footKey = (text) => String(text ?? '').toUpperCase().replace(/[^\p{L}\p{N}+]/gu, '').replace(/\d+$/, '');

/** The card of a face { model, foot, view, card } (card: its data-card, if it has one), or null. The rule is in the head of this file. */
export function cardFor(cards, face) {
  const model = String(face.model ?? '').trim();
  const has = (wantedModel) => cards.filter((card) => (card.model ?? '') === wantedModel);
  let list = has(model);
  if (model && !list.length) list = has(model.replace(/(?:[ -]?\d+|[ -][A-Z])$/, ''));
  if (face.card) return list.find((card) => card.name === face.card) ?? null;
  const foot = footKey(face.foot);
  const feet = (card) => (card.foot ? [card.foot].flat() : model ? [] : [card.name]).map(footKey);
  const hit = list.filter((card) => feet(card).includes(foot));
  const pick = (candidates) => candidates.find((card) => card.view === face.view) ?? candidates[0];
  return pick(hit) ?? (model ? pick(list.filter((card) => !card.foot)) : null) ?? null;
}

/** Whether the device id is one that `glob` (engine.device, one glob or a list) names. The rule is in the head of this file. */
export function isDevice(glob, id) {
  if (Array.isArray(glob)) return glob.some((pattern) => isDevice(pattern, id));
  const body = glob.replace(/\.\*$/, '').split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  return new RegExp(`^${body}${glob.endsWith('.*') ? '(\\..*)?' : ''}$`, 'i').test(id);
}

/** The submodules that draw no module face, each with its reason: they need no module.json. */
export const NO_FACE = {
  'SUB MODULE - Microphones.Like.audio': 'the microphones and their patterns: the faces that use it (M470R) are in other repos',
  'SUB MODULE - Rosetta.WBSps.ca': 'the languages: words for all faces, no face of its own',
};

/** Reads every module.json. Gives the joined cards, and the repositories with none or with one that cannot be read. */
export function readCards(root = ROOT) {
  const modules = [], missing = [], empty = [];
  for (const { path, repo: repository, inside } of moduleRepositories(root)) {
    const file = join(root, path, 'module.json');
    if (!existsSync(file)) { if (!inside && !NO_FACE[path]) missing.push({ repo: repository, path, why: 'no module.json' }); continue; }
    if (NO_FACE[path]) { missing.push({ repo: repository, path, why: 'it has a module.json now: take it out of NO_FACE (tools/build-module-cards.mjs)' }); continue; }
    let moduleFile;
    try { moduleFile = JSON.parse(readFileSync(file, 'utf8')); } catch (parseError) { missing.push({ repo: repository, path, why: `module.json: ${parseError.message}` }); continue; }
    if (!Array.isArray(moduleFile.modules)) { missing.push({ repo: repository, path, why: 'module.json has no "modules"' }); continue; }
    if (!moduleFile.modules.length) empty.push({ repo: repository, path, why: moduleFile.why });
    for (const card of moduleFile.modules) modules.push({ ...card, repo: repository });
  }
  return { modules, missing, empty };
}

/** The text of public/module-cards.json: one card on a line, so that a change of one card is a change of one line. */
export const cardsText = (modules) => `{"modules": [\n${modules.map((card) => JSON.stringify(card)).join(',\n')}\n]}\n`;

async function main() {
  const argumentsList = process.argv.slice(2), check = argumentsList.includes('--check'), names = argumentsList.filter((argument) => !argument.startsWith('-'));
  if (argumentsList.includes('--help') || argumentsList.includes('-h') || (names.length && !check)) {
    console.log(`usage: node tools/build-module-cards.mjs                  write ${OUT}
       node tools/build-module-cards.mjs --check          write nothing: is ${OUT} up to date?
       node tools/build-module-cards.mjs --check Repo...  write nothing: are the cards of these repos right?`);
    process.exitCode = argumentsList.some((argument) => /^-?-h/.test(argument)) ? 0 : 2;
  } else if (names.length) {
    const { repositoryFaults } = await import('./check-module-cards.mjs'); // (that file imports this one)
    const low = (text) => text.replace(/\/$/, '').split('/').pop().toLowerCase();
    for (const name of names) {
      const found = moduleRepositories().find((candidate) => [low(name), `${low(name)}.wbsps.ca`].includes(low(candidate.path === '.' ? candidate.repo : candidate.path)));
      if (!found) { console.log(`✘ ${name}: not a module repo`); process.exitCode = 1; continue; }
      const { cards, faults } = repositoryFaults(found);
      if (faults.length) process.exitCode = 1;
      console.log([`${faults.length ? '✘' : '✔'} ${found.path}: ${cards.length} card${cards.length === 1 ? '' : 's'}`, ...faults.map((fault) => `    ${fault}`)].join('\n'));
    }
  } else {
    const { modules, missing } = readCards();
    const text = cardsText(modules), file = join(ROOT, OUT);
    for (const entry of missing) console.warn(`  ${entry.path}: ${entry.why}`);
    if (check) {
      const same = existsSync(file) && readFileSync(file, 'utf8') === text;
      console.log(same ? `${OUT} is up to date (${modules.length} cards)` : `${OUT} is out of date: run node tools/build-module-cards.mjs`);
      process.exitCode = same ? 0 : 1;
    } else {
      writeFileSync(file, text);
      console.log(`${OUT}: ${modules.length} cards${missing.length ? `, ${missing.length} repos without one` : ''}`);
    }
  }
}

// (no await here: check-module-cards.mjs, which main loads, waits for this file)
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
