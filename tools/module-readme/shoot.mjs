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
const BOX = 'const box = (e) => { const r = e.getBoundingClientRect(); return { x: Math.max(0, r.x), y: Math.max(0, r.y), w: r.width, h: r.height }; };';

/** Gives a list of what did not work, in words. `faces` gets { "view|model|name": { model, name, tab, controls } }. */
export async function shoot({ xtm, build, repos, want, faces, answers }) {
  const bad = [];
  const src = readFileSync(join(xtm, 'src/app/lower-unit-switcher.ts'), 'utf8');
  const stages = Object.fromEntries([...src.slice(src.indexOf('const STAGES')).matchAll(/^\s*(\w+):\s*\{\s*ids:\s*\['(\w+)'/gm)].map((m) => [m[1], m[2]]));
  // the test Tap had no sound server, and that is no fault to show; a value that the registry had not read yet is in its route
  if (answers['/api/sound']) answers['/api/sound'] = { ...answers['/api/sound'], ok: true, connected: true, near_limit: false, fix: null };
  for (const p of answers['/api/params']?.params ?? []) if (p.value === null && p.get) p.value = p.get.pointer.split('/').slice(1).reduce((v, k) => v?.[k], answers[p.get.path]) ?? null;
  const everyCard = readCards(xtm).modules;
  const page = await startPage(build);
  try {
    for (const r of repos) {
      const dir = join(xtm, r.path), docs = join(dir, 'docs');
      const f = join(dir, 'test/module-test.json');
      const mocks = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).picture ?? {} : {};
      const seen = [];
      let open = null;
      for (const [i, c] of r.cards.entries()) {
        const [view, n] = /^(.*?)(?:-(\d))?$/.exec(c.view ?? '').slice(1);
        const stage = stages[view];
        if (!stage) { bad.push(`${r.path}: ${c.model ?? c.name}: no view ${c.view}`); continue; }
        // which module on the stage is this card's: the one rule of build-module-cards.mjs
        const which = async () => {
          const all = await page.evaluate(`const st = document.getElementById(${JSON.stringify(stage)}); return st ? mods(st).map((m) => ({ model: modelOf(m), foot: doesOf(m), card: m.dataset.card })) : [];`);
          return all.findIndex((x) => { const k = cardFor(everyCard, { ...x, view }); return k && k.model === c.model && k.name === c.name && k.view === c.view; });
        };
        let at = -1, st = '';
        let tab = 0;
        for (const t of open?.view === view ? [open.tab, 1, 2, 3, 4] : n ? [+n, 1, 2, 3, 4] : [1, 2, 3, 4]) {
          if (open?.view !== view || open.tab !== t) {
            await page.open(view, { stage, tab: t, mock: { ...answers, ...mocks[view] } });
            // a tab that is not there shows the first one again
            if (t > 1 && !(await page.evaluate(`return location.hash.includes('-${t}');`))) { open = null; continue; }
            open = { view, tab: t };
          }
          at = await which();
          if (at >= 0) { tab = t; st = `const st = document.getElementById(${JSON.stringify(stage)}); const m = mods(st)[${at}];`; break; }
        }
        if (!tab) { bad.push(`${r.path}: ${c.model ?? c.name} not found in ${view}: ${await page.evaluate(`const st = document.getElementById('${stage}'); return [...new Set(mods(st).map((m) => modelOf(m) + '/' + doesOf(m)))].join(', ');`)}`); continue; }
        seen.push(c);
        faces[faceKey(c)] = { model: c.model, name: c.name, tab, controls: await page.evaluate(`${st} return controls(m);`) };
        mkdirSync(docs, { recursive: true });
        if (want.includes('bucket') && i === 0) {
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
        if (want.includes('pcb') && i === 0) {
          // the address of the board: the model number (or the name at the foot) in small letters, as module-page.ts makes it
          const id = (c.model ?? c.name).toLowerCase().replace(/[^a-z0-9.+]+/g, '-').replace(/^-|-$/g, '');
          await page.open(view, { stage, tab, mock: { ...answers, ...mocks[view] }, board: encodeURIComponent(id) });
          open = null;
          let high = 0;
          for (let t = 0; t < 24 && !high; t++) {
            await sleep(500);
            high = await page.evaluate(`${BOX} const on = [...document.querySelectorAll('.ir-pcb')].filter(shows); return on.length >= 4 ? Math.max(...on.map((x) => { const b = box(x); return b.y + b.h; })) : 0;`);
          }
          await sleep(high ? 2500 : 0); // the curve and the lists load after the panel
          if (!high) bad.push(`${r.path}: no board at #${view}/wbs-ca/${id}`);
          if (high) await page.shot(join(docs, 'pcb.png'), { x: 0, y: 0, w: 1900, h: Math.ceil(high) + 2 });
        }
      }
      console.log(`${r.path}: ${seen.length} of ${r.cards.length} faces`);
    }
  } finally { await page.close(); }
  return bad;
}
