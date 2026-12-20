#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * member-recipe.mjs: reads a member's recipe (build.wbs.json, XTM#184) and says what its build holds: the footer's
 * buckets and their views, the module repos (for their tests), the Tap's plugin crates (cargo features), the looks
 * and the languages.
 *
 * A recipe, the same names as the page (SETTINGS, the footer, module-cards.json):
 *   { "name": "MY CONSOLE",                       the named console (the output is <name>-<version>)
 *     "buckets":   ["PROCESSING"],                footer groups (src/app/lower-unit-switcher.ts GROUPS)
 *     "modules":   ["M466"],                      model numbers of module-cards.json: their views come too
 *     "looks":     ["wbs-ca"],                    themes (tools/theme-css-plugin.mjs THEMES); none: every look
 *     "languages": ["en", "fr"] }                 Rosetta codes; none: every language ("en" always)
 *
 * The page always keeps the views it builds at launch and the ones its code falls back to (ALWAYS): the meters'
 * LOUDNESS, the data tab, the router, the transmitters, SETTINGS and MEMBERS. Their buckets are still off the footer
 * when not chosen. The Tap always has its `core` feature (host/Cargo.toml).
 *
 * Reads:   the recipe; src/app/lower-unit-switcher.ts (GROUPS, VENUES, SPORT_COLS, STAGES), src/app/video-buckets.ts,
 *          public/module-cards.json, .gitmodules and each repo's test/module-test.json, Rosetta.WBSps.ca/rosetta/
 *          languages.json, the Tap's host/Cargo.toml ($WBS_TAP, default ../Ward-Beck-Audio-Tap)
 * Writes:  nothing (stdout)
 * Status:  active
 * Rerun:   safe: read-only
 * Needs:   Node 22+
 *
 * Usage:
 *     node tools/member-recipe.mjs --help
 *     node tools/member-recipe.mjs build.wbs.json             # the whole resolution, JSON
 *     node tools/member-recipe.mjs build.wbs.json --features  # vendors,core,wbs-racks,… for cargo --features
 *     node tools/member-recipe.mjs build.wbs.json --repos     # the module repos to test, comma separated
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
const NEEDS = { TURRETS: ['coms'], PANELS: ['coms'], NMOS: ['discovery'], CONTROL: ['discovery'] };
/** Views that come with another view (the second LEITCH rack on the clocks' landing). */
const WITH = { clocks: ['clocks2'] };
/** The Tap plugin of a view whose modules' own crates are libraries in it (the racks of PROCESSING and EFFECTS run in
 *  wbs-racks, racks.toml `filters`; the inserts in the engine, core). */
const VIEW_CRATES = {
  filters: ['wbs-racks'], compressor: ['wbs-racks'], echo: ['wbs-racks'], level: ['wbs-racks'], trim: ['wbs-racks'],
  shuffler: ['wbs-racks'], reverb: ['wbs-racks'], longdelay: ['wbs-racks'], crossover: ['wbs-racks'],
  loudspeakers: ['wbs-racks', 'wbs-venues'], cinema: ['wbs-racks', 'wbs-cinema'], summing: ['wbs-faders'],
  summingfx: ['wbs-faders'], consoleeq: ['wbs-faders'], gca: ['wbs-faders'], ifb: ['wbs-coms'],
  clocks2: ['wbs-clocks'], timing: ['wbs-ntp'], logging: ['wbs-bpm', 'wbs-watermark-app'],
  pipeline: ['wbs-pipeline', 'wbs-listen'], mxlexplorer: ['wbs-mxl-explorer'], nmosexplorer: ['wbs-nmos'],
  discovery: ['wbs-discovery', 'wbs-nmos'], scanalyzers: ['wbs-spectrolith'], cbc: ['wbs-cbc'],
  vbptz: ['wbs-ptz'], vbccu: ['wbs-x-ccu'], vbvmix: ['wbs-x-vmix'], vbvrouter: ['wbs-x-vrouter'], vbmv: ['wbs-x-mv'],
  vbreplay: ['wbs-x-replay'], vbconditioning: ['wbs-x-conditioning'], vbgateways: ['wbs-x-gateways'],
  vbtsig: ['wbs-x-tsig'], vbgfx: ['wbs-x-gfx'], vbtally: ['wbs-x-tally'], vbencode: ['wbs-x-encode'],
  vbvmeasure: ['wbs-x-vmeasure'], vblighting: ['wbs-x-lighting', 'wbs-x-meter-sacn'],
};

const read = (p) => readFileSync(resolve(HERE, p), 'utf8');
/** The text of a TypeScript source without its // comments. Why: a comment can name a view or a bucket. */
const code = (p) => read(p).replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');

/** The strings of an array literal's body ('a', 'b'). */
const strings = (body) => [...body.matchAll(/'([^']+)'/g)].map((m) => m[1]);

/**
 * The footer's buckets and their views, from the switcher's own source (read, never written).
 * @returns {Map<string, string[]>}
 */
export function bucketViews(root = HERE) {
  const src = code(resolve(root, 'src/app/lower-unit-switcher.ts'));
  const venues = strings(/const VENUES[^=]*=\s*\[([^\]]*)\]/.exec(src)?.[1] ?? '');
  const sports = [.../const SPORT_COLS[^=]*=\s*\[([\s\S]*?)\];/.exec(src)?.[1].matchAll(/\['(\w+)'/g) ?? []].map((m) => m[1]);
  const video = [...code(resolve(root, 'src/app/video-buckets.ts')).matchAll(/\{ id: '(\w+)', folder:/g)].map((m) => `vb${m[1]}`);
  const block = /const GROUPS[^=]*=\s*\[([\s\S]*?)\n\];/.exec(src)?.[1] ?? '';
  const out = new Map();
  for (const m of block.matchAll(/^\s*\['([A-Z][A-Z +/-]*)',\s*(.*)\],?\s*$/gm)) {
    const body = m[2];
    const views = body.startsWith('VIDEO_BUCKETS') ? video
      : [...(body.includes('...VENUES') ? venues : []), ...(body.includes('...SPORT_VIEWS') ? sports : []), ...strings(body)];
    out.set(m[1], views);
  }
  if (out.size < 10 || !out.has('PROCESSING')) throw new Error(`member-recipe: read ${out.size} buckets from src/app/lower-unit-switcher.ts GROUPS; its shape changed`);
  return out;
}

/** The view of each stage id (STAGES of the switcher; the video stages vb<id>Stage). */
export function stageViews(root = HERE) {
  const src = code(resolve(root, 'src/app/lower-unit-switcher.ts'));
  const map = new Map([...src.matchAll(/^\s*(\w+): \{ ids: \['(\w+)'\]/gm)].map((m) => [m[2], m[1]]));
  for (const v of bucketViews(root).get('VIDEO') ?? []) map.set(`${v}Stage`, v);
  return map;
}

/** The module repos of the XTM (.gitmodules) and the views and crates each one's test names. */
export function repos(root = HERE) {
  const paths = [...read(resolve(root, '.gitmodules')).matchAll(/^\s*path = (.+)$/gm)].map((m) => m[1].trim());
  return paths.map((path) => {
    let t = {};
    try { t = JSON.parse(readFileSync(resolve(root, path, 'test/module-test.json'), 'utf8')); } catch { /* no test */ }
    return { path, views: [...new Set((t.views ?? []).map((v) => v.view))], crates: t.rust?.crates ?? [] };
  });
}

/** The Tap's plugin crates (host/Cargo.toml feature `plugins`) and its `core`, or null without the Tap's checkout. */
export function tapFeatures(tap = process.env.WBS_TAP || resolve(HERE, '../Ward-Beck-Audio-Tap')) {
  const f = resolve(tap, 'host/Cargo.toml');
  if (!existsSync(f)) return null;
  const feats = readFileSync(f, 'utf8').split('[features]')[1] ?? '';
  const arr = (k) => strings((new RegExp(`\\n${k} = \\[([^\\]]*)\\]`).exec(feats)?.[1] ?? '').replace(/"/g, "'"));
  const plugins = arr('plugins');
  return plugins.length ? { plugins, core: arr('core') } : null;
}

/** Reads and checks a recipe file. */
export function loadRecipe(file) {
  const r = JSON.parse(readFileSync(file, 'utf8'));
  if (!r || typeof r !== 'object') throw new Error(`${file}: not a recipe object`);
  for (const k of ['buckets', 'modules', 'looks', 'languages']) {
    if (r[k] !== undefined && !(Array.isArray(r[k]) && r[k].every((x) => typeof x === 'string'))) throw new Error(`${file}: "${k}" must be a list of names`);
  }
  if (!(r.buckets?.length || r.modules?.length)) throw new Error(`${file}: no buckets and no modules: nothing to build`);
  return r;
}

/** The console's name as a file name: MY CONSOLE → my-console. */
export const slug = (s) => String(s || 'member').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member';

/**
 * What a recipe builds. Unknown names are errors (a typo would quietly drop a bucket).
 * @returns {{ name: string, buckets: string[], hiddenBuckets: string[], views: string[], droppedViews: string[],
 *   repos: string[], crates: string[] | null, features: string | null, looks: string[] | null, languages: string[] | null }}
 */
export function resolveRecipe(recipe, root = HERE, { themes } = {}) {
  const groups = bucketViews(root);
  const allViews = [...new Set([...stageViews(root).values()])];
  const cards = JSON.parse(read(resolve(root, 'public/module-cards.json'))).modules ?? [];
  const bad = [];
  const buckets = (recipe.buckets ?? []).map((b) => b.toUpperCase());
  for (const b of buckets) if (!groups.has(b)) bad.push(`bucket ${b}`);
  const models = (recipe.modules ?? []).map((m) => m.toUpperCase());
  const byModel = new Map(cards.map((c) => [String(c.model).toUpperCase(), c]));
  for (const m of models) if (!byModel.has(m)) bad.push(`module ${m}`);
  const views = new Set(ALWAYS);
  for (const b of buckets) for (const v of [...groups.get(b) ?? [], ...(NEEDS[b] ?? [])]) views.add(v);
  for (const m of models) { const v = byModel.get(m)?.view; if (v && allViews.includes(v)) views.add(v); }
  for (const v of [...views]) for (const w of WITH[v] ?? []) views.add(w);
  // the module repos to test: those that show in a chosen view (not only in the ALWAYS views)
  const chosen = new Set([...views].filter((v) => !ALWAYS.includes(v)));
  const all = repos(root);
  const repoList = all.filter((r) => r.views.some((v) => chosen.has(v))).map((r) => r.path);
  // the Tap's crates: core, then each chosen view's (its cards' crate and plugin, its repos' crates, VIEW_CRATES)
  const tap = tapFeatures();
  let crates = null;
  if (tap) {
    const want = new Set();
    for (const v of chosen) {
      for (const c of cards.filter((c) => c.view === v)) { if (c.core?.crate) want.add(c.core.crate); if (c.engine?.plugin) want.add(`wbs-${c.engine.plugin}`); }
      for (const r of all.filter((r) => r.views.includes(v))) r.crates.forEach((c) => want.add(c));
      (VIEW_CRATES[v] ?? []).forEach((c) => want.add(c));
    }
    for (const m of models) { const c = byModel.get(m); if (c?.core?.crate) want.add(c.core.crate); if (c?.engine?.plugin) want.add(`wbs-${c.engine.plugin}`); }
    crates = tap.plugins.filter((c) => want.has(c) && !tap.core.includes(c));
  }
  // the looks: each a theme of the build; the fallback look (index.html xtmThemeCss: an unknown mode is wbs-dark) always
  let looks = null;
  if (recipe.looks?.length) {
    for (const l of recipe.looks) if (themes && !(l in themes)) bad.push(`look ${l}`);
    looks = [...new Set([...recipe.looks, 'wbs-dark'])];
  }
  let languages = null;
  if (recipe.languages?.length) {
    const codes = JSON.parse(read(resolve(root, 'Rosetta.WBSps.ca/rosetta/languages.json'))).languages.map((l) => l.code);
    for (const l of recipe.languages) if (!codes.includes(l)) bad.push(`language ${l}`);
    languages = [...new Set(['en', ...recipe.languages])];
  }
  if (bad.length) throw new Error(`recipe: unknown ${bad.join(', ')}`);
  const keep = [...views].filter((v) => allViews.includes(v));
  return {
    name: String(recipe.name || 'member'),
    buckets,
    hiddenBuckets: [...groups.keys()].filter((b) => !buckets.includes(b)),
    views: keep,
    droppedViews: allViews.filter((v) => !keep.includes(v)),
    repos: repoList,
    crates,
    features: crates ? ['vendors', 'core', ...crates].join(',') : null,
    looks,
    languages,
  };
}

const HELP = `usage: node tools/member-recipe.mjs RECIPE [--features | --repos | --name]
  RECIPE       build.wbs.json: { name, buckets, modules, looks, languages }
  --features   the Tap's cargo features: vendors,core,<crates>
  --repos      the module repos to test (tools/module-test.mjs --only), comma separated
  --name       the console's name as a file name
  (none)       the whole resolution as JSON`;

async function main(argv) {
  if (!argv.length || argv.includes('-h') || argv.includes('--help')) { console.log(HELP); return argv.length ? 0 : 2; }
  const file = argv.find((a) => !a.startsWith('--'));
  const { THEMES } = await import('./theme-css-plugin.mjs');
  const r = resolveRecipe(loadRecipe(file), HERE, { themes: THEMES });
  if (argv.includes('--features')) { if (!r.features) { console.error('no Tap checkout (set WBS_TAP)'); return 1; } console.log(r.features); }
  else if (argv.includes('--repos')) console.log(r.repos.join(','));
  else if (argv.includes('--name')) console.log(slug(r.name));
  else console.log(JSON.stringify(r, null, 2));
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = await main(process.argv.slice(2)); } catch (e) { console.error(String(e.message ?? e)); process.exitCode = 1; }
}
