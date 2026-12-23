/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Takes the pictures of the module repositories (docs/front*.png, docs/bucket.png, docs/pcb.png) and reads the controls of each
 * face, view by view.
 *
 * A card names a view; its module can be on a later tab of it (LEVEL 3), so each tab is tried. `answers`
 * are the answers of a test Tap (--answers): the faces show a Tap at work, and no Tap runs. An entry `picture` in the repository's
 * test/module-test.json, { "<view>": { path: answer } }, goes before them.
 *
 * docs/pcb.png: the hold panel, at its own address (#view/look/MODEL). While the XTM (Ward-Beck XTM console) has no such panel there is no picture.
 *
 * Used by: ../module-readme.mjs (`--shots`).
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cardFor, readCards } from '../build-module-cards.mjs';
import { FRONT_HIGH, startPage } from './page.mjs';
import { faceKey, frontFile } from './parts.mjs';

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
/** The box of a module. A module of the router is a column: from its head to the foot of the table. */
const BOX = 'const box = (e) => { const r = e.getBoundingClientRect(); const low = e.matches("th") ? e.closest("table").getBoundingClientRect().bottom : r.bottom; return { x: Math.max(0, r.x), y: Math.max(0, r.y), w: r.width, h: Math.min(low, innerHeight) - Math.max(0, r.y) }; };';

/**
 * The meters above the buckets: the element, and which one of them. Why: they have no number plate and stand in no
 * bucket, so nothing finds them by their name. Their boards open from a place on them (src/modules/meter-spots.ts).
 */
const METERS = { M405: ['#visualizerStage .xtm-meter-group', 0], M433: ['#visualizerStage .xtm-meter-group', 1], 'POD-22': ['#pod22Stage', 0], 'AMS-81': ['#pod22Wrap .p22-51', 0] };
const TABS = Array.from({ length: 24 }, (_, index) => index + 1);

/** Gives a list of what did not work, in words. `faces` gets { "view|model|name": { model, name, tab, controls } }. */
export async function shoot({ xtm, build, repos: repositories, want, faces, answers }) {
  const bad = [];
  const source = readFileSync(join(xtm, 'src/app/lower-unit-switcher.ts'), 'utf8');
  const stages = Object.fromEntries([...source.slice(source.indexOf('const STAGES')).matchAll(/^\s*(\w+):\s*\{\s*ids:\s*\['(\w+)'/gm)].map((match) => [match[1], match[2]]));
  // the test Tap had no sound server, and that is no fault to show; a value that the registry had not read yet is in its route
  if (answers['/api/sound']) answers['/api/sound'] = { ...answers['/api/sound'], ok: true, connected: true, near_limit: false, fix: null };
  for (const parameter of answers['/api/params']?.params ?? []) if (parameter.value === null && parameter.get) parameter.value = parameter.get.pointer.split('/').slice(1).reduce((value, key) => value?.[key], answers[parameter.get.path]) ?? null;
  if (answers['/api/bluetooth']) answers['/api/bluetooth'] = { ...answers['/api/bluetooth'], available: true, reason: '', controller: { ...answers['/api/bluetooth'].controller, powered: true } };
  const everyCard = readCards(xtm).modules;
  const page = await startPage(build);
  try {
    for (const repository of repositories) {
      const directory = join(xtm, repository.path), documents = join(directory, 'docs');
      const file = join(directory, 'test/module-test.json');
      const mocks = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).picture ?? {} : {};
      const own = repository.path.split('.')[0].toLowerCase();
      if (!repository.cards.length && stages[own] && want.includes('bucket')) { // a bucket whose modules are repositories of their own
        await page.open(own, { stage: stages[own], tab: 1, mock: { ...answers, ...mocks[own] } });
        mkdirSync(documents, { recursive: true });
        await page.shot(join(documents, 'bucket.png'), await page.evaluate(`${BOX} return { x: 0, y: 0, w: 1900, h: Math.max(...mods(document.getElementById('${stages[own]}')).map((m) => { const b = box(m); return b.y + b.h; })) };`));
      }
      const views = {}; // the modules of each tab that was opened
      const seen = []; // the first one seen gives the picture of the bucket
      let board = false; // the first one whose board opens gives its picture
      let open = null;
      for (const [index, card] of repository.cards.entries()) {
        const [view, count] = /^(.*?)(?:-(\d))?$/.exec(card.view ?? '').slice(1);
        if (card.meter && METERS[card.model]) {
          const [what, key] = METERS[card.model];
          await page.open(view, { stage: 'pod22Stage', tab: 1, mock: {}, whole: true });
          open = null;
          const at = (expression) => page.evaluate(`${BOX} const m = document.querySelectorAll(${JSON.stringify(what)})[${key}], a = box(document.getElementById('visualizerStage')), b = box(document.getElementById('pod22Stage')); return ${expression};`);
          const take = async (file, expression) => { await page.size(1900 / (await at(expression)).w); await sleep(1500); await page.shot(join(documents, file), await at(expression)); };
          mkdirSync(documents, { recursive: true });
          if (want.includes('front')) await take(frontFile(repository.cards, index), '(([q]) => ({ ...q, h: Math.min(q.h, q.w * 0.553) }))([box(m)])'); // the group is higher than the housing that shows;
          if (want.includes('bucket')) await take('bucket.png', '{ x: a.x, y: a.y, w: a.w, h: b.y + b.h - a.y }');
          seen.push(card);
          faces[faceKey(card)] = { model: card.model, name: card.name, tab: 1, controls: [] };
          if (want.includes('pcb') && !board) {
            await page.size(1);
            await page.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); document.querySelector('.mp-spot[data-model="${card.model}"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`);
            await sleep(4000);
            const box = await page.evaluate(`${BOX} const on = [...document.querySelectorAll('.ir-pcb')].filter(shows).map(box); return on.length >= 4 ? [Math.min(...on.map((x) => x.y)), Math.max(...on.map((x) => x.y + x.h))] : null;`);
            board = !!box;
            if (box) { faces[faceKey(card)].board = true; await page.shot(join(documents, 'pcb.png'), { x: 0, y: Math.max(0, Math.floor(box[0]) - 10), w: 1900, h: Math.ceil(box[1] - box[0]) + 20 }); }
            else bad.push(`${repository.path}: no board opens on ${card.model}`);
          }
          continue;
        }
        const stage = stages[view];
        if (!stage) { bad.push(`${repository.path}: ${card.model ?? card.name}: no view ${card.view}`); continue; }
        // Which module on the stage is this card's: the one rule of build-module-cards.mjs. The tabs are opened one after the
        // other and remembered; a tab that is not there shows one that was there before.
        const pages = views[view] ??= [];
        const find = (all) => all.findIndex((item) => { const key = cardFor(everyCard, { ...item, view }); return key && key.model === card.model && key.name === card.name && key.view === card.view; });
        const go = async (number) => { if (open?.view !== view || open.tab !== number) { await page.open(view, { stage, tab: number, mock: { ...answers, ...mocks[view] } }); open = { view, tab: number }; } };
        const look = async (number) => {
          if (pages[number]) return pages[number];
          await go(number);
          return (pages[number] = await page.evaluate(`const st = document.getElementById(${JSON.stringify(stage)}); return st ? mods(st).map((m) => ({ model: modelOf(m), foot: doesOf(m), card: m.dataset.card })) : [];`));
        };
        let at = -1, st = '', tab = 0, gone = 0;
        for (const number of [...new Set(count ? [+count, ...TABS] : TABS)]) {
          const was = pages.filter((item, index) => item && index !== number).map((item) => JSON.stringify(item)), now = await look(number);
          at = find(now);
          if (at >= 0) { tab = number; break; }
          if (was.includes(JSON.stringify(now)) && ++gone > 1) break;
        }
        if (tab) { await go(tab); st = `const st = document.getElementById(${JSON.stringify(stage)}); const m = mods(st)[${at}];`; }
        if (!tab) { bad.push(`${repository.path}: ${card.model ?? card.name} (${[card.foot ?? ''].flat()[0]}) not found in ${view}: ${[...new Set(pages.flat().filter(Boolean).map((model) => `${model.model}/${model.foot}`))].join(', ')}`); continue; }
        seen.push(card);
        faces[faceKey(card)] = { model: card.model, name: card.name, tab, controls: await page.evaluate(`${st} return controls(m);`) };
        mkdirSync(documents, { recursive: true });
        if (want.includes('bucket') && seen.length === 1) {
          const high = await page.evaluate(`${BOX} ${st} return Math.max(...mods(st).map((x) => { const b = box(x); return b.y + b.h; }));`);
          await page.shot(join(documents, 'bucket.png'), { x: 0, y: 0, w: 1900, h: Math.ceil(high) + 2 });
        }
        if (want.includes('front')) {
          const box = await page.evaluate(`${BOX} ${st} return box(m);`);
          await page.size(FRONT_HIGH / box.h);
          await sleep(1200);
          await page.shot(join(documents, frontFile(repository.cards, index)), await page.evaluate(`${BOX} ${st} return box(m);`));
          await page.size(1);
          await sleep(600);
        }
        if (want.includes('pcb') && !board) {
          // Enter on the name of the module opens its board, as a hold does (src/modules/module-page.ts)
          await page.evaluate(`${st} const n = m.querySelector(':scope > :is(.wbs-mod-top, .dv-m498-top) > span:last-child:not(:first-child)'); (tidy(n?.textContent) ? n : m.querySelector(':scope > .wbs-mod-does, :scope > .dbfs-foot > span'))?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`);
          open = null;
          let high = 0;
          for (let attempt = 0; attempt < 24 && !high; attempt++) {
            await sleep(500);
            high = await page.evaluate(`${BOX} const on = [...document.querySelectorAll('.ir-pcb')].filter(shows); return on.length >= 4 ? Math.max(...on.map((x) => { const b = box(x); return b.y + b.h; })) : 0;`);
          }
          await sleep(high ? 2500 : 0); // the curve and the lists load after the panel
          if (!high) bad.push(`${repository.path}: no board opens on ${card.model ?? card.name}`);
          board = high > 0;
          if (board) faces[faceKey(card)].board = true;
          if (high) await page.shot(join(documents, 'pcb.png'), { x: 0, y: 0, w: 1900, h: Math.ceil(high) + 2 });
        }
      }
      console.log(`${repository.path}: ${seen.length} of ${repository.cards.length} faces`);
    }
  } finally { await page.close(); }
  return bad;
}
