#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-manuals.mjs: each manual has the same words in the README and in the help, and each control that it names is on
 * the face.
 *
 * Why: a manual that names a key which the face does not have sends a beginner nowhere.
 *
 *   always        the README block and the files of the help have every text of manual.json
 *   --dir BUILD   the page of a build in headless Chrome, the Tap blocked: each view and tab is opened. Each control without
 *                 `where` must be found on its face, by the rule of the help (src/modules/manual-match.ts)
 *   --dump FILE   with --dir: writes what each face has (labels, keys, hooks), for a person who writes a manual
 *
 * Reads:   manual.json, README.md, src/app/switcher/view-table.ts, test/module-test.json (`picture`); the build
 * Writes:  only FILE of --dump
 * Needs:   Node 22.18+, the submodules; with --dir Chrome or Chromium
 *
 * Usage:
 *     node tools/check-manuals.mjs
 *     node tools/check-manuals.mjs --dir /path/build [--views trim,cld] [--dump faces.json]
 */
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { controlText, manualParts } from '../src/modules/manual-text.ts';
import { ROOT, cardFor } from './build-module-cards.mjs';
import { helpFiles, manualFolders, readFolder } from './build-manuals.mjs';
import { plain } from './module-readme/manual.mjs';
import { cell } from './module-readme/render.mjs';
import { startPage } from './module-readme/page.mjs';

const { values: options } = parseArgs({ options: { dir: { type: 'string' }, views: { type: 'string' }, dump: { type: 'string' } } });
const folders = manualFolders().map(readFolder);
const faults = [];

/** Every text that a reader sees in an entry. */
const textsOf = (entry) => manualParts(entry).flatMap((part) => [part.heading, ...(part.kind === 'text' ? [part.text]
  : part.kind === 'controls' ? part.controls.flatMap((control) => [control.name, controlText(control)])
    : part.kind === 'task' ? [...part.steps, part.result]
      : part.kind === 'faults' ? part.faults.flatMap((fault) => [fault.sign, fault.cause, fault.remedy]) : part.notes)]);

function checkWords() {
  const help = helpFiles(folders);
  for (const { path, key, entries } of folders.filter((folder) => folder.entries.length)) {
    const readme = readFileSync(join(ROOT, path === '.' ? 'docs/MANUAL.md' : join(path, 'README.md')), 'utf8');
    const block = /<!-- made:manual -->\n([\s\S]*?)<!-- \/made:manual -->/.exec(readme)?.[1] ?? '';
    for (const text of entries.flatMap(textsOf)) if (!block.includes(plain(text)) && !block.includes(cell(plain(text)))) faults.push(`${path}: the README does not have: ${text}`);
    assert.deepEqual(JSON.parse(help.get(`manuals/${key}.json`)).modules, entries, `${key}: the help has other words than manual.json`);
  }
}

/** In the page: what a face has that a manual can name. */
const DUMP = `const dumpOf = (face) => { const seen = new Set(), out = [];
  for (const element of face.querySelectorAll('button, select, input, textarea, a[href], [role], [data-ir-key], [title], [aria-label], [class*=lamp], [class*=led], [class*=meter], .dm-name')) {
    const hooks = Object.entries(element.dataset).filter(([key]) => !/^(rack|said|dot)/.test(key)).slice(0, 3).map(([key, value]) => key + '=' + String(value).slice(0, 24)).join(' ');
    const row = { tag: element.tagName.toLowerCase(), label: tidy(element.getAttribute('aria-label') || element.getAttribute('title') || element.textContent).slice(0, 140), title: tidy(element.getAttribute('title')).slice(0, 160) || undefined,
      class: String(element.getAttribute('class') || '').split(' ').slice(0, 3).join(' '), hooks: hooks || undefined, role: element.getAttribute('role') || undefined, shown: shows(element) ? undefined : false };
    const text = JSON.stringify(row); if (seen.has(text) || (!row.label && !row.hooks && !row.class)) continue; seen.add(text); out.push(row); if (out.length > 120) break; }
  return out; };`;

/** Opens every view and tab, and looks for each control on its face. */
async function checkFaces(build) {
  const source = readFileSync(join(ROOT, 'src/app/switcher/view-table.ts'), 'utf8');
  const stages = Object.fromEntries([...source.slice(source.indexOf('const STAGES')).matchAll(/^\s*'?([\w-]+)'?:\s*\{\s*ids:\s*\['(\w+)'/gm)].map((match) => [match[1], match[2]]));
  // the video buckets are made at run time: src/app/video-buckets.ts
  const video = [...readFileSync(join(ROOT, 'src/app/video-buckets.ts'), 'utf8').matchAll(/\{ id: '(\w+)', folder:/g)].map((match) => match[1]);
  for (const view of video) stages[view] = `vb${view}Stage`;
  const matcher = stripTypeScriptTypes(readFileSync(join(ROOT, 'src/modules/manual-match.ts'), 'utf8')).replace(/^export /gm, '');
  const rows = folders.flatMap((folder) => folder.rows.map((row) => ({ ...row, owner: folder }))), cards = folders.flatMap((folder) => (existsSync(join(ROOT, folder.path, 'module.json')) ? JSON.parse(readFileSync(join(ROOT, folder.path, 'module.json'), 'utf8')).modules : folder.entries).map((card) => ({ ...card, folder })));
  const mocks = Object.assign({}, ...folders.map(({ path }) => { const file = join(ROOT, path, 'test/module-test.json'); return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).picture ?? {} : {}; }));
  const views = [...new Set(cards.map((card) => card.view))].filter((view) => view && (!options.views || options.views.split(',').includes(view)));
  const dump = {}, met = new Set(), missing = new Map();
  const page = await startPage(build);
  try {
    for (const view of views) {
      const stage = stages[view.replace(/-\d+$/, '')];
      if (!stage) { console.log(`  no stage for the view ${view}`); continue; }
      let before = '', same = 0;
      for (let tab = 1; tab <= 24 && same < 1; tab++) {
        await page.open(video.includes(view) ? `vb${view}` : view, { stage, tab, mock: mocks[view] });
        const faces = await page.evaluate(`const stageElement = document.getElementById(${JSON.stringify(stage)}); return stageElement ? mods(stageElement).map((face) => ({ model: modelOf(face), foot: doesOf(face), card: face.dataset.card })) : [];`);
        const now = JSON.stringify(faces);
        if (now === before) { same++; continue; }
        before = now;
        for (const [place, face] of faces.entries()) {
          const card = cardFor(cards, { ...face, view }), name = card && `${card.view}|${card.model ?? ''}|${card.name}`;
          if (!card || met.has(name)) continue;
          met.add(name);
          const row = rows.find((item) => item.view === card.view && item.model === card.model && item.name === card.name), entry = row && row.owner.entries[row.at];
          const result = await page.evaluate(`${DUMP}\n${matcher}\nconst face = mods(document.getElementById(${JSON.stringify(stage)}))[${place}];
            return { dump: ${options.dump ? 'dumpOf(face)' : '[]'}, lost: ${JSON.stringify((entry?.controls ?? []).filter((control) => !control.where))}.filter((control) => !elementsOf(face, control).length).map((control) => control.name) };`);
          if (options.dump) dump[name] = { folder: card.folder.path, tab, foot: face.foot, elements: result.dump };
          if (result.lost.length) missing.set(`${card.folder.path}: ${card.model ?? ''} ${card.name}`, result.lost);
        }
      }
      console.log(`  ${view}: ${[...met].filter((name) => name.startsWith(`${view}|`)).length} faces`);
    }
  } finally { await page.close(); }
  for (const [name, controls] of missing) faults.push(`${name}: not on the face: ${controls.join(', ')}`);
  const unseen = cards.filter((card) => views.includes(card.view) && !met.has(`${card.view}|${card.model ?? ''}|${card.name}`));
  console.log(`faces: ${met.size} seen; not drawn without a Tap or in this look: ${unseen.length}${unseen.length ? ` (${unseen.map((card) => `${card.view}/${card.model ?? card.name}`).join(', ')})` : ''}`);
  if (options.dump) writeFileSync(options.dump, JSON.stringify(dump, null, 1));
}

if (!options.dump && !options.views) checkWords(); // (with --views: only those faces, also before the READMEs are written)
if (options.dir) await checkFaces(options.dir);
for (const fault of faults) console.log(`✘ ${fault}`);
console.log(`manuals: ${folders.reduce((sum, folder) => sum + folder.entries.length, 0)} entries, ${faults.length} faults`);
process.exitCode = faults.length ? 1 : 0;
