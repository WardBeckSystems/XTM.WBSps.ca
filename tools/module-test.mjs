#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-test.mjs: the test of each XTM module repo (the XTM's git submodules), run from the XTM.
 *
 * Each repo says what to test in its own test/module-test.json; its TEST.md is the procedure a person follows.
 *
 *   links    every link in the repo's tracked (or new) *.md / *.html resolves: relative paths exist in this letter
 *            case and are tracked by git, #anchors name a heading or id (../tools/qc_links.py --strict);
 *            --external also asks each outside host, politely (HEAD, one at a time per host, one retry on 429)
 *   rust     `cargo test` of the repo's crate(s) in the Audio Tap's checkout (../Ward-Beck-Audio-Tap): the
 *            workspace members by -p, or a crate with its own workspace by --manifest-path
 *   checks   the repo's own data checks (node scripts in the XTM), when it lists any
 *   browser  the XTM built once into a scratch folder, then per repo one headless page (../tools/screenshot.mjs,
 *            its own Chrome on a random port): the footer key of each listed view clicked, 2.5 s later the view's
 *            stage asserted (modules shown, model numbers, named selectors, nothing spilling out of a module,
 *            no uncaught script error while switching); then each listed `press`: the Tap shut out in the page
 *            (every request to :8467 fails there, nothing is sent), the key clicked, and asserted unlit with its
 *            module's dot alarm saying so; one screenshot per repo into the scratch folder
 *   api      only when the Audio Tap answers on http://localhost:8467: each listed endpoint, GET only, answers
 *            200 JSON with the listed keys
 *   golden   with --golden (XTM #24): every machine sees the same state (the one CI sees: no Tap); each listed view's showing
 *            modules are snapshot after its stage checks: model number, number of keys, which keys are lit
 *            (.active, aria-pressed, .connected) and the text of each dot-matrix screen (data-dm; a running clock
 *            hh:mm:ss[.ff] reads <time>). The snapshot is
 *            taken twice, 1 s apart (a face that is not steady fails), then compared with the repo's
 *            test/golden/<view>.json. No file: a warning (CI sees a repo's files only from the XTM's submodule
 *            pointer on). --bless writes the files (commit them in the module repo with the change of the face).
 *
 * Safe next to live audio (house rule): the page never reaches the Audio Tap. Its ports are blocked from the first request, in
 * every run (2026-12-17: before that, pages had talked to the live Tap for the 7 s of their load, and POSTed to it). The page
 * only clicks footer view keys and the `press` keys; every write that it tries after the load is answered in the page and
 * listed as a warning. The page and its Chrome end with this process, also when it is killed.
 *
 * test/module-test.json (every part optional):
 *   { "views":  [{ "view": "filters", "stage": "filtersStage", "minModules": 10, "models": ["M464"],
 *                  "selectors": { ".ir-rot": 10 }, "page": { "#pod22Stage": 1 }, "text": ["IN"],
 *                  "overflow": true, "away": { ".wr-hp-name": "NO TAP" },
 *                  "press": [{ "click": ".wr-hp-mute", "tapDown": true, "unlit": true, "alarm": ".dm-alarm", "text": "NOT MUTED",
 *                              "alert": "NOT MUTED: TAP did not answer" }] }],
 *     "rust":   { "crates": ["wbs-pods"] }  or  { "manifest": "Generators/rust/Cargo.toml" },
 *     "checks": ["node tools/check-places.mjs"],
 *     "api":    [{ "path": "/api/pods", "keys": ["pods"] }],
 *     "links":  { "ignore": ["regex of a URL not to check"] },
 *     "look":   "mxl",  "address": "vbptz/mxl" }
 *   look      the look the page must open in (src/core/looks.ts: mxl, leitch …): the page opens at #data/<look> and every
 *             view fails unless the body wears theme-<look>; default: the default look (the MXL (Media eXchange Layer)
 *             VIDEO buckets need mxl)
 *   address   the address the page opens at instead of #data (without the #): a view that only exists in a look
 *             (#vbptz/mxl); views are still opened by their footer keys
 *   view      a footer key (src/app/lower-unit-switcher.ts STAGES); stage = its element id (default from STAGES)
 *   tab       the view's second, third … tab (2, 3 …: a rack behind the first, LEVEL 3): its key is clicked after the
 *             view's own; the modules named in `models` must then show, not only exist; its golden is <view>-<tab>.json
 *             tab can also be the word on its key ("MIDI"): a place in the row changes when a tab is added
 *   minModules  at least this many modules (.wbs-mod, not rack blanks, and .dv-m498) showing in the stage
 *   models    each shown as a module's model number (.wbs-mod-top or .dv-m498-top, right)
 *   selectors at least N matches inside the stage; page: anywhere on the page
 *   overflow  false: skip the check that no part of a showing module reaches past its edges (default true)
 *   goldenText  false: the --golden snapshot leaves out the dot-matrix text of this view (a running timecode)
 *   golden    false: no --golden snapshot of this view (a face that redraws itself while it waits for the Tap)
 *             a name ("webrtc-sessions"), with `mock`: the snapshot is taken while the mock answers, test/golden/<name>.json
 *   spillOk   selectors of parts meant to reach past their module (a meter's tape spanning the seam onto its pair)
 *   away      { selector: text }: the Tap shut out in the page for 2.5 s (its polls fail, as with a stopped Tap), then
 *             each selector in the stage must show `text` on its dot matrix (data-dm), e.g. the M475A's NO TAP;
 *             checked before the presses (an alarm a press leaves would cover it)
 *   mock      { path: reply }: GETs of these Tap paths get this JSON in the page (no Tap needed), from then to the end of
 *             the view; `store` { key: value } goes into localStorage first; then, within 12 s, each selector in `says`
 *             { selector: text } must show the text on its dot matrix, and `never` (a regular expression) must match no
 *             text of the modules. Put such a view after the others, with "golden": false (it leaves its state behind)
 *   press     on-air keys that must wait for the Tap and say when they fail: `click` (first match in the stage) pressed
 *             with the Tap shut out in the page (`tapDown`, 2.5 s for its polls to fail first); `unlit`: not .active,
 *             not aria-pressed; `live`: the key is only enabled by a Tap's answer (a TX-8 transmitter), so it is not
 *             pressed (the page has no Tap), a warning instead; `lit`: still lit after the click (.connected or aria-pressed="true": a lit router
 *             crosspoint pressed again stays, XTM#51; writes answered in the page); `alarm`: shown in the key's module (.wbs-mod), its tooltip holding `text`; `alert`:
 *             exactly one [role="alert"] node in that module reading this text, inserted once (still once 3 s later,
 *             while the polls keep failing and the alarm blinks: announced once per alarm)
 *
 * Reads:   .gitmodules; each repo's test/module-test.json, *.md, *.html; src/app/lower-unit-switcher.ts (STAGES);
 *          the Tap's checkout (cargo); http://localhost:8467 (GET); the network only with --external
 * Writes:  the scratch folder only (--scratch, default $TMPDIR/xtm-module-test): build/, shots/<repo>.png, logs;
 *          with --bless also each repo's test/golden/<view>.json
 * Status:  active
 * Rerun:   safe: read-only for the repos (but --bless); the scratch build is replaced each run (unless --build DIR)
 * Needs:   Node 22+, python3, git, cargo (rust), Chrome or Chromium (browser), vite (the XTM's devDependencies, run by this node)
 *
 * Usage:
 *     node tools/module-test.mjs --help
 *     node tools/module-test.mjs Filters.WBSps.ca             # one repo, every part
 *     node tools/module-test.mjs --all                        # every module repo, summary table, exit 1 on a FAIL
 *     node tools/module-test.mjs --only Filters.WBSps.ca,Trim.WBSps.ca --build /tmp/m  # a member build's modules (XTM#184)
 *     node tools/module-test.mjs --all --no-browser --no-rust # links (and api) only: quick
 *     node tools/module-test.mjs COMS.WBSps.ca --external     # outside links too
 *     node tools/module-test.mjs --all --build /tmp/b         # reuse a build already made in /tmp/b
 *     node tools/module-test.mjs --all --dry-run              # what would run
 *     node tools/module-test.mjs --all --no-rust --no-api --golden   # the faces against their stored snapshots
 *     node tools/module-test.mjs --all --no-rust --no-api --golden --jobs 4   # the same, four pages at once
 *     node tools/module-test.mjs Filters --no-rust --no-api --bless  # write Filters' snapshots again (a meant change)
 *
 * Tutorial:
 *     1. A new module repo: add test/module-test.json (copy a neighbour's), list the view its face shows in and its
 *        models, its crate(s), its GET endpoints; write TEST.md (automated command + manual procedure).
 *     2. Run it on that repo; open the screenshot (scratch/shots/<repo>.png) to see the assertions mean something.
 *     3. A FAIL prints why under the table: a broken link (fix the doc), a test that fails (cargo prints it), a view
 *        missing modules or a part spilling out (fix the face), an endpoint without a key (fix the Tap or the list).
 *     4. Exit status: 0 all pass (or skip), 1 any fail, 2 bad arguments.
 *
 * Related: ../tools/qc_links.py, ../tools/screenshot.mjs, tools/check-places.mjs, tools/check-themes.mjs,
 *          docs/MODULE-CONTRACT.md, each repo's TEST.md and .github/workflows/links.yml
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HELP = `usage: node tools/module-test.mjs <Repo>... | --all [options]
  <Repo>          a module repo (an XTM submodule path, e.g. Filters.WBSps.ca; "Filters" works too)
  --all           every module repo in .gitmodules
  --only A,B      these repos, comma separated (a member build's chosen modules: tools/member-build.sh)
  --no-links      skip the link check
  --no-rust       skip cargo test
  --no-checks     skip the repos' data checks
  --no-browser    skip the headless page
  --no-api        skip the Tap endpoints
  --external      also check http(s) links (polite: one at a time per host, retry once on 429)
  --scratch DIR   scratch folder (default $TMPDIR/xtm-module-test)
  --build DIR     use this XTM build, don't build
  --size WxH      headless window (default 1900x1050)
  --golden        snapshot each view's modules and compare with test/golden/<view>.json
  --bless         as --golden, but write the snapshots into each repo's test/golden/ (a meant change of a face)
  --jobs N        this many repos' headless pages at once (default 1; the deploy gate uses 4); with more than
                  one, a repo that fails is tested again alone and that result counts
  --json FILE     also write the verdict here: { repos, failed: [{ repo, part, why, detail }] }
  --dry-run       print what would run, run nothing
  -h, --help      this help`;

async function main() {
  const { values: o, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      all: { type: 'boolean' }, 'no-links': { type: 'boolean' }, 'no-rust': { type: 'boolean' }, 'no-checks': { type: 'boolean' },
      'no-browser': { type: 'boolean' }, 'no-api': { type: 'boolean' }, external: { type: 'boolean' },
      scratch: { type: 'string' }, build: { type: 'string' }, size: { type: 'string', default: '1900x1050' },
      golden: { type: 'boolean' }, bless: { type: 'boolean' }, jobs: { type: 'string', default: '1' }, json: { type: 'string' },
      'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, only: { type: 'string', multiple: true },
    },
  });
  // --only A,B: these repos (a member build's chosen modules, tools/member-build.sh, XTM#184), as if named one by one
  for (const l of o.only ?? []) positionals.push(...l.split(',').map((x) => x.trim()).filter(Boolean));
  if (o.only && !positionals.length) { console.log('--only: no module repo chosen: nothing to test'); return 0; }
  if (o.help) { console.log(HELP); return 0; }
  const jobs = Number(o.jobs);
  if (!Number.isInteger(jobs) || jobs < 1) { console.error('--jobs wants a whole number, 1 or more'); return 2; }
  const XTM = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const SITE = resolve(XTM, '..');
  const TAP = join(SITE, 'Ward-Beck-Audio-Tap');
  const paths = (dir) => git(join(XTM, dir), 'config', '-f', '.gitmodules', '--get-regexp', 'path').trim().split('\n').map((l) => join(dir, l.split(' ')[1]));
  // the place repos live in Placements.WBSps.ca/Places (user, 2026-12-14): its submodules count as module repos too
  const all = [...paths('.'), ...paths('Placements.WBSps.ca')];
  const base = (r) => r.split('/').pop();
  let repos;
  if (o.all) repos = all;
  else {
    // a private module's own clone (git-ignored, not a submodule: IMS-M4000.WBSps.ca) counts when it has its test
    const own = (p) => { const d = p.replace(/\/$/, ''); return existsSync(join(XTM, d, 'test', 'module-test.json')) ? d : undefined; };
    repos = positionals.map((p) => all.find((r) => r === p.replace(/\/$/, '') || base(r) === p.replace(/\/$/, '')) ?? all.find((r) => base(r).toLowerCase() === `${p}.wbsps.ca`.toLowerCase()) ?? all.find((r) => base(r).toLowerCase().startsWith(p.toLowerCase())) ?? own(p));
    const bad = positionals.filter((p, i) => !repos[i]);
    if (!positionals.length || bad.length) { console.error(bad.length ? `not a module repo: ${bad.join(', ')}` : HELP); return 2; }
  }
  const scratch = resolve(o.scratch ?? join(tmpdir(), 'xtm-module-test'));
  const dry = o['dry-run'];
  const golden = o.golden || o.bless;
  const stages = readStages(join(XTM, 'src/app/lower-unit-switcher.ts'));
  const tapUp = !o['no-api'] && !dry && tapAnswers();
  let build = o.build ? resolve(o.build) : null;
  const wantBrowser = !o['no-browser'] && repos.some((r) => readSpec(join(XTM, r)).spec?.views?.length);

  if (wantBrowser && !build) {
    build = join(scratch, 'build');
    // the XTM's own vite, run by this node (no npx, no node on PATH needed: #148)
    const cmd = [process.execPath, join(XTM, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', build, '--emptyOutDir'];
    if (dry) console.log(`would run (in ${XTM}): ${cmd.join(' ')}`);
    else {
      mkdirSync(scratch, { recursive: true });
      process.stdout.write(`building the XTM into ${build} … `);
      const r = spawnSync(cmd[0], cmd.slice(1), { cwd: XTM, encoding: 'utf8', maxBuffer: 1 << 26 });
      writeFileSync(join(scratch, 'vite.log'), `${r.stdout}\n${r.stderr}`);
      if (r.status !== 0) { console.log(`failed (see ${join(scratch, 'vite.log')})`); build = null; } else console.log('done');
    }
  }

  const testRepo = async (repo) => {
    const dir = join(XTM, repo);
    const { spec, error } = readSpec(dir);
    const row = { repo, links: null, rust: null, checks: null, browser: null, api: null, golden: null, notes: [] };
    if (error) row.notes.push(error);
    row.links = o['no-links'] ? skip('--no-links') : linkCheck(dir, SITE, spec, o.external, scratch, dry);
    row.rust = o['no-rust'] ? skip('--no-rust') : rustTest(repo, spec, XTM, TAP, dry);
    row.checks = o['no-checks'] ? skip('--no-checks') : dataChecks(spec, XTM, dry);
    row.browser = o['no-browser'] ? skip('--no-browser')
      : !spec?.views?.length ? skip('no views listed')
        : !build ? fail('no XTM build')
          : await browserTest(repo, spec.views, stages, build, scratch, SITE, o.size, dry, golden, spec);
    row.golden = !golden ? skip('no --golden') : row.browser.snaps?.length ? goldenCheck(dir, row.browser.snaps, o.bless)
      : skip(row.browser.s === 'SKIP' ? row.browser.why : row.browser.snaps ? 'no view snapshot ("golden": false)' : 'no snapshot (see browser)');
    row.api = o['no-api'] ? skip('--no-api') : !spec?.api?.length ? skip('no endpoints listed')
      : dry ? skip(`would GET ${spec.api.map((a) => a.path).join(' ')}`) : !tapUp ? skip('Tap not answering on :8467') : apiTest(spec.api);
    console.log([`\n== ${repo}`, ...PARTS.map((k) => `   ${k.padEnd(8)} ${row[k].s}${row[k].why ? `  ${row[k].why}` : ''}`)].join('\n'));
    return row;
  };
  // --jobs repos at a time (only the headless pages overlap); the results keep the order of `repos`
  const results = new Array(repos.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, repos.length) }, async () => {
    while (next < repos.length) { const i = next++; results[i] = await testRepo(repos[i]); }
  }));
  // side by side on a loaded machine a page can load too late for its test: a repo that failed runs again, alone
  if (jobs > 1) {
    for (let i = 0; i < repos.length; i++) {
      if (!PARTS.some((k) => results[i][k].s === 'FAIL')) continue;
      console.log(`\n${repos[i]} failed: again, alone`);
      results[i] = await testRepo(repos[i]);
    }
  }

  // the summary table
  const W = Math.max(...results.map((r) => r.repo.length), 4);
  const cols = PARTS;
  console.log(`\n${'repo'.padEnd(W)}  ${cols.map((c) => c.padEnd(7)).join(' ')}`);
  for (const r of results) console.log(`${r.repo.padEnd(W)}  ${cols.map((c) => r[c].s.padEnd(7)).join(' ')}`);
  const failed = results.filter((r) => cols.some((c) => r[c].s === 'FAIL'));
  if (failed.length) {
    console.log('\nfailures:');
    for (const r of failed) for (const c of cols) if (r[c].s === 'FAIL') console.log(`  ${r.repo} ${c}: ${r[c].why}${r[c].detail ? `\n    ${r[c].detail.join('\n    ')}` : ''}`);
  }
  if (o.json) {
    const list = failed.flatMap((r) => cols.filter((c) => r[c].s === 'FAIL').map((c) => ({ repo: r.repo, part: c, why: r[c].why, detail: r[c].detail ?? [] })));
    mkdirSync(dirname(resolve(o.json)), { recursive: true });
    writeFileSync(resolve(o.json), `${JSON.stringify({ repos: results.length, failed: list }, null, 2)}\n`);
  }
  const warned = results.filter((r) => cols.some((c) => r[c].warn?.length) || r.notes.length);
  if (warned.length) {
    console.log('\nwarnings:');
    for (const r of warned) {
      for (const n of r.notes) console.log(`  ${r.repo}: ${n}`);
      for (const c of cols) for (const w of r[c].warn ?? []) console.log(`  ${r.repo} ${c}: ${w}`);
    }
  }
  console.log(`\n${results.length} repos: ${results.length - failed.length} pass, ${failed.length} fail`);
  return failed.length ? 1 : 0;
}

const PARTS = ['links', 'rust', 'checks', 'browser', 'api', 'golden'];
const pass = (why = '', extra = {}) => ({ s: 'PASS', why, ...extra });
const fail = (why, extra = {}) => ({ s: 'FAIL', why, ...extra });
const skip = (why) => ({ s: 'SKIP', why });
/** spawnSync's { status, stdout, stderr }, without holding up the other pages (--jobs) */
const run = ([bin, ...args], timeout) => new Promise((done) => {
  // (setpriv of Linux: the child ends when this process ends, also when this process is killed)
  const tied = existsSync('/usr/bin/setpriv') ? ['/usr/bin/setpriv', '--pdeathsig', 'TERM', bin] : [bin];
  const p = spawn(tied[0], [...tied.slice(1), ...args], { timeout, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '', stderr = '';
  p.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
  p.stderr.setEncoding('utf8').on('data', (d) => { stderr += d; });
  p.on('error', (e) => done({ status: null, stdout, stderr: String(e.message) }));
  p.on('close', (status) => done({ status, stdout, stderr }));
});
function git(cwd, ...args) { return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 1 << 26 }); }

function readSpec(dir) {
  const f = join(dir, 'test', 'module-test.json');
  if (!existsSync(f)) return { spec: null, error: 'no test/module-test.json' };
  try { return { spec: JSON.parse(readFileSync(f, 'utf8')) }; } catch (e) { return { spec: null, error: `test/module-test.json: ${e.message}` }; }
}

/** view key → its stage's element id, from the STAGES table */
function readStages(file) {
  const src = readFileSync(file, 'utf8');
  const body = src.slice(src.indexOf('const STAGES'), src.indexOf('};', src.indexOf('const STAGES')));
  return Object.fromEntries([...body.matchAll(/^\s*(\w+):\s*\{\s*ids:\s*\['(\w+)'/gm)].map((m) => [m[1], m[2]]));
}

/** links: ../tools/qc_links.py on the repo's tracked (and new, not ignored) pages; new files are a warning, not a fail */
function linkCheck(dir, SITE, spec, external, scratch, dry) {
  const pages = git(dir, 'ls-files', '-z', '-co', '--exclude-standard', '--', '*.md', '*.html', '*.htm')
    .split('\0').filter((f) => f && !f.includes('node_modules/')).map((f) => join(dir, f)).filter(existsSync);
  if (!pages.length) return skip('no pages');
  const json = join(scratch, `links-${dir.split('/').pop()}.json`);
  const cmd = ['python3', join(SITE, 'tools/qc_links.py'), '--root', dir, '--strict', '-q', '--json', json, ...(external ? ['--external'] : []), ...pages];
  if (dry) return skip(`would run: python3 ../tools/qc_links.py --root ${dir} --strict${external ? ' --external' : ''} (${pages.length} pages)`);
  mkdirSync(scratch, { recursive: true });
  const r = spawnSync(cmd[0], cmd.slice(1), { encoding: 'utf8', cwd: dir });
  if (!existsSync(json) || r.status === 2) return fail(`qc_links.py: ${r.stderr.trim().split('\n').pop()}`);
  const res = JSON.parse(readFileSync(json, 'utf8'));
  const ignore = (spec?.links?.ignore ?? []).map((x) => new RegExp(x));
  const bad = [], warn = res.warn.map((w) => `${w.page} → ${w.url} (${w.why})`), fresh = new Set();
  for (const f of res.fail) {
    if (ignore.some((x) => x.test(f.url))) continue;
    // a page or folder on GitHub: a folder link opens its tree; a file not yet committed is the author's to add
    if (/folder with no index/.test(f.why)) { warn.push(`${f.page} → ${f.url} (a folder: fine on GitHub, no page on Pages)`); continue; }
    if (/not published/.test(f.why) && f.page !== '(external)') {
      const target = resolve(dirname(join(dir, f.page)), decodeURIComponent(f.url.split('#')[0]));
      if (spawnSync('git', ['-C', dir, 'check-ignore', '-q', target]).status !== 0) { fresh.add(f.url.split('#')[0]); continue; }
    }
    bad.push(`${f.page} → ${f.url} (${f.why})`);
  }
  if (fresh.size) warn.push(`links to files not committed yet: ${[...fresh].join(', ')}`);
  const what = `${res.pages} pages, ${res.links} links${external ? '' : ', external skipped'}`;
  return bad.length ? fail(`${bad.length} broken (${what})`, { detail: bad, warn }) : pass(what, { warn });
}

/**
 * The cargo arguments that reach each crate: the members of the Tap's workspace together by -p, any other crate by the
 * manifest of the repo's rust/ (a crate with no [workspace] of its own from the XTM's checkout of the repo, as cargo
 * refuses it below the Tap's workspace). Why: -p fails for a crate that is no member (wbs-m423, wbs-m425 …).
 */
function crateArgs(repo, crates, XTM, TAP) {
  const m = spawnSync('cargo', ['metadata', '--no-deps', '--offline', '--format-version', '1'], { cwd: TAP, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (m.status !== 0) return [crates.flatMap((c) => ['-p', c])]; // Cargo says then what is wrong.
  const members = new Set(JSON.parse(m.stdout).packages.map((p) => p.name));
  const inside = crates.filter((c) => members.has(c));
  const runs = inside.length ? [inside.flatMap((c) => ['-p', c])] : [];
  if (inside.length < crates.length) {
    const tap = join(TAP, 'modules', repo.split('/').pop(), 'rust', 'Cargo.toml');
    const own = existsSync(tap) && /^\[workspace\]/m.test(readFileSync(tap, 'utf8'));
    runs.push(['--manifest-path', own ? tap : join(XTM, repo, 'rust', 'Cargo.toml'), '--target-dir', join(TAP, 'target')]);
  }
  return runs;
}

/** rust: cargo test of the repo's crate(s) in the Tap's checkout */
function rustTest(repo, spec, XTM, TAP, dry) {
  const r = spec?.rust;
  if (!r) return skip(existsSync(join(TAP, 'modules', repo.split('/').pop())) ? 'rust not listed in module-test.json' : 'no rust/');
  if (!dry && !existsSync(TAP)) return fail(`no Tap checkout at ${TAP}`);
  const runs = r.manifest ? [['--manifest-path', join(TAP, r.manifest)]] : crateArgs(repo, r.crates, XTM, TAP);
  if (dry) return skip(`would run (in ${TAP}): ${runs.map((a) => `cargo test -q ${a.join(' ')}`).join(' ; ')}`);
  const t = Date.now();
  const ps = runs.map((a) => spawnSync('cargo', ['test', '-q', ...a], { cwd: TAP, encoding: 'utf8', timeout: 30 * 60_000, maxBuffer: 1 << 26 }));
  const p = { status: ps.every((x) => x.status === 0) ? 0 : 1 };
  const args = ['', '', ...runs.flat()];
  const out = ps.map((x) => `${x.stdout}\n${x.stderr}`).join('\n');
  const n = [...out.matchAll(/test result: \w+\. (\d+) passed; (\d+) failed/g)].reduce((a, m) => [a[0] + +m[1], a[1] + +m[2]], [0, 0]);
  const what = `cargo ${args.slice(2).filter((a) => !a.startsWith('-')).map((a) => a.split('/').slice(-3).join('/')).join(' ') || ''}: ${n[0]} passed, ${n[1]} failed (${Math.round((Date.now() - t) / 1000)} s)`;
  if (p.status === 0) return pass(what);
  return fail(what, { detail: out.split('\n').filter((l) => /^error|FAILED|panicked|^test .* FAILED|failures:/.test(l)).slice(0, 20) });
}

/** the repo's own data checks: node scripts, run in the XTM */
function dataChecks(spec, XTM, dry) {
  const list = spec?.checks ?? [];
  if (!list.length) return skip('none listed');
  if (dry) return skip(`would run: ${list.join(' ; ')}`);
  const bad = [];
  for (const c of list) {
    const [bin, ...args] = c.split(/\s+/);
    if (bin !== 'node') { bad.push(`${c}: only node scripts`); continue; }
    const p = spawnSync(process.execPath, args, { cwd: XTM, encoding: 'utf8', timeout: 5 * 60_000 });
    if (p.status !== 0) bad.push(`${c}: exit ${p.status}: ${`${p.stdout}${p.stderr}`.trim().split('\n').slice(-3).join(' | ')}`);
  }
  return bad.length ? fail(`${bad.length} of ${list.length} failed`, { detail: bad }) : pass(`${list.length} ran`);
}

/** browser: one headless page; each view's footer key clicked and its stage asserted, in the page */
async function browserTest(repo, views, stages, build, scratch, SITE, size, dry, golden, specification = {}) {
  const unknown = views.filter((v) => !v.stage && !stages[v.view]).map((v) => v.view);
  if (unknown.length) return fail(`views not in STAGES: ${unknown.join(', ')}`);
  const plan = views.map((v) => ({ ...v, stage: v.stage ?? stages[v.view] }));
  const shot = join(scratch, 'shots', `${repo}.png`);
  // the Tap blocked from the first request, always: the page must never write to it, and the state is the same on every machine
  const block = [8467, 9000, 9012, 9013, 9014, 9015, 9016, 9017].flatMap((port) => ['--block', `*:${port}*`]);
  // the address the page opens at: the repository's own (`address`, for example vbptz/mxl), else DATA in the repository's
  // `look`, else DATA in the default look. Why: the MXL (Media eXchange Layer) VIDEO buckets show only in the MXL look; in
  // any other they step back to ROUTER
  const address = `#${String(specification.address ?? (specification.look ? `data/${specification.look}` : 'data')).replace(/^#/, '')}`;
  const cmd = [process.execPath, join(SITE, 'tools/screenshot.mjs'), address, '--serve', build, '--size', size, '--wait', '7000', ...block, '--eval', pageScript(plan, golden, specification.look), '--out', shot];
  if (dry) return skip(`would open ${address}, then ${plan.map((v) => v.view).join(', ')} (shot ${shot})`);
  mkdirSync(dirname(shot), { recursive: true });
  const timeout = 5 * 60_000 + plan.length * 10_000;
  let p = await run(cmd, timeout);
  // a cold or busy machine can take longer than screenshot.mjs waits for Chrome: nothing was tested yet, so once more
  if (/Chrome did not start/.test(p.stderr)) p = await run(cmd, timeout);
  const line = (p.stdout ?? '').split('\n').find((l) => l.startsWith('eval: '));
  if (!line) return fail(`headless page gave no verdict (exit ${p.status}): ${(p.stderr ?? '').trim().split('\n').pop()}`);
  let v;
  try { v = JSON.parse(line.slice(6)); } catch { return fail(`verdict not JSON: ${line.slice(0, 200)}`); }
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return fail(`page: ${v}`); } }
  if (!v?.views) return fail(`page: ${JSON.stringify(v).slice(0, 300)}`);
  const bad = v.views.flatMap((x) => x.fails.map((f) => `${x.view}: ${f}`));
  bad.push(...v.errors.map((e) => `script error: ${e}`));
  const warn = [...v.logged.map((e) => `console.error: ${e}`), ...(v.blocked ?? []).map((b) => `the page tried a write, not sent: ${b}`), ...(v.skipped ?? [])];
  const what = v.views.map((x) => `${x.view} ${x.n} modules`).join(', ');
  const snaps = golden ? v.views.filter((x) => x.snap) : undefined;
  return bad.length ? fail(`${bad.length} problem(s); ${what}; shot ${shot}`, { detail: bad, warn, snaps }) : pass(`${what}; shot ${shot}`, { warn, snaps });
}

/**
 * golden: each view's snapshot against the repo's test/golden/<view>.json, or written there with --bless.
 *
 * Why: a change to a face shows as a named difference (XTM #24), the way Plugin-Core's and the Tap's golden files
 * show a change to the sound. A snapshot that was not the same twice fails: it cannot have a golden file.
 */
function goldenCheck(dir, snaps, bless) {
  const bad = [], warn = [], wrote = [];
  for (const x of snaps) {
    if (!x.snap.steady) { bad.push(`${x.view}: not the same twice, 1 s apart (${x.snap.drift})`); continue; }
    const file = join(dir, 'test', 'golden', `${x.view}.json`);
    const got = { view: x.view, modules: x.snap.modules };
    if (bless) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify(got, null, 2)}\n`);
      wrote.push(x.view);
      continue;
    }
    if (!existsSync(file)) { warn.push(`${x.view}: no test/golden/${x.view}.json (write it with --bless)`); continue; }
    let want;
    try { want = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { bad.push(`test/golden/${x.view}.json: ${e.message}`); continue; }
    const diffs = [];
    jsonDiff(x.view, got, want, diffs);
    if (diffs.length) bad.push(`${diffs.length} difference(s): ${diffs.slice(0, 6).join('; ')}${diffs.length > 6 ? ' …' : ''}`);
  }
  if (bless) return bad.length ? fail(`${bad.length} view(s) not written`, { detail: bad, warn }) : pass(`wrote test/golden/ ${wrote.join(', ')}`, { warn });
  const n = snaps.length - warn.length;
  return bad.length ? fail(`${bad.length} view(s) differ`, { detail: bad, warn }) : n ? pass(`${n} view(s) as stored`, { warn }) : skip(warn[0]);
}

/** Adds to `out` every difference between `got` and `want`, as "path: got vs want". Why: a failure names what moved. */
function jsonDiff(path, got, want, out) {
  if (Array.isArray(want) && Array.isArray(got)) {
    if (got.length !== want.length) out.push(`${path}: ${got.length} items vs ${want.length}`);
    for (let i = 0; i < Math.min(got.length, want.length); i++) jsonDiff(`${path}[${i}]`, got[i], want[i], out);
  } else if (want && typeof want === 'object' && got && typeof got === 'object' && !Array.isArray(want) && !Array.isArray(got)) {
    for (const k of Object.keys(want)) if (k in got) jsonDiff(`${path}.${k}`, got[k], want[k], out); else out.push(`${path}.${k}: missing`);
    for (const k of Object.keys(got)) if (!(k in want)) out.push(`${path}.${k}: not in the golden file`);
  } else if (JSON.stringify(got) !== JSON.stringify(want)) out.push(`${path}: ${JSON.stringify(got)} vs ${JSON.stringify(want)}`);
}

/** The script the headless page runs: footer view keys only, then reads; returns the verdict as JSON. */
function pageScript(plan, golden = false, look = '') {
  return `(async () => {
  const plan = ${JSON.stringify(plan)};
  const look = ${JSON.stringify(look ?? '')};
  const golden = ${golden ? 'true' : 'false'};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const errors = [], logged = [], blocked = [], skipped = [];
  // never a write from this page (house rule): every POST / PUT / DELETE answered here with {} and not sent; the
  // statebase's pipe stopped, so a pick in another window (or this one) never moves the shared state or this page
  const ok = () => Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const f0 = window.fetch.bind(window);
  // a press test shuts the Tap out: every request to it fails in the page, as a stopped Tap's would
  let tapDown = false, mock = null;
  const isTap = (u) => /^https?:\\/\\/(localhost|127\\.0\\.0\\.1):8467\\//.test(u);
  window.fetch = (input, init) => {
    const url = String(typeof input === 'string' || input instanceof URL ? input : input.url);
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (tapDown && isTap(url)) return Promise.reject(new TypeError('Failed to fetch (the Tap shut out by the test)'));
    if (mock && isTap(url) && method === 'GET' && mock[new URL(url).pathname]) return Promise.resolve(new Response(JSON.stringify(mock[new URL(url).pathname]), { headers: { 'Content-Type': 'application/json' } }));
    if (method !== 'GET' && method !== 'HEAD') { blocked.push(method + ' ' + url.replace(/^https?:\\/\\/[^/]+/, '')); return ok(); }
    if (/\\/api\\/statebase/.test(url)) return new Promise(() => {});
    return f0(input, init);
  };
  const xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u, ...r) { this.__w = !/^(GET|HEAD)$/i.test(m) && (m + ' ' + u); return xo.call(this, m, u, ...r); };
  XMLHttpRequest.prototype.send = function (b) { if (this.__w) { blocked.push(this.__w); return; } return xs.call(this, b); };
  if (navigator.sendBeacon) navigator.sendBeacon = (u) => { blocked.push('BEACON ' + u); return true; };
  addEventListener('error', (e) => errors.push(String(e.message || e.error || e).slice(0, 200)));
  addEventListener('unhandledrejection', (e) => logged.push('unhandled rejection: ' + String(e.reason && (e.reason.message || e.reason)).slice(0, 200)));
  const ce = console.error; console.error = (...a) => { logged.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
  const shows = (el) => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden';
  const clipped = (el, mod) => { for (let a = el.parentElement; a && a !== mod; a = a.parentElement) { if (a.tagName.toLowerCase() === 'svg') return true; const cs = getComputedStyle(a); if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') return true; } return false; };
  const model = (m) => (m.querySelector(':scope > :is(.wbs-mod-top, .dv-m498-top) > :last-child')?.textContent || '').trim();
  const MODS = '.wbs-mod:not(.rack-blank), .dv-m498';
  const views = [];
  // a repository that names its look: the page must wear it (body.theme-<look>) before any view is asserted
  for (let tries = 0; look && tries < 20 && !document.body.classList.contains('theme-' + look); tries++) await sleep(500);
  const lookMissing = look && !document.body.classList.contains('theme-' + look) ? 'the page is not in the ' + look + ' look (body: ' + document.body.className + ')' : '';
  for (const p of plan) {
    const fails = lookMissing ? [lookMissing] : [];
    // only a footer view key: never ENGAGE / POWER / START / ON, nothing that switches live audio
    // a page still loading on a busy machine: the key up to 15 s, its stage up to 8 s, then 2.5 s to settle
    // a hidden view ("hidden": true, #m4000) has no key on purpose: it must have none, and its address opens it
    const sel = '.fv-group [data-view="' + p.view + '"]:not([data-page])';
    for (let t = 0; t < (p.hidden ? 4 : 30) && !document.querySelector(sel); t++) await sleep(500);
    const key = document.querySelector(sel);
    if (p.hidden && key) { views.push({ view: p.view, n: 0, fails: ['hidden, but it has a footer key'] }); continue; }
    if (!key && !p.hidden) { views.push({ view: p.view, n: 0, fails: ['no footer key'] }); continue; }
    // up to three presses: a late first answer from the statebase (a busy machine) can move a placement map back
    for (let i = 0; i < 3 && !(i && shows(document.getElementById(p.stage))); i++) {
      if (key) key.dispatchEvent(new MouseEvent('click', { bubbles: true })); else location.hash = p.view;
      for (let t = 0; t < 16 && !shows(document.getElementById(p.stage)); t++) await sleep(500);
      await sleep(2500);
    }
    const st = document.getElementById(p.stage);
    if (p.tab && shows(st)) {
      const tabs = () => [...document.querySelectorAll('[data-view="' + p.view + '"][data-page]')];
      const find = () => (typeof p.tab === 'string' ? tabs().find((k) => (k.querySelector('.footer-view-name') || k).textContent.trim().toUpperCase() === p.tab.toUpperCase()) : tabs().find((k) => k.dataset.page === String(p.tab - 1)));
      for (let t = 0; t < 16 && !find(); t++) await sleep(500); // the tabs follow the rack's width
      const tab = find();
      if (!tab) { views.push({ view: p.view, n: 0, fails: ['no key for tab ' + p.tab] }); continue; }
      tab.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await sleep(2500);
    }
    if (!shows(st)) { views.push({ view: p.view, n: 0, fails: ['stage #' + p.stage + ' not showing'] }); continue; }
    const mods = [...st.querySelectorAll(MODS)].filter(shows);
    if (p.minModules && mods.length < p.minModules) fails.push(mods.length + ' modules showing, want ' + p.minModules);
    const have = new Set((p.tab ? mods : [...st.querySelectorAll(MODS)]).map(model));
    for (const m of p.models || []) if (!have.has(m)) fails.push('model ' + m + ' not shown (have ' + [...have].filter(Boolean).join(' ') + ')');
    for (const [sel, n] of Object.entries(p.selectors || {})) { const c = st.querySelectorAll(sel).length; if (c < n) fails.push(sel + ': ' + c + ', want ' + n); }
    for (const [sel, n] of Object.entries(p.page || {})) { const c = document.querySelectorAll(sel).length; if (c < n) fails.push('page ' + sel + ': ' + c + ', want ' + n); }
    const text = st.textContent || '';
    for (const t of p.text || []) if (!text.includes(t)) fails.push('text "' + t + '" not in the stage');
    if (p.overflow !== false) {
      const spill = [];
      for (const m of mods) {
        const r = m.getBoundingClientRect();
        for (const c of m.querySelectorAll('*')) {
          const q = c.getBoundingClientRect();
          if (!q.width || !q.height) continue;
          if ((q.left < r.left - 2 || q.right > r.right + 2 || q.top < r.top - 2 || q.bottom > r.bottom + 2) && !clipped(c, m) && !(p.spillOk || []).some((k) => c.closest(k)) && getComputedStyle(c).visibility !== 'hidden')
            spill.push((model(m) || '?') + ' ' + c.tagName.toLowerCase() + '.' + String(c.className.baseVal ?? c.className).split(' ')[0]);
        }
      }
      if (spill.length) fails.push(spill.length + ' part(s) spill out of their module: ' + [...new Set(spill)].slice(0, 4).join(', '));
    }
    // --golden: what each showing module is, before anything is pressed (a press changes the state); twice, 1 s apart
    let snap;
    const shoot = async () => {
      const lit = (k) => k.classList.contains('active') || k.classList.contains('connected') || k.getAttribute('aria-pressed') === 'true';
      // a running clock (time of day, timecode) reads <time>: the face, not the moment, is what is stored
      const clock = (t) => String(t).replace(/\\d{1,2}:\\d{2}:\\d{2}(?:[.:;]\\d*)?/g, '<time>');
      const take = () => [...st.querySelectorAll(MODS)].filter(shows).map((m) => {
        const keys = [...m.querySelectorAll('button, [role="button"]')];
        return { model: model(m), keys: keys.length, lit: keys.flatMap((k, i) => (lit(k) ? [i] : [])), dm: p.goldenText === false ? [] : [...m.querySelectorAll('[data-dm]')].map((e) => clock(e.dataset.dm)) };
      });
      const a = take();
      await sleep(1000);
      const b = take();
      const sa = JSON.stringify(a), sb = JSON.stringify(b);
      let at = 0;
      while (at < sa.length && sa[at] === sb[at]) at++;
      snap = { modules: a, steady: sa === sb, drift: sa === sb ? '' : '…' + sa.slice(Math.max(0, at - 60), at + 40) + ' then …' + sb.slice(Math.max(0, at - 60), at + 40) };
    };
    const named = !!p.mock && typeof p.golden === 'string'; // the face as the mock draws it, below
    if (golden && p.golden !== false && !named) await shoot();
    if (p.away) {
      tapDown = true;
      await sleep(2500);
      for (const [sel, want] of Object.entries(p.away)) {
        const el = st.querySelector(sel);
        if (!el) fails.push('away: no ' + sel);
        else if (el.dataset.dm !== want) fails.push('away: ' + sel + ' says "' + (el.dataset.dm ?? el.dataset.dmAlarm ?? '') + '", want "' + want + '"');
      }
      tapDown = false;
    }
    if (p.mock) {
      for (const [k, v] of Object.entries(p.store || {})) localStorage.setItem(k, JSON.stringify(v));
      mock = p.mock;
      const wrong = () => Object.entries(p.says || {}).flatMap(([sel, want]) => { const el = st.querySelector(sel), dm = el && (el.dataset.dm ?? el.dataset.dmAlarm ?? ''); return dm === want ? [] : ['mock: ' + sel + (el ? ' says "' + dm + '"' : ' is not there') + ', want "' + want + '"']; });
      for (let t = 0; t < 24 && wrong().length; t++) await sleep(500);
      fails.push(...wrong());
      if (p.never) for (const m of [...st.querySelectorAll(MODS)].filter(shows)) {
        const hit = new RegExp(p.never, 'i').exec(m.textContent || '');
        if (hit) fails.push('mock: ' + model(m) + ' shows "' + hit[0] + '"');
      }
      if (golden && named) await shoot();
      mock = null;
    }
    for (const k of p.press || []) {
      if (k.live) { skipped.push(p.view + ': ' + k.click + ' not pressed (it wants a Tap, and the page has none)'); continue; }
      const key = st.querySelector(k.click);
      if (!key) { fails.push('press: no ' + k.click); continue; }
      tapDown = !!k.tapDown;
      if (tapDown) await sleep(2500); // the module's own polls fail first, as with a stopped Tap
      // alert: count the [role=alert] nodes put into the key's module from the click on
      const mod = key.closest('.wbs-mod, .dv-m498') || st;
      let inserted = 0;
      const mo = k.alert ? new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) inserted += (n.matches('[role="alert"]') ? 1 : 0) + n.querySelectorAll('[role="alert"]').length; }) : null;
      mo?.observe(mod, { childList: true, subtree: true });
      key.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await sleep(1500);
      if (k.alert) {
        const al = [...mod.querySelectorAll('[role="alert"]')];
        if (al.length !== 1 || (al[0].textContent || '').trim() !== k.alert) fails.push('press ' + k.click + ': ' + al.length + ' alert node(s) "' + al.map((a) => (a.textContent || '').trim()).join('" "') + '", want one "' + k.alert + '"');
        await sleep(3000);
        if (inserted !== 1) fails.push('press ' + k.click + ': alert inserted ' + inserted + ' times in 4.5 s, want once');
        mo.disconnect();
      }
      const lit = key.classList.contains('active') || key.getAttribute('aria-pressed') === 'true';
      if (k.unlit && lit) fails.push('press ' + k.click + ': lit with the Tap ' + (tapDown ? 'stopped' : 'up'));
      if (k.lit && !(lit || key.classList.contains('connected'))) fails.push('press ' + k.click + ': not lit after the click (want it to stay lit)');
      if (k.alarm) {
        const a = key.closest('.wbs-mod, .dv-m498')?.querySelector(k.alarm);
        if (!shows(a)) fails.push('press ' + k.click + ': no ' + k.alarm + ' in its module');
        else if (k.text && !String(a.title || a.textContent).includes(k.text)) fails.push('press ' + k.click + ': alarm "' + (a.title || a.textContent) + '", want "' + k.text + '"');
      }
      tapDown = false;
    }
    views.push({ view: named ? p.golden : p.tab ? p.view + '-' + String(p.tab).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '') : p.view, n: mods.length, fails, snap });
  }
  return JSON.stringify({ views, errors, logged: [...new Set(logged)].slice(0, 8), blocked: [...new Set(blocked)].slice(0, 8), skipped });
})()`;
}

/** the Tap answers GET /api/status (three tries: it can be busy for a moment) */
function tapAnswers() {
  for (let i = 0; i < 3; i++) {
    const p = spawnSync('curl', ['-s', '-m', '3', '-o', '/dev/null', '-w', '%{http_code}', 'http://localhost:8467/api/status'], { encoding: 'utf8' });
    if (p.stdout === '200') return true;
    spawnSync('sleep', ['1']);
  }
  return false;
}

/** api: GET only, 200 JSON with the listed keys */
function apiTest(list) {
  const bad = [];
  for (const a of list) {
    if (!/^\/api\/[\w/.-]+$/.test(a.path)) { bad.push(`${a.path}: not a plain /api/ path`); continue; }
    // one retry when there is no answer at all (a busy Tap)
    let p;
    for (let t = 0; t < 2; t++) {
      p = spawnSync('curl', ['-s', '-m', '8', '-X', 'GET', '-w', '\n%{http_code}', `http://localhost:8467${a.path}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
      if (!/\n000$/.test(p.stdout) && p.stdout) break;
    }
    const i = p.stdout.lastIndexOf('\n'), code = p.stdout.slice(i + 1), body = p.stdout.slice(0, i);
    if (code !== '200') { bad.push(`${a.path}: HTTP ${code || 'no answer'}`); continue; }
    let j;
    try { j = JSON.parse(body); } catch { bad.push(`${a.path}: not JSON`); continue; }
    const miss = (a.keys ?? []).filter((k) => !(j && typeof j === 'object' && k in j));
    if (miss.length) bad.push(`${a.path}: no ${miss.join(', ')}`);
  }
  // no answer at all and the Tap gone since the start (restarted by someone): not this module's fault
  if (bad.length && bad.every((b) => /HTTP no answer|HTTP 000/.test(b)) && !tapAnswers()) return skip('the Tap stopped answering on :8467');
  return bad.length ? fail(`${bad.length} of ${list.length} endpoints`, { detail: bad }) : pass(`${list.length} endpoints`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main();
