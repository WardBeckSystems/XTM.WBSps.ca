#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-test.mjs: the test of each XTM (Ward-Beck XTM console) module repository (the XTM's git submodules), run from the XTM.
 *
 * Each repository says what to test in its own test/module-test.json; its TEST.md is the procedure a person follows.
 *
 *   links    every link in the repository's tracked (or new) *.md / *.html resolves: relative paths exist in this letter
 *            case and are tracked by git, #anchors name a heading or id (../tools/qc_links.py --strict; without the workspace's tools, tools/module-links.mjs: paths only);
 *            --external also asks each outside host, politely (HEAD, one at a time per host, one retry on 429)
 *   rust     `cargo test` of the repository's crate(s) in the Audio Tap's checkout (../Ward-Beck-Audio-Tap): the
 *            workspace members by -p, or a crate with its own workspace by --manifest-path
 *   checks   the repository's own data checks (node scripts in the XTM), when it lists any
 *   browser  the XTM built once into a scratch folder, then per repository one headless page (tools/module-page.mjs,
 *            its own Chrome on a random port): the footer key of each listed view clicked, 2.5 s later the view's
 *            stage asserted (modules shown, model numbers, named selectors, nothing spilling out of a module,
 *            no uncaught script error while switching); then each listed `press`: the Tap shut out in the page
 *            (every request to :8467 fails there, nothing is sent), the key clicked, and asserted unlit with its
 *            module's dot alarm saying so; one screenshot per repository into the scratch folder
 *   api      only when the Audio Tap answers on http://localhost:8467: each listed endpoint, GET only, answers
 *            200 JSON (JavaScript Object Notation) with the listed keys
 *   proofs   with --proofs, a repository's headless views are not run again while the files they loaded are unchanged since
 *            they passed (tools/proofs.mjs, docs/SDK.md "Test a module"); every other part runs each time
 *   golden   with --golden (XTM #24): every machine sees the same state (the one CI sees: no Tap); each listed view's showing
 *            modules are snapshot after its stage checks: model number, number of keys, which keys are lit
 *            (.active, aria-pressed, .connected) and the text of each dot-matrix screen (data-dm; a running clock
 *            hh:mm:ss[.ff] reads <time>). The snapshot is
 *            taken twice, 1 s apart (a face that is not steady fails), then compared with the repository's
 *            test/golden/<view>.json. No file: a warning (CI sees a repository's files only from the XTM's submodule
 *            pointer on). --bless writes the files (commit them in the module repository with the change of the face).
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
 *     "links":  { "ignore": ["regular expression of a URL (Uniform Resource Locator) not to check"] },
 *     "look":   "mxl",  "address": "vbptz/mxl" }
 *   look      the look the page must open in (src/core/looks.ts: mxl, leitch …): the page opens at #data/<look> and every
 *             view fails unless the body wears theme-<look>; default: the default look (the MXL (Media eXchange Layer)
 *             VIDEO buckets need mxl)
 *   address   the address the page opens at instead of #data (without the #): a view that only exists in a look
 *             (#vbptz/mxl); views are still opened by their footer keys
 *   view      a footer key (src/app/switcher/view-table.ts STAGES); stage = its element id (default from STAGES)
 *   tab       the view's second, third … tab (2, 3 …: a rack behind the first, LEVEL 3): its key is clicked after the
 *             view's own; the modules named in `models` must then show, not only exist; its golden is <view>-<tab>.json
 *             tab can also be the word on its key ("MIDI (Musical Instrument Digital Interface)"): a place in the row changes when a tab is added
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
 *             mockStays true: for a face that only a Tap's answer draws: the mock answers from before the view's
 *             models and selectors are asserted until the view's last press
 *   press     on-air keys that must wait for the Tap and say when they fail: `click` (first match in the stage) pressed
 *             with the Tap shut out in the page (`tapDown`, 2.5 s for its polls to fail first); `unlit`: not .active,
 *             not aria-pressed; `live`: the key is only enabled by a Tap's answer (a TX-8 transmitter), so it is not
 *             pressed (the page has no Tap), a warning instead; `lit`: still lit after the click (.connected or aria-pressed="true": a lit router
 *             crosspoint pressed again stays, XTM#51; writes answered in the page); `alarm`: shown in the key's module (.wbs-mod), its tooltip holding `text`; `alert`:
 *             exactly one [role="alert"] node in that module reading this text, inserted once (still once 3 s later,
 *             while the polls keep failing and the alarm blinks: announced once per alarm); `writeFails`: each write to
 *             the Tap fails in the page (not sent) while the GETs answer as before (with `mockStays`, the keys stay)
 *
 * Reads:   .gitmodules; each repository's test/module-test.json, *.md, *.html; src/app/switcher/view-table.ts (STAGES);
 *          the Tap's checkout (cargo); http://localhost:8467 (GET); the network only with --external
 * Writes:  the scratch folder only (--scratch, default $TMPDIR/xtm-module-test): build/, shots/<repo>.png, logs;
 *          with --bless also each repository's test/golden/<view>.json
 * Status:  active
 * Rerun:   safe: read-only for the repositories (but --bless); the scratch build is replaced each run (unless --build `DIR`)
 * Needs:   Node 22+, python3, git, cargo (rust), Chrome or Chromium (browser), vite (the XTM's devDependencies, run by this node)
 *
 * Usage:
 *     node tools/module-test.mjs --help
 *     node tools/module-test.mjs Filters.WBSps.ca             # one repository, every part
 *     node tools/module-test.mjs --all                        # every module repository, summary table, exit 1 on a FAIL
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
 *     1. A new module repository: add test/module-test.json (copy a neighbour's), list the view its face shows in and its
 *        models, its crate(s), its GET endpoints; write TEST.md (automated command + manual procedure).
 *     2. Run it on that repository; open the screenshot (scratch/shots/<repo>.png) to see the assertions mean something.
 *     3. A FAIL prints why under the table: a broken link (fix the document), a test that fails (cargo prints it), a view
 *        missing modules or a part spilling out (fix the face), an endpoint without a key (fix the Tap or the list).
 *     4. Exit status: 0 all pass (or skip), 1 any fail, 2 bad arguments.
 *
 * Related: tools/proofs.mjs, tools/module-standalone.mjs, ../tools/qc_links.py, tools/check-places.mjs, tools/check-themes.mjs,
 *          docs/MODULE-CONTRACT.md, each repository's TEST.md and .github/workflows/links.yml
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { brokenLinks } from './module-links.mjs';
import { createProofs } from './proofs.mjs';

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
  --proofs        reuse a view test that is proved for today's files (tools/proofs.mjs); store what runs
  --no-reuse      with --proofs or --write-results: run everything, reuse nothing (a full deploy)
  --write-results as --proofs, and write each repository's test/results/ (proof.json, RESULTS.md)
  --json FILE     also write the verdict here: { repos, failed: [{ repo, part, why, detail }] }
  --dry-run       print what would run, run nothing
  -h, --help      this help`;

async function main() {
  const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      all: { type: 'boolean' }, 'no-links': { type: 'boolean' }, 'no-rust': { type: 'boolean' }, 'no-checks': { type: 'boolean' },
      'no-browser': { type: 'boolean' }, 'no-api': { type: 'boolean' }, external: { type: 'boolean' },
      scratch: { type: 'string' }, build: { type: 'string' }, size: { type: 'string', default: '1900x1050' },
      golden: { type: 'boolean' }, bless: { type: 'boolean' }, jobs: { type: 'string', default: '1' }, json: { type: 'string' },
      'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, only: { type: 'string', multiple: true },
      proofs: { type: 'boolean' }, 'no-reuse': { type: 'boolean' }, 'write-results': { type: 'boolean' },
    },
  });
  // --only A,B: these repositories (a member build's chosen modules, tools/member-build.sh, XTM#184), as if named one by one
  for (const line of options.only ?? []) positionals.push(...line.split(',').map((name) => name.trim()).filter(Boolean));
  if (options.only && !positionals.length) { console.log('--only: no module repo chosen: nothing to test'); return 0; }
  if (options.help) { console.log(HELP); return 0; }
  const jobs = Number(options.jobs);
  if (!Number.isInteger(jobs) || jobs < 1) { console.error('--jobs wants a whole number, 1 or more'); return 2; }
  const XTM = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const SITE = resolve(XTM, '..');
  const TAP = join(SITE, 'SUB MODULE - ONLINE - Ward-Beck-Audio-Tap');
  const paths = (directory) => git(join(XTM, directory), 'config', '-f', '.gitmodules', '--get-regexp', 'path').trim().split('\n').map((line) => join(directory, line.slice(line.indexOf(' ') + 1)));
  // the place repositories live in SUB MODULE - Placements.WBSps.ca/Places (user, 2026-12-14): its submodules count as module repositories too
  const all = [...paths('.'), ...paths('SUB MODULE - Placements.WBSps.ca')];
  const base = (repository) => repository.split('/').pop();
  let repositories;
  if (options.all) repositories = all;
  else {
    // a private module's own clone (git-ignored, not a submodule: IMS-M4000.WBSps.ca) counts when it has its test
    const own = (path) => { const name = path.replace(/\/$/, ''); return existsSync(join(XTM, name, 'test', 'module-test.json')) ? name : undefined; };
    repositories = positionals.map((path) => all.find((repository) => repository === path.replace(/\/$/, '') || base(repository) === path.replace(/\/$/, '')) ?? all.find((repository) => base(repository).toLowerCase() === `${path}.wbsps.ca`.toLowerCase()) ?? all.find((repository) => base(repository).toLowerCase().startsWith(path.toLowerCase())) ?? own(path));
    const bad = positionals.filter((name, index) => !repositories[index]);
    if (!positionals.length || bad.length) { console.error(bad.length ? `not a module repo: ${bad.join(', ')}` : HELP); return 2; }
  }
  const scratch = resolve(options.scratch ?? join(tmpdir(), 'xtm-module-test'));
  const dry = options['dry-run'];
  const golden = options.golden || options.bless;
  const stages = readStages(join(XTM, 'src/app/switcher/view-table.ts'));
  const tapUp = !options['no-api'] && !dry && tapAnswers();
  let build = options.build ? resolve(options.build) : null;
  const useProofs = (options.proofs || options['write-results']) && !dry && !options.bless;
  const proofSettings = JSON.stringify({ golden: !!golden, size: options.size });
  let proofs = useProofs ? createProofs({ root: XTM, build, reuse: !options['no-reuse'], writeResults: !!options['write-results'] }) : null;
  const proved = new Map(options['no-browser'] ? [] : repositories.map((repository) => [repository, proofs?.lookup(repository, 'face', 'face', proofSettings)]).filter(([, record]) => record));
  const wantBrowser = !options['no-browser'] && repositories.some((repository) => !proved.has(repository) && readSpecification(join(XTM, repository)).spec?.views?.length);

  if (wantBrowser && !build) {
    build = join(scratch, 'build');
    // the XTM's own vite, run by this node (no npx, no node on PATH needed: #148)
    const command = [process.execPath, join(XTM, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', build, '--emptyOutDir'];
    if (dry) console.log(`would run (in ${XTM}): ${command.join(' ')}`);
    else {
      mkdirSync(scratch, { recursive: true });
      process.stdout.write(`building the XTM into ${build} … `);
      const repository = spawnSync(command[0], command.slice(1), { cwd: XTM, encoding: 'utf8', maxBuffer: 1 << 26 });
      writeFileSync(join(scratch, 'vite.log'), `${repository.stdout}\n${repository.stderr}`);
      if (repository.status !== 0) { console.log(`failed (see ${join(scratch, 'vite.log')})`); build = null; } else console.log('done');
    }
  }
  // the build is known only now when it was made here; the proofs read <build>.graph.json
  if (useProofs && build) proofs = createProofs({ root: XTM, build, reuse: !options['no-reuse'], writeResults: !!options['write-results'] });

  const testRepository = async (repository) => {
    const directory = join(XTM, repository);
    const { spec: specification, error } = readSpecification(directory);
    const row = { repo: repository, links: null, rust: null, checks: null, browser: null, api: null, golden: null, notes: [] };
    if (error) row.notes.push(error);
    row.links = options['no-links'] ? skip('--no-links') : linkCheck(directory, SITE, specification, options.external, scratch, dry);
    row.rust = options['no-rust'] ? skip('--no-rust') : rustTest(repository, specification, XTM, TAP, dry);
    row.checks = options['no-checks'] ? skip('--no-checks') : dataChecks(specification, XTM, dry);
    const record = proved.get(repository);
    if (record) {
      proofs.reused(repository, 'face', record);
      const since = `reused: proved ${record.date} for the same files`;
      row.browser = pass(since);
      row.golden = !golden ? skip('no --golden') : record.payload?.golden === 'PASS' ? pass(since) : skip(record.payload?.why ?? 'no snapshot');
    } else {
      row.browser = options['no-browser'] ? skip('--no-browser')
        : !specification?.views?.length ? skip('no views listed')
          : !build ? fail('no XTM build')
            : await browserTest(repository, specification.views, stages, build, scratch, options.size, dry, golden, specification);
      row.golden = !golden ? skip('no --golden') : row.browser.snaps?.length ? goldenCheck(directory, row.browser.snaps, options.bless)
        : skip(row.browser.s === 'SKIP' ? row.browser.why : row.browser.snaps ? 'no view snapshot ("golden": false)' : 'no snapshot (see browser)');
    }
    row.api = options['no-api'] ? skip('--no-api') : !specification?.api?.length ? skip('no endpoints listed')
      : dry ? skip(`would GET ${specification.api.map((entry) => entry.path).join(' ')}`) : !tapUp ? skip('Tap not answering on :8467') : apiTest(specification.api);
    if (proofs) storeResults(proofs, repository, directory, row, { record, golden, settings: proofSettings, options });
    console.log([`\n== ${repository}`, ...PARTS.map((part) => `   ${part.padEnd(8)} ${row[part].s}${row[part].why ? `  ${row[part].why}` : ''}`)].join('\n'));
    return row;
  };
  // --jobs repositories at a time (only the headless pages overlap); the results keep the order of `repos`
  const results = new Array(repositories.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, repositories.length) }, async () => {
    while (next < repositories.length) { const index = next++; results[index] = await testRepository(repositories[index]); }
  }));
  // side by side on a loaded machine a page can load too late for its test: a repository that failed runs again, alone
  if (jobs > 1) {
    for (let index = 0; index < repositories.length; index++) {
      if (!PARTS.some((part) => results[index][part].s === 'FAIL')) continue;
      console.log(`\n${repositories[index]} failed: again, alone`);
      results[index] = await testRepository(repositories[index]);
    }
  }

  // the summary table
  const repositoryWidth = Math.max(...results.map((repository) => repository.repo.length), 4);
  const columns = PARTS;
  console.log(`\n${'repo'.padEnd(repositoryWidth)}  ${columns.map((column) => column.padEnd(7)).join(' ')}`);
  for (const repository of results) console.log(`${repository.repo.padEnd(repositoryWidth)}  ${columns.map((column) => repository[column].s.padEnd(7)).join(' ')}`);
  const failed = results.filter((repository) => columns.some((column) => repository[column].s === 'FAIL'));
  if (failed.length) {
    console.log('\nfailures:');
    for (const repository of failed) for (const column of columns) if (repository[column].s === 'FAIL') console.log(`  ${repository.repo} ${column}: ${repository[column].why}${repository[column].detail ? `\n    ${repository[column].detail.join('\n    ')}` : ''}`);
  }
  if (options.json) {
    const list = failed.flatMap((repository) => columns.filter((column) => repository[column].s === 'FAIL').map((column) => ({ repo: repository.repo, part: column, why: repository[column].why, detail: repository[column].detail ?? [] })));
    mkdirSync(dirname(resolve(options.json)), { recursive: true });
    writeFileSync(resolve(options.json), `${JSON.stringify({ repos: results.length, failed: list }, null, 2)}\n`);
  }
  const warned = results.filter((repository) => columns.some((column) => repository[column].warn?.length) || repository.notes.length);
  if (warned.length) {
    console.log('\nwarnings:');
    for (const repository of warned) {
      for (const note of repository.notes) console.log(`  ${repository.repo}: ${note}`);
      for (const column of columns) for (const warning of repository[column].warn ?? []) console.log(`  ${repository.repo} ${column}: ${warning}`);
    }
  }
  console.log(`\n${results.length} repos: ${results.length - failed.length} pass, ${failed.length} fail`);
  const untested = results.filter((repository) => !readSpecification(join(XTM, repository.repo)).spec);
  if (untested.length) console.log(`no tests (not passed, not tested): ${untested.map((repository) => repository.repo).join(', ')}`);
  if (proofs) console.log(proofs.summary());
  return failed.length ? 1 : 0;
}

const PARTS = ['links', 'rust', 'checks', 'browser', 'api', 'golden'];

/**
 * Stores what a repository's run gave. `face` (the headless views and their snapshots) is the one unit that is reused;
 * the others are recorded as they went, a skipped part as skipped, never as a pass.
 */
function storeResults(proofs, repository, directory, row, { record, golden, settings, options }) {
  if (!existsSync(directory)) return;
  const own = git(directory, 'ls-files', '-z', '-co', '--exclude-standard').split('\0').filter((file) => file && !file.startsWith('test/results/'))
    .map((file) => `${repository}/${file}`).sort();
  if (!existsSync(join(directory, 'test', 'module-test.json'))) {
    proofs.record(repository, 'tests', 'source', { status: 'skipped', why: 'no test/module-test.json: this module is not tested', dependencies: own, counted: false });
    return;
  }
  const status = (part) => ({ PASS: 'pass', FAIL: 'fail', SKIP: 'skipped' })[part.s];
  for (const part of ['links', 'rust', 'checks', 'api']) {
    // a part switched off on this command line keeps what is known of the same files, a failure as much as a pass
    if (options[`no-${part}`] && proofs.known(repository, part, 'source')) continue;
    proofs.record(repository, part, 'source', { status: status(row[part]), why: row[part].why, dependencies: own, counted: false });
  }
  if (record || options['no-browser']) return;
  const verdict = row.browser.s === 'FAIL' || row.golden.s === 'FAIL' ? 'fail' : status(row.browser);
  const pageDependencies = row.browser.requests ? proofs.dependenciesOfRequests(row.browser.requests) : null;
  const goldens = own.filter((file) => file.startsWith(`${repository}/test/golden/`));
  const dependencies = pageDependencies && [...new Set([...pageDependencies, `${repository}/test/module-test.json`, ...goldens, `list:${repository}/test/golden/*.json`])].sort();
  proofs.record(repository, 'face', 'face', { status: verdict, why: row.browser.why, settings, dependencies, payload: { golden: golden ? row.golden.s : 'SKIP', why: row.golden.why } });
  proofs.record(repository, 'golden', 'source', { status: status(row.golden), why: row.golden.why, dependencies: own, counted: false });
}
const pass = (why = '', extra = {}) => ({ s: 'PASS', why, ...extra });
const fail = (why, extra = {}) => ({ s: 'FAIL', why, ...extra });
const skip = (why) => ({ s: 'SKIP', why });
/** spawnSync's { status, stdout, stderr }, without holding up the other pages (--jobs) */
const run = ([bin, ...argumentList], timeout) => new Promise((done) => {
  // (setpriv of Linux: the child ends when this process ends, also when this process is killed)
  const tied = existsSync('/usr/bin/setpriv') ? ['/usr/bin/setpriv', '--pdeathsig', 'TERM', bin] : [bin];
  const child = spawn(tied[0], [...tied.slice(1), ...argumentList], { timeout, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '', stderr = '';
  child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
  child.on('error', (failure) => done({ status: null, stdout, stderr: String(failure.message) }));
  child.on('close', (status) => done({ status, stdout, stderr }));
});
function git(workingDirectory, ...argumentList) { return execFileSync('git', ['-C', workingDirectory, ...argumentList], { encoding: 'utf8', maxBuffer: 1 << 26 }); }

function readSpecification(directory) {
  const file = join(directory, 'test', 'module-test.json');
  if (!existsSync(file)) return { spec: null, error: 'no test/module-test.json' };
  try { return { spec: JSON.parse(readFileSync(file, 'utf8')) }; } catch (failure) { return { spec: null, error: `test/module-test.json: ${failure.message}` }; }
}

/** view key → its stage's element id, from the STAGES table */
function readStages(file) {
  const source = readFileSync(file, 'utf8');
  const body = source.slice(source.indexOf('const STAGES'), source.indexOf('};', source.indexOf('const STAGES')));
  return Object.fromEntries([...body.matchAll(/^\s*(\w+):\s*\{\s*ids:\s*\['(\w+)'/gm)].map((pair) => [pair[1], pair[2]]));
}

/** links: ../tools/qc_links.py on the repository's tracked (and new, not ignored) pages; new files are a warning, not a fail */
function linkCheck(directory, SITE, specification, external, scratch, dry) {
  const pages = git(directory, 'ls-files', '-z', '-co', '--exclude-standard', '--', '*.md', '*.html', '*.htm')
    .split('\0').filter((file) => file && !file.includes('node_modules/')).map((file) => join(directory, file)).filter(existsSync);
  if (!pages.length) return skip('no pages');
  if (!existsSync(join(SITE, 'tools/qc_links.py'))) {
    if (dry) return skip(`would check ${pages.length} pages with tools/module-links.mjs`);
    const broken = brokenLinks(directory, pages).filter((line) => !(specification?.links?.ignore ?? []).some((pattern) => new RegExp(pattern).test(line.split(' → ')[1])));
    return broken.length ? fail(`${broken.length} broken link(s)`, { detail: broken }) : pass(`${pages.length} pages (built-in check: relative paths; no anchors, no outside hosts)`);
  }
  const json = join(scratch, `links-${directory.split('/').pop()}.json`);
  const command = ['python3', join(SITE, 'tools/qc_links.py'), '--root', directory, '--strict', '-q', '--json', json, ...(external ? ['--external'] : []), ...pages];
  if (dry) return skip(`would run: python3 ../tools/qc_links.py --root ${directory} --strict${external ? ' --external' : ''} (${pages.length} pages)`);
  mkdirSync(scratch, { recursive: true });
  const repository = spawnSync(command[0], command.slice(1), { encoding: 'utf8', cwd: directory });
  if (!existsSync(json) || repository.status === 2) return fail(`qc_links.py: ${repository.stderr.trim().split('\n').pop()}`);
  const report = JSON.parse(readFileSync(json, 'utf8'));
  const ignore = (specification?.links?.ignore ?? []).map((pattern) => new RegExp(pattern));
  const bad = [], warn = report.warn.map((warning) => `${warning.page} → ${warning.url} (${warning.why})`), fresh = new Set();
  for (const file of report.fail) {
    if (ignore.some((pattern) => pattern.test(file.url))) continue;
    // a page or folder on GitHub: a folder link opens its tree; a file not yet committed is the author's to add
    if (/folder with no index/.test(file.why)) { warn.push(`${file.page} → ${file.url} (a folder: fine on GitHub, no page on Pages)`); continue; }
    if (/not published/.test(file.why) && file.page !== '(external)') {
      const target = resolve(dirname(join(directory, file.page)), decodeURIComponent(file.url.split('#')[0]));
      if (spawnSync('git', ['-C', directory, 'check-ignore', '-q', target]).status !== 0) { fresh.add(file.url.split('#')[0]); continue; }
    }
    bad.push(`${file.page} → ${file.url} (${file.why})`);
  }
  if (fresh.size) warn.push(`links to files not committed yet: ${[...fresh].join(', ')}`);
  const what = `${report.pages} pages, ${report.links} links${external ? '' : ', external skipped'}`;
  return bad.length ? fail(`${bad.length} broken (${what})`, { detail: bad, warn }) : pass(what, { warn });
}

/**
 * The cargo arguments that reach each crate: the members of the Tap's workspace together by -p, any other crate by the
 * manifest of the repository's rust/ (a crate with no [workspace] of its own from the XTM's checkout of the repository, as cargo
 * refuses it below the Tap's workspace). Why: -p fails for a crate that is no member (wbs-m423, wbs-m425 …).
 */
function crateArguments(repository, crates, XTM, TAP) {
  const match = spawnSync('cargo', ['metadata', '--no-deps', '--offline', '--format-version', '1'], { cwd: TAP, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (match.status !== 0) return [crates.flatMap((column) => ['-p', column])]; // Cargo says then what is wrong.
  const members = new Set(JSON.parse(match.stdout).packages.map((path) => path.name));
  const inside = crates.filter((column) => members.has(column));
  const runs = inside.length ? [inside.flatMap((column) => ['-p', column])] : [];
  if (inside.length < crates.length) {
    const tap = join(TAP, 'modules', repository.split('/').pop(), 'rust', 'Cargo.toml');
    const own = existsSync(tap) && /^\[workspace\]/m.test(readFileSync(tap, 'utf8'));
    runs.push(['--manifest-path', own ? tap : join(XTM, repository, 'rust', 'Cargo.toml'), '--target-dir', join(TAP, 'target')]);
  }
  return runs;
}

/** rust: cargo test of the repository's crate(s) in the Tap's checkout */
function rustTest(repository, specification, XTM, TAP, dry) {
  const rustPart = specification?.rust;
  if (!rustPart) return skip(existsSync(join(TAP, 'modules', repository.split('/').pop())) ? 'rust not listed in module-test.json' : 'no rust/');
  const ownManifest = join(XTM, repository, 'rust', 'Cargo.toml');
  // (a crate with no `workspace = true` key is one that Cargo builds by itself)
  const alone = !existsSync(TAP) && existsSync(ownManifest) && !/workspace\s*=\s*true/.test(readFileSync(ownManifest, 'utf8'));
  if (!dry && !existsSync(TAP) && !alone) return skip('not run: the crate is built in the Audio Tap workspace, which is not here');
  const runs = alone ? [['--manifest-path', ownManifest]] : rustPart.manifest ? [['--manifest-path', join(TAP, rustPart.manifest)]] : crateArguments(repository, rustPart.crates, XTM, TAP);
  if (dry) return skip(`would run (in ${TAP}): ${runs.map((run) => `cargo test -q ${run.join(' ')}`).join(' ; ')}`);
  if (spawnSync('cargo', ['--version']).status !== 0) return skip('not run: no cargo on this computer');
  const startTime = Date.now();
  const ps = runs.map((run) => spawnSync('cargo', ['test', '-q', ...run], { cwd: alone ? XTM : TAP, encoding: 'utf8', timeout: 30 * 60_000, maxBuffer: 1 << 26 }));
  const path = { status: ps.every((run) => run.status === 0) ? 0 : 1 };
  const argumentList = ['', '', ...runs.flat()];
  const out = ps.map((item) => `${item.stdout}\n${item.stderr}`).join('\n');
  const note = [...out.matchAll(/test result: \w+\. (\d+) passed; (\d+) failed/g)].reduce((total, match) => [total[0] + +match[1], total[1] + +match[2]], [0, 0]);
  const what = `cargo ${argumentList.slice(2).filter((entry) => !entry.startsWith('-')).map((entry) => entry.split('/').slice(-3).join('/')).join(' ') || ''}: ${note[0]} passed, ${note[1]} failed (${Math.round((Date.now() - startTime) / 1000)} s)`;
  if (path.status === 0) return pass(what);
  return fail(what, { detail: out.split('\n').filter((line) => /^error|FAILED|panicked|^test .* FAILED|failures:/.test(line)).slice(0, 20) });
}

/** the repository's own data checks: node scripts, run in the XTM */
function dataChecks(specification, XTM, dry) {
  const list = specification?.checks ?? [];
  if (!list.length) return skip('none listed');
  if (dry) return skip(`would run: ${list.join(' ; ')}`);
  const bad = [];
  for (const column of list) {
    // The script's path may hold spaces (the SUB MODULE - folders): it ends at its .mjs, .js or .ts, the arguments follow.
    const [, bin, options = '', script = '', rest = ''] = /^(\S+)((?:\s+-\S+)*)(?:\s+(.*?\.(?:m?js|ts)))?(.*)$/.exec(column) ?? [];
    const argumentList = [...options.split(/\s+/), script, ...rest.split(/\s+/)].filter(Boolean);
    if (bin !== 'node') { bad.push(`${column}: only node scripts`); continue; }
    const path = spawnSync(process.execPath, argumentList, { cwd: XTM, encoding: 'utf8', timeout: 5 * 60_000 });
    if (path.status !== 0) bad.push(`${column}: exit ${path.status}: ${`${path.stdout}${path.stderr}`.trim().split('\n').slice(-3).join(' | ')}`);
  }
  return bad.length ? fail(`${bad.length} of ${list.length} failed`, { detail: bad }) : pass(`${list.length} ran`);
}

/** browser: one headless page; each view's footer key clicked and its stage asserted, in the page */
async function browserTest(repository, views, stages, build, scratch, size, dry, golden, specification = {}) {
  const unknown = views.filter((view) => !view.stage && !stages[view.view]).map((view) => view.view);
  if (unknown.length) return fail(`views not in STAGES: ${unknown.join(', ')}`);
  const plan = views.map((view) => ({ ...view, stage: view.stage ?? stages[view.view] }));
  const shot = join(scratch, 'shots', `${repository}.png`);
  // the Tap blocked from the first request, always: the page must never write to it, and the state is the same on every machine
  const block = [8467, 9000, 9012, 9013, 9014, 9015, 9016, 9017].flatMap((port) => ['--block', `*:${port}*`]);
  // the address the page opens at: the repository's own (`address`, for example vbptz/mxl), else DATA in the repository's
  // `look`, else DATA in the default look. Why: the MXL (Media eXchange Layer) VIDEO buckets show only in the MXL look; in
  // any other they step back to ROUTER
  const address = `#${String(specification.address ?? (specification.look ? `data/${specification.look}` : 'data')).replace(/^#/, '')}`;
  const command = [process.execPath, fileURLToPath(new URL('./module-page.mjs', import.meta.url)), address, '--serve', build, '--size', size, '--wait', '7000', ...block, '--eval', pageScript(plan, golden, specification.look), '--out', shot];
  if (dry) return skip(`would open ${address}, then ${plan.map((view) => view.view).join(', ')} (shot ${shot})`);
  mkdirSync(dirname(shot), { recursive: true });
  const timeout = 5 * 60_000 + plan.length * 10_000;
  let path = await run(command, timeout);
  // a cold or busy machine can take longer than screenshot.mjs waits for Chrome: nothing was tested yet, so once more
  // (the same for a page that loaded itself again while the script ran)
  if (/Chrome did not start|Inspected target navigated/.test(path.stderr)) path = await run(command, timeout);
  const line = (path.stdout ?? '').split('\n').find((line) => line.startsWith('eval: '));
  if (!line) return fail(`headless page gave no verdict (exit ${path.status}): ${(path.stderr ?? '').trim().split('\n').pop()}`);
  let view;
  try { view = JSON.parse(line.slice(6)); } catch { return fail(`verdict not JSON: ${line.slice(0, 200)}`); }
  if (typeof view === 'string') { try { view = JSON.parse(view); } catch { return fail(`page: ${view}`); } }
  if (!view?.views) return fail(`page: ${JSON.stringify(view).slice(0, 300)}`);
  const bad = view.views.flatMap((item) => item.fails.map((file) => `${item.view}: ${file}`));
  bad.push(...view.errors.map((scriptError) => `script error: ${scriptError}`));
  const warn = [...view.logged.map((logged) => `console.error: ${logged}`), ...(view.blocked ?? []).map((write) => `the page tried a write, not sent: ${write}`), ...(view.skipped ?? [])];
  const what = view.views.map((item) => `${item.view} ${item.n} modules`).join(', ');
  const snaps = golden ? view.views.filter((item) => item.snap) : undefined;
  const asked = (path.stdout ?? '').split('\n').find((text) => text.startsWith('requests: '));
  const requests = asked ? JSON.parse(asked.slice(10)) : null;
  return bad.length ? fail(`${bad.length} problem(s); ${what}; shot ${shot}`, { detail: bad, warn, snaps, requests }) : pass(`${what}; shot ${shot}`, { warn, snaps, requests });
}

/**
 * golden: each view's snapshot against the repository's test/golden/<view>.json, or written there with --bless.
 *
 * Why: a change to a face shows as a named difference (XTM #24), the way Plugin-Core's and the Tap's golden files
 * show a change to the sound. A snapshot that was not the same twice fails: it cannot have a golden file.
 */
function goldenCheck(directory, snaps, bless) {
  const bad = [], warn = [], wrote = [];
  for (const item of snaps) {
    if (!item.snap.steady) { bad.push(`${item.view}: not the same twice, 1 s apart (${item.snap.drift})`); continue; }
    const file = join(directory, 'test', 'golden', `${item.view}.json`);
    const got = { view: item.view, modules: item.snap.modules };
    if (bless) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify(got, null, 2)}\n`);
      wrote.push(item.view);
      continue;
    }
    if (!existsSync(file)) { warn.push(`${item.view}: no test/golden/${item.view}.json (write it with --bless)`); continue; }
    let want;
    try { want = JSON.parse(readFileSync(file, 'utf8')); } catch (failure) { bad.push(`test/golden/${item.view}.json: ${failure.message}`); continue; }
    const diffs = [];
    jsonDifference(item.view, got, want, diffs);
    if (diffs.length) bad.push(`${diffs.length} difference(s): ${diffs.slice(0, 6).join('; ')}${diffs.length > 6 ? ' …' : ''}`);
  }
  if (bless) return bad.length ? fail(`${bad.length} view(s) not written`, { detail: bad, warn }) : pass(`wrote test/golden/ ${wrote.join(', ')}`, { warn });
  const clean = snaps.length - warn.length;
  return bad.length ? fail(`${bad.length} view(s) differ`, { detail: bad, warn }) : clean ? pass(`${clean} view(s) as stored`, { warn }) : skip(warn[0]);
}

/** Adds to `out` every difference between `got` and `want`, as "path: got versus want". Why: a failure names what moved. */
function jsonDifference(path, got, want, out) {
  if (Array.isArray(want) && Array.isArray(got)) {
    if (got.length !== want.length) out.push(`${path}: ${got.length} items vs ${want.length}`);
    for (let index = 0; index < Math.min(got.length, want.length); index++) jsonDifference(`${path}[${index}]`, got[index], want[index], out);
  } else if (want && typeof want === 'object' && got && typeof got === 'object' && !Array.isArray(want) && !Array.isArray(got)) {
    for (const part of Object.keys(want)) if (part in got) jsonDifference(`${path}.${part}`, got[part], want[part], out); else out.push(`${path}.${part}: missing`);
    for (const part of Object.keys(got)) if (!(part in want)) out.push(`${path}.${part}: not in the golden file`);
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
  // a PLACEMENT map is offered only when no show is declared, or for the declared show's place (HOCKEY at the start;
  // src/core/shows.ts): a test that opens a map declares none, and says so to the menu
  if (plan.some((entry) => /^(stage|arena|stadium|studio|gathering|audience|concerthall|openfield|bobsleigh|tennis|pingpong|boxing|swimming|sports|places)$/.test(entry.view))) {
    localStorage.setItem('xtm.sports.v1', '{"games":{}}');
    dispatchEvent(new Event('xtm-shows'));
  }
  // never a write from this page (house rule): every POST / PUT / DELETE answered here with {} and not sent; the
  // statebase's pipe stopped, so a pick in another window (or this one) never moves the shared state or this page
  const ok = () => Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const f0 = window.fetch.bind(window);
  // a press test shuts the Tap out: every request to it fails in the page, as a stopped Tap's would
  let tapDown = false, writeFails = false, mock = null;
  const isTap = (u) => /^https?:\\/\\/(localhost|127\\.0\\.0\\.1):8467\\//.test(u);
  window.fetch = (input, init) => {
    const url = String(typeof input === 'string' || input instanceof URL ? input : input.url);
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (tapDown && isTap(url)) return Promise.reject(new TypeError('Failed to fetch (the Tap shut out by the test)'));
    if (mock && isTap(url) && method === 'GET' && mock[new URL(url).pathname]) return Promise.resolve(new Response(JSON.stringify(mock[new URL(url).pathname]), { headers: { 'Content-Type': 'application/json' } }));
    if (writeFails && isTap(url) && method !== 'GET' && method !== 'HEAD') return Promise.reject(new TypeError('Failed to fetch (the write failed by the test)'));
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
    // a page still loading on a busy machine: the key up to 60 s (15 s was not enough at a load over 100: "no footer
    // key" stopped a deploy), its stage up to 8 s, then 2.5 s to settle
    // a hidden view ("hidden": true, #m4000) has no key on purpose: it must have none, and its address opens it
    const sel = '.fv-group [data-view="' + p.view + '"]:not([data-page])';
    for (let t = 0; t < (p.hidden ? 4 : 120) && !document.querySelector(sel); t++) await sleep(500);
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
    // what each \`says\` selector does not show yet on its dot matrix
    const wrong = () => Object.entries(p.says || {}).flatMap(([sel, want]) => { const el = st.querySelector(sel), dm = el && (el.dataset.dm ?? el.dataset.dmAlarm ?? ''); return dm === want ? [] : ['mock: ' + sel + (el ? ' says "' + dm + '"' : ' is not there') + ', want "' + want + '"']; });
    if (p.mockStays) {
      mock = p.mock;
      for (let t = 0; t < 24 && wrong().length; t++) await sleep(500);
    }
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
      for (let t = 0; t < 24 && wrong().length; t++) await sleep(500);
      fails.push(...wrong());
      if (p.never) for (const m of [...st.querySelectorAll(MODS)].filter(shows)) {
        const hit = new RegExp(p.never, 'i').exec(m.textContent || '');
        if (hit) fails.push('mock: ' + model(m) + ' shows "' + hit[0] + '"');
      }
      if (golden && named) await shoot();
      if (!p.mockStays) mock = null;
    }
    for (const k of p.press || []) {
      if (k.live) { skipped.push(p.view + ': ' + k.click + ' not pressed (it wants a Tap, and the page has none)'); continue; }
      const key = st.querySelector(k.click);
      if (!key) { fails.push('press: no ' + k.click); continue; }
      tapDown = !!k.tapDown;
      writeFails = !!k.writeFails;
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
      writeFails = false;
    }
    mock = null;
    views.push({ view: named ? p.golden : p.tab ? p.view + '-' + String(p.tab).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '') : p.view, n: mods.length, fails, snap });
  }
  return JSON.stringify({ views, errors, logged: [...new Set(logged)].slice(0, 8), blocked: [...new Set(blocked)].slice(0, 8), skipped });
})()`;
}

/** the Tap answers GET /api/status (three tries: it can be busy for a moment) */
function tapAnswers() {
  for (let index = 0; index < 3; index++) {
    const path = spawnSync('curl', ['-s', '-m', '3', '-o', '/dev/null', '-w', '%{http_code}', 'http://localhost:8467/api/status'], { encoding: 'utf8' });
    if (path.stdout === '200') return true;
    spawnSync('sleep', ['1']);
  }
  return false;
}

/** api: GET only, 200 JSON with the listed keys */
function apiTest(list) {
  const bad = [];
  for (const entry of list) {
    if (!/^\/api\/[\w/.-]+$/.test(entry.path)) { bad.push(`${entry.path}: not a plain /api/ path`); continue; }
    // one retry when there is no answer at all (a busy Tap)
    let path;
    for (let attempt = 0; attempt < 2; attempt++) {
      path = spawnSync('curl', ['-s', '-m', '8', '-X', 'GET', '-w', '\n%{http_code}', `http://localhost:8467${entry.path}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
      if (!/\n000$/.test(path.stdout) && path.stdout) break;
    }
    const index = path.stdout.lastIndexOf('\n'), code = path.stdout.slice(index + 1), body = path.stdout.slice(0, index);
    if (code !== '200') { bad.push(`${entry.path}: HTTP ${code || 'no answer'}`); continue; }
    let reply;
    try { reply = JSON.parse(body); } catch { bad.push(`${entry.path}: not JSON`); continue; }
    const miss = (entry.keys ?? []).filter((part) => !(reply && typeof reply === 'object' && part in reply));
    if (miss.length) bad.push(`${entry.path}: no ${miss.join(', ')}`);
  }
  // no answer at all and the Tap gone since the start (restarted by someone): not this module's fault
  if (bad.length && bad.every((failure) => /HTTP no answer|HTTP 000/.test(failure)) && !tapAnswers()) return skip('the Tap stopped answering on :8467');
  return bad.length ? fail(`${bad.length} of ${list.length} endpoints`, { detail: bad }) : pass(`${list.length} endpoints`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main();
