#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-module-cards.mjs: every module face has a card, every card has a face, every link has a target, and every guide
 * follows the rule (docs/MODULE-PCB.md; XTM (Ward-Beck XTM console) #163, #166).
 *
 * Why: the board behind each model number, the README of each module repository and the guide read the cards (module.json).
 * A face without one opens an empty board, and a guide that names a key the face does not have sends a beginner nowhere.
 *
 *   always       each repository has a module.json; the form of each card; archive and from are keys of
 *                public/module-lineage.json, or the public folder or page of a product; core.path is in this checkout when the repository is; public/module-cards.json is
 *                up to date; the rule of the guides
 *   --dir BUILD  the page in headless Chrome, the Tap blocked: every view and tab is opened. A face without a card, a card
 *                without a face, a word in capitals in a guide that is not on the face, a step that names a control under
 *                the open RECEIVER drawer, and a name at the foot that does not fit its place ("ECHO CANC…"), are faults
 *   --external   GitHub: each linked repository is public and has the path (the token: GITHUB_TOKEN, else `gh auth token`)
 *   --tap URL    (Uniform Resource Locator) GET /api/plugins of a Tap: the plugin that the card names is there; a device that is not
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
 * Writes:  nothing; with --faces FILE the faces that it found, as JSON (JavaScript Object Notation)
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
import { createProofs, viewOwners } from './proofs.mjs';

const LINEAGE = 'public/module-lineage.json', ALLOW = 'tools/module-cards.allow.json';
const readJson = (relativePath) => JSON.parse(readFileSync(join(ROOT, relativePath), 'utf8'));

// ---------------------------------------------------------------- the guide

const VERBS = ['PICK', 'SET', 'TURN', 'PUSH', 'HOLD', 'WATCH', 'LISTEN', 'TYPE'];
/** The words of a step: the parts with a letter or a digit. */
const words = (text) => String(text).split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
/** What is wrong with a guide. */
export function guideFaults(guide) {
  if (!Array.isArray(guide)) return ['no guide'];
  const out = [];
  if (guide.length < 3 || guide.length > 7) out.push(`the guide has ${guide.length} steps (3 to 7)`);
  guide.forEach((step, stepIndex) => {
    const stepWords = words(step), verb = stepWords[0]?.replace(/[^A-Za-z]/g, '');
    if (stepWords.length > 8) out.push(`step ${stepIndex + 1} has ${stepWords.length} words (8 at most): ${step}`);
    if (!VERBS.includes(verb)) out.push(`step ${stepIndex + 1} does not start with ${VERBS.join(', ')}: ${step}`);
    if (stepIndex === guide.length - 1 && !['WATCH', 'LISTEN'].includes(verb)) out.push(`the last step does not say what you see or hear (WATCH, LISTEN): ${step}`);
  });
  return out;
}
/** A word as it is compared: capitals, letters and digits only. */
const bare = (word) => word.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
/** The words of a step without its verb, and without the verb of a second sentence in it ("PUSH the screw. PICK the source."). */
const noVerbs = (step) => words(step).filter((word, wordIndex, all) => wordIndex && !(/[.:]$/.test(all[wordIndex - 1]) && VERBS.includes(bare(word))));
/** The words of a step that name a part of the face: all capitals, two letters or more, after the verb. */
export const faceWords = (step) => noVerbs(step).flatMap((word) => word.split(/[/·…-]/)).filter((part) => /\p{Lu}.*\p{Lu}/u.test(part) && part === part.toUpperCase()).map(bare);
/** The names in a step that can be under the drawer: each word in capitals, also one letter or a number (the R knob, 60), and a colour with KEY or KNOB. */
const drawerWords = (step) => [...noVerbs(step).flatMap((word) => word.split(/[/·…-]/)).filter((part) => /[\p{Lu}\d]/u.test(part) && part === part.toUpperCase()).map(bare),
  ...[...step.matchAll(/\b(red|green|yellow|white|black|orange) (?:\S+ )?(key|knob)\b/gi)].map((match) => `${match[1]} ${match[2]}`.toUpperCase())];
/** The steps that name a control under the drawer while it is open: [the name, the step]. `under`: the names that only the closed drawer shows. */
export function coveredSteps(guide, under) {
  const out = [];
  let open = false;
  for (const step of guide) {
    if (/\bscrew again\b/.test(step)) open = false;
    else if (/\bbottom screw\b/.test(step)) open = true;
    else if (open) for (const word of drawerWords(step)) if (under.has(word)) out.push([word, step]);
  }
  return out;
}

// ---------------------------------------------------------------- one card

const GITHUB = /^[\w.-]+\/[\w.-]+$/;
const KEYS = ['model', 'name', 'foot', 'does', 'view', 'archive', 'from', 'core', 'engine', 'meter', 'io', 'guide', 'homage'];
/** What is wrong with the card, without a browser or the network. `here`: GitHub name → folder in this checkout. */
export function cardFaults(card, { lineage, here, root = ROOT }) {
  const out = [], text = (value) => typeof value === 'string' && value.trim() !== '';
  for (const key of Object.keys(card)) if (!KEYS.includes(key)) out.push(`unknown field "${key}"`);
  for (const key of ['model', 'archive', 'from', 'engine']) if (!(key in card)) out.push(`no "${key}" (null when there is none)`);
  if (card.model !== null && !text(card.model)) out.push('"model" is not a text or null');
  for (const key of ['name', 'does', 'view']) if (!text(card[key])) out.push(`no "${key}"`);
  if ('foot' in card && ![card.foot].flat().every(text)) out.push('"foot" is not a text or a list of texts');
  for (const key of ['archive', 'from']) {
    const target = card[key];
    if (target == null || (key === 'archive' && target === 'unpublished')) continue;
    if (typeof target === 'string') { if (!lineage[target]) out.push(`${key} ${target} is not in ${LINEAGE}`); }
    else if (!(GITHUB.test(target.repo ?? '') && (target.path === undefined || text(target.path)) && !target.page) && !(/^https:\/\/(www\.)?wbsps\.ca\/./.test(target.page ?? '') && !target.repo)) out.push(`"${key}" is not a key of ${LINEAGE}, { repo: "owner/name", path } (no path: the repository itself) or { page: "https://wbsps.ca/…" }`);
  }
  if ('homage' in card && !text(card.homage)) out.push('"homage" is not a text');
  if (card.archive && card.from) out.push('both "archive" and "from": a card of an archive module descends from no other');
  if (!card.core || !GITHUB.test(card.core.repo ?? '') || !text(card.core.path) || !('crate' in card.core)) out.push('"core" is not { repo: "owner/name", path, crate }');
  else {
    const folder = here.get(card.core.repo);
    if (folder !== undefined && !existsSync(join(root, folder, card.core.path))) out.push(`dead path: ${card.core.repo} has no ${card.core.path}`);
  }
  if (card.engine && !(text(card.engine.plugin) && (card.engine.device === null || ([card.engine.device].flat().length && [card.engine.device].flat().every(text))))) out.push('"engine" is not { plugin, device } or null (device: a glob, a list of globs, or null when the plugin lists no devices)');
  if ('meter' in card && (card.meter !== 'page' || card.engine)) out.push('"meter" is only "page", for a module without an engine');
  for (const side of ['in', 'out']) if (!['audio', 'data', 'none'].includes(card.io?.[side])) out.push(`io.${side} is not audio, data or none`);
  return [...out, ...guideFaults(card.guide)];
}
export const nameOf = (card) => (card.model ? `${card.model}${card.foot ? ` (${[card.foot].flat()[0]})` : ''}` : card.name);

let facts;
/** The lineage and the checkout: the same for every card. */
const known = () => facts ??= { lineage: readJson(LINEAGE).modules, here: new Map(moduleRepositories().map((repository) => [repository.repo, repository.path])) };
/** The cards of one repository, and everything that is wrong with its module.json. */
export function repositoryFaults({ path, repo: repository, inside }) {
  const file = join(ROOT, path, 'module.json');
  if (!existsSync(file) && inside) return { cards: [], faults: [] }; // its card may be in the repository around it; --dir finds a face without one
  if (NO_FACE[path]) return { cards: [], faults: existsSync(file) ? ['it has a module.json now: take it out of NO_FACE (tools/build-module-cards.mjs)'] : [] };
  if (!existsSync(file)) return { cards: [], faults: ['no module.json'] };
  let moduleFile;
  try { moduleFile = JSON.parse(readFileSync(file, 'utf8')); } catch (parseError) { return { cards: [], faults: [`module.json: ${parseError.message}`] }; }
  if (!Array.isArray(moduleFile.modules)) return { cards: [], faults: ['module.json has no "modules"'] };
  if (!moduleFile.modules.length) return { cards: [], faults: moduleFile.why ? [] : ['"modules" is empty and there is no "why"'] };
  return { cards: moduleFile.modules.map((card) => ({ ...card, repo: repository })), faults: moduleFile.modules.flatMap((card) => cardFaults(card, known()).map((fault) => `${nameOf(card)}: ${fault}`)) };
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
    return { model: clean(top && top.children.length > 1 ? top.lastElementChild.textContent : ''), foot: clean((foot?.classList.contains('does-split') && foot.dataset.does) || foot?.textContent), card: m.dataset.card, homage: top?.lastElementChild?.dataset.homage, cut: cut(foot), cls: m.className, tab: m.closest('[data-rack-page]')?.dataset.rackPage ?? '', empty: !m.textContent.trim(), under: under(m), words: read(m) };
  })];
})()`;

/** Opens each view and its tabs in each look. Gives the faces: `{ view, look, model, foot, cls, words }`, each kind one time. */
async function findFaces(buildDirectory, views, looks, jobs, proofs = null, owners = {}) {
  const { VIEWS, openLook, serve, startChrome } = await import('./check-looks.mjs');
  const all = new Map(), faults = [];
  const server = await serve(buildDirectory);
  const merge = (face) => {
    const key = [face.view, face.model, face.foot, face.card].join('|'), was = all.get(key);
    if (was) { was.words = [...new Set([...was.words, ...face.words])]; was.under = [...new Set([...(was.under ?? []), ...(face.under ?? [])])]; if (!was.cut?.length && face.cut?.length) Object.assign(was, { cut: face.cut, look: face.look }); } else all.set(key, { ...face });
  };
  // a view whose files did not change since its faces were read gives the stored faces (tools/proofs.mjs); they are judged again
  const fresh = [];
  const list = looks.flatMap((look) => (views ?? Object.keys(VIEWS)).map((view) => ({ look, view }))).filter(({ look, view }) => {
    const unit = `cards ${look} ${view}`, record = proofs?.lookup(owners[view] ?? '', unit, 'cards');
    if (!record?.payload?.faces) return true;
    proofs.reused(owners[view] ?? '', unit, record);
    record.payload.faces.forEach(merge);
    return false;
  });
  // The progress, a line each (user, 2026-12-20: "cards takes the longest, i know its a billion things.... show them all
  // in the tui"): the views to open first, then each one as it opens and as it ends. tools/deploy-tui.py draws them:
  //   · todo VIEW VIEW …   · open VIEW   · done FINISHED/TOTAL VIEW ok|fail FACES faces SECONDS s
  const viewLabel = (job) => (looks.length > 1 ? `${job.view}@${job.look}` : job.view);
  const total = list.length;
  let finished = 0;
  console.log(`· todo ${list.map(viewLabel).join(' ')}`);
  // (a new Chrome for each twelve views: one for all of them grows past the memory of a small machine)
  try { while (list.length) {
    const todo = list.splice(0, 12), chrome = await startChrome();
    const work = async () => {
      for (let job = todo.shift(); job; job = todo.shift()) {
        console.log(`· open ${viewLabel(job)}`);
        const startedAt = Date.now();
        let facesSeen = 0, viewFailed = false;
        const page = await openLook(chrome, `http://127.0.0.1:${server.address().port}/`, job.look, false);
        const seen = [], asked = new Set();
        const add = async () => {
          await page.run(LAID(VIEWS[job.view]));
          for (const face of await page.run(FACES(VIEWS[job.view]))) {
            if (face.empty) continue; // (a strip of a tab that was not opened: it is built when it shows)
            facesSeen++;
            seen.push({ view: job.view, look: job.look, ...face });
          }
          for (const request of page.requests) asked.add(request);
        };
        try {
          await page.open(job.view);
          await add();
          const tabs = await page.run(`[...document.querySelectorAll('[data-view="${job.view}"][data-page]')].map((e) => e.dataset.page).slice(0, 9)`);
          for (const tab of [...new Set(tabs)]) {
            await page.run(`(async () => { document.querySelector('[data-view="${job.view}"][data-page="${tab}"]')?.click(); await new Promise((r) => setTimeout(r, 900)); })()`);
            await add();
          }
        } catch (viewError) { viewFailed = true; faults.push(`${job.view} (${job.look}): ${viewError.message}`); }
        await page.close();
        seen.forEach(merge);
        fresh.push({ ...job, faces: seen, requests: [...asked], failed: viewFailed || page.errors.length > 0 });
        finished++;
        console.log(`· done ${finished}/${total} ${viewLabel(job)} ${viewFailed ? 'fail' : 'ok'} ${facesSeen} faces ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
      }
    };
    try { await Promise.all(Array.from({ length: jobs }, work)); } finally { await chrome.close(); }
  } } finally { server.close(); }
  return { faces: [...all.values()], faults, fresh };
}

const has = (pattern, value) => pattern === undefined || new RegExp(`^(?:${pattern})$`, 'i').test(value ?? '');
/** The faces against the cards. `opened(view)`: whether that view was opened (never `tap`, the page of the Tap: check-tap-page.mjs reads its faces), so that a card without a face and an unused entry count. */
export function faceFaults(cards, faces, allow, opened = () => true) {
  const out = [], used = new Set(), text = new Map(), under = new Map();
  // (a step can name the module beside it, PUSH EDIT at PAGES: the words of the faces with the same number in that view count)
  const beside = new Map(), kin = (item) => `${item.view}|${item.model ?? ''}`;
  for (const face of faces) if (face.model) beside.set(kin(face), [...(beside.get(kin(face)) ?? []), face.foot, ...face.words]);
  for (const face of faces) {
    const card = cardFor(cards, face), entry = allow.find((candidate) => candidate.face && has(candidate.face.view, face.view) && has(candidate.face.model, face.model) && has(candidate.face.foot, face.foot));
    if (card && face.homage !== card.homage) out.push(`the homage of the face and of its card differ: ${face.view}: ${face.model}: ${face.homage ?? '(none)'} on the face, ${card.homage ?? '(none)'} in ${card.repo}`);
    if (card) { text.set(card, [...(text.get(card) ?? []), ...face.words]); under.set(card, [...(under.get(card) ?? []), ...(face.under ?? [])]); }
    else if (entry) used.add(entry);
    else out.push(`a face without a card: ${face.view}: ${face.model || '(no number)'} "${face.foot}"`);
  }
  for (const card of cards) {
    const on = text.get(card), mine = allow.filter((entry) => entry.card === (card.model ?? card.name) && (!entry.view || entry.view === card.view));
    if (!on) {
      const entry = mine.find((candidate) => !candidate.words);
      if (entry) used.add(entry); else if (opened(card.view)) out.push(`a card without a face: ${card.repo}: ${nameOf(card)} (${card.view})`);
      continue;
    }
    for (const [word, step] of coveredSteps(card.guide ?? [], new Set(under.get(card)))) out.push(`${word} is under the open drawer, and no step closed it: ${card.repo}: ${nameOf(card)}: ${step}`);
    // (a step can name a module of another bucket by its number, LISTEN at an M470W: the number and the words on that face count)
    const others = cards.filter((other) => other.model && other.model !== card.model && card.guide?.some((step) => noVerbs(step).some((word) => bare(word) === bare(other.model))));
    if (others.some((other) => !text.has(other) && !opened(other.view))) continue; // (its view was not opened in this run: its words are not known)
    const face = new Set([...on, ...(beside.get(kin(card)) ?? []), ...others.flatMap((other) => [other.model, ...(text.get(other) ?? [])])].flatMap((word) => [...word.split(/[\s/·…-]+/), word]).map(bare));
    for (const step of card.guide ?? []) for (const word of faceWords(step)) {
      if (face.has(word)) continue;
      const entry = mine.find((candidate) => candidate.words?.some((allowedWords) => allowedWords.split(/[\s/·…-]+/).map(bare).includes(word)));
      if (entry) used.add(entry); else out.push(`${word} is not on the face: ${card.repo}: ${nameOf(card)}: ${step}`);
    }
  }
  for (const entry of allow) if (!used.has(entry) && opened(entry.view ?? entry.face?.view)) out.push(`${ALLOW}: not used: ${JSON.stringify(entry)}`);
  for (const entry of allow) if (!entry.why) out.push(`${ALLOW}: no "why": ${JSON.stringify(entry)}`);
  return out;
}

/** The names at the foot of a face that are cut short. */
export const cutFaults = (faces) => faces.filter((face) => face.cut?.length).map((face) => `the name at the foot is cut: ${face.view} (${face.look}): ${face.model || '(no number)'} "${face.foot}": ${face.cut.join(', ')}`);

// ---------------------------------------------------------------- GitHub and the Tap

/** Each linked repository is there, public, has the name that the card gives, and has the path. `ask(url)` → { status, body }. */
export async function linkFaults(links, ask) {
  const out = [];
  for (const [repository, paths] of links) {
    const answer = await ask(`https://api.github.com/repos/${repository}`);
    if (answer.status !== 200) { out.push(`dead link: ${repository} (${answer.status})`); continue; }
    if (answer.body.private) { out.push(`private repo: ${repository}`); continue; }
    if (answer.body.full_name !== repository) out.push(`renamed: ${repository} is ${answer.body.full_name} now`);
    for (const path of paths) {
      const contents = await ask(`https://api.github.com/repos/${answer.body.full_name}/contents/${path.split('/').map(encodeURIComponent).join('/')}`);
      if (contents.status !== 200) out.push(`dead link: ${repository} has no ${path} (${contents.status})`);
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
  const response = await fetch(url, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'xtm-check-module-cards', ...(key ? { authorization: `Bearer ${key}` } : {}) } });
  return { status: response.status, body: await response.json().catch(() => ({})) };
}
/** The repositories and paths that the cards link to: the code, and the archive document. */
export function linksOf(cards, lineage) {
  const links = new Map(), add = (repository, path) => { if (!links.has(repository)) links.set(repository, new Set()); if (path) links.get(repository).add(path); };
  for (const card of cards) {
    if (card.core?.repo && card.core.path) add(card.core.repo, card.core.path);
    for (const target of [card.archive, card.from]) {
      if (target?.repo) add(target.repo, target.path);
      else if (lineage[target]?.github) add(lineage[target].github.replace('https://github.com/', ''));
    }
  }
  return links;
}
/** Each page that a card links to opens for anybody: asked without a token. `open(url)` → its status. */
export async function pageFaults(cards, open) {
  const pages = new Set(cards.flatMap((card) => [card.archive?.page, card.from?.page]).filter(Boolean)), out = [];
  for (const url of pages) { const status = await open(url); if (status !== 200) out.push(`dead page: ${url} (${status})`); }
  return out;
}
/** The engine of each card in a list of plugins (GET /api/plugins). */
export function engineFaults(cards, plugins) {
  return cards.filter((card) => card.engine).flatMap((card) => {
    const plugin = plugins.find((candidate) => candidate.name === card.engine.plugin);
    if (!plugin) return [`${card.repo}: ${nameOf(card)}: the Tap has no plugin ${card.engine.plugin}`];
    return card.engine.device === null ? (plugin.devices?.length ? [`${card.repo}: ${nameOf(card)}: ${card.engine.plugin} has devices, the card names none`] : []) : [card.engine.device].flat().filter((pattern) => !plugin.devices?.some((device) => isDevice(pattern, device.id))).map((pattern) => `${card.repo}: ${nameOf(card)}: ${card.engine.plugin} has no device ${pattern}`);
  });
}

// ---------------------------------------------------------------- the self-test: each fault one time

async function selfTest() {
  const ok = { model: 'M425', name: 'Trim Module', does: 'GAIN', view: 'trim', archive: null, from: null, repo: 'WardBeckSystems/M425-Trim.WBSps.ca',
    core: { repo: 'WardBeckSystems/XTM.WBSps.ca', path: 'tools', crate: null }, engine: { plugin: 'racks', device: 'M425.*' }, io: { in: 'audio', out: 'audio' },
    guide: ['PICK the source at RECEIVER.', 'TURN GAIN to line up the level.', 'WATCH the VU. 0 VU is −20 dBFS.'] };
  const face = { view: 'trim', model: 'M425', foot: 'TRIM', words: ['RECEIVER', 'GAIN dB', 'VU'] };
  const kit = { lineage: { M462: {} }, here: new Map([['WardBeckSystems/XTM.WBSps.ca', '.']]) };
  const one = (overrides) => cardFaults({ ...ok, ...overrides, repo: undefined }, kit).filter((fault) => !fault.startsWith('unknown field "repo"'));
  const ask = (map) => async (url) => map[url.replace('https://api.github.com/repos/', '')] ?? { status: 404, body: {} };
  const guideFaults = (...steps) => one({ guide: steps });
  const good = { status: 200, body: { full_name: 'a/b', private: false } };
  const tests = [
    ['a good card', one({}), null],
    ['a good face', faceFaults([ok], [face], []), null],
    ['a face without a card', faceFaults([ok], [face, { ...face, model: 'M999', foot: 'NEW' }], []), 'a face without a card: trim: M999'],
    ['a homage on the face and its card', faceFaults([{ ...ok, homage: 'CP159' }], [{ ...face, homage: 'CP159' }], []), null],
    ['a homage that the card does not have', faceFaults([ok], [{ ...face, homage: 'CP159' }], []), 'the homage of the face and of its card differ'],
    ['a homage that is no text', one({ homage: '' }), '"homage" is not a text'],
    ['a card without a face', faceFaults([ok, { ...ok, model: 'M998' }], [face], []), 'a card without a face'],
    ['a word that is not on the face', faceFaults([{ ...ok, guide: [...ok.guide, 'WATCH the LEVER.'] }], [face], []), 'LEVER is not on the face'],
    ['a word on the module that a step names', faceFaults([{ ...ok, guide: ['PUSH POP OUT at an M7886.', ...ok.guide] }, { ...ok, model: 'M7886' }], [face, { ...face, model: 'M7886', words: [...face.words, 'POP OUT'] }], []), null],
    ['a second verb in a step is no word of the face', faceFaults([{ ...ok, guide: ['PUSH the bottom screw. PICK the source.', ...ok.guide] }], [face], []), null],
    ['a control under the open drawer', faceFaults([{ ...ok, guide: ['PUSH the bottom screw. PICK the source.', ...ok.guide] }], [{ ...face, under: ['GAIN'] }], []), 'GAIN is under the open drawer'],
    ['a key known by its colour under the open drawer', coveredSteps(['PUSH the bottom screw.', 'SET the red key in.'], new Set(['RED KEY'])).map((pair) => pair[0]), 'RED KEY'],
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
    ['the repository of a product', one({ archive: { repo: 'a/b' } }), null],
    ['an archive that is no target', one({ archive: { path: 'POD16' } }), '"archive" is not a key'],
    ['a product repository that is gone', await linkFaults(linksOf([{ ...ok, core: null, archive: { repo: 'a/gone' } }], {}), ask({ 'a/b': good })), 'dead link: a/gone'],
    ['a product folder that is gone', await linkFaults(linksOf([{ ...ok, core: null, archive: { repo: 'a/b', path: 'y' } }], {}), ask({ 'a/b': good })), 'a/b has no y'],
    ['a dead page', await pageFaults([{ ...ok, archive: { page: 'https://wbsps.ca/x.html' } }], async () => 404), 'dead page'],
    ['one of two device globs that names nothing', engineFaults([{ ...ok, engine: { plugin: 'a566', device: ['ch*', 'bus*'] } }], [{ name: 'a566', devices: [{ id: 'ch1' }] }]), 'no device bus*'],
    ['a field that is missing', one({ does: '' }), 'no "does"'],
    ['a guide that is too short', guideFaults('PICK a key.', 'WATCH it.'), '2 steps'],
    ['a step that is too long', guideFaults('PICK a key.', 'PUSH the one key that you see at the left.', 'WATCH it.'), '10 words'],
    ['a step without its verb', guideFaults('PICK a key.', 'Then PUSH it.', 'WATCH it.'), 'does not start with'],
    ['a last step that shows nothing', guideFaults('PICK a key.', 'WATCH it.', 'PUSH it.'), 'what you see or hear'],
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
  const { values: options, positionals: names } = parseArgs({ allowPositionals: true, options: { dir: { type: 'string' }, views: { type: 'string' }, looks: { type: 'string', default: 'wbs-ca' },
    jobs: { type: 'string', default: '3' }, faces: { type: 'string' }, external: { type: 'boolean' }, tap: { type: 'string' }, 'self-test': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    proofs: { type: 'boolean' }, 'no-reuse': { type: 'boolean' }, 'write-results': { type: 'boolean' } } });
  if (options.help || names.length || (options.dir && !existsSync(join(options.dir, 'index.html')))) {
    console.log('usage: node tools/check-module-cards.mjs [--self-test] [--dir BUILD [--views a,b] [--looks a,b] [--jobs 3] [--faces FILE]] [--external] [--tap URL] [--proofs] [--no-reuse] [--write-results]');
    return options.help ? 0 : 2;
  }
  if (options['self-test']) return await selfTest() ? 1 : 0;
  const faults = [], repositories = moduleRepositories(), cards = [];
  for (const repository of repositories) { const result = repositoryFaults(repository); cards.push(...result.cards); faults.push(...result.faults.map((fault) => `${repository.path}: ${fault}`)); }
  const file = join(ROOT, OUT);
  if (!existsSync(file) || readFileSync(file, 'utf8') !== cardsText(readCards().modules)) faults.push(`${OUT} is out of date: run node tools/build-module-cards.mjs`);
  let seen = '';
  if (options.dir) {
    const proofs = options.proofs || options['write-results'] ? createProofs({ root: ROOT, build: resolve(options.dir), reuse: !options['no-reuse'], writeResults: !!options['write-results'] }) : null;
    const owners = proofs ? viewOwners(ROOT) : {};
    const { faces, faults: lost, fresh } = await findFaces(resolve(options.dir), options.views?.split(','), options.looks.split(','), Number(options.jobs), proofs, owners);
    if (options.faces) writeFileSync(options.faces, JSON.stringify(faces));
    const found = [...lost, ...cutFaults(faces), ...faceFaults(cards, faces, existsSync(join(ROOT, ALLOW)) ? readJson(ALLOW) : [], (view) => !lost.length && view !== 'tap' && (!options.views || options.views.split(',').includes(view)))];
    faults.push(...found);
    if (proofs) {
      // a view named in a fault is recorded as failed; a fault that names none of the views read: nothing is stored as proof
      const names = (fault, view) => new RegExp(`(^|[ (:])${view}([ ):]|$)`).test(fault);
      const unplaced = found.some((fault) => !fresh.some((job) => names(fault, job.view)));
      for (const job of fresh) {
        const failed = job.failed || found.find((fault) => names(fault, job.view));
        const dependencies = !failed && unplaced ? null : proofs.dependenciesOfRequests(job.requests);
        proofs.record(owners[job.view] ?? '', `cards ${job.look} ${job.view}`, 'cards', { status: failed ? 'fail' : 'pass', why: typeof failed === 'string' ? failed : failed ? 'the view did not open' : '', dependencies, payload: failed ? undefined : { faces: job.faces } });
      }
      console.log(proofs.summary());
    }
    seen = `, ${faces.length} kinds of face`;
  }
  if (options.external) faults.push(...await linkFaults(linksOf(cards, known().lineage), askGitHub), ...await pageFaults(cards, async (url) => (await fetch(url)).status));
  if (options.tap) for (const fault of engineFaults(cards, await (await fetch(new URL('/api/plugins', options.tap))).json())) {
    if (fault.includes('has no plugin')) faults.push(fault); else console.log(`· ${fault}`); // (an insert is a device only while it runs)
  }
  for (const fault of faults) console.log(`✘ ${fault}`);
  console.log(`${faults.length ? '✘' : '✔'} ${cards.length} cards in ${repositories.length} repos${seen}: ${faults.length} fault${faults.length === 1 ? '' : 's'}`);
  return faults.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main().catch((mainError) => { console.error(mainError.message); return 2; });
