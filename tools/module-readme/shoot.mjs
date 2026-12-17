/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Takes the pictures of the module repos (docs/front*.png, docs/bucket.png, docs/pcb.png) and reads the controls of each
 * face, view by view.
 *
 * A card names a view; its module can be on a later tab of it (LEVEL 3), so each tab is tried. `answers`
 * are the answers of a test Tap (--answers): the faces show a Tap at work, and no Tap runs. An entry `picture` in the repo's
 * test/module-test.json, { "<view>": { path: answer } }, goes before them.
 *
 * docs/pcb.png: the hold panel, at its own address (#view/look/MODEL). While the XTM has no such panel there is no picture.
 *
 * Used by: ../module-readme.mjs (`--shots`).
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cardFor, readCards } from '../build-module-cards.mjs';
import { FRONT_HIGH, startPage } from './page.mjs';
import { faceKey, frontFile } from './parts.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** The box of a module. A module of the router is a column: from its head to the foot of the table. */
const BOX = 'const box = (e) => { const r = e.getBoundingClientRect(); const low = e.matches("th") ? e.closest("table").getBoundingClientRect().bottom : r.bottom; return { x: Math.max(0, r.x), y: Math.max(0, r.y), w: r.width, h: Math.min(low, innerHeight) - Math.max(0, r.y) }; };';

/**
 * The meters above the buckets: the element, and which one of them. Why: they have no number plate and stand in no
 * bucket, so nothing finds them by their name. Their boards open from a place on them (src/modules/meter-spots.ts).
 */
const METERS = { M405: ['#visualizerStage .xtm-meter-group', 0], M433: ['#visualizerStage .xtm-meter-group', 1], 'POD-22': ['#pod22Stage', 0], 'AMS-81': ['#pod22Wrap .p22-51', 0] };
const TABS = Array.from({ length: 24 }, (_, i) => i + 1);

/** Gives a list of what did not work, in words. `faces` gets { "view|model|name": { model, name, tab, controls } }. */
export async function shoot({ xtm, build, repos, want, faces, answers }) {
  const bad = [];
  const src = readFileSync(join(xtm, 'src/app/lower-unit-switcher.ts'), 'utf8');
  const stages = Object.fromEntries([...src.slice(src.indexOf('const STAGES')).matchAll(/^\s*(\w+):\s*\{\s*ids:\s*\['(\w+)'/gm)].map((m) => [m[1], m[2]]));
  // the test Tap had no sound server, and that is no fault to show; a value that the registry had not read yet is in its route
  if (answers['/api/sound']) answers['/api/sound'] = { ...answers['/api/sound'], ok: true, connected: true, near_limit: false, fix: null };
  for (const p of answers['/api/params']?.params ?? []) if (p.value === null && p.get) p.value = p.get.pointer.split('/').slice(1).reduce((v, k) => v?.[k], answers[p.get.path]) ?? null;
  if (answers['/api/bluetooth']) answers['/api/bluetooth'] = { ...answers['/api/bluetooth'], available: true, reason: '', controller: { ...answers['/api/bluetooth'].controller, powered: true } };
  const everyCard = readCards(xtm).modules;
  const page = await startPage(build);
  try {
    for (const r of repos) {
      const dir = join(xtm, r.path), docs = join(dir, 'docs');
      const f = join(dir, 'test/module-test.json');
      const mocks = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).picture ?? {} : {};
      const own = r.path.split('.')[0].toLowerCase();
      if (!r.cards.length && stages[own] && want.includes('bucket')) { // a bucket whose modules are repos of their own
        await page.open(own, { stage: stages[own], tab: 1, mock: { ...answers, ...mocks[own] } });
        mkdirSync(docs, { recursive: true });
        await page.shot(join(docs, 'bucket.png'), await page.evaluate(`${BOX} return { x: 0, y: 0, w: 1900, h: Math.max(...mods(document.getElementById('${stages[own]}')).map((m) => { const b = box(m); return b.y + b.h; })) };`));
      }
      const views = {}; // the modules of each tab that was opened
      const seen = []; // the first one seen gives the picture of the bucket
      let board = false; // the first one whose board opens gives its picture
      let open = null;
      for (const [i, c] of r.cards.entries()) {
        const [view, n] = /^(.*?)(?:-(\d))?$/.exec(c.view ?? '').slice(1);
        if (c.meter && METERS[c.model]) {
          const [what, k] = METERS[c.model];
          await page.open(view, { stage: 'pod22Stage', tab: 1, mock: {}, whole: true });
          open = null;
          const at = (js) => page.evaluate(`${BOX} const m = document.querySelectorAll(${JSON.stringify(what)})[${k}], a = box(document.getElementById('visualizerStage')), b = box(document.getElementById('pod22Stage')); return ${js};`);
          const take = async (file, js) => { await page.size(1900 / (await at(js)).w); await sleep(1500); await page.shot(join(docs, file), await at(js)); };
          mkdirSync(docs, { recursive: true });
          if (want.includes('front')) await take(frontFile(r.cards, i), '(([q]) => ({ ...q, h: Math.min(q.h, q.w * 0.553) }))([box(m)])'); // the group is higher than the housing that shows;
          if (want.includes('bucket')) await take('bucket.png', '{ x: a.x, y: a.y, w: a.w, h: b.y + b.h - a.y }');
          seen.push(c);
          faces[faceKey(c)] = { model: c.model, name: c.name, tab: 1, controls: [] };
          if (want.includes('pcb') && !board) {
            await page.size(1);
            await page.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); document.querySelector('.mp-spot[data-model="${c.model}"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`);
            await sleep(4000);
            const b = await page.evaluate(`${BOX} const on = [...document.querySelectorAll('.ir-pcb')].filter(shows).map(box); return on.length >= 4 ? [Math.min(...on.map((x) => x.y)), Math.max(...on.map((x) => x.y + x.h))] : null;`);
            board = !!b;
            if (b) { faces[faceKey(c)].board = true; await page.shot(join(docs, 'pcb.png'), { x: 0, y: Math.max(0, Math.floor(b[0]) - 10), w: 1900, h: Math.ceil(b[1] - b[0]) + 20 }); }
            else bad.push(`${r.path}: no board opens on ${c.model}`);
          }
          continue;
        }
        const stage = stages[view];
        if (!stage) { bad.push(`${r.path}: ${c.model ?? c.name}: no view ${c.view}`); continue; }
        // Which module on the stage is this card's: the one rule of build-module-cards.mjs. The tabs are opened one after the
        // other and remembered; a tab that is not there shows one that was there before.
        const pages = views[view] ??= [];
        const find = (all) => all.findIndex((x) => { const k = cardFor(everyCard, { ...x, view }); return k && k.model === c.model && k.name === c.name && k.view === c.view; });
        const go = async (t) => { if (open?.view !== view || open.tab !== t) { await page.open(view, { stage, tab: t, mock: { ...answers, ...mocks[view] } }); open = { view, tab: t }; } };
        const look = async (t) => {
          if (pages[t]) return pages[t];
          await go(t);
          return (pages[t] = await page.evaluate(`const st = document.getElementById(${JSON.stringify(stage)}); return st ? mods(st).map((m) => ({ model: modelOf(m), foot: doesOf(m), card: m.dataset.card })) : [];`));
        };
        let at = -1, st = '', tab = 0, gone = 0;
        for (const t of [...new Set(n ? [+n, ...TABS] : TABS)]) {
          const was = pages.filter((x, i) => x && i !== t).map((x) => JSON.stringify(x)), now = await look(t);
          at = find(now);
          if (at >= 0) { tab = t; break; }
          if (was.includes(JSON.stringify(now)) && ++gone > 1) break;
        }
        if (tab) { await go(tab); st = `const st = document.getElementById(${JSON.stringify(stage)}); const m = mods(st)[${at}];`; }
        if (!tab) { bad.push(`${r.path}: ${c.model ?? c.name} (${[c.foot ?? ''].flat()[0]}) not found in ${view}: ${[...new Set(pages.flat().filter(Boolean).map((m) => `${m.model}/${m.foot}`))].join(', ')}`); continue; }
        seen.push(c);
        faces[faceKey(c)] = { model: c.model, name: c.name, tab, controls: await page.evaluate(`${st} return controls(m);`) };
        mkdirSync(docs, { recursive: true });
        if (want.includes('bucket') && seen.length === 1) {
          const high = await page.evaluate(`${BOX} ${st} return Math.max(...mods(st).map((x) => { const b = box(x); return b.y + b.h; }));`);
          await page.shot(join(docs, 'bucket.png'), { x: 0, y: 0, w: 1900, h: Math.ceil(high) + 2 });
        }
        if (want.includes('front')) {
          const b = await page.evaluate(`${BOX} ${st} return box(m);`);
          await page.size(FRONT_HIGH / b.h);
          await sleep(1200);
          await page.shot(join(docs, frontFile(r.cards, i)), await page.evaluate(`${BOX} ${st} return box(m);`));
          await page.size(1);
          await sleep(600);
        }
        if (want.includes('pcb') && !board) {
          // Enter on the name of the module opens its board, as a hold does (src/modules/module-page.ts)
          await page.evaluate(`${st} const n = m.querySelector(':scope > :is(.wbs-mod-top, .dv-m498-top) > span:last-child:not(:first-child)'); (tidy(n?.textContent) ? n : m.querySelector(':scope > .wbs-mod-does, :scope > .dbfs-foot > span'))?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`);
          open = null;
          let high = 0;
          for (let t = 0; t < 24 && !high; t++) {
            await sleep(500);
            high = await page.evaluate(`${BOX} const on = [...document.querySelectorAll('.ir-pcb')].filter(shows); return on.length >= 4 ? Math.max(...on.map((x) => { const b = box(x); return b.y + b.h; })) : 0;`);
          }
          await sleep(high ? 2500 : 0); // the curve and the lists load after the panel
          if (!high) bad.push(`${r.path}: no board opens on ${c.model ?? c.name}`);
          board = high > 0;
          if (board) faces[faceKey(c)].board = true;
          if (high) await page.shot(join(docs, 'pcb.png'), { x: 0, y: 0, w: 1900, h: Math.ceil(high) + 2 });
        }
      }
      console.log(`${r.path}: ${seen.length} of ${r.cards.length} faces`);
    }
  } finally { await page.close(); }
  return bad;
}
