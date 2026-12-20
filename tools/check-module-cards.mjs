#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-module-cards.mjs: every module face has a card, every card has a face, every link has a target, and every guide
 * follows the rule (docs/MODULE-PCB.md; XTM #163, #166).
 *
 * Why: the board behind each model number, the README of each module repo and the guide read the cards (module.json).
 * A face without one opens an empty board, and a guide that names a key the face does not have sends a beginner nowhere.
 *
 *   always       each repo has a module.json; the form of each card; archive and from are keys of
 *                public/module-lineage.json, or the public folder or page of a product; core.path is in this checkout when the repo is; public/module-cards.json is
 *                up to date; the rule of the guides
 *   --dir BUILD  the page in headless Chrome, the Tap blocked: every view and tab is opened. A face without a card, a card
 *                without a face, a word in capitals in a guide that is not on the face, a step that names a control under
 *                the open RECEIVER drawer, and a name at the foot that does not fit its place ("ECHO CANC…"), are faults
 *   --external   GitHub: each linked repo is public and has the path (the token: GITHUB_TOKEN, else `gh auth token`)
 *   --tap URL    GET /api/plugins of a Tap: the plugin that the card names is there; a device that is not
 *                there is only told (an insert is a device only while it runs). Not in CI
 *   --self-test  one broken example of each fault: each must be found
 *
 * The rule of a guide: 3 to 7 steps. A step has at most 8 words (a sign alone is not a word) and starts with a verb:
 * PICK, SET, TURN, PUSH, HOLD, WATCH, LISTEN or TYPE. The last step says what you see or hear: it starts with WATCH or LISTEN.
 * A step may name another module by its number (LISTEN at an M470W): the words on that module count too.
 * The drawer that the bottom screw opens stays open and covers the foot of the face: a step closes it (PUSH the screw
 * again) before a step names a control that is under it.
 * The words in capitals are the words on the face: its lettering, its screens, and the RECEIVER drawer under it.
 *
 * What may differ, and why: tools/module-cards.allow.json, a list of entries with a `why`:
 *   { "face":  { "view", "model", "foot" }, why }   a face that needs no card (a regular expression for each; none = any)
 *   { "card":  "M775T", "view": "webrtc", why }     a card whose face is not drawn without a Tap (card: the model or name)
 *   { "words": ["STOP"], "card": "M490W", why }     words that the face shows only with a Tap, or after a press
 * An entry that is never used is a fault too, so that the list stays true (only with --dir).
 *
 * Reads:   .gitmodules; each module.json; public/module-cards.json; public/module-lineage.json; the build (--dir)
 * Writes:  nothing; with --faces FILE the faces that it found, as JSON
 * Rerun:   safe
 * Needs:   Node 22+, the submodules; with --dir Chrome or Chromium ($CHROME names another)
 *
 * Usage:
 *     node tools/check-module-cards.mjs --self-test && node tools/check-module-cards.mjs
 *     node tools/check-module-cards.mjs --dir /tmp/build            # also the faces
 *     node tools/check-module-cards.mjs --dir /tmp/build --views trim,cld --looks wbs-ca,wbs-dark
 *     node tools/check-module-cards.mjs --external                  # also the links on GitHub
 *
 * Exit: 0 all good, 1 a fault, 2 a usage or start error.
 * Related: tools/build-module-cards.mjs (the cards and cardFor), tools/check-looks.mjs (the browser)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { NO_FACE, OUT, ROOT, cardFor, cardsText, isDevice, moduleRepositories, readCards } from './build-module-cards.mjs';

const LINEAGE = 'public/module-lineage.json', ALLOW = 'tools/module-cards.allow.json';
const readJson = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));

// ---------------------------------------------------------------- the guide

const VERBS = ['PICK', 'SET', 'TURN', 'PUSH', 'HOLD', 'WATCH', 'LISTEN', 'TYPE'];
/** The words of a step: the parts with a letter or a digit. */
const words = (t) => String(t).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
/** What is wrong with a guide. */
export function guideFaults(guide) {
  if (!Array.isArray(guide)) return ['no guide'];
  const out = [];
  if (guide.length < 3 || guide.length > 7) out.push(`the guide has ${guide.length} steps (3 to 7)`);
  guide.forEach((s, i) => {
    const w = words(s), verb = w[0]?.replace(/[^A-Za-z]/g, '');
    if (w.length > 8) out.push(`step ${i + 1} has ${w.length} words (8 at most): ${s}`);
    if (!VERBS.includes(verb)) out.push(`step ${i + 1} does not start with ${VERBS.join(', ')}: ${s}`);
    if (i === guide.length - 1 && !['WATCH', 'LISTEN'].includes(verb)) out.push(`the last step does not say what you see or hear (WATCH, LISTEN): ${s}`);
  });
  return out;
}
/** A word as it is compared: capitals, letters and digits only. */
const bare = (w) => w.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
/** The words of a step without its verb, and without the verb of a second sentence in it ("PUSH the screw. PICK the source."). */
const noVerbs = (step) => words(step).filter((w, i, all) => i && !(/[.:]$/.test(all[i - 1]) && VERBS.includes(bare(w))));
/** The words of a step that name a part of the face: all capitals, two letters or more, after the verb. */
export const faceWords = (step) => noVerbs(step).flatMap((w) => w.split(/[/·…-]/)).filter((w) => /\p{Lu}.*\p{Lu}/u.test(w) && w === w.toUpperCase()).map(bare);
/** The names in a step that can be under the drawer: each word in capitals, also one letter or a number (the R knob, 60), and a colour with KEY or KNOB. */
const drawerWords = (step) => [...noVerbs(step).flatMap((w) => w.split(/[/·…-]/)).filter((w) => /[\p{Lu}\d]/u.test(w) && w === w.toUpperCase()).map(bare),
  ...[...step.matchAll(/\b(red|green|yellow|white|black|orange) (?:\S+ )?(key|knob)\b/gi)].map((m) => `${m[1]} ${m[2]}`.toUpperCase())];
/** The steps that name a control under the drawer while it is open: [the name, the step]. `under`: the names that only the closed drawer shows. */
export function coveredSteps(guide, under) {
  const out = [];
  let open = false;
  for (const s of guide) {
    if (/\bscrew again\b/.test(s)) open = false;
    else if (/\bbottom screw\b/.test(s)) open = true;
    else if (open) for (const w of drawerWords(s)) if (under.has(w)) out.push([w, s]);
  }
  return out;
}

// ---------------------------------------------------------------- one card

const GITHUB = /^[\w.-]+\/[\w.-]+$/;
const KEYS = ['model', 'name', 'foot', 'does', 'view', 'archive', 'from', 'core', 'engine', 'meter', 'io', 'guide'];
/** What is wrong with the card, without a browser or the network. `here`: GitHub name → folder in this checkout. */
export function cardFaults(c, { lineage, here, root = ROOT }) {
  const out = [], text = (v) => typeof v === 'string' && v.trim() !== '';
  for (const k of Object.keys(c)) if (!KEYS.includes(k)) out.push(`unknown field "${k}"`);
  for (const k of ['model', 'archive', 'from', 'engine']) if (!(k in c)) out.push(`no "${k}" (null when there is none)`);
  if (c.model !== null && !text(c.model)) out.push('"model" is not a text or null');
  for (const k of ['name', 'does', 'view']) if (!text(c[k])) out.push(`no "${k}"`);
  if ('foot' in c && ![c.foot].flat().every(text)) out.push('"foot" is not a text or a list of texts');
  for (const k of ['archive', 'from']) {
    const a = c[k];
    if (a == null || (k === 'archive' && a === 'unpublished')) continue;
    if (typeof a === 'string') { if (!lineage[a]) out.push(`${k} ${a} is not in ${LINEAGE}`); }
    else if (!(GITHUB.test(a.repo ?? '') && text(a.path) && !a.page) && !(/^https:\/\/(www\.)?wbsps\.ca\/./.test(a.page ?? '') && !a.repo)) out.push(`"${k}" is not a key of ${LINEAGE}, { repo: "owner/name", path } or { page: "https://wbsps.ca/…" }`);
  }
  if (c.archive && c.from) out.push('both "archive" and "from": a card of an archive module descends from no other');
  if (!c.core || !GITHUB.test(c.core.repo ?? '') || !text(c.core.path) || !('crate' in c.core)) out.push('"core" is not { repo: "owner/name", path, crate }');
  else {
    const dir = here.get(c.core.repo);
    if (dir !== undefined && !existsSync(join(root, dir, c.core.path))) out.push(`dead path: ${c.core.repo} has no ${c.core.path}`);
  }
  if (c.engine && !(text(c.engine.plugin) && (c.engine.device === null || ([c.engine.device].flat().length && [c.engine.device].flat().every(text))))) out.push('"engine" is not { plugin, device } or null (device: a glob, a list of globs, or null when the plugin lists no devices)');
  if ('meter' in c && (c.meter !== 'page' || c.engine)) out.push('"meter" is only "page", for a module without an engine');
  for (const k of ['in', 'out']) if (!['audio', 'data', 'none'].includes(c.io?.[k])) out.push(`io.${k} is not audio, data or none`);
  return [...out, ...guideFaults(c.guide)];
}
export const nameOf = (c) => (c.model ? `${c.model}${c.foot ? ` (${[c.foot].flat()[0]})` : ''}` : c.name);

let facts;
/** The lineage and the checkout: the same for every card. */
const known = () => facts ??= { lineage: readJson(LINEAGE).modules, here: new Map(moduleRepositories().map((r) => [r.repo, r.path])) };
/** The cards of one repo, and everything that is wrong with its module.json. */
export function repositoryFaults({ path, repo, inside }) {
  const file = join(ROOT, path, 'module.json');
  if (!existsSync(file) && inside) return { cards: [], faults: [] }; // its card may be in the repo around it; --dir finds a face without one
  if (NO_FACE[path]) return { cards: [], faults: existsSync(file) ? ['it has a module.json now: take it out of NO_FACE (tools/build-module-cards.mjs)'] : [] };
  if (!existsSync(file)) return { cards: [], faults: ['no module.json'] };
  let d;
  try { d = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return { cards: [], faults: [`module.json: ${e.message}`] }; }
  if (!Array.isArray(d.modules)) return { cards: [], faults: ['module.json has no "modules"'] };
  if (!d.modules.length) return { cards: [], faults: d.why ? [] : ['"modules" is empty and there is no "why"'] };
  return { cards: d.modules.map((m) => ({ ...m, repo })), faults: d.modules.flatMap((m) => cardFaults(m, known()).map((f) => `${nameOf(m)}: ${f}`)) };
}

// ---------------------------------------------------------------- the faces

/** In the page: waits until every module of the stage came out from its mask and the names at the foot are laid out (src/app/rack-ratio.ts). */
const LAID = (id) => `(async () => { const st = document.getElementById(${JSON.stringify(id)}), frame = () => new Promise((r) => requestAnimationFrame(r));
  for (const t0 = Date.now(); st && Date.now() - t0 < 5000 && (st.matches('.rack-revealing') || [...st.querySelectorAll('.rack-mask, .wbs-mod-does:not([data-does])')].some((e) => e.offsetWidth && e.checkVisibility({ visibilityProperty: true, opacityProperty: true })));) await frame();
  await frame(); await frame(); await frame(); })()`;
/** In the page: every module face of a stage, its model, the text at its foot and the words on it. */
const FACES = (id) => `(() => {
  const st = document.getElementById(${JSON.stringify(id)}); if (!st) return [];
  const clean = (t) => String(t || '').replace(/\\s+/g, ' ').trim();
  const TOP = ':scope > :is(.wbs-mod-top, .dv-m498-top)';
  const read = (m) => {
    const out = new Set();
    // (a module of the router is a column of a table: its head cell, and the cells under it)
    const col = m.matches('th') ? [...m.closest('table').rows].map((r) => r.cells[m.cellIndex]).filter((c) => c && c !== m) : [];
    for (const at of [m, m.closest('.ir-slot'), ...col].filter(Boolean)) {
      const w = document.createTreeWalker(at, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) if (!/^(STYLE|SCRIPT)$/.test(w.currentNode.parentElement?.tagName) && (at === m || at.matches('td, th') || !w.currentNode.parentElement.closest('.wbs-mod'))) out.add(clean(w.currentNode.data));
      for (const e of at.querySelectorAll('[data-title], input[value], [placeholder]')) { out.add(clean(e.dataset.title)); if (e.type === 'button') out.add(clean(e.value)); }
    }
    // a dot screen: its text (data-dm), or one letter for each part: put them in a row again
    const rows = new Map();
    for (const e of m.querySelectorAll('[data-dm]')) {
      const t = e.dataset.dm;
      if (t[0] !== '[') { out.add(clean(t)); continue; }
      try { const g = JSON.parse(t), svg = e.closest('svg') ?? m; out.add(clean(g[0])); rows.set(svg, [...(rows.get(svg) ?? []), g]); } catch { /* not a screen */ }
    }
    for (const g of rows.values()) for (const y of new Set(g.map((x) => x[2]))) out.add(clean(g.filter((x) => x[2] === y).sort((a, b) => a[1] - b[1]).map((x) => x[0]).join('')));
    return [...out].filter(Boolean);
  };
  // The text of a dot screen that has one part for each letter
  const screen = (svg) => { const g = [...svg.querySelectorAll('[data-dm^="["]')].map((e) => JSON.parse(e.dataset.dm)); return [...new Set(g.map((x) => x[2]))].map((y) => g.filter((x) => x[2] === y).sort((a, b) => a[1] - b[1]).map((x) => x[0]).join('')).join(' '); };
  // The names on the face that cannot be read or reached while the drawer of the bottom screw is open (src/modules/insert-rack.ts): 40 % under it
  const under = (m) => {
    const slot = m.closest('.ir-slot'), drawer = slot?.querySelector(':scope > .ir-rx');
    if (!drawer || !slot.querySelector(':scope > .ir-rx-screw')) return [];
    const was = slot.classList.contains('ir-rx-open'), hid = new Set(), seen = new Set(String(drawer.textContent).toUpperCase().split(/[^\\p{L}\\p{N}]+/u));
    slot.classList.add('ir-rx-open');
    const d = drawer.getBoundingClientRect();
    for (const e of m.querySelectorAll('*')) {
      if (e.closest('.wbs-mod-top, .wbs-mod-does')) continue; // (the name of the module is no control)
      const push = [...e.classList].map((c) => /^ir-push-(red|green|yellow|white|black|orange)$/.exec(c)?.[1]).find(Boolean);
      const cap = e.matches('.ir-knob') ? /#ir-cap-(red|green|yellow|white|black|orange)/.exec(e.innerHTML)?.[1] : undefined;
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(' '), dm = e.matches('svg') ? screen(e) : e.dataset?.dm?.[0] === '[' ? '' : e.dataset?.dm ?? '';
      const names = [...(own + ' ' + dm).split(/[\\s/·…-]+/).map((w) => w.toUpperCase().replace(/[^\\p{L}\\p{N}]/gu, '')), push && push.toUpperCase() + ' KEY', cap && cap.toUpperCase() + ' KNOB'].filter(Boolean);
      const r = e.getBoundingClientRect();
      if (!names.length || !r.width || !r.height) continue;
      const w = Math.min(r.right, d.right) - Math.max(r.left, d.left), h = Math.min(r.bottom, d.bottom) - Math.max(r.top, d.top);
      const to = w > 0 && h > 0 && w * h >= 0.4 * r.width * r.height ? hid : seen;
      for (const n of names) to.add(n);
    }
    slot.classList.toggle('ir-rx-open', was);
    return [...hid].filter((n) => !seen.has(n));
  };
  // The parts of a name at the foot that are wider than their place: the browser ends them in "…" (src/modules/foot-title.ts)
  const cut = (foot) => !foot?.offsetWidth ? [] : (foot.matches('.does-split') ? [...foot.children] : [foot]).filter((p) => {
    const cs = getComputedStyle(p), width = parseFloat(cs.width), text = document.createRange(); text.selectNodeContents(p);
    return text.getBoundingClientRect().width / (p.getBoundingClientRect().width / width || 1) > width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.1;
  }).map((p) => clean(p.textContent));
  // (the modules of the DMF page are drawn in one SVG: a number at the top and a name at the foot for each, in the same order)
  const svg = st.querySelector('.pg-svg'), feet = svg ? [...svg.querySelectorAll('.pg-head')] : [];
  const drawn = feet.length ? [...svg.querySelectorAll('.pg-model')].map((t, i) => ({ model: clean(t.textContent), foot: clean(feet[i]?.textContent), cls: 'pg-lane', tab: '', empty: false, words: [...svg.querySelectorAll('text')].map((x) => clean(x.textContent)) })) : [];
  return [...drawn, ...[...st.querySelectorAll('.wbs-mod, .dv-m498, .dbfs-frame, .wr-grid th:has(> .dv-m498-top)')].filter((m) => !m.matches('.rack-blank, .rack-gap')).map((m) => {
    const top = m.querySelector(TOP), foot = m.querySelector('.wbs-mod-does, .dbfs-foot');
    return { model: clean(top && top.children.length > 1 ? top.lastElementChild.textContent : ''), foot: clean((foot?.classList.contains('does-split') && foot.dataset.does) || foot?.textContent), card: m.dataset.card, cut: cut(foot), cls: m.className, tab: m.closest('[data-rack-page]')?.dataset.rackPage ?? '', empty: !m.textContent.trim(), under: under(m), words: read(m) };
  })];
})()`;

/** Opens each view and its tabs in each look. Gives the faces: { view, look, model, foot, cls, words }, each kind one time. */
async function findFaces(dir, views, looks, jobs) {
  const { VIEWS, openLook, serve, startChrome } = await import('./check-looks.mjs');
  const all = new Map(), faults = [];
  const server = await serve(dir);
  const list = looks.flatMap((look) => (views ?? Object.keys(VIEWS)).map((view) => ({ look, view })));
  // (a new Chrome for each twelve views: one for all of them grows past the memory of a small machine)
  try { while (list.length) {
    const todo = list.splice(0, 12), chrome = await startChrome();
    const work = async () => {
      for (let j = todo.shift(); j; j = todo.shift()) {
        const page = await openLook(chrome, `http://127.0.0.1:${server.address().port}/`, j.look, false);
        const add = async () => {
          await page.run(LAID(VIEWS[j.view]));
          for (const f of await page.run(FACES(VIEWS[j.view]))) {
            if (f.empty) continue; // (a strip of a tab that was not opened: it is built when it shows)
            const key = [j.view, f.model, f.foot, f.card].join('|'), was = all.get(key);
            if (was) { was.words = [...new Set([...was.words, ...f.words])]; was.under = [...new Set([...(was.under ?? []), ...(f.under ?? [])])]; if (!was.cut?.length && f.cut?.length) Object.assign(was, { cut: f.cut, look: j.look }); } else all.set(key, { view: j.view, look: j.look, ...f });
          }
        };
        try {
          await page.open(j.view);
          await add();
          const tabs = await page.run(`[...document.querySelectorAll('[data-view="${j.view}"][data-page]')].map((e) => e.dataset.page).slice(0, 9)`);
          for (const t of [...new Set(tabs)]) {
            await page.run(`(async () => { document.querySelector('[data-view="${j.view}"][data-page="${t}"]')?.click(); await new Promise((r) => setTimeout(r, 900)); })()`);
            await add();
          }
        } catch (e) { faults.push(`${j.view} (${j.look}): ${e.message}`); }
        await page.close();
      }
    };
    try { await Promise.all(Array.from({ length: jobs }, work)); } finally { await chrome.close(); }
  } } finally { server.close(); }
  return { faces: [...all.values()], faults };
}

const has = (re, v) => re === undefined || new RegExp(`^(?:${re})$`, 'i').test(v ?? '');
/** The faces against the cards. `opened(view)`: whether that view was opened (never `tap`, the page of the Tap: check-tap-page.mjs reads its faces), so that a card without a face and an unused entry count. */
export function faceFaults(cards, faces, allow, opened = () => true) {
  const out = [], used = new Set(), text = new Map(), under = new Map();
  // (a step can name the module beside it, PUSH EDIT at PAGES: the words of the faces with the same number in that view count)
  const beside = new Map(), kin = (x) => `${x.view}|${x.model ?? ''}`;
  for (const f of faces) if (f.model) beside.set(kin(f), [...(beside.get(kin(f)) ?? []), f.foot, ...f.words]);
  for (const f of faces) {
    const c = cardFor(cards, f), a = allow.find((x) => x.face && has(x.face.view, f.view) && has(x.face.model, f.model) && has(x.face.foot, f.foot));
    if (c) { text.set(c, [...(text.get(c) ?? []), ...f.words]); under.set(c, [...(under.get(c) ?? []), ...(f.under ?? [])]); }
    else if (a) used.add(a);
    else out.push(`a face without a card: ${f.view}: ${f.model || '(no number)'} "${f.foot}"`);
  }
  for (const c of cards) {
    const on = text.get(c), mine = allow.filter((x) => x.card === (c.model ?? c.name) && (!x.view || x.view === c.view));
    if (!on) {
      const a = mine.find((x) => !x.words);
      if (a) used.add(a); else if (opened(c.view)) out.push(`a card without a face: ${c.repo}: ${nameOf(c)} (${c.view})`);
      continue;
    }
    for (const [w, s] of coveredSteps(c.guide ?? [], new Set(under.get(c)))) out.push(`${w} is under the open drawer, and no step closed it: ${c.repo}: ${nameOf(c)}: ${s}`);
    // (a step can name a module of another bucket by its number, LISTEN at an M470W: the number and the words on that face count)
    const others = cards.filter((x) => x.model && x.model !== c.model && c.guide?.some((s) => noVerbs(s).some((w) => bare(w) === bare(x.model))));
    if (others.some((x) => !text.has(x) && !opened(x.view))) continue; // (its view was not opened in this run: its words are not known)
    const face = new Set([...on, ...(beside.get(kin(c)) ?? []), ...others.flatMap((x) => [x.model, ...(text.get(x) ?? [])])].flatMap((t) => [...t.split(/[\s/·…-]+/), t]).map(bare));
    for (const s of c.guide ?? []) for (const w of faceWords(s)) {
      if (face.has(w)) continue;
      const a = mine.find((x) => x.words?.some((y) => y.split(/[\s/·…-]+/).map(bare).includes(w)));
      if (a) used.add(a); else out.push(`${w} is not on the face: ${c.repo}: ${nameOf(c)}: ${s}`);
    }
  }
  for (const a of allow) if (!used.has(a) && opened(a.view ?? a.face?.view)) out.push(`${ALLOW}: not used: ${JSON.stringify(a)}`);
  for (const a of allow) if (!a.why) out.push(`${ALLOW}: no "why": ${JSON.stringify(a)}`);
  return out;
}

/** The names at the foot of a face that are cut short. */
export const cutFaults = (faces) => faces.filter((f) => f.cut?.length).map((f) => `the name at the foot is cut: ${f.view} (${f.look}): ${f.model || '(no number)'} "${f.foot}": ${f.cut.join(', ')}`);

// ---------------------------------------------------------------- GitHub and the Tap

/** Each linked repo is there, public, has the name that the card gives, and has the path. `ask(url)` → { status, body }. */
export async function linkFaults(links, ask) {
  const out = [];
  for (const [repo, paths] of links) {
    const r = await ask(`https://api.github.com/repos/${repo}`);
    if (r.status !== 200) { out.push(`dead link: ${repo} (${r.status})`); continue; }
    if (r.body.private) { out.push(`private repo: ${repo}`); continue; }
    if (r.body.full_name !== repo) out.push(`renamed: ${repo} is ${r.body.full_name} now`);
    for (const p of paths) {
      const q = await ask(`https://api.github.com/repos/${r.body.full_name}/contents/${p.split('/').map(encodeURIComponent).join('/')}`);
      if (q.status !== 200) out.push(`dead link: ${repo} has no ${p} (${q.status})`);
    }
  }
  return out;
}
function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try { return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
}
async function askGitHub(url) {
  const key = token.value ??= token();
  const r = await fetch(url, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'xtm-check-module-cards', ...(key ? { authorization: `Bearer ${key}` } : {}) } });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
/** The repos and paths that the cards link to: the code, and the archive document. */
export function linksOf(cards, lineage) {
  const m = new Map(), add = (repo, path) => { if (!m.has(repo)) m.set(repo, new Set()); if (path) m.get(repo).add(path); };
  for (const c of cards) {
    if (c.core?.repo && c.core.path) add(c.core.repo, c.core.path);
    for (const k of [c.archive, c.from]) {
      if (k?.repo) add(k.repo, k.path);
      else if (lineage[k]?.github) add(lineage[k].github.replace('https://github.com/', ''));
    }
  }
  return m;
}
/** Each page that a card links to opens for anybody: asked without a token. `open(url)` → its status. */
export async function pageFaults(cards, open) {
  const pages = new Set(cards.flatMap((c) => [c.archive?.page, c.from?.page]).filter(Boolean)), out = [];
  for (const url of pages) { const s = await open(url); if (s !== 200) out.push(`dead page: ${url} (${s})`); }
  return out;
}
/** The engine of each card in a list of plugins (GET /api/plugins). */
export function engineFaults(cards, plugins) {
  return cards.filter((c) => c.engine).flatMap((c) => {
    const p = plugins.find((x) => x.name === c.engine.plugin);
    if (!p) return [`${c.repo}: ${nameOf(c)}: the Tap has no plugin ${c.engine.plugin}`];
    return c.engine.device === null ? (p.devices?.length ? [`${c.repo}: ${nameOf(c)}: ${c.engine.plugin} has devices, the card names none`] : []) : [c.engine.device].flat().filter((g) => !p.devices?.some((d) => isDevice(g, d.id))).map((g) => `${c.repo}: ${nameOf(c)}: ${c.engine.plugin} has no device ${g}`);
  });
}

// ---------------------------------------------------------------- the self-test: each fault one time

async function selfTest() {
  const ok = { model: 'M425', name: 'Trim Module', does: 'GAIN', view: 'trim', archive: null, from: null, repo: 'WardBeckSystems/M425-Trim.WBSps.ca',
    core: { repo: 'WardBeckSystems/XTM.WBSps.ca', path: 'tools', crate: null }, engine: { plugin: 'racks', device: 'M425.*' }, io: { in: 'audio', out: 'audio' },
    guide: ['PICK the source at RECEIVER.', 'TURN GAIN to line up the level.', 'WATCH the VU. 0 VU is −20 dBFS.'] };
  const face = { view: 'trim', model: 'M425', foot: 'TRIM', words: ['RECEIVER', 'GAIN dB', 'VU'] };
  const kit = { lineage: { M462: {} }, here: new Map([['WardBeckSystems/XTM.WBSps.ca', '.']]) };
  const one = (o) => cardFaults({ ...ok, ...o, repo: undefined }, kit).filter((f) => !f.startsWith('unknown field "repo"'));
  const ask = (map) => async (url) => map[url.replace('https://api.github.com/repos/', '')] ?? { status: 404, body: {} };
  const g = (...s) => one({ guide: s });
  const good = { status: 200, body: { full_name: 'a/b', private: false } };
  const tests = [
    ['a good card', one({}), null],
    ['a good face', faceFaults([ok], [face], []), null],
    ['a face without a card', faceFaults([ok], [face, { ...face, model: 'M999', foot: 'NEW' }], []), 'a face without a card: trim: M999'],
    ['a card without a face', faceFaults([ok, { ...ok, model: 'M998' }], [face], []), 'a card without a face'],
    ['a word that is not on the face', faceFaults([{ ...ok, guide: [...ok.guide, 'WATCH the LEVER.'] }], [face], []), 'LEVER is not on the face'],
    ['a word on the module that a step names', faceFaults([{ ...ok, guide: ['PUSH POP OUT at an M7886.', ...ok.guide] }, { ...ok, model: 'M7886' }], [face, { ...face, model: 'M7886', words: [...face.words, 'POP OUT'] }], []), null],
    ['a second verb in a step is no word of the face', faceFaults([{ ...ok, guide: ['PUSH the bottom screw. PICK the source.', ...ok.guide] }], [face], []), null],
    ['a control under the open drawer', faceFaults([{ ...ok, guide: ['PUSH the bottom screw. PICK the source.', ...ok.guide] }], [{ ...face, under: ['GAIN'] }], []), 'GAIN is under the open drawer'],
    ['a key known by its colour under the open drawer', coveredSteps(['PUSH the bottom screw.', 'SET the red key in.'], new Set(['RED KEY'])).map((x) => x[0]), 'RED KEY'],
    ['a drawer that a step closes', faceFaults([{ ...ok, guide: ['PUSH the bottom screw. PICK the source.', 'PUSH the screw again to close it.', ...ok.guide] }], [{ ...face, under: ['GAIN'] }], []), null],
    ['a face that says its card (data-card), its foot a word of the user', faceFaults([{ ...ok, foot: 'PAGES' }, { ...ok, name: 'Glass' }], [{ ...face, foot: 'PAGES', card: 'Glass' }, { ...face, foot: 'PAGES' }], []), null],
    ['a data-card that no card has', faceFaults([ok], [face, { ...face, card: 'Glass' }], []), 'a face without a card'],
    ['a name at the foot that is cut', cutFaults([face, { ...face, look: 'apk', foot: 'ECHO CANCELLER', cut: ['ECHO CANCELLER'] }]), 'the name at the foot is cut: trim (apk): M425 "ECHO CANCELLER"'],
    ['an exception that nothing uses', faceFaults([ok], [face], [{ card: 'M1', why: 'x' }]), 'not used'],
    ['an exception without a reason', faceFaults([ok, { ...ok, model: 'M998' }], [face], [{ card: 'M998' }]), 'no "why"'],
    ['a dead path', one({ core: { ...ok.core, path: 'no/such/folder' } }), 'dead path'],
    ['an archive key that is not there', one({ archive: 'M1' }), 'archive M1 is not in'],
    ['the folder of a product', one({ archive: { repo: 'a/b', path: 'POD16' } }), null],
    ['a product without a public document', one({ archive: 'unpublished' }), null],
    ['an archive that is no target', one({ archive: { repo: 'a/b' } }), '"archive" is not a key'],
    ['a product folder that is gone', await linkFaults(linksOf([{ ...ok, core: null, archive: { repo: 'a/b', path: 'y' } }], {}), ask({ 'a/b': good })), 'a/b has no y'],
    ['a dead page', await pageFaults([{ ...ok, archive: { page: 'https://wbsps.ca/x.html' } }], async () => 404), 'dead page'],
    ['one of two device globs that names nothing', engineFaults([{ ...ok, engine: { plugin: 'a566', device: ['ch*', 'bus*'] } }], [{ name: 'a566', devices: [{ id: 'ch1' }] }]), 'no device bus*'],
    ['a field that is missing', one({ does: '' }), 'no "does"'],
    ['a guide that is too short', g('PICK a key.', 'WATCH it.'), '2 steps'],
    ['a step that is too long', g('PICK a key.', 'PUSH the one key that you see at the left.', 'WATCH it.'), '10 words'],
    ['a step without its verb', g('PICK a key.', 'Then PUSH it.', 'WATCH it.'), 'does not start with'],
    ['a last step that shows nothing', g('PICK a key.', 'WATCH it.', 'PUSH it.'), 'what you see or hear'],
    ['a dead link', await linkFaults([['a/b', ['x']]], ask({ 'a/b': good })), 'a/b has no x'],
    ['a dead repo', await linkFaults([['a/c', []]], ask({})), 'dead link: a/c'],
    ['a private repo', await linkFaults([['a/b', []]], ask({ 'a/b': { status: 200, body: { full_name: 'a/b', private: true } } })), 'private repo'],
    ['a good link', await linkFaults([['a/b', ['x']]], ask({ 'a/b': good, 'a/b/contents/x': { status: 200, body: [] } })), null],
    ['an engine that is not there', engineFaults([ok], [{ name: 'racks', devices: [{ id: 'M4250' }] }]), 'no device'],
  ];
  let bad = 0;
  for (const [what, got, want] of tests) {
    const pass = want === null ? !got.length : got.length === 1 && got[0].includes(want);
    if (!pass) bad++;
    console.log(`${pass ? '✔' : '✘'} ${what}${pass ? '' : `: got ${JSON.stringify(got)}`}`);
  }
  return bad;
}

// ---------------------------------------------------------------- the run

async function main() {
  const { values: o, positionals: names } = parseArgs({ allowPositionals: true, options: { dir: { type: 'string' }, views: { type: 'string' }, looks: { type: 'string', default: 'wbs-ca' },
    jobs: { type: 'string', default: '3' }, faces: { type: 'string' }, external: { type: 'boolean' }, tap: { type: 'string' }, 'self-test': { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  if (o.help || names.length || (o.dir && !existsSync(join(o.dir, 'index.html')))) {
    console.log('usage: node tools/check-module-cards.mjs [--self-test] [--dir BUILD [--views a,b] [--looks a,b] [--jobs 3] [--faces FILE]] [--external] [--tap URL]');
    return o.help ? 0 : 2;
  }
  if (o['self-test']) return await selfTest() ? 1 : 0;
  const faults = [], repos = moduleRepositories(), cards = [];
  for (const r of repos) { const f = repositoryFaults(r); cards.push(...f.cards); faults.push(...f.faults.map((x) => `${r.path}: ${x}`)); }
  const file = join(ROOT, OUT);
  if (!existsSync(file) || readFileSync(file, 'utf8') !== cardsText(readCards().modules)) faults.push(`${OUT} is out of date: run node tools/build-module-cards.mjs`);
  let seen = '';
  if (o.dir) {
    const { faces, faults: lost } = await findFaces(resolve(o.dir), o.views?.split(','), o.looks.split(','), Number(o.jobs));
    if (o.faces) writeFileSync(o.faces, JSON.stringify(faces));
    faults.push(...lost, ...cutFaults(faces), ...faceFaults(cards, faces, existsSync(join(ROOT, ALLOW)) ? readJson(ALLOW) : [], (v) => !lost.length && v !== 'tap' && (!o.views || o.views.split(',').includes(v))));
    seen = `, ${faces.length} kinds of face`;
  }
  if (o.external) faults.push(...await linkFaults(linksOf(cards, known().lineage), askGitHub), ...await pageFaults(cards, async (url) => (await fetch(url)).status));
  if (o.tap) for (const f of engineFaults(cards, await (await fetch(new URL('/api/plugins', o.tap))).json())) {
    if (f.includes('has no plugin')) faults.push(f); else console.log(`· ${f}`); // (an insert is a device only while it runs)
  }
  for (const f of faults) console.log(`✘ ${f}`);
  console.log(`${faults.length ? '✘' : '✔'} ${cards.length} cards in ${repos.length} repos${seen}: ${faults.length} fault${faults.length === 1 ? '' : 's'}`);
  return faults.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main().catch((e) => { console.error(e.message); return 2; });
