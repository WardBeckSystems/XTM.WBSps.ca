#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * build-module-cards.mjs: joins the module.json of every module repo into public/module-cards.json.
 *
 * Why: the board behind each model number, the README of each module repo and the checks read the same cards
 * (docs/MODULE-PCB.md, "One source"; XTM #163). The board gets the one joined file on the first hold.
 *
 * A card (module.json `modules[]`):
 *   model    the model number on the face; null for a face with none (then `name` is the text at its foot)
 *   name     the name of the module
 *   foot     only when one model number (or none) has more than one face: the text at the foot of this card's faces
 *   does     what it does, in a few words; view: the view that shows it
 *   archive  the key of the same module in public/module-lineage.json; from: the archive module it descends from
 *   core     { repo, path, crate }: the code that does the work, on GitHub; crate null when it is not Rust
 *   engine   { plugin, device }: the entry of GET /api/plugins and a glob (*) on the id of its devices; a glob that ends
 *            in ".*" also takes the first copy, which has no number (M462.* → M462, M462.2; not M462A). null: no engine
 *            in the Tap; a module that lives only in the page may then carry "meter": "page"
 *   io       { in, out }: audio, data or none
 *   guide    the steps (the rule: tools/check-module-cards.mjs)
 *
 * Which card a face has (cardFor): the cards with its model number; if there are none, those with the number without
 * its last digits (DA 3 → DA, TCG24 → TCG). Of these, the one whose `foot` (or, with no model number, whose `name`) is
 * the text at the foot, the numbers at its end left out; the one of its own view first. Else the one without `foot`.
 *
 * Reads:   .gitmodules; each module repo's module.json
 * Writes:  public/module-cards.json: { "modules": [ card + "repo": "WardBeckSystems/X.WBSps.ca" ] }
 * Status:  active
 * Rerun:   safe: writes the same file again
 * Needs:   Node 22+, the submodules checked out
 *
 * Usage:
 *     node tools/build-module-cards.mjs            # write public/module-cards.json
 *     node tools/build-module-cards.mjs --check    # write nothing; exit 1 when the file is not up to date
 *
 * Related: tools/check-module-cards.mjs, docs/MODULE-PCB.md
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = 'public/module-cards.json';

/** The module repos of the XTM: the folder here and its name on GitHub (owner/name). */
export function moduleRepos(root = ROOT) {
  const get = (re) => execFileSync('git', ['config', '-f', join(root, '.gitmodules'), '--get-regexp', re], { encoding: 'utf8' }).trim().split('\n').map((l) => {
    const at = l.indexOf(' '), key = l.slice(0, at);
    return [key.slice('submodule.'.length, key.lastIndexOf('.')), l.slice(at + 1)];
  });
  const url = new Map(get('^submodule\\..*\\.url$'));
  return get('^submodule\\..*\\.path$').map(([name, path]) => ({ path, repo: url.get(name).replace(/^.*github\.com[:/]/, '').replace(/\.git$/, '') }));
}

/** The text at the foot of a module as it is compared: letters and signs only, no spaces, no numbers at the end. */
export const footKey = (t) => String(t ?? '').toUpperCase().replace(/[^\p{L}\p{N}+]/gu, '').replace(/\d+$/, '');

/** The card of a face { model, foot, view }, or null. The rule is in the head of this file. */
export function cardFor(cards, face) {
  const model = String(face.model ?? '').trim();
  const has = (m) => cards.filter((c) => (c.model ?? '') === m);
  let list = has(model);
  if (model && !list.length) list = has(model.replace(/[ -]?\d+$/, ''));
  const foot = footKey(face.foot);
  const feet = (c) => (c.foot ? [c.foot].flat() : model ? [] : [c.name]).map(footKey);
  const hit = list.filter((c) => feet(c).includes(foot));
  const pick = (l) => l.find((c) => c.view === face.view) ?? l[0];
  return pick(hit) ?? (model ? pick(list.filter((c) => !c.foot)) : null) ?? null;
}

/** Whether the device id is one that `glob` (engine.device) names. The rule is in the head of this file. */
export function isDevice(glob, id) {
  const body = glob.replace(/\.\*$/, '').split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  return new RegExp(`^${body}${glob.endsWith('.*') ? '(\\..*)?' : ''}$`, 'i').test(id);
}

/** Reads every module.json. Gives the joined cards, and the repos with none or with one that cannot be read. */
export function readCards(root = ROOT) {
  const modules = [], missing = [], empty = [];
  for (const { path, repo } of moduleRepos(root)) {
    const file = join(root, path, 'module.json');
    if (!existsSync(file)) { missing.push({ repo, path, why: 'no module.json' }); continue; }
    let d;
    try { d = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { missing.push({ repo, path, why: `module.json: ${e.message}` }); continue; }
    if (!Array.isArray(d.modules)) { missing.push({ repo, path, why: 'module.json has no "modules"' }); continue; }
    if (!d.modules.length) empty.push({ repo, path, why: d.why });
    for (const m of d.modules) modules.push({ ...m, repo });
  }
  return { modules, missing, empty };
}

/** The text of public/module-cards.json: one card on a line, so that a change of one card is a change of one line. */
export const cardsText = (modules) => `{"modules": [\n${modules.map((m) => JSON.stringify(m)).join(',\n')}\n]}\n`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { modules, missing } = readCards();
  const text = cardsText(modules), file = join(ROOT, OUT);
  for (const m of missing) console.warn(`  ${m.path}: ${m.why}`);
  if (process.argv.includes('--check')) {
    const same = existsSync(file) && readFileSync(file, 'utf8') === text;
    console.log(same ? `${OUT} is up to date (${modules.length} cards)` : `${OUT} is out of date: run node tools/build-module-cards.mjs`);
    process.exitCode = same ? 0 : 1;
  } else {
    writeFileSync(file, text);
    console.log(`${OUT}: ${modules.length} cards${missing.length ? `, ${missing.length} repos without one` : ''}`);
  }
}
