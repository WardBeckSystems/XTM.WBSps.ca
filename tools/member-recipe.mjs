#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * member-recipe.mjs: reads a member's recipe (build.wbs.json, XTM (Ward-Beck XTM console) #184) and says what its build holds: the footer's
 * buckets and their views, the module repositories (for their tests), the Tap's plugin crates (cargo features), the looks
 * and the languages.
 *
 * A recipe, the same names as the page (SETTINGS, the footer, module-cards.json):
 *   { "name": "MY CONSOLE",                       the named console (the output is <name>-<version>)
 *     "buckets":   ["FILTERS"],                   footer groups (src/app/switcher/view-groups.ts GROUP_LIST)
 *     "modules":   ["M466"],                      model numbers of module-cards.json: their views come too
 *     "looks":     ["wbs-ca"],                    themes (tools/theme-css-plugin.mjs THEMES); none: every look
 *     "languages": `["en", "fr"]`,                Rosetta codes; none: every language (`en` always)
 *     "bridge":    ["meters", "clock"] }          parts of the meter bridges (src/app/bridge/bridge-parts.ts, XTM #454);
 *                                                 no field (a recipe from before): every part; []: none
 *
 * The page always keeps the views it builds at launch and the ones its code falls back to (ALWAYS): the meters'
 * LOUDNESS, the data tab, the router, the transmitters, SETTINGS and MEMBERS. Their buckets are still off the footer
 * when not chosen. The Tap always has its `core` feature (host/Cargo.toml).
 *
 * Reads:   the recipe; src/app/switcher/view-groups.ts (GROUP_LIST, VENUES, SPORT_COLUMNS), src/app/switcher/view-table.ts (STAGES), src/app/video-buckets.ts,
 *          public/module-cards.json, .gitmodules and each repository's test/module-test.json, SUB MODULE - Rosetta.WBSps.ca/rosetta/
 *          languages.json, the Tap's host/Cargo.toml ($WBS_TAP, default ../Ward-Beck-Audio-Tap)
 * Writes:  nothing (stdout)
 * Status:  active
 * Rerun:   safe: read-only
 * Needs:   Node 22+
 *
 * Usage:
 *     node tools/member-recipe.mjs --help
 *     node tools/member-recipe.mjs build.wbs.json             # the whole resolution, JSON (JavaScript Object Notation)
 *     node tools/member-recipe.mjs build.wbs.json --features  # vendors,core,wbs-racks,… for cargo --features
 *     node tools/member-recipe.mjs build.wbs.json --repos     # the module repositories to test, comma separated
 *     node tools/member-recipe.mjs build.wbs.json --name      # the console's name, for a file name
 *
 * Related: vite.config.ts (WBS_RECIPE), tools/member-build-plugin.mjs, tools/member-build.sh, tools/module-test.mjs --only,
 *          src/views/members/member-build.ts (BUILD / SAVE / DOWNLOAD in the page), the Tap's host/Cargo.toml [features]
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The views every member page keeps: built at launch, or the switcher's fallback (lower-unit-switcher.ts). */
export const ALWAYS = ['loudness', 'data', 'routing', 'mxl', 'settings', 'members'];
/** Buckets whose keys are tabs of another view: that view comes with them. */
const NEEDS = { TURRETS: ['coms'], 'KEY PANELS': ['coms'], NMOS: ['discovery'] };
/** A recipe saved before 2026-12-26 names the PROTOCOLS bucket, which is the NMOS (Networked Media Open Specifications) one now. */
const RENAMED_BUCKETS = { PROTOCOLS: 'NMOS' };
/** Views that come with another view (the second `LEITCH` rack on the clocks' landing). */
const WITH = { clocks: ['clocks2'] };
/** The Tap plugin of a view whose modules' own crates are libraries in it (the racks of FILTERS, DYNAMICS and EFFECTS run in
 *  wbs-racks, racks.toml `filters`; the inserts in the engine, core). */
const VIEW_CRATES = {
  filters: ['wbs-racks'], compressor: ['wbs-racks'], echo: ['wbs-racks'], level: ['wbs-racks'], trim: ['wbs-racks'],
  shuffler: ['wbs-racks'], reverb: ['wbs-racks'], longdelay: ['wbs-racks'], crossover: ['wbs-racks'],
  loudspeakers: ['wbs-racks', 'wbs-venues'], cinema: ['wbs-racks', 'wbs-cinema'], summing: ['wbs-faders'],
  summingfx: ['wbs-faders'], consoleeq: ['wbs-faders'], gca: ['wbs-faders'], auxiliarysends: ['wbs-faders'], ifb: ['wbs-coms'],
  clocks2: ['wbs-clocks'], timing: ['wbs-ntp'], logging: ['wbs-bpm', 'wbs-watermark-app'],
  pipeline: ['wbs-pipeline', 'wbs-listen'], mxlexplorer: ['wbs-mxl-explorer'], nmosexplorer: ['wbs-nmos'],
  discovery: ['wbs-discovery', 'wbs-nmos'], scanalyzers: ['wbs-spectrolith'], cbc: ['wbs-cbc'],
  vbptz: ['wbs-ptz'], vbccu: ['wbs-x-ccu'], vbvmix: ['wbs-x-vmix'], vbvrouter: ['wbs-x-vrouter'], vbmv: ['wbs-x-mv'],
  vbreplay: ['wbs-x-replay'], vbconditioning: ['wbs-x-conditioning'], vbgateways: ['wbs-x-gateways'],
  vbtsig: ['wbs-x-tsig'], vbgfx: ['wbs-x-gfx'], vbtally: ['wbs-x-tally'], vbencode: ['wbs-x-encode'],
  vbvmeasure: ['wbs-x-vmeasure'], vblighting: ['wbs-x-lighting', 'wbs-x-meter-sacn'], vblightplace: ['wbs-x-lighting'], vbvlc: ['wbs-x-vlc'], vbcompanions: ['wbs-x-companions'],
  vbavplayer: ['wbs-x-player'],
};

const read = (relativePath) => readFileSync(resolve(HERE, relativePath), 'utf8');
/** The text of a TypeScript source without its // comments. Why: a comment can name a view or a bucket. */
const code = (relativePath) => read(relativePath).replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');

/** The strings of an array literal's body ('a', 'b'). */
const strings = (body) => [...body.matchAll(/'([^']+)'/g)].map((match) => match[1]);

/**
 * The footer's buckets and their views, from the switcher's own source (read, never written).
 * @returns {Map<string, string[]>}
 */
export function bucketViews(root = HERE) {
  const switcherSource = code(resolve(root, 'src/app/switcher/view-groups.ts'));
  const venues = strings(/const VENUES[^=]*=\s*\[([^\]]*)\]/.exec(switcherSource)?.[1] ?? '');
  const sports = [.../const SPORT_COLUMNS[^=]*=\s*\[([\s\S]*?)\];/.exec(switcherSource)?.[1].matchAll(/\['(\w+)'/g) ?? []].map((match) => match[1]);
  const video = [...code(resolve(root, 'src/app/video-buckets.ts')).matchAll(/\{ id: '(\w+)', folder:/g)].map((match) => `vb${match[1]}`);
  const block = /const GROUP_LIST[^=]*=\s*\[([\s\S]*?)\n\];/.exec(switcherSource)?.[1] ?? '';
  const out = new Map();
  for (const match of block.matchAll(/^\s*\['([A-Z][A-Z +/-]*)',\s*(.*)\],?\s*$/gm)) {
    const body = match[2];
    const views = body.startsWith('VIDEO_BUCKETS') ? video
      : [...(body.includes('...VENUES') ? venues : []), ...(body.includes('...SPORT_VIEWS') ? sports : []), ...strings(body)];
    out.set(match[1], views);
  }
  if (out.size < 10 || !out.has('FILTERS')) throw new Error(`member-recipe: read ${out.size} buckets from src/app/switcher/view-groups.ts GROUP_LIST; its shape changed`);
  return out;
}

/** The view of each stage id (STAGES of the switcher; the video stages vb<id>Stage). */
export function stageViews(root = HERE) {
  const switcherSource = code(resolve(root, 'src/app/switcher/view-table.ts'));
  const map = new Map([...switcherSource.matchAll(/^\s*(\w+): \{ ids: \['(\w+)'\]/gm)].map((match) => [match[2], match[1]]));
  for (const view of bucketViews(root).get('VIDEO') ?? []) map.set(`${view}Stage`, view);
  return map;
}

/** The module repositories of the XTM (.gitmodules) and the views and crates each one's test names. */
export function moduleRepositories(root = HERE) {
  const paths = [...read(resolve(root, '.gitmodules')).matchAll(/^\s*path = (.+)$/gm)].map((match) => match[1].trim());
  return paths.map((path) => {
    let moduleFile = {};
    try { moduleFile = JSON.parse(readFileSync(resolve(root, path, 'test/module-test.json'), 'utf8')); } catch { /* no test */ }
    return { path, views: [...new Set((moduleFile.views ?? []).map((entry) => entry.view))], crates: moduleFile.rust?.crates ?? [] };
  });
}

/** The Tap's plugin crates (host/Cargo.toml feature `plugins`) and its `core`, or null without the Tap's checkout. */
export function tapFeatures(tap = process.env.WBS_TAP || resolve(HERE, '../SUB MODULE - ONLINE - Ward-Beck-Audio-Tap')) {
  const cargoFile = resolve(tap, 'host/Cargo.toml');
  if (!existsSync(cargoFile)) return null;
  const feats = readFileSync(cargoFile, 'utf8').split('[features]')[1] ?? '';
  const featureList = (feature) => strings((new RegExp(`\\n${feature} = \\[([^\\]]*)\\]`).exec(feats)?.[1] ?? '').replace(/"/g, "'"));
  const plugins = featureList('plugins');
  return plugins.length ? { plugins, core: featureList('core') } : null;
}

/** The identifiers of the parts of a meter bridge, from the catalogue's own source (read, never written). */
export function bridgePartNames(root = HERE) {
  const names = [...code(resolve(root, 'src/app/bridge/bridge-parts.ts')).matchAll(/^\s*identifier: '([a-z][a-z0-9-]*)',/gm)].map((match) => match[1]);
  if (names.length < 3 || !names.includes('meters')) throw new Error(`member-recipe: read ${names.length} bridge parts from src/app/bridge/bridge-parts.ts BRIDGE_PARTS; its shape changed`);
  return names;
}

/** Reads and checks a recipe file. */
export function loadRecipe(file) {
  const recipe = JSON.parse(readFileSync(file, 'utf8'));
  if (!recipe || typeof recipe !== 'object') throw new Error(`${file}: not a recipe object`);
  for (const key of ['buckets', 'modules', 'looks', 'languages', 'bridge']) {
    if (recipe[key] !== undefined && !(Array.isArray(recipe[key]) && recipe[key].every((name) => typeof name === 'string'))) throw new Error(`${file}: "${key}" must be a list of names`);
  }
  if (!(recipe.buckets?.length || recipe.modules?.length)) throw new Error(`${file}: no buckets and no modules: nothing to build`);
  return recipe;
}

/** The console's name as a file name: MY CONSOLE → my-console. */
export const slug = (text) => String(text || 'member').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member';

/**
 * What a recipe builds. Unknown names are errors (a typo would quietly drop a bucket).
 * @returns {{ name: string, buckets: string[], hiddenBuckets: string[], views: string[], droppedViews: string[],
 *   repositories: string[], crates: string[] | null, features: string | null, looks: string[] | null, languages: string[] | null,
 *   bridgeParts: string[] | null, droppedBridgeParts: string[] }}
 */
export function resolveRecipe(recipe, root = HERE, { themes } = {}) {
  const groups = bucketViews(root);
  const allViews = [...new Set([...stageViews(root).values()])];
  const cards = JSON.parse(read(resolve(root, 'public/module-cards.json'))).modules ?? [];
  const bad = [];
  const buckets = (recipe.buckets ?? []).map((bucket) => bucket.toUpperCase()).map((bucket) => RENAMED_BUCKETS[bucket] ?? bucket);
  for (const bucket of buckets) if (!groups.has(bucket)) bad.push(`bucket ${bucket}`);
  const models = (recipe.modules ?? []).map((model) => model.toUpperCase());
  const byModel = new Map(cards.map((card) => [String(card.model).toUpperCase(), card]));
  for (const model of models) if (!byModel.has(model)) bad.push(`module ${model}`);
  const views = new Set(ALWAYS);
  for (const bucket of buckets) for (const view of [...groups.get(bucket) ?? [], ...(NEEDS[bucket] ?? [])]) views.add(view);
  for (const model of models) { const view = byModel.get(model)?.view; if (view && allViews.includes(view)) views.add(view); }
  for (const view of [...views]) for (const withView of WITH[view] ?? []) views.add(withView);
  // the module repositories to test: those that show in a chosen view (not only in the ALWAYS views)
  const chosen = new Set([...views].filter((view) => !ALWAYS.includes(view)));
  const all = moduleRepositories(root);
  const repositoryList = all.filter((repository) => repository.views.some((view) => chosen.has(view))).map((repository) => repository.path);
  // the Tap's crates: core, then each chosen view's (its cards' crate and plugin, its repositories' crates, VIEW_CRATES)
  const tap = tapFeatures();
  let crates = null;
  if (tap) {
    const want = new Set();
    for (const view of chosen) {
      for (const card of cards.filter((candidate) => candidate.view === view)) { if (card.core?.crate) want.add(card.core.crate); if (card.engine?.plugin) want.add(`wbs-${card.engine.plugin}`); }
      for (const repository of all.filter((candidate) => candidate.views.includes(view))) repository.crates.forEach((crate) => want.add(crate));
      (VIEW_CRATES[view] ?? []).forEach((crate) => want.add(crate));
    }
    for (const model of models) { const card = byModel.get(model); if (card?.core?.crate) want.add(card.core.crate); if (card?.engine?.plugin) want.add(`wbs-${card.engine.plugin}`); }
    crates = tap.plugins.filter((crate) => want.has(crate) && !tap.core.includes(crate));
  }
  // the looks: each a theme of the build; the fallback look (index.html xtmThemeCss: an unknown mode is wbs-dark) always
  let looks = null;
  if (recipe.looks?.length) {
    for (const look of recipe.looks) if (themes && !(look in themes)) bad.push(`look ${look}`);
    looks = [...new Set([...recipe.looks, 'wbs-dark'])];
  }
  let languages = null;
  if (recipe.languages?.length) {
    const codes = JSON.parse(read(resolve(root, 'SUB MODULE - Rosetta.WBSps.ca/rosetta/languages.json'))).languages.map((language) => language.code);
    for (const language of recipe.languages) if (!codes.includes(language)) bad.push(`language ${language}`);
    languages = [...new Set(['en', ...recipe.languages])];
  }
  // the parts of the meter bridges: a recipe from before the bridge names none, and keeps every part
  let bridgeParts = null, droppedBridgeParts = [];
  if (Array.isArray(recipe.bridge)) {
    const known = bridgePartNames(root);
    for (const part of recipe.bridge) if (!known.includes(part)) bad.push(`bridge part ${part}`);
    bridgeParts = [...new Set(recipe.bridge)];
    droppedBridgeParts = known.filter((part) => !bridgeParts.includes(part));
  }
  if (bad.length) throw new Error(`recipe: unknown ${bad.join(', ')}`);
  const keep = [...views].filter((view) => allViews.includes(view));
  return {
    name: String(recipe.name || 'member'),
    buckets,
    hiddenBuckets: [...groups.keys()].filter((bucket) => !buckets.includes(bucket)),
    views: keep,
    droppedViews: allViews.filter((view) => !keep.includes(view)),
    repositories: repositoryList,
    crates,
    features: crates ? ['vendors', 'core', ...crates].join(',') : null,
    looks,
    languages,
    bridgeParts,
    droppedBridgeParts,
  };
}

const HELP = `usage: node tools/member-recipe.mjs RECIPE [--features | --repos | --name]
  RECIPE       build.wbs.json: { name, buckets, modules, looks, languages, bridge }
  --features   the Tap's cargo features: vendors,core,<crates>
  --repos      the module repos to test (tools/module-test.mjs --only), comma separated
  --name       the console's name as a file name
  (none)       the whole resolution as JSON`;

async function main(commandArguments) {
  if (!commandArguments.length || commandArguments.includes('-h') || commandArguments.includes('--help')) { console.log(HELP); return commandArguments.length ? 0 : 2; }
  const file = commandArguments.find((argument) => !argument.startsWith('--'));
  const { THEMES } = await import('./theme-css-plugin.mjs');
  const result = resolveRecipe(loadRecipe(file), HERE, { themes: THEMES });
  if (commandArguments.includes('--features')) { if (!result.features) { console.error('no Tap checkout (set WBS_TAP)'); return 1; } console.log(result.features); }
  else if (commandArguments.includes('--repos')) console.log(result.repositories.join(','));
  else if (commandArguments.includes('--name')) console.log(slug(result.name));
  else console.log(JSON.stringify(result, null, 2));
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = await main(process.argv.slice(2)); } catch (mainError) { console.error(String(mainError.message ?? mainError)); process.exitCode = 1; }
}
