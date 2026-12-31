#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The performance budget of the XTM (Ward-Beck XTM console) (#44, agreed suggestion S13): measure one scenario in headless Chrome and fail over budget.
 *
 * Why: before this tool, the user found each slow load, reflow or layout shift by hand in DevTools. This tool gives
 * the same numbers each time, so a regression (a new view, a new picker, a scan) shows before a deploy.
 *
 * What it does:
 *  - Builds the XTM into a scratch folder with source maps (`XTM_SOURCEMAP=1 vite build`), or uses `--dir`.
 *  - Serves the build on a random port. Starts its own Chrome on a random DevTools port with a fresh profile.
 *  - Blocks every request to the Audio Tap (`:8467` and all loopback addresses) by default. There is no option that lets a write through.
 *    `--live-read` lets the GETs and the streams (EventSource) through and fails every other request (POST, PUT, …),
 *    so the page reads the live Tap and changes nothing in it; it prints each request it failed (#103).
 *  - Records a CPU (Central Processing Unit) profile, the long tasks, the layout shifts (the cumulative layout shift), the element count, the render-blocking CSS (Cascading Style Sheets),
 *    the style and layout time, and the bytes from the Tap (`/api/stream/flow` and all).
 *  - Prints the top self-time functions, mapped through the source map to `src/` file and line.
 *  - Exits 1 when a number is over budget, 0 when all are in budget, 2 on a usage or start error.
 *
 * Scenarios (only 'clicks' clicks keys, and only the keys that change the view; none touches ENGAGE, POWER or START):
 *  - launch     load the address and wait.
 *  - tab        after launch, change the address to another view (`--to`) and time the switch.
 *  - switches   after launch, open each view of `--to` (a comma list) once, then go round them `--rounds` times and
 *               time each switch again: the median and the maximum (#86: a view that was shown before switches in under 50 milliseconds).
 *  - fader      after launch, open #faders, move one fader level to its own value (no change) and time the release.
 *  - placement  after launch, open #places and pick another place with the `xtm-pick` event; time the rebuild.
 *  - clicks     after launch, click the footer's drop-up keys and the side panels' group keys (real mouse clicks through
 *               DevTools, `--clicks` of them), and read the browser's Event Timing entries: the interaction to next paint (the slowest click
 *               to its next paint) and its split: input delay, handler, presentation (#75). These keys only change
 *               the view; the scenario never clicks a key whose name says ENGAGE, POWER, START or ON.
 *  With the Tap blocked (the default) `fader` and `placement` time only the page.
 *  `--live-read` (#103) measures the real launch with the live Tap's answers and changes nothing in it: the GETs, HEADs
 *  and EventSource streams go through; every other request of the page, to any address, fails and is listed by method and
 *  path (the page POSTs its state in its first seconds: /api/sports, /api/places, /api/ltc with "power": true). A
 *  WebSocket is blocked too (DevTools Fetch does not see its messages, and /api/ingest sends audio into the Tap).
 *  The Tap logs every POST with its origin (`journalctl --user -u ward-beck-audio-tap | grep 'POST .* 127.0.0.1:<port>'`):
 *  after a --live-read run it shows none from the page's address. Here `fader` and `placement` time only the page.
 *  `--tap-port N` sends the page's Tap requests (:8467) to a second Tap on port N instead (#43): a dry-run Tap beside
 *  the live one, so `fader` and `placement` time the page with real answers and the live Tap is not touched.
 *  Start that Tap with its own state (all in a scratch folder):
 *     `WBS_PORT=18467 WBS_DRY_RUN=1 WBS_SHM_BASE=$T/mxl WBS_CONFIG=$T/tap.json WBS_LOG_FILE=$T/tap.log WBS_SDP_DIR= \`
 *     `WBS_PANEL_PORTS=0 WBS_NMOS_PORT=19012 WBS_NO_BROWSER=1 target/release/ward-beck-audio-tab --no-browser --site off`
 *
 * Budgets (exit 1 over; change them with `--budget-file FILE`, a JSON (JavaScript Object Notation) object with some of these keys):
 *   firstFrameMs 1500 (launch: the 'xtm-first-frame' mark of the first frame-loop tick, from the start of the page;
 *   #101: the needles move before the device scan answers), domElements 15000 (launch), longTasksMs 400 (launch, total), `cls` 0.05, criticalCssKB 150 (render-blocking CSS,
 *   not compressed), pickerOptions 3 (the most <option>s in one closed receiver picker, #38: the flow list is copied
 *   in only when a picker opens; meaningful with --live-read, where the Tap lists its flows), tabMs 100, switchMs 50 (median, to the next frame), switchTaskMs 50 (median of the switch's own task, from the
 *   trace), switchForcedMaxMs 5 (the longest forced style recalc or layout inside a switch's task), switchStyleMaxMs 50
 *   (#76: the longest style recalc of any kind in the traced switches, forced or in the frame), idleStyleMsPerMin 2000
 *   (#76: the style recalc time of the page when nothing is clicked, for each minute, measured over `--idle` seconds
 *   after the switches; with the Tap blocked no poll answers, so use --tap-port for the real idle), faderReleaseMs 16, placementMs 100, flowKBps 20 (idle, only with --live-read or --tap-port),
 *   inpMs 200 (the slowest click to its next paint, 'clicks'), tabCls 0.05 (the layout shifts in the 2.5 seconds after the
 *   'tab' switch: a change of address is not input, so its shifts count, #73), mainJsKB 1200 (#100: the raw size of the
 *   launch JS: the main-*.js that index.html loads and the chunks it preloads with it; every scenario), tabBuiltMs 300 (#100: 'tab', from the change of
 *   address to the end of the last view build that it started, its code loaded with import(): the 'xtm-mounted' mark
 *   of src/app/lazy-mount.ts),
 *   idleFrameMs 8 (#105, agreed suggestion S11: a frame with no change, measured with the Tap blocked, 5 seconds after
 *   launch, every scenario; the median of 15 frames, each from its start (the requestAnimationFrame time) to the end
 *   of its drawing (a task queued from the frame). Why from the frame's start and not from a task: the time to the
 *   next frame holds up to 16.7 milliseconds of waiting for the screen, so an empty page would pass and fail by chance. It is
 *   what every click and every needle waits behind. Not measured with --live-read or --tap-port).
 *
 * Drawing (GPU (Graphics Processing Unit) audit 1.2, XTM #109; 1.4, Tap #33):
 *  - Chrome draws in software by default (`--disable-gpu`: software raster, SwiftShader WebGL), as CI does, and every
 *    budget and baseline so far is software. `--gpu` draws the way the user's Chrome does: ANGLE on the desktop GL (Graphics Library)
 *    (`--use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu-rasterization`); on Linux with the NVIDIA
 *    driver Chrome gets `__EGL_VENDOR_LIBRARY_FILENAMES=.../10_nvidia.json` (without it gl-egl picks the AMD iGPU).
 *    The report header prints the WebGL renderer (UNMASKED_RENDERER_WEBGL), read on about:blank before the page loads.
 *  - `--core on|off`: the page's own DSP (Digital Signal Processing) core, wbs-web-dsp.wasm (inserts) and meter-dsp.wasm (meters). on: both
 *    load and autoplay is allowed (muted), so the audio engine may start without a click; off: both .wasm requests
 *    fail. Without --core the page loads as before (WASM (WebAssembly) allowed, no autoplay).
 *  - `--draw S`: after the scenario, S seconds of drawing with nothing clicked: frames a second (requestAnimationFrame),
 *    the main thread's task time a frame, the long tasks, and (Linux, /proc) the CPU % of Chrome's renderer and GPU
 *    process and their CPU milliseconds a frame.
 *  - `--matrix`: runs this tool once per cell, GPU / software × Tap read only (--live-read) / blocked × core on / off,
 *    `--repeat` times (default 3), with `--draw` (default 8 seconds), and writes one Markdown table: each cell the median of
 *    the runs with minimum to maximum. `--before DIR` adds a second build: each cell then runs before and after back to back
 *    (interleaved), so a load change on the machine hits both. `--out FILE` writes the table (it is printed too).
 *    The cells run in rotation (cell by cell, then the next round), each in its own Chrome. Run it with nice -n 19.
 *
 * Baseline (#99, agreed suggestion S9; the CI ratchet): `--baseline FILE` compares this launch with the numbers
 * committed in FILE (docs/perf-baseline.json): the element count (`domElements`), the total of the long tasks
 * (`longTasksMs`), the layout shift (`cls`) and the size of the launch JS (`mainJsKB`) (#157). It prints both numbers
 * (now and baseline) and exits 1 when one is more than the baseline's `tolerance` (0.10 = 10 %) over; `cls` may be
 * `clsTolerance` (0.02) over, not a share: 10 % of almost nothing is nothing, and one number in 0.01 is noise. A
 * number that the baseline does not hold fails too, so none is left out unseen. With --baseline, only this comparison sets the exit code; the budgets above are
 * printed for information. Why: the budgets were always red, so a 3x regression (24k → 74k elements) looked like every
 * other run; a baseline is red only when this change made the launch worse.
 * `--write-baseline FILE --why "TEXT"` writes FILE from this run. A baseline is raised only with a line that says why
 * (Kathy's amendment): without --why the tool writes nothing. Commit FILE with the change that needs it.
 *
 * Reads:   the XTM source (for the build) or --dir; the source maps beside the bundle; --baseline FILE
 * Writes:  a scratch build in the temporary folder of the operating system (removed afterwards unless `--keep`); `--json FILE`; `--write-baseline FILE`
 * Needs:   Node 22+, google-chrome or chromium (or CHROME=/path), python3 (serves the build)
 *
 * Usage:
 *     `node tools/perf-launch.mjs --help`
 *     `node tools/perf-launch.mjs`                                   # launch, #fadersroute+b=openfield, own build
 *     `node tools/perf-launch.mjs --dir dist --scenario tab --to '#coms'`
 *     `node tools/perf-launch.mjs --dir dist --scenario switches --to '#routing,#discovery,#filters' --rounds 4`
 *     `node tools/perf-launch.mjs --dir dist --scenario clicks --size 1920x1080 --clicks 16`
 *     `node tools/perf-launch.mjs --dir dist --live-read`                 # the real launch, live Tap answers, no POST
 *     `node tools/perf-launch.mjs --dir /tmp/build --budget-file /tmp/loose.json --json /tmp/perf.json`
 *     `node tools/perf-launch.mjs --dir /tmp/build --baseline docs/perf-baseline.json`         # the CI ratchet
 *     `node tools/perf-launch.mjs --dir /tmp/build --write-baseline docs/perf-baseline.json --why "COMS built at launch (#nn)"`
 *     `node tools/perf-launch.mjs --gpu --scenario launch`                # drawn on the GPU; prints the GL renderer
 *     `nice -n 19 node tools/perf-launch.mjs --matrix --dir /tmp/after --before /tmp/base --hash '#data' --out /tmp/matrix.md`
 *
 * Related: tools/screenshot.mjs in WBSps.ca (the same Chrome start), docs/PERFORMANCE.md (the plan and the rules), deploy.py
 */
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { tied } from './check-looks.mjs';
import { NO_TAP } from './no-tap.mjs';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(dirname(decodeURIComponent(new URL(import.meta.url).pathname)), '..');

/** The agreed budgets (#44, docs/PERFORMANCE.md). Why: one place for the numbers that a --budget-file can change. */
const BUDGET = { firstFrameMs: 1500, domElements: 15000, pickerOptions: 3, longTasksMs: 400, cls: 0.05, criticalCssKB: 150, tabMs: 100, tabBuiltMs: 300, mainJsKB: 1200, switchMs: 50, switchTaskMs: 50, switchForcedMaxMs: 5, switchStyleMaxMs: 50, idleStyleMsPerMin: 2000, faderReleaseMs: 16, placementMs: 100, flowKBps: 20, inpMs: 200, tabCls: 0.05, idleFrameMs: 8 };

const HELP = `usage: perf-launch.mjs [--scenario launch|tab|switches|fader|placement|clicks] [--dir BUILD] [--hash '#view'] [options]
  --scenario S     launch (default), tab, switches, fader, placement or clicks
  --dir BUILD      measure this built folder (default: build the XTM into a scratch folder with source maps)
  --hash ADDR      the address to load (default '#fadersroute+b=openfield')
  --to ADDR        the view that 'tab' switches to (default '#coms'); for 'switches' a comma list
  --rounds N       'switches': the times round the views of --to after the first visit (default 3)
  --clicks N       'clicks': the number of key clicks (default 16)
  --size WxH       window size in CSS pixels (default 1600x1000)
  --wait MS        wait after load before the numbers are read (default 9000)
  --idle S         seconds of idle traffic for the flow rate (--live-read, --tap-port) and of the idle
                   style recalc time ('switches') (default 10)
  --live-read      let the page's GETs and streams reach the live Tap; fail and list every POST (and other non-GET)
  --tap-port N     send the page's :8467 requests to a dry-run Tap on port N (other loopback ports stay blocked)
  --budget-file F  JSON object with budget keys to change: ${Object.keys(BUDGET).join(', ')}
  --top N          print the N functions with most self time (default 15)
  --json FILE      also write all numbers as JSON
  --baseline F     'launch': compare domElements, longTasksMs, cls and mainJsKB with the baseline JSON F; exit 1 over its tolerance
  --write-baseline F  'launch': write this run's numbers to F as the new baseline (needs --why)
  --why TEXT       the line that says why the baseline changes (stored in the file)
  --keep           keep the scratch build (its folder is printed)
  --gpu            draw on the GPU (ANGLE GL; NVIDIA EGL on Linux); default: software (--disable-gpu), as CI
  --core on|off    the page's DSP core (wbs-web-dsp.wasm, meter-dsp.wasm): on = loaded + autoplay (muted), off = blocked
  --draw S         after the scenario, S seconds of drawing: fps, main ms a frame, renderer / GPU process CPU
  --before-draw JS an expression run in the page after the scenario, 1.5 s before the draw window (e.g. turn the
                   venue DEMO on, or hide one canvas to measure the page without it); its value is printed
  --draw-profile   the top self time list covers only the draw window (not the launch)
  --forced-trace   trace the whole run with JS stacks (not with 'switches'): every forced style recalc / layout by the
                   JS line that forced it (source-mapped), with its count, count a second and time; for the whole run
                   and for the draw window alone (#106)
  --matrix         run every cell GPU/software x Tap read only/blocked x core on/off, --repeat times; one Markdown table
  --repeat N       --matrix: runs of each cell (default 3); the table gives the median and min-max
  --before DIR     --matrix: a second build, run back to back with --dir in each cell (before / after)
  --out FILE       --matrix: write the Markdown table to FILE`;

const { values: options } = parseArgs({
  options: {
    scenario: { type: 'string', default: 'launch' }, dir: { type: 'string' }, hash: { type: 'string', default: '#fadersroute+b=openfield' },
    to: { type: 'string', default: '#coms' }, size: { type: 'string', default: '1600x1000' }, wait: { type: 'string', default: '9000' },
    idle: { type: 'string', default: '10' }, rounds: { type: 'string', default: '3' }, clicks: { type: 'string', default: '16' }, 'live-read': { type: 'boolean' }, 'tap-port': { type: 'string' }, 'budget-file': { type: 'string' }, top: { type: 'string', default: '15' },
    json: { type: 'string' }, baseline: { type: 'string' }, 'write-baseline': { type: 'string' }, why: { type: 'string' }, keep: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    gpu: { type: 'boolean' }, core: { type: 'string' }, draw: { type: 'string' }, matrix: { type: 'boolean' }, repeat: { type: 'string', default: '3' }, before: { type: 'string' }, out: { type: 'string' }, 'before-draw': { type: 'string' }, 'draw-profile': { type: 'boolean' }, 'forced-trace': { type: 'boolean' },
  },
});
if (options.help) { console.log(HELP); process.exit(0); }
if (!['launch', 'tab', 'switches', 'fader', 'placement', 'clicks'].includes(options.scenario)) { console.error(HELP); process.exit(2); }
if ((options.baseline || options['write-baseline']) && options.scenario !== 'launch') { console.error('--baseline and --write-baseline are for the launch scenario'); process.exit(2); }
if (options['write-baseline'] && !options.why?.trim()) { console.error('--write-baseline needs --why "the reason the baseline changes" (#99)'); process.exit(2); }
if (options.core !== undefined && !['on', 'off'].includes(options.core)) { console.error('--core takes on or off'); process.exit(2); }
if (options.matrix && (options.gpu || options.core || options['live-read'] || options['tap-port'] || options.baseline || options['write-baseline'])) { console.error('--matrix sets --gpu, --core and the Tap mode itself: not with --gpu, --core, --live-read, --tap-port or a baseline'); process.exit(2); }
if (options['forced-trace'] && options.scenario === 'switches') { console.error('--forced-trace is not for the switches scenario (it traces the switches itself)'); process.exit(2); }
if (!options.matrix && (options.before || options.out)) { console.error('--before and --out are for --matrix'); process.exit(2); }
/** The draw window in seconds (0: none). Why: the matrix compares drawing, so it measures one by default (8 seconds). */
const drawSeconds = Number(options.draw ?? (options.matrix ? 8 : 0));
if (!Number.isFinite(drawSeconds) || drawSeconds < 0) { console.error('--draw takes seconds'); process.exit(2); }
/**
 * The Chrome flags of the drawing mode. Why (GPU audit 1.2): --disable-gpu measures software raster only; the user's
 * Chrome draws with the GPU (ANGLE on the desktop OpenGL). The software mode stays the default, as CI has no GPU.
 */
const GPU_ARGUMENTS = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
const NVIDIA_VENDOR_FILE = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json';
/** Chrome's environment: with --gpu on Linux with the NVIDIA driver, its EGL (Embedded-System Graphics Library interface) vendor file (else gl-egl takes the iGPU). */
const chromeEnvironment = options.gpu && process.platform === 'linux' && existsSync(NVIDIA_VENDOR_FILE) && existsSync('/proc/driver/nvidia')
  ? { ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: NVIDIA_VENDOR_FILE } : process.env;
/** The DSP core's WASM files (GPU audit 1.4, "core"). Why: --core off fails them, so the page runs without its DSP. */
const CORE_WASM = /(meter-dsp|wbs-web-dsp)[^/]*\.wasm$/;

const tapPort = options['tap-port'] ? Number(options['tap-port']) : null;
if (tapPort !== null && (!Number.isInteger(tapPort) || tapPort < 1 || tapPort > 65535 || tapPort === 8467)) {
  console.error('--tap-port takes a port other than 8467'); process.exit(2);
}
const liveRead = Boolean(options['live-read']);
if (liveRead && tapPort !== null) { console.error('--live-read is a mode of its own: not with --tap-port'); process.exit(2); }
/** True when the page can reach a Tap (the live one, read only, or a dry-run one). Why: the idle traffic is counted only then. */
const tapReach = liveRead || tapPort !== null;
const budget = { ...BUDGET, ...(options['budget-file'] ? JSON.parse(readFileSync(options['budget-file'], 'utf8')) : {}) };
const port = () => 20000 + Math.floor(Math.random() * 20000);
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const chromeBinary = process.env.CHROME || ['google-chrome', 'chromium', 'chromium-browser', 'google-chrome-stable']
  .find((binaryName) => { try { execFileSync('which', [binaryName], { stdio: 'ignore' }); return true; } catch { return false; } });
if (!chromeBinary) { console.error('no Chrome found (set CHROME=/path/to/chrome)'); process.exit(2); }

const childProcesses = [];
const temporaryPaths = [];
/**
 * Stops Chrome and the server, then removes the profile and the scratch build.
 * Why: other sessions run Chrome and servers on this machine; this tool leaves nothing running and no files behind.
 */
const cleanup = async () => {
  for (const childProcess of childProcesses) { try { childProcess.kill('SIGTERM'); } catch { /* gone */ } }
  await Promise.all(childProcesses.map((childProcess) => (childProcess.exitCode !== null || childProcess.signalCode ? null : new Promise((resolveExit) => { childProcess.once('exit', resolveExit); setTimeout(resolveExit, 3000); }))));
  for (const temporaryPath of temporaryPaths) { try { rmSync(temporaryPath, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the OS clears it */ } }
};
/** Cleans up and exits with the code. Why: every exit path must stop Chrome and the server. */
const done = async (code) => { await cleanup(); process.exit(code); };
process.on('SIGINT', () => done(130));

// 1. The build: a scratch folder with source maps, so that the top functions map back to src/.
let buildDirectory = options.dir ? resolve(options.dir) : null;
if (!buildDirectory) {
  buildDirectory = mkdtempSync(join(tmpdir(), 'xtm-perf-build-'));
  if (!options.keep) temporaryPaths.push(buildDirectory);
  console.log(`building into ${buildDirectory} …`);
  const buildResult = spawnSync('npx', ['vite', 'build', '--outDir', buildDirectory, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, env: { ...process.env, XTM_SOURCEMAP: '1' }, encoding: 'utf8' });
  if (buildResult.status !== 0) { console.error(`build failed:\n${buildResult.stderr}\n${buildResult.stdout}`); await done(2); }
}
if (!existsSync(join(buildDirectory, 'index.html'))) { console.error(`no index.html in ${buildDirectory}`); await done(2); }
if (options.matrix) await done(await runMatrix());
/**
 * The raw size of the launch JS in kibibytes (1024 bytes): the entry chunk (the module script of index.html, main-*.js) and
 * the chunks that index.html preloads with it (`<link rel="modulepreload">`), which launch loads too.
 * Why: #100 (Kathy's amendment): bytes are the cheapest number to measure and the easiest to lose again. A view class
 * imported at the top of src/app.ts puts its code back into the launch JS; the budget shows it. The preloads count:
 * the bundler can move launch code from main-*.js into a shared chunk, and launch still loads it.
 */
const html = readFileSync(join(buildDirectory, 'index.html'), 'utf8');
const fileKilobytes = (sourcePath) => { const filePath = join(buildDirectory, sourcePath.replace(/^\.?\//, '')); return existsSync(filePath) ? statSync(filePath).size / 1024 : 0; };
const entrySource = html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/)?.[1];
const preloadPaths = [...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)].map((linkMatch) => linkMatch[1]);
const entryScriptKilobytes = entrySource ? Math.round(fileKilobytes(entrySource)) : null;
const launchScriptKilobytes = entrySource ? Math.round(fileKilobytes(entrySource) + preloadPaths.reduce((total, preloadPath) => total + fileKilobytes(preloadPath), 0)) : null;

// 2. Serve it and start Chrome. Blocked mode: every loopback request that is not for this server (the Tap on :8467,
// NMOS (Networked Media Open Specifications) :9013/:9014, ST 2138 :9015, …) is blocked, so the measure cannot reach the live Tap.
const serverPort = port(), debuggingPort = port();
const [windowWidth, windowHeight] = options.size.split('x').map(Number);
childProcesses.push(spawn('python3', ['-m', 'http.server', String(serverPort), '--bind', '127.0.0.1', '--directory', buildDirectory], { stdio: 'ignore' }));
const profile = mkdtempSync(join(tmpdir(), 'xtm-perf-profile-'));
temporaryPaths.push(profile);
// --live-read is the one run that may read the live Tap: Fetch (below) lets only its GETs through.
const chromeArguments = [...(liveRead ? [] : [NO_TAP]), '--headless=new', ...(options.gpu ? GPU_ARGUMENTS : ['--disable-gpu']), ...(options.core === 'on' ? ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] : []), '--no-first-run', `--user-data-dir=${profile}`, `--remote-debugging-port=${debuggingPort}`, `--window-size=${windowWidth},${windowHeight}`];
const [chromeCommand, ...chromeLeadingArguments] = tied(chromeBinary); // (it ends with this process, also when this is killed)
childProcesses.push(spawn(chromeCommand, [...chromeLeadingArguments, ...chromeArguments, 'about:blank'], { stdio: 'ignore', env: chromeEnvironment }));

let target;
for (let attempt = 0; attempt < 50 && !target; attempt++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${debuggingPort}/json`)).json()).find((candidate) => candidate.type === 'page'); } catch { /* starting */ }
}
if (!target) { console.error('Chrome did not start'); await done(2); }

const devtoolsSocket = new WebSocket(target.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const tapBytes = { flow: 0, all: 0 };
/** The idle Tap bytes of each path (no query), for the top list. Why: the total alone does not name the big target (#42). */
const tapByPath = new Map();
const requestUrls = new Map();
let blocked = 0;
/**
 * --live-read: each request that was failed because it is not a read, as "METHOD host:port/path" → count.
 * Why: Adam's amendment to S7: a block that is silent hides what the page tried to change; the list says it.
 */
const writesBlocked = new Map();
/** The methods that --live-read lets through. Why: they only read (OPTIONS is the CORS (Cross-Origin Resource Sharing) question before a request). */
const READS = new Set(['GET', 'HEAD', 'OPTIONS']);
let counting = false;
/** --core off: the WASM paths that were failed. Why: the report says the core was really kept out. */
const coreBlocked = new Set();
/** The events of the trace of the 'switches' scenario, and the end of that trace. */
const traceEvents = [];
let traceDone = null;
/** Sends one DevTools command and waits for its answer. Why: every step of the measure is a DevTools command. */
const send = (method, parameters = {}) => new Promise((resolveCommand, rejectCommand) => {
  const commandId = ++id; pending.set(commandId, { resolve: resolveCommand, reject: rejectCommand }); devtoolsSocket.send(JSON.stringify({ id: commandId, method, params: parameters }));
});
devtoolsSocket.onmessage = (messageEvent) => {
  const message = JSON.parse(messageEvent.data);
  if (message.id && pending.has(message.id)) { const pendingCommand = pending.get(message.id); pending.delete(message.id); message.error ? pendingCommand.reject(new Error(message.error.message)) : pendingCommand.resolve(message.result); return; }
  // The Tap traffic: the bytes of each answer from :8467, counted only in the idle window.
  if (message.method === 'Network.requestWillBeSent') requestUrls.set(message.params.requestId, message.params.request.url);
  else if (message.method === 'Tracing.dataCollected') traceEvents.push(...message.params.value);
  else if (message.method === 'Tracing.tracingComplete') traceDone?.();
  else if (message.method === 'Network.dataReceived' && counting) {
    const requestUrl = requestUrls.get(message.params.requestId) ?? '';
    if (/:8467\//.test(requestUrl) || (tapPort !== null && requestUrl.includes(`:${tapPort}/`))) {
      const byteCount = message.params.encodedDataLength || message.params.dataLength;
      tapBytes.all += byteCount;
      if (requestUrl.includes('/api/stream/flow')) tapBytes.flow += byteCount;
      const path = new URL(requestUrl).pathname;
      tapByPath.set(path, (tapByPath.get(path) ?? 0) + byteCount);
    }
  } else if (message.method === 'Network.loadingFailed' && message.params.blockedReason) blocked++;
  else if (message.method === 'Fetch.requestPaused') {
    // A request to a loopback address on another port than this server fails; all other requests go on.
    const pausedUrl = new URL(message.params.request.url);
    // --core off: the DSP core's WASM fails, in every Tap mode (before the read/write rule: it is a GET of this server).
    if (options.core === 'off' && CORE_WASM.test(pausedUrl.pathname)) {
      coreBlocked.add(pausedUrl.pathname);
      void send('Fetch.failRequest', { requestId: message.params.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      return;
    }
    // --live-read: a read goes on to its address (the live Tap too); anything else fails, to every address, and is listed.
    if (liveRead) {
      const method = message.params.request.method;
      const read = READS.has(method);
      if (!read) { const writeKey = `${method} ${pausedUrl.host}${pausedUrl.pathname}`; writesBlocked.set(writeKey, (writesBlocked.get(writeKey) ?? 0) + 1); }
      void send(read ? 'Fetch.continueRequest' : 'Fetch.failRequest', read ? { requestId: message.params.requestId } : { requestId: message.params.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      return;
    }
    const tap = /^(127\.\d+\.\d+\.\d+|localhost|\[::1\]|0\.0\.0\.0)$/.test(pausedUrl.hostname) && pausedUrl.port !== String(serverPort);
    // --tap-port: a request for the Tap goes to the dry-run Tap; the page still thinks it talks to :8467.
    if (tap && tapPort !== null && pausedUrl.port === '8467') {
      pausedUrl.hostname = '127.0.0.1'; pausedUrl.port = String(tapPort);
      void send('Fetch.continueRequest', { requestId: message.params.requestId, url: pausedUrl.href }).catch(() => {});
      return;
    }
    if (tap) blocked++;
    void send(tap ? 'Fetch.failRequest' : 'Fetch.continueRequest', tap ? { requestId: message.params.requestId, errorReason: 'BlockedByClient' } : { requestId: message.params.requestId }).catch(() => {});
  }
};
await new Promise((resolveOpen) => { devtoolsSocket.onopen = resolveOpen; });

/**
 * Runs an expression in the page and gives its value.
 * Why: the counts (elements, long tasks, layout shifts, CSS) are read in the page itself.
 */
const evaluateInPage = async (expression) => {
  const evaluation = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (evaluation.exceptionDetails) throw new Error(`page: ${evaluation.exceptionDetails.exception?.description ?? evaluation.exceptionDetails.text}`);
  return evaluation.result.value;
};

/**
 * The WebGL renderer of this Chrome (UNMASKED_RENDERER_WEBGL), read on about:blank before the page loads; the context is
 * dropped at once. Why (GPU audit 1.2): a number is meaningful only with the drawing that made it, GPU or SwiftShader.
 */
const graphicsRenderer = await evaluateInPage(`(()=>{try{const c=document.createElement('canvas').getContext('webgl');if(!c)return 'no WebGL';
  const x=c.getExtension('WEBGL_debug_renderer_info');const v=x?c.getParameter(x.UNMASKED_RENDERER_WEBGL):c.getParameter(c.RENDERER);
  c.getExtension('WEBGL_lose_context')?.loseContext();return v}catch(e){return 'WebGL error: '+e}})()`).catch((evaluationError) => `unknown (${evaluationError.message})`);
await send('Emulation.setDeviceMetricsOverride', { width: windowWidth, height: windowHeight, deviceScaleFactor: 1, mobile: false });
await send('Network.enable');
if (liveRead) {
  // Fetch sees every HTTP (HyperText Transfer Protocol) request (fetch, XHR (XMLHttpRequest), EventSource, beacons) with its method; a WebSocket is blocked by URL (Uniform Resource Locator).
  await send('Network.setBlockedURLs', { urls: ['ws://*', 'wss://*'] });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
} else if (tapPort !== null) {
  // Fetch moves the HTTP requests (fetch, EventSource) to the dry-run Tap; a WebSocket is not seen by Fetch, so it is blocked.
  await send('Network.setBlockedURLs', { urls: ['ws://*', 'wss://*'] });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
} else {
  // The URL patterns block the Tap's ports (WebSockets too) and the other loopback names; Fetch blocks every other port on 127.0.0.1.
  await send('Network.setBlockedURLs', { urls: ['*://localhost*', '*://[::1]*', '*://0.0.0.0*', '*:8467*', '*:9013*', '*:9014*', '*:9015*'] });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
}
await send('Page.enable');
await send('Performance.enable');

/** The page's age at which the idle frame is measured (#105). Why: S11 names one time, 5 seconds after launch. */
const IDLE_FRAME_AT_MILLISECONDS = 5000;
/**
 * Measures 15 frames with no change in a row: each from its start (the requestAnimationFrame time) to a task queued
 * from it (the frame is drawn then). Gives the median, the maximum, the list and, for the older number, the time to the next
 * frame from a task (the way `timeIt` measures, waiting for the screen included).
 * Why: #105: a frame that costs 20 milliseconds with nothing changing is what each click and each needle waits behind.
 */
async function idleFrames() {
  const frameTimes = await evaluateInPage(`(async()=>{const d=[];for(let i=0;i<15;i++)d.push(await new Promise(f=>requestAnimationFrame(ts=>{const c=new MessageChannel();c.port1.onmessage=()=>f(Math.round((performance.now()-ts)*10)/10);c.port2.postMessage(0)})));return d})()`);
  const next = await evaluateInPage(`(async()=>{const t0=performance.now();await new Promise(f=>requestAnimationFrame(()=>{const c=new MessageChannel();c.port1.onmessage=f;c.port2.postMessage(0)}));return Math.round((performance.now()-t0)*10)/10})()`);
  const sortedFrameTimes = [...frameTimes].sort((first, second) => first - second);
  return { idleFrames: frameTimes, idleFrameMs: sortedFrameTimes[Math.floor(sortedFrameTimes.length / 2)], idleFrameMaxMs: sortedFrameTimes[sortedFrameTimes.length - 1], idleFrameNextMs: next };
}

// The observers start before the first script of the page, so that no long task or layout shift is missed.
// The page captures nothing: the first click starts the page's audio, which asks for the microphone, then for a tab to
// share (getDisplayMedia); that picker in a headless page holds every input after it ('clicks'). Both are refused here,
// as a user who says no: the page then plays its internal tone.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__perf={lt:[],ls:[],ev:[]};addEventListener('hashchange',()=>performance.mark('xtm-switch',{detail:location.hash}));try{
new PerformanceObserver(l=>l.getEntries().forEach(e=>__perf.lt.push([e.startTime,e.duration]))).observe({type:'longtask',buffered:true});
new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)__perf.ls.push([e.startTime,e.value,(e.sources||[]).map(s=>s.node&&(s.node.id||s.node.nodeName)).filter(Boolean).join(',')])})).observe({type:'layout-shift',buffered:true});
}catch(e){}try{
const no=()=>Promise.reject(new DOMException('the perf measure captures nothing','NotAllowedError'));navigator.mediaDevices.getUserMedia=no;navigator.mediaDevices.getDisplayMedia=no;
}catch(e){}try{
new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(e.interactionId)__perf.ev.push([e.interactionId,e.name,e.startTime,e.processingStart,e.processingEnd,e.duration])})).observe({type:'event',durationThreshold:16,buffered:true});
}catch(e){}` });
await send('Profiler.enable');
await send('Profiler.setSamplingInterval', { interval: 500 });
await send('Profiler.start');
await sleep(300);
// --forced-trace (XTM #106): the trace runs from the navigation to the end of the draw window.
const FORCED_CATEGORIES = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.stack', 'blink.user_timing'];
if (options['forced-trace']) await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: FORCED_CATEGORIES } });
const forcedFrom = Date.now();
await send('Page.navigate', { url: `http://127.0.0.1:${serverPort}/index.html${options.hash}` });
const navigatedAt = Date.now();
/** The age of the page in milliseconds (from the navigation). Why: the idle frame is measured at one age, 5 seconds (#105). */
const pageAge = () => Date.now() - navigatedAt;
const report = {};
// #105 (S11, Kathy's amendment): the conditions are fixed or the number argues with itself: the Tap blocked, 5 seconds after launch.
if (!liveRead && tapPort === null) {
  await sleep(Math.max(0, IDLE_FRAME_AT_MILLISECONDS - pageAge()));
  Object.assign(report, await idleFrames());
}
await sleep(Math.max(0, Number(options.wait) - pageAge()));

/** Counts the long tasks after a time (milliseconds on the page clock). Why: each scenario has its own window. */
const longTasks = (from = 0) => evaluateInPage(`(()=>{const l=__perf.lt.filter(x=>x[0]>=${from});return {count:l.length,totalMs:Math.round(l.reduce((a,b)=>a+b[1],0)),maxMs:Math.round(Math.max(0,...l.map(x=>x[1])))}})()`);
/**
 * Times a change in the page: from the start of the function source to the frame after it is drawn.
 * Why: a release or a pick is fast only when its work and its next frame are done; the sync part alone hides a rebuild in the frame.
 */
/**
 * Counts the elements the page makes (added with their children) from now until `madeRead()`.
 * Why: #43 asks that a fader release and a Tap poll with no change re-create no elements; an update in place adds none.
 */
const madeStart = () => evaluateInPage(`(()=>{__perf.made=0;__perf.parsed=0;if(!__perf.mk){const mk=__perf.mk=document.createElement.bind(document);document.createElement=(t,...a)=>{if(__perf.mo&&String(t).toLowerCase()==='template')__perf.parsed++;return mk(t,...a)}}__perf.where={};__perf.mo?.disconnect();__perf.mo=new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)if(n.nodeType===1){const k=(m.target.id||m.target.className?.baseVal||m.target.className||m.target.nodeName)+' > '+n.nodeName.toLowerCase()+(n.classList?.[0]?'.'+n.classList[0]:'');__perf.where[k]=(__perf.where[k]||0)+1;__perf.made+=1+n.getElementsByTagName('*').length}});
  __perf.mo.observe(document,{childList:true,subtree:true});return true})()`);
/**
 * Stops the count of `madeStart` and gives it: the elements made, and the HTML (HyperText Markup Language) parsed (each <template>: a patchRack
 * that parses the rack). Why the second: a count that a busy machine does not change, as the times do.
 */
const madeRead = async () => {
  const madeCount = await evaluateInPage(`(()=>{__perf.mo?.disconnect();__perf.mo=null;return {made:__perf.made,parsed:__perf.parsed,where:Object.entries(__perf.where).sort((a,b)=>b[1]-a[1]).slice(0,5)}})()`);
  (report.madeWhere ??= []).push(...madeCount.where.map(([whereKey, elementCount]) => `${elementCount}× ${whereKey}`));
  return madeCount;
};
const timeIt = (functionSource) => evaluateInPage(`(async()=>{const t0=performance.now();const r=(${functionSource})();if(r===false)return null;await new Promise(f=>requestAnimationFrame(()=>{const c=new MessageChannel();c.port1.onmessage=f;c.port2.postMessage(0)}));return Math.round((performance.now()-t0)*10)/10})()`);

Object.assign(report, { mainJsKB: launchScriptKilobytes, entryJsKB: entryScriptKilobytes, preloadChunks: preloadPaths.length, scenario: options.scenario, address: options.hash, liveRead, tapPort, gpu: Boolean(options.gpu), glRenderer: graphicsRenderer, core: options.core ?? null, version: (() => { try { return JSON.parse(readFileSync(join(buildDirectory, 'version.json'), 'utf8')).version; } catch { return null; } })() });
const launch = await evaluateInPage(`(()=>{
  const css=performance.getEntriesByType('resource').filter(e=>e.renderBlockingStatus==='blocking'&&/\\.css(\\?|$)/.test(e.name));
  return {domElements:document.getElementsByTagName('*').length,
    pickerOptions:Math.max(0,...[...document.querySelectorAll('select.ir-rx-pick')].map(s=>s.children.length)),
    cls:+__perf.ls.reduce((a,b)=>a+b[1],0).toFixed(4),
    shifts:__perf.ls.filter(x=>x[1]>=0.01).map(x=>({at:Math.round(x[0]),value:+x[1].toFixed(4),nodes:x[2]})),
    criticalCssKB:Math.round(css.reduce((a,e)=>a+(e.decodedBodySize||e.encodedBodySize||0),0)/1024),
    firstFrameMs:(m=>m?Math.round(m.startTime):null)(performance.getEntriesByName('xtm-first-frame','mark')[0])}})()`);
Object.assign(report, launch, { longTasks: await longTasks(0) });

// 3. The scenario after launch. Each one changes the address or sends an event; 'clicks' clicks view keys only.
const pageNow = () => evaluateInPage('performance.now()');
/**
 * Waits until the page had no long task for 1 second (at most 15 seconds).
 * Why: a view that just opened still fits its racks; a time taken then measures that work, not the change.
 */
const settle = async () => {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (await evaluateInPage(`(()=>{const n=performance.now();return n>1000&&!__perf.lt.some(x=>x[0]+x[1]>n-1000)})()`)) break;
    await sleep(500);
  }
  // The time to the next frame with no change: when it is long, the page is busy by itself and the scenario's time includes that.
  report.settledFrameMs = await timeIt('()=>{}');
};
if (options.scenario === 'tab') {
  await settle();
  const from = await pageNow();
  report.tabMs = await timeIt(`()=>{location.hash=${JSON.stringify(options.to)}}`);
  await sleep(2000);
  // #100: a view's code loads on its first show; the build ends after the first frame. The last 'xtm-mounted' mark
  // after the switch is the end of the last build that the switch started. None: no view was built (built already).
  report.tabBuiltMs = await evaluateInPage(`(()=>{const m=performance.getEntriesByName('xtm-mounted','mark').filter(e=>e.startTime>=${from});
    return m.length?Math.round(Math.max(...m.map(e=>e.startTime))-${from}):undefined})()`);
  // the code chunks that the switch fetched: their count, size and the end of the last one (the rest of tabBuiltMs is the build)
  report.tabChunks = await evaluateInPage(`(()=>{const l=performance.getEntriesByType('resource').filter(e=>e.startTime>=${from}&&/\\.js(\\?|$)/.test(e.name));
    return {count:l.length,kB:Math.round(l.reduce((a,e)=>a+(e.decodedBodySize||0),0)/1024),loadedMs:l.length?Math.round(Math.max(...l.map(e=>e.responseEnd))-${from}):0}})()`);
  report.tabLongTasks = await longTasks(from);
  // #73: the shifts after the switch (the rack of the new view filling in), with the nodes that moved.
  Object.assign(report, await evaluateInPage(`(()=>{const l=__perf.ls.filter(x=>x[0]>=${from});
    return {tabCls:+l.reduce((a,b)=>a+b[1],0).toFixed(4),tabShifts:l.filter(x=>x[1]>=0.01).map(x=>({at:Math.round(x[0]-${from}),value:+x[1].toFixed(4),nodes:x[2]}))}})()`));
  report.to = options.to;
} else if (options.scenario === 'switches') {
  // The first visit of each view builds it (lazy mount) and fits its racks the first time: not timed.
  const views = options.to.split(',').map((viewText) => viewText.trim()).filter(Boolean);
  for (const view of views) { await evaluateInPage(`location.hash=${JSON.stringify(view)}`); await sleep(1500); }
  await settle();
  // The work of the browser in the timed switches, for each switch: less noisy than the time on a busy machine.
  const readMetrics = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map((metric) => [metric.name, metric.value]));
  const metricsBefore = await readMetrics();
  await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing'] } });
  const times = [];
  for (let round = 0; round < Number(options.rounds); round++) {
    for (const view of views) {
      times.push(await timeIt(`()=>{location.hash=${JSON.stringify(view)}}`));
      await sleep(400);
    }
  }
  const traced = new Promise((resolveTrace) => { traceDone = resolveTrace; });
  await send('Tracing.end');
  await traced;
  report.switchTrace = switchTrace(traceEvents);
  const metricsAfter = await readMetrics(), switchCount = times.length || 1;
  const each = (metricName, isDuration) => Math.round(((metricsAfter[metricName] ?? 0) - (metricsBefore[metricName] ?? 0)) * (isDuration ? 1000 : 1) / switchCount * 10) / 10;
  report.switchWork = { layouts: each('LayoutCount'), styleRecalcs: each('RecalcStyleCount'), layoutMs: each('LayoutDuration', true), styleMs: each('RecalcStyleDuration', true), scriptMs: each('ScriptDuration', true) };
  const sorted = [...times].sort((first, second) => first - second);
  report.switchMs = sorted[Math.floor(sorted.length / 2)] ?? null;
  report.switchMaxMs = sorted.at(-1) ?? null;
  report.switchTimes = times;
  report.to = options.to;
} else if (options.scenario === 'fader') {
  await evaluateInPage(`location.hash='#faders'`);
  await sleep(1000);
  await settle();
  // The move: the level is set to its own value, so the page does the work of a move and the level stays the same.
  const moved = await evaluateInPage(`(()=>{const f=[...document.querySelectorAll('#fadersStage input[data-mf="lvl"]')].find(x=>x.offsetParent);if(!f)return false;__perf.f=f;
    f.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));for(let i=0;i<5;i++)f.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
  await sleep(500);
  // The release alone is timed: the pointer up and the change that a range input sends when it is let go.
  // The work of the browser (script + style + layout) in the release, and in a frame with no change just before it:
  // on a busy machine the time to the next frame swings with other work; the difference of the two is the release's own.
  const work = async () => { const metrics = Object.fromEntries((await send('Performance.getMetrics')).metrics.map((metric) => [metric.name, metric.value])); return ((metrics.ScriptDuration ?? 0) + (metrics.RecalcStyleDuration ?? 0) + (metrics.LayoutDuration ?? 0)) * 1000; };
  let workBefore = await work();
  await timeIt('()=>{}');
  report.idleFrameWorkMs = Math.round((await work()) - workBefore);
  await madeStart();
  workBefore = await work();
  report.faderReleaseMs = moved ? await timeIt(`()=>{const f=__perf.f;f.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}))}`) : null;
  report.faderReleaseWorkMs = Math.round((await work()) - workBefore);
  if (report.faderReleaseMs === null) report.note = 'no fader level on #faders';
  await sleep(500);
  ({ made: report.faderReleaseMade, parsed: report.faderReleaseParsed } = await madeRead());
} else if (options.scenario === 'placement') {
  await evaluateInPage(`location.hash='#places'`);
  await sleep(1000);
  await settle();
  const from = await pageNow();
  report.placementMs = await timeIt(`()=>{const ks=[...new Set([...document.querySelectorAll('[data-pick]')].map(b=>b.dataset.pick))];const now=localStorage.getItem('xtm.places.pick')||ks[0];
    const k=ks.find(x=>x!==now);if(!k)return false;
    dispatchEvent(new CustomEvent('xtm-pick',{detail:{view:'places',field:k}}))}`);
  if (report.placementMs === null) report.note = 'no place to pick (no [data-pick] keys)';
  await sleep(1000);
  report.placementLongTasks = await longTasks(from);
  // The second pick of the same place changes nothing: it must make no element (#43: no change, no rebuild).
  await madeStart();
  await evaluateInPage(`dispatchEvent(new CustomEvent('xtm-pick',{detail:{view:'places',field:localStorage.getItem('xtm.places.pick')||''}}))`);
  await sleep(1000);
  ({ made: report.placementSameMade, parsed: report.placementSameParsed } = await madeRead());
} else if (options.scenario === 'clicks') {
  await settle();
  report.clicks = await clickKeys(Number(options.clicks));
  await sleep(1500);
  Object.assign(report, await measureInteractionToNextPaint());
}

/**
 * The CPU seconds of this Chrome's processes by type (browser, renderer, gpu-process, utility, …), from /proc.
 * Why: with the GPU the drawing moves from the renderer to the GPU process; the page's own numbers do not see that.
 * Null off Linux.
 */
function chromeCpu() {
  if (process.platform !== 'linux') return null;
  let processIds = [];
  try { processIds = execFileSync('pgrep', ['-f', profile]).toString().trim().split('\n'); } catch { return null; }
  const out = {};
  for (const processId of processIds) {
    try {
      const type = (readFileSync(`/proc/${processId}/cmdline`, 'utf8').match(/--type=([\w-]+)/) ?? [, 'browser'])[1];
      const processStatisticFields = readFileSync(`/proc/${processId}/stat`, 'utf8').split(') ')[1].split(' ');
      out[type] = (out[type] ?? 0) + (Number(processStatisticFields[11]) + Number(processStatisticFields[12])) / 100; // user time + system time, in clock ticks of 100 a second
    } catch { /* gone */ }
  }
  return out;
}

/**
 * Measures S seconds of drawing: the frames (requestAnimationFrame callbacks, a second), the frame gaps (p50 / p95),
 * the main thread's task time a frame (DevTools TaskDuration), the long tasks, and Chrome's CPU by process.
 * Why (GPU audit 1.4): the matrix compares GPU and software drawing; a launch number does not show the steady cost.
 */
async function drawWindow(seconds) {
  const metricsBefore = await metricsNow(), cpuBefore = chromeCpu(), startedAt = Date.now(), from = await pageNow();
  const gaps = await evaluateInPage(`new Promise(f=>{const g=[];let last=0;const end=performance.now()+${seconds * 1000};
    const k=t=>{if(last)g.push(t-last);last=t;if(t<end)requestAnimationFrame(k);else f(g)};requestAnimationFrame(k)})`);
  const metricsAfter = await metricsNow(), cpuAfter = chromeCpu(), wall = (Date.now() - startedAt) / 1000;
  const frames = gaps.length, sortedGaps = [...gaps].sort((first, second) => first - second), quantile = (fraction) => (sortedGaps.length ? Math.round(sortedGaps[Math.min(sortedGaps.length - 1, Math.floor(fraction * sortedGaps.length))] * 10) / 10 : null);
  const cpu = cpuBefore && cpuAfter ? Object.fromEntries(Object.keys(cpuAfter).map((processType) => [processType, Math.round(((cpuAfter[processType] ?? 0) - (cpuBefore[processType] ?? 0)) / wall * 100)])) : null;
  const longTaskSummary = await longTasks(from);
  return {
    secs: seconds, fps: +(frames / wall).toFixed(1), gapP50Ms: quantile(0.5), gapP95Ms: quantile(0.95),
    mainMsPerFrame: frames ? Math.round(((metricsAfter.TaskDuration ?? 0) - (metricsBefore.TaskDuration ?? 0)) * 1000 / frames * 10) / 10 : null,
    longTasks: longTaskSummary.count, longTasksMs: longTaskSummary.totalMs, cpuPct: cpu,
    rendererPct: cpu?.renderer ?? null, gpuProcessPct: cpu ? (cpu['gpu-process'] ?? 0) : null,
    cpuMsPerFrame: cpu && frames ? Math.round(((cpu.renderer ?? 0) + (cpu['gpu-process'] ?? 0)) * 10 * wall / frames * 10) / 10 : null,
  };
}

// 4. The idle window: the Tap traffic (only when the page can reach the Tap) and the style recalcs ('switches', #76).
/** The browser's counters now (DevTools Performance.getMetrics). Why: the idle style time is the difference of two reads. */
const metricsNow = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map((metric) => [metric.name, metric.value]));
// The draw window (--draw, GPU audit 1.4): the page drawing with nothing clicked, before the idle window.
// --before-draw (XTM #115): a state the draw window needs (DEMO on, one canvas hidden), set in the page and given time to show.
if (options['before-draw']) { report.beforeDraw = await evaluateInPage(options['before-draw']); await sleep(1500); }
// --draw-profile (XTM #115): the steady cost of a view is in its frames; the launch would fill the top list.
if (options['draw-profile'] && drawSeconds > 0) { await send('Profiler.stop'); await send('Profiler.start'); }
if (drawSeconds > 0) {
  if (options['forced-trace']) await evaluateInPage(`performance.mark('xtm-draw-start')`);
  report.draw = await drawWindow(drawSeconds);
  if (options['forced-trace']) await evaluateInPage(`performance.mark('xtm-draw-end')`);
}
if (options['forced-trace']) {
  const traced = new Promise((resolveTrace) => { traceDone = resolveTrace; });
  await send('Tracing.end');
  await traced;
  const markTime = (markName) => traceEvents.find((traceEvent) => traceEvent.name === markName)?.ts;
  const drawStart = markTime('xtm-draw-start'), drawEnd = markTime('xtm-draw-end');
  report.forced = forcedByCaller(traceEvents, (Date.now() - forcedFrom) / 1000);
  if (drawStart && drawEnd) report.drawForced = forcedByCaller(traceEvents, (drawEnd - drawStart) / 1e6, drawStart, drawEnd);
}
if (tapReach || options.scenario === 'switches') {
  counting = tapReach;
  if (tapReach) await madeStart();
  const idleBefore = await metricsNow();
  await sleep(Number(options.idle) * 1000);
  const idleAfter = await metricsNow(), perMinute = 60 / Number(options.idle);
  // Why: #76 asks for under 2 seconds of style recalc a minute when nothing is clicked (the meters, the polls and the fits).
  if (options.scenario === 'switches') {
    report.idleStyleMsPerMin = Math.round(((idleAfter.RecalcStyleDuration ?? 0) - (idleBefore.RecalcStyleDuration ?? 0)) * 1000 * perMinute);
    report.idleStyleRecalcsPerMin = Math.round(((idleAfter.RecalcStyleCount ?? 0) - (idleBefore.RecalcStyleCount ?? 0)) * perMinute);
    report.idleLayoutMsPerMin = Math.round(((idleAfter.LayoutDuration ?? 0) - (idleBefore.LayoutDuration ?? 0)) * 1000 * perMinute);
  }
}
if (tapReach) {
  ({ made: report.idleMade, parsed: report.idleParsed } = await madeRead());
  counting = false;
  report.flowKBps = +(tapBytes.flow / 1024 / Number(options.idle)).toFixed(2);
  report.tapKBps = +(tapBytes.all / 1024 / Number(options.idle)).toFixed(2);
  report.tapKBpsByPath = Object.fromEntries([...tapByPath].sort((first, second) => second[1] - first[1]).slice(0, 8).map(([requestPath, byteCount]) => [requestPath, +(byteCount / 1024 / Number(options.idle)).toFixed(2)]));
} else report.blockedTapRequests = blocked;
if (liveRead) report.writesBlocked = Object.fromEntries([...writesBlocked].sort((first, second) => second[1] - first[1]));

const metrics = Object.fromEntries((await send('Performance.getMetrics')).metrics.map((metric) => [metric.name, metric.value]));
report.styleMs = Math.round((metrics.RecalcStyleDuration ?? 0) * 1000);
report.layoutMs = Math.round((metrics.LayoutDuration ?? 0) * 1000);
report.scriptMs = Math.round((metrics.ScriptDuration ?? 0) * 1000);
const { profile: cpuProfile } = await send('Profiler.stop');
report.top = topSelf(cpuProfile, Number(options.top));

/**
 * Clicks up to N keys that only change the view: each footer drop-up key, then each side panel group key, round again
 * until N clicks. A click is a real mouse press and release (DevTools Input), so the browser times it (Event Timing).
 * Why: #75: an interaction to next paint of 302 milliseconds on the user's clicks; the address scenarios do not go through a click handler or its paint.
 * A key whose name says ENGAGE, POWER, START or ON is never clicked (they switch audio on: never in a headless page).
 */
async function clickKeys(clickCount) {
  const clickedNames = [];
  report.views = new Set();
  for (let attempt = 0; clickedNames.length < clickCount && attempt < clickCount * 2; attempt++) {
    const at = await evaluateInPage(`(()=>{const ks=[...document.querySelectorAll('.fv-group:not(.fv-find) > .fv-group-btn, .apk-side:not([hidden]) .apk-side-key')]
      .filter(k=>k.getClientRects().length&&!/\\b(ENGAGE|POWER|START|ON)\\b/i.test(k.textContent||''));
      if(!ks.length)return null;const k=ks[${attempt}%ks.length],b=k.getBoundingClientRect();
      if(b.width<2||b.height<2||b.bottom<0||b.top>innerHeight)return null;
      return {x:b.left+b.width/2,y:b.top+b.height/2,name:(k.textContent||'').trim().replace(/\\s+/g,' ').slice(0,30)}})()`);
    if (!at) continue;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
    clickedNames.push(at.name);
    await sleep(700);
    // the view the click left (the address is written when the page is idle): clicks that show nothing time nothing
    report.views.add(await evaluateInPage('location.hash.split("/")[0]'));
  }
  report.views = [...report.views];
  return clickedNames;
}

/**
 * Reads the Event Timing entries of the clicks: per interaction the longest entry, the interaction to next paint (the slowest; with under
 * 50 clicks it is the slowest one), the median, and the split of the slowest: input delay (to the handler),
 * handler (processing), presentation (from the handler's end to the paint).
 * Why: #75: the user's interaction to next paint was mostly presentation delay (289 of 302 milliseconds): work after the handler, before the paint.
 */
async function measureInteractionToNextPaint() {
  const eventEntries = await evaluateInPage('__perf.ev');
  const longestByInteraction = new Map();
  for (const [interactionId, name, startTime, processingStart, processingEnd, duration] of eventEntries) {
    if (!longestByInteraction.has(interactionId) || longestByInteraction.get(interactionId).duration < duration) longestByInteraction.set(interactionId, { name, startTime, processingStart, processingEnd, duration });
  }
  const all = [...longestByInteraction.values()].sort((first, second) => first.duration - second.duration);
  const slowest = all.at(-1);
  const roundTenth = (value) => Math.round(value * 10) / 10;
  return {
    // no click over 16 milliseconds: under the threshold, so 0 here (null when no key was clicked)
    interactions: all.length, inpMs: slowest ? slowest.duration : (report.clicks?.length ? 0 : null), inpMedianMs: all.length ? all[Math.floor(all.length / 2)].duration : null,
    inpSplit: slowest ? { event: slowest.name, inputDelayMs: roundTenth(slowest.processingStart - slowest.startTime), handlerMs: roundTenth(slowest.processingEnd - slowest.processingStart), presentationMs: roundTenth(slowest.startTime + slowest.duration - slowest.processingEnd) } : null,
    inpAll: [...all].sort((first, second) => first.startTime - second.startTime).map((entry) => entry.duration), // in the order of the clicks
  };
}

/**
 * Reads the trace of the switches: the task of each switch (the 'hashchange' task, marked by the page at its start,
 * without the frame after it), and the style recalcs and layouts inside those tasks. A layout inside a task of script
 * is a forced one: the browser's own layout is in the frame.
 * Why: #86: "no forced layout over 5 milliseconds inside the switch". On a busy machine, the trace says what the switch did;
 * the time to the next frame says also what the machine did.
 */
function switchTrace(events) {
  // Complete events (X) have their length; B/E pairs are joined per thread.
  const spans = [], open = new Map();
  for (const traceEvent of events) {
    if (traceEvent.ph === 'X') spans.push({ name: traceEvent.name, tid: traceEvent.tid, ts: traceEvent.ts, dur: traceEvent.dur ?? 0, args: traceEvent.args });
    else if (traceEvent.ph === 'B') open.set(`${traceEvent.tid}|${traceEvent.name}`, traceEvent);
    else if (traceEvent.ph === 'E') {
      const beginEvent = open.get(`${traceEvent.tid}|${traceEvent.name}`);
      if (beginEvent) { open.delete(`${traceEvent.tid}|${traceEvent.name}`); spans.push({ name: traceEvent.name, tid: traceEvent.tid, ts: beginEvent.ts, dur: traceEvent.ts - beginEvent.ts, args: { ...beginEvent.args, ...traceEvent.args } }); }
    }
  }
  const marks = events.filter((traceEvent) => traceEvent.name === 'xtm-switch');
  const tasks = spans.filter((span) => span.name === 'RunTask');
  const handlers = marks.map((mark) => tasks.filter((task) => task.tid === mark.tid && mark.ts >= task.ts && mark.ts <= task.ts + task.dur).sort((first, second) => first.dur - second.dur)[0]).filter(Boolean);
  const layoutSpans = spans.filter((span) => span.name === 'Layout' || span.name === 'UpdateLayoutTree');
  const inside = layoutSpans.filter((layoutSpan) => handlers.some((handler) => handler.tid === layoutSpan.tid && layoutSpan.ts >= handler.ts && layoutSpan.ts < handler.ts + handler.dur));
  const toMilliseconds = (microseconds) => Math.round(microseconds / 100) / 10;
  // #76: every style recalc in the trace (forced or in the frame), the longest and the count over 50 milliseconds.
  const styleSpans = spans.filter((span) => span.name === 'UpdateLayoutTree');
  const styles = styleSpans.map((span) => span.dur);
  // the five longest, with the elements they styled and the switch they followed: a recalc of the whole page (a class
  // on <html>/<body> that many rules test) shows as the page's element count, a first show as the stage's own count
  const viewAt = (timestamp) => { let view = '?'; for (const mark of marks) if (mark.ts <= timestamp) view = mark.args?.data?.detail ?? mark.args?.detail ?? view; return String(view).replace(/^"|"$/g, ''); };
  const styleTop = [...styleSpans].sort((first, second) => second.dur - first.dur).slice(0, 5).map((span) => ({ ms: toMilliseconds(span.dur), elements: span.args?.elementCount ?? span.args?.data?.elementCount ?? null, after: viewAt(span.ts) }));
  const handlerMilliseconds = handlers.map((handler) => toMilliseconds(handler.dur)).sort((first, second) => first - second);
  return {
    handlers: handlerMilliseconds.length, handlerMedianMs: handlerMilliseconds[Math.floor(handlerMilliseconds.length / 2)] ?? null, handlerMaxMs: handlerMilliseconds.at(-1) ?? null,
    forcedInside: inside.length, forcedInsideMs: toMilliseconds(inside.reduce((total, layoutSpan) => total + layoutSpan.dur, 0)), forcedInsideMaxMs: toMilliseconds(Math.max(0, ...inside.map((layoutSpan) => layoutSpan.dur))),
    styleRecalcs: styles.length, styleMaxMs: toMilliseconds(Math.max(0, ...styles)), styleOver50: styles.filter((duration) => duration > 50000).length, styleTop,
  };
}

/**
 * Lists the forced style recalcs and layouts of a trace by the JS line that forced them (the first frame of the
 * stack, source-mapped), with the count a second and the time, the most first.
 * Why: #106: a canvas font set or fillText on a canvas in the page makes Chrome resolve the canvas's style; when a
 * frame has written a class, that is a style recalc of the page before the text. Only the stack names the line.
 */
function forcedByCaller(events, seconds, from = -Infinity, to = Infinity) {
  const byCaller = new Map();
  let all = 0, allMicroseconds = 0;
  for (const traceEvent of events) {
    if (traceEvent.ph !== 'X' || (traceEvent.name !== 'UpdateLayoutTree' && traceEvent.name !== 'Layout') || traceEvent.ts < from || traceEvent.ts > to) continue;
    const stackTrace = traceEvent.args?.beginData?.stackTrace ?? traceEvent.args?.data?.stackTrace;
    if (!stackTrace?.length) continue;
    // Trace frames count lines and columns from 1; mapped() takes the DevTools protocol's count from 0.
    const place = (stackFrame) => `${mapped({ url: stackFrame.url, lineNumber: (stackFrame.lineNumber ?? 1) - 1, columnNumber: (stackFrame.columnNumber ?? 1) - 1 })}${stackFrame.functionName ? ` (${stackFrame.functionName})` : ''}`;
    // The Rosetta canvas wrapper (fillText / measureText in the language shown) is the first frame of every text call:
    // name the line that called it.
    const places = stackTrace.slice(0, 4).map(place);
    const callerIndex = places.findIndex((framePlace) => !framePlace.includes('rosetta.ts'));
    const at = callerIndex > 0 ? `${places[callerIndex]} via rosetta` : places[Math.max(0, callerIndex)];
    const callerKey = `${traceEvent.name === 'Layout' ? 'layout' : 'style'} ${at}`;
    const bucket = byCaller.get(callerKey) ?? { at: callerKey, count: 0, microseconds: 0 };
    bucket.count++; bucket.microseconds += traceEvent.dur ?? 0; byCaller.set(callerKey, bucket); all++; allMicroseconds += traceEvent.dur ?? 0;
  }
  const roundTenth = (value) => Math.round(value * 10) / 10;
  return {
    count: all, perSec: roundTenth(all / seconds), ms: roundTenth(allMicroseconds / 1000),
    top: [...byCaller.values()].sort((first, second) => second.count - first.count).slice(0, 12).map((bucket) => ({ at: bucket.at, n: bucket.count, perSec: roundTenth(bucket.count / seconds), ms: roundTenth(bucket.microseconds / 1000) })),
  };
}

/**
 * Sums the self time of each function in a CPU profile and maps the top ones through the source map.
 * Why: a long task is fixed in src/, not in the bundle; the minified name and column say nothing alone.
 */
function topSelf(cpuProfile, limit) {
  const byNode = new Map(cpuProfile.nodes.map((node) => [node.id, node]));
  const self = new Map();
  cpuProfile.samples.forEach((nodeId, sampleIndex) => self.set(nodeId, (self.get(nodeId) ?? 0) + (cpuProfile.timeDeltas[sampleIndex] ?? 0)));
  const byFunction = new Map();
  for (const [nodeId, microseconds] of self) {
    const callFrame = byNode.get(nodeId)?.callFrame;
    if (!callFrame) continue;
    const key = `${callFrame.functionName}|${callFrame.url}|${callFrame.lineNumber}|${callFrame.columnNumber}`;
    byFunction.set(key, { callFrame, microseconds: (byFunction.get(key)?.microseconds ?? 0) + microseconds });
  }
  return [...byFunction.values()].sort((first, second) => second.microseconds - first.microseconds).slice(0, limit)
    .map(({ callFrame, microseconds }) => ({ ms: Math.round(microseconds / 100) / 10, fn: callFrame.functionName || '(anonymous)', at: mapped(callFrame) }));
}

/**
 * Gives the src/ place of a bundle place, or the bundle place when there is no map.
 * Why: the scratch build has source maps; a deploy build (dist/) has none, and its names stay minified.
 */
function mapped(callFrame) {
  if (!callFrame.url) return '(native)';
  let path;
  try { path = new URL(callFrame.url).pathname; } catch { return callFrame.url; }
  const file = join(buildDirectory, decodeURIComponent(path));
  const base = `${path.split('/').pop()}:${callFrame.lineNumber + 1}:${callFrame.columnNumber + 1}`;
  const map = mapOf(`${file}.map`);
  if (!map) return base;
  const position = map.originalPositionFor({ line: callFrame.lineNumber + 1, column: callFrame.columnNumber });
  return position.source ? `${resolve(dirname(file), position.source).replace(`${ROOT}/`, '')}:${position.line}${position.name ? ` ${position.name}` : ''}` : base;
}

/** Loads a source map once (source-map-js, which postcss brings). Why: the profile names the same bundle many times. */
function mapOf(file) {
  mapOf.cache ??= new Map();
  if (!mapOf.cache.has(file)) {
    let consumer = null;
    try {
      if (existsSync(file)) { const { SourceMapConsumer } = createRequire(join(ROOT, 'package.json'))('source-map-js'); consumer = new SourceMapConsumer(JSON.parse(readFileSync(file, 'utf8'))); }
    } catch { /* no map reader: keep the bundle places */ }
    mapOf.cache.set(file, consumer);
  }
  return mapOf.cache.get(file);
}

// 5. The budget: each number that applies to this run, against its limit.
const checks = [
  ['firstFrameMs', report.firstFrameMs], ['domElements', report.domElements], ['pickerOptions', report.pickerOptions], ['longTasksMs', report.longTasks.totalMs], ['cls', report.cls], ['criticalCssKB', report.criticalCssKB],
  ['mainJsKB', report.mainJsKB], ['tabMs', report.tabMs], ['tabBuiltMs', report.tabBuiltMs], ['switchMs', report.switchMs], ['switchTaskMs', report.switchTrace?.handlerMedianMs], ['switchForcedMaxMs', report.switchTrace?.forcedInsideMaxMs], ['switchStyleMaxMs', report.switchTrace?.styleMaxMs], ['idleStyleMsPerMin', report.idleStyleMsPerMin], ['faderReleaseMs', report.faderReleaseMs], ['placementMs', report.placementMs], ['flowKBps', report.flowKBps], ['inpMs', report.inpMs], ['tabCls', report.tabCls], ['idleFrameMs', report.idleFrameMs],
].filter(([, value]) => typeof value === 'number').map(([budgetKey, measuredValue]) => ({ key: budgetKey, value: measuredValue, budget: budget[budgetKey], over: measuredValue > budget[budgetKey] }));
report.budget = checks;

console.log(`XTM perf: ${report.scenario} ${report.address}${report.to ? ` → ${report.to}` : ''}  (build ${report.version ?? '?'}, Tap ${liveRead ? 'LIVE, read only' : tapPort !== null ? `dry run on :${tapPort}` : 'blocked'})`);
console.log(`  drawing: ${options.gpu ? 'GPU (--gpu)' : 'software (--disable-gpu)'}, renderer ${graphicsRenderer}${options.core ? `; core ${options.core}${options.core === 'off' ? ` (${coreBlocked.size ? [...coreBlocked].join(', ') : 'no core WASM was asked for'} failed)` : ''}` : ''}`);
for (const check of checks) console.log(`  ${check.over ? '✘' : '✔'} ${check.key.padEnd(15)} ${String(check.value).padStart(9)}  budget ${check.budget}`);
if (report.draw) {
  const draw = report.draw;
  console.log(`  draw ${draw.secs} s: ${draw.fps} fps (gap p50 ${draw.gapP50Ms} / p95 ${draw.gapP95Ms} ms), main ${draw.mainMsPerFrame} ms a frame, long tasks ${draw.longTasks} (${draw.longTasksMs} ms)` +
    (draw.cpuPct ? `; CPU % ${Object.entries(draw.cpuPct).filter(([, value]) => value).map(([processType, value]) => `${processType} ${value}`).join(', ')}; renderer + GPU process ${draw.cpuMsPerFrame} ms a frame` : ''));
}
if (tapReach) {
  console.log(`  Tap traffic when idle: ${report.tapKBps} kB/s in all, ${report.flowKBps} kB/s of it /api/stream/flow (${options.idle} s)`);
  console.log(`    busiest: ${Object.entries(report.tapKBpsByPath).map(([requestPath, kilobytesPerSecond]) => `${requestPath} ${kilobytesPerSecond}`).join(' · ') || 'none'}`);
}
else console.log(`  Tap requests blocked: ${report.blockedTapRequests}`);
if (liveRead) {
  const writes = Object.entries(report.writesBlocked);
  console.log(`  writes blocked (live read): ${writes.reduce((total, [, count]) => total + count, 0)} requests, the Tap got none of them${writes.length ? '' : ' (the page sent none)'}`);
  for (const [writeKey, count] of writes) console.log(`    ${String(count).padStart(4)}× ${writeKey}`);
}
const made = [['the fader release', report.faderReleaseMade, report.faderReleaseParsed], ['the same place picked again', report.placementSameMade, report.placementSameParsed], [`${options.idle} s idle with the Tap polled`, report.idleMade, report.idleParsed]].filter(([, value]) => typeof value === 'number');
if (made.length) console.log(`  elements made (HTML parsed): ${made.map(([what, madeCount, parsedCount]) => `${madeCount} (${parsedCount}) in ${what}`).join('; ')}${report.madeWhere?.length ? `\n    where: ${report.madeWhere.join('; ')}` : ''}`);
if (report.idleFrames) console.log(`  a frame with no change, 5 s after launch: median ${report.idleFrameMs} ms, max ${report.idleFrameMaxMs} ms (${report.idleFrames.join(', ')}); to the next frame from a task ${report.idleFrameNextMs} ms`);
if (report.settledFrameMs !== undefined) console.log(`  a frame with no change before the ${report.scenario}: ${report.settledFrameMs} ms (to the next frame from a task)`);
if (report.faderReleaseWorkMs !== undefined) console.log(`  script + style + layout: ${report.faderReleaseWorkMs} ms in the release, ${report.idleFrameWorkMs} ms in a frame with no change`);
console.log(`  long tasks ${report.longTasks.count} (max ${report.longTasks.maxMs} ms)  style ${report.styleMs} ms  layout ${report.layoutMs} ms  script ${report.scriptMs} ms`);
if (report.shifts.length) console.log(`  layout shifts ≥ 0.01: ${report.shifts.map((shift) => `${shift.value} at ${shift.at} ms (${shift.nodes || '?'})`).join('; ')}`);
if (report.tabShifts?.length) console.log(`  layout shifts ≥ 0.01 after the switch: ${report.tabShifts.map((shift) => `${shift.value} at +${shift.at} ms (${shift.nodes || '?'})`).join('; ')}`);
if (report.mainJsKB !== null) console.log(`  launch JS: main-*.js ${report.entryJsKB} kB + ${report.preloadChunks} preloaded chunks = ${report.mainJsKB} kB (raw)`);
if (report.tabChunks) console.log(`  code fetched by the switch: ${report.tabChunks.count} chunks, ${report.tabChunks.kB} kB, all in at +${report.tabChunks.loadedMs} ms`);
const after = report.tabLongTasks ?? report.placementLongTasks;
if (after) console.log(`  long tasks after the ${report.scenario === 'tab' ? 'switch' : 'pick'}: ${after.count}, ${after.totalMs} ms (max ${after.maxMs} ms)`);
if (report.switchTimes) {
  console.log(`  switches: median ${report.switchMs} ms, max ${report.switchMaxMs} ms (${report.switchTimes.join(', ')})`);
  const work = report.switchWork;
  console.log(`  each switch (mean, all the page's work then): ${work.layouts} layouts ${work.layoutMs} ms, ${work.styleRecalcs} style recalcs ${work.styleMs} ms, script ${work.scriptMs} ms`);
  const trace = report.switchTrace;
  console.log(`  trace: ${trace.handlers} switch handlers, median ${trace.handlerMedianMs} ms, max ${trace.handlerMaxMs} ms; forced recalcs/layouts inside them ${trace.forcedInside} (${trace.forcedInsideMs} ms, max ${trace.forcedInsideMaxMs} ms)`);
  console.log(`  style recalcs in the traced switches: ${trace.styleRecalcs}, max ${trace.styleMaxMs} ms, ${trace.styleOver50} over 50 ms`);
  if (trace.styleTop?.length) console.log(`  longest style recalcs: ${trace.styleTop.map((recalc) => `${recalc.ms} ms ${recalc.elements ?? '?'} elements after ${recalc.after}`).join('; ')}`);
}
if (report.idleStyleMsPerMin !== undefined) console.log(`  idle (${options.idle} s, nothing clicked), for each minute: ${report.idleStyleRecalcsPerMin} style recalcs ${report.idleStyleMsPerMin} ms, layout ${report.idleLayoutMsPerMin} ms`);
if (report.clicks) {
  console.log(`  clicks: ${report.clicks.length} (${[...new Set(report.clicks)].join(', ')}); ${report.interactions} timed over 16 ms; ${report.views.length} views shown after them`);
  if (report.inpSplit) console.log(`  INP ${report.inpMs} ms (median ${report.inpMedianMs} ms; in click order ${report.inpAll.join(', ')}); the slowest (${report.inpSplit.event}): input delay ${report.inpSplit.inputDelayMs} ms, handler ${report.inpSplit.handlerMs} ms, presentation ${report.inpSplit.presentationMs} ms`);
}
for (const [resultKey, what] of [['forced', 'the whole run'], ['drawForced', 'the draw window']]) {
  const forced = report[resultKey];
  if (!forced) continue;
  console.log(`  forced recalcs/layouts in ${what}: ${forced.count} (${forced.perSec}/s, ${forced.ms} ms)`);
  for (const caller of forced.top) console.log(`    ${String(caller.n).padStart(6)} (${caller.perSec}/s, ${caller.ms} ms)  ${caller.at}`);
}
if (report.beforeDraw !== undefined) console.log(`  before the draw window: ${JSON.stringify(report.beforeDraw)}`);
if (report.note) console.log(`  note: ${report.note}`);
console.log(`  top self time${options['draw-profile'] && drawSeconds > 0 ? ' (the draw window only)' : ''}:`);
for (const entry of report.top) console.log(`    ${String(entry.ms).padStart(8)} ms  ${entry.fn}  ${entry.at}`);
if (options.keep && !options.dir) console.log(`  build kept: ${buildDirectory}`);
if (options.json) writeFileSync(options.json, JSON.stringify(report, null, 1) + '\n');
const over = checks.filter((check) => check.over);
console.log(over.length ? `✘ over budget: ${over.map((check) => check.key).join(', ')}` : '✔ in budget');
let code = over.length ? 1 : 0;
if (options.baseline) {
  const worse = compareBaseline(JSON.parse(readFileSync(options.baseline, 'utf8')));
  if (worse === null) await done(2);
  code = worse.length ? 1 : 0;
}
if (options['write-baseline']) writeBaseline(options['write-baseline']);
devtoolsSocket.close();
await done(code);

/**
 * --matrix: runs this tool once per cell (GPU / software × Tap read only / blocked × core on / off; × before / after
 * with --before), --repeat rounds in rotation, and gives one Markdown table: each number the median of the runs with
 * minimum to maximum. Gives the exit code (0; 2 when no run of a cell gave numbers).
 * Why (GPU audit 1.4, Tap #33): the matrix of 2026-12-13 ran from scratch scripts that a reboot clears; one run per
 * cell on a loaded machine was noise. Rotation puts every cell, and before next to after, under the same load.
 */
async function runMatrix() {
  const builds = options.before ? [['before', resolve(options.before)], ['after', buildDirectory]] : [[null, buildDirectory]];
  for (const [, directory] of builds) if (!existsSync(join(directory, 'index.html'))) { console.error(`no index.html in ${directory}`); return 2; }
  const cells = [];
  for (const gpu of [true, false]) for (const tap of ['read', 'blocked']) for (const core of ['on', 'off']) cells.push({ gpu, tap, core });
  const rounds = Math.max(1, Number(options.repeat) || 3);
  const out = mkdtempSync(join(tmpdir(), 'xtm-perf-matrix-'));
  temporaryPaths.push(out);
  const self = decodeURIComponent(new URL(import.meta.url).pathname);
  const pass = ['--scenario', options.scenario, '--hash', options.hash, '--to', options.to, '--size', options.size, '--wait', options.wait, '--idle', options.idle, '--rounds', options.rounds, '--clicks', options.clicks, '--draw', String(drawSeconds), ...(options['before-draw'] ? ['--before-draw', options['before-draw']] : []), ...(options['draw-profile'] ? ['--draw-profile'] : []), ...(options['budget-file'] ? ['--budget-file', options['budget-file']] : [])];
  const results = new Map(); // key → [run json]
  const key = (cell, buildLabel) => `${buildLabel ?? ''}|${cell.gpu}|${cell.tap}|${cell.core}`;
  const load = () => { try { return readFileSync('/proc/loadavg', 'utf8').split(' ')[0]; } catch { return '?'; } };
  const loads = [load()];
  const total = rounds * cells.length * builds.length;
  const started = new Date();
  let runNumber = 0;
  console.log(`matrix: ${cells.length} cells × ${builds.length} build(s) × ${rounds} rounds = ${total} runs (${options.scenario} ${options.hash}, draw ${drawSeconds} s)`);
  for (let round = 1; round <= rounds; round++) {
    for (const cell of cells) {
      for (const [buildLabel, directory] of builds) {
        const jsonPath = join(out, `${++runNumber}.json`);
        const childArguments = [self, ...pass, '--dir', directory, '--core', cell.core, '--json', jsonPath, ...(cell.gpu ? ['--gpu'] : []), ...(cell.tap === 'read' ? ['--live-read'] : [])];
        const run = spawnSync(process.execPath, childArguments, { encoding: 'utf8', timeout: Number(options.wait) + (drawSeconds + Number(options.idle) + 120) * 1000, killSignal: 'SIGINT' });
        let runResult = null;
        try { runResult = JSON.parse(readFileSync(jsonPath, 'utf8')); } catch { /* the run failed */ }
        if (runResult) { if (!results.has(key(cell, buildLabel))) results.set(key(cell, buildLabel), []); results.get(key(cell, buildLabel)).push(runResult); }
        loads.push(load());
        console.log(`  ${String(runNumber).padStart(3)}/${total} round ${round} ${cell.gpu ? 'GPU' : 'software'} ${cell.tap} core ${cell.core}${buildLabel ? ` ${buildLabel}` : ''}: ${runResult?.draw ? `${runResult.draw.fps} fps, ${runResult.draw.cpuMsPerFrame ?? '?'} ms CPU a frame` : `FAILED (exit ${run.status}${run.signal ? ` ${run.signal}` : ''}) ${(run.stderr || '').trim().split('\n').at(-1) ?? ''}`}  load ${loads.at(-1)}`);
      }
    }
  }
  /** The median (minimum to maximum) of one number over a cell's runs. Why: one run on a loaded machine is noise (S11). */
  const medianRange = (runs, pick) => {
    const numbers = runs.map(pick).filter((value) => typeof value === 'number').sort((first, second) => first - second);
    if (!numbers.length) return '–';
    const roundTenth = (value) => Math.round(value * 10) / 10;
    const median = numbers.length % 2 ? numbers[(numbers.length - 1) / 2] : (numbers[numbers.length / 2 - 1] + numbers[numbers.length / 2]) / 2;
    return `${roundTenth(median)} (${roundTenth(numbers[0])}–${roundTenth(numbers.at(-1))})`;
  };
  const renderers = new Map();
  for (const runs of results.values()) for (const runResult of runs) renderers.set(runResult.gpu ? 'GPU' : 'software', runResult.glRenderer);
  const versions = [...new Set([...results.values()].flat().map((runResult) => runResult.version).filter(Boolean))];
  const lines = [];
  lines.push(`### XTM page matrix: ${options.scenario} \`${options.hash}\`, ${options.size}, draw ${drawSeconds} s after ${options.wait} ms`);
  lines.push('');
  lines.push(`${started.toISOString().slice(0, 16).replace('T', ' ')} UTC; ${rounds} runs a cell in rotation${options.before ? ', before and after back to back' : ''}; load ${Math.min(...loads.map(Number).filter(Number.isFinite))}–${Math.max(...loads.map(Number).filter(Number.isFinite))} on ${(() => { try { return execFileSync('nproc').toString().trim(); } catch { return '?'; } })()} threads; build ${versions.join(', ') || '?'}${options.before ? ` (before ${builds[0][1]}, after ${builds[1][1]})` : ''}.`);
  lines.push(`GPU: ${renderers.get('GPU') ?? '?'}. Software: ${renderers.get('software') ?? '?'}.`);
  lines.push('Each number: the median of the runs (min–max). Tap "read only" = `--live-read` (GETs and streams, every POST failed); "blocked" = no request reaches a Tap. Core = `wbs-web-dsp.wasm` + `meter-dsp.wasm`: on with autoplay (muted), off failed.');
  lines.push('');
  lines.push(`| ${options.before ? 'build | ' : ''}Chrome | Tap | core | runs | fps | frame gap p95 ms | main ms a frame | long tasks ms | renderer % | GPU process % | CPU ms a frame |`);
  lines.push(`|${options.before ? '---|' : ''}---|---|---|---|---|---|---|---|---|---|---|`);
  let empty = 0;
  for (const cell of cells) {
    for (const [buildLabel] of builds) {
      const runs = results.get(key(cell, buildLabel)) ?? [];
      if (!runs.length) empty++;
      const drawCell = (pick) => medianRange(runs, (runResult) => (runResult.draw ? pick(runResult.draw) : undefined));
      lines.push(`| ${buildLabel ? `${buildLabel} | ` : ''}${cell.gpu ? 'GPU' : 'software'} | ${cell.tap === 'read' ? 'live, read only' : 'blocked'} | ${cell.core} | ${runs.length}/${rounds} | ${drawCell((draw) => draw.fps)} | ${drawCell((draw) => draw.gapP95Ms)} | ${drawCell((draw) => draw.mainMsPerFrame)} | ${drawCell((draw) => draw.longTasksMs)} | ${drawCell((draw) => draw.rendererPct)} | ${drawCell((draw) => draw.gpuProcessPct)} | ${drawCell((draw) => draw.cpuMsPerFrame)} |`);
    }
  }
  const markdown = lines.join('\n') + '\n';
  console.log(`\n${markdown}`);
  if (options.out) { writeFileSync(options.out, markdown); console.log(`table written: ${options.out}`); }
  if (options.json) writeFileSync(options.json, JSON.stringify(Object.fromEntries(results), null, 1) + '\n');
  return empty ? 2 : 0;
}

/** The numbers that a baseline holds. Why: the same keys are written and compared (#99, #157). */
function baselineNumbers() { return { domElements: report.domElements, longTasksMs: report.longTasks.totalMs, cls: report.cls, mainJsKB: report.mainJsKB }; }

/**
 * Compares this launch with a committed baseline: each number against the baseline plus its tolerance.
 * Why: #99: a change that builds every view at launch again must fail CI and say both numbers, now and baseline.
 * Gives the keys over the limit, or null when the baseline cannot be compared (no why, another address or size).
 */
function compareBaseline(baseline) {
  if (!baseline.why?.trim()) { console.error(`✘ ${options.baseline}: no "why" line; a baseline is changed only with a reason`); return null; }
  if ((baseline.address ?? options.hash) !== options.hash || (baseline.size ?? options.size) !== options.size) {
    console.error(`✘ ${options.baseline} was measured at ${baseline.address} ${baseline.size}, this run at ${options.hash} ${options.size}: run with --hash '${baseline.address}' --size ${baseline.size}`);
    return null;
  }
  const tolerance = typeof baseline.tolerance === 'number' ? baseline.tolerance : 0.10;
  const layoutShiftTolerance = typeof baseline.clsTolerance === 'number' ? baseline.clsTolerance : 0.02;
  const now = baselineNumbers();
  console.log(`baseline ${options.baseline} (build ${baseline.build ?? '?'}; why: ${baseline.why})`);
  const worse = [];
  for (const numberKey of Object.keys(now)) {
    if (typeof baseline[numberKey] !== 'number' || typeof now[numberKey] !== 'number') {
      console.log(`  ✘ ${numberKey.padEnd(15)} now ${now[numberKey] ?? 'not measured'}  baseline ${baseline[numberKey] ?? 'not in the file'}`);
      worse.push(numberKey);
      continue;
    }
    // the layout shift: not rounded, and an absolute tolerance (a share of a number near 0 is 0)
    const limit = numberKey === 'cls' ? baseline[numberKey] + layoutShiftTolerance : Math.round(baseline[numberKey] * (1 + tolerance));
    const bad = now[numberKey] > limit;
    if (bad) worse.push(numberKey);
    const percentChange = baseline[numberKey] ? `${now[numberKey] >= baseline[numberKey] ? '+' : ''}${Math.round((now[numberKey] / baseline[numberKey] - 1) * 100)} %` : '';
    console.log(`  ${bad ? '✘' : '✔'} ${numberKey.padEnd(15)} now ${String(now[numberKey]).padStart(7)}  baseline ${String(baseline[numberKey]).padStart(7)}  ${percentChange.padStart(7)}  limit ${numberKey === 'cls' ? `${limit.toFixed(4)} (+${layoutShiftTolerance})` : `${limit} (+${Math.round(tolerance * 100)} %)`}`);
  }
  console.log(worse.length ? `✘ over the baseline: ${worse.join(', ')}. Fix the launch, or raise the baseline with a reason:\n  node tools/perf-launch.mjs --dir BUILD --write-baseline ${options.baseline} --why "…"` : '✔ within the baseline');
  return worse;
}

/**
 * Writes this run as the new baseline, with the reason.
 * Why: Kathy's amendment to S9: the baseline is honest only when moving it is a decision with a line that says why.
 */
function writeBaseline(file) {
  const baseline = { scenario: 'launch', address: options.hash, size: options.size, tolerance: 0.10, clsTolerance: 0.02, ...baselineNumbers(), build: report.version, measured: new Date().toISOString().slice(0, 10), why: options.why.trim() };
  writeFileSync(file, JSON.stringify(baseline, null, 1) + '\n');
  console.log(`baseline written: ${file} (domElements ${baseline.domElements}, longTasksMs ${baseline.longTasksMs}, cls ${baseline.cls}, mainJsKB ${baseline.mainJsKB})`);
}
