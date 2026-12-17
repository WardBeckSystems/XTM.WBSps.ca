#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The perf budget of the XTM (#44, agreed suggestion S13): measure one scenario in headless Chrome and fail over budget.
 *
 * Why: before this tool, the user found each slow load, reflow or layout shift by hand in DevTools. This tool gives
 * the same numbers each time, so a regression (a new view, a new picker, a scan) shows before a deploy.
 *
 * What it does:
 *  - Builds the XTM into a scratch folder with source maps (`XTM_SOURCEMAP=1 vite build`), or uses `--dir`.
 *  - Serves the build on a random port. Starts its own Chrome on a random DevTools port with a fresh profile.
 *  - Blocks every request to the Audio Tap (`:8467` and all loopback addresses) by default. `--live` lets them through.
 *    `--live-read` lets the GETs and the streams (EventSource) through and fails every other request (POST, PUT, …),
 *    so the page reads the live Tap and changes nothing in it; it prints each request it failed (#103).
 *  - Records a CPU profile, the long tasks, the layout shifts (CLS), the element count, the render-blocking CSS,
 *    the style and layout time, and the bytes from the Tap (`/api/stream/flow` and all).
 *  - Prints the top self-time functions, mapped through the source map to `src/` file and line.
 *  - Exits 1 when a number is over budget, 0 when all are in budget, 2 on a usage or start error.
 *
 * Scenarios (only 'clicks' clicks keys, and only the keys that change the view; none touches ENGAGE, POWER or START):
 *  - launch     load the address and wait.
 *  - tab        after launch, change the address to another view (`--to`) and time the switch.
 *  - switches   after launch, open each view of `--to` (a comma list) once, then go round them `--rounds` times and
 *               time each switch again: the median and the max (#86: a view that was shown before switches in under 50 ms).
 *  - fader      after launch, open #faders, move one fader level to its own value (no change) and time the release.
 *  - placement  after launch, open #places and pick another place with the `xtm-pick` event; time the rebuild.
 *  - clicks     after launch, click the footer's drop-up keys and the side panels' group keys (real mouse clicks through
 *               DevTools, `--clicks` of them), and read the browser's Event Timing entries: the INP (the slowest click
 *               to its next paint) and its split: input delay, handler, presentation (#75). These keys only change
 *               the view; the scenario never clicks a key whose name says ENGAGE, POWER, START or ON.
 *  With the Tap blocked (the default) `fader` and `placement` time only the page. With `--live` the page also
 *  talks to the Tap: the placement pick then changes the Tap's place. Use `--live` only when that is safe.
 *  `--live-read` (#103) measures the real launch with the live Tap's answers and changes nothing in it: the GETs, HEADs
 *  and EventSource streams go through; every other request of the page, to any address, fails and is listed by method and
 *  path (the page POSTs its state in its first seconds: /api/sports, /api/places, /api/ltc with "power": true). A
 *  WebSocket is blocked too (DevTools Fetch does not see its messages, and /api/ingest sends audio into the Tap).
 *  The Tap logs every POST with its origin (`journalctl --user -u ward-beck-audio-tap | grep 'POST .* 127.0.0.1:<port>'`):
 *  after a --live-read run it shows none from the page's address. Here `fader` and `placement` time only the page.
 *  `--tap-port N` sends the page's Tap requests (:8467) to a second Tap on port N instead (#43): a dry-run Tap beside
 *  the live one, so `fader` and `placement` time the page with real answers and the live Tap is not touched.
 *  Start that Tap with its own state (all in a scratch folder):
 *     WBS_PORT=18467 WBS_DRY_RUN=1 WBS_SHM_BASE=$T/mxl WBS_CONFIG=$T/tap.json WBS_LOG_FILE=$T/tap.log WBS_SDP_DIR= \
 *     WBS_PANEL_PORTS=0 WBS_NMOS_PORT=19012 WBS_NO_BROWSER=1 target/release/ward-beck-audio-tab --no-browser --site off
 *
 * Budgets (exit 1 over; change them with --budget-file FILE, a JSON object with some of these keys):
 *   firstFrameMs 1500 (launch: the 'xtm-first-frame' mark of the first frame-loop tick, from the start of the page;
 *   #101: the needles move before the device scan answers), domElements 15000 (launch), longTasksMs 400 (launch, total), cls 0.05, criticalCssKB 150 (render-blocking CSS,
 *   not compressed), pickerOptions 3 (the most <option>s in one closed receiver picker, #38: the flow list is copied
 *   in only when a picker opens; meaningful with --live, where the Tap lists its flows), tabMs 100, switchMs 50 (median, to the next frame), switchTaskMs 50 (median of the switch's own task, from the
 *   trace), switchForcedMaxMs 5 (the longest forced style recalc or layout inside a switch's task), switchStyleMaxMs 50
 *   (#76: the longest style recalc of any kind in the traced switches, forced or in the frame), idleStyleMsPerMin 2000
 *   (#76: the style recalc time of the page when nothing is clicked, for each minute, measured over `--idle` seconds
 *   after the switches; with the Tap blocked no poll answers, so use --tap-port for the real idle), faderReleaseMs 16, placementMs 100, flowKBps 20 (idle, only with --live, --live-read or --tap-port),
 *   inpMs 200 (the slowest click to its next paint, 'clicks'), tabCls 0.05 (the layout shifts in the 2.5 s after the
 *   'tab' switch: a change of address is not input, so its shifts count, #73), mainJsKB 1200 (#100: the raw size of the
 *   launch JS: the main-*.js that index.html loads and the chunks it preloads with it; every scenario), tabBuiltMs 300 (#100: 'tab', from the change of
 *   address to the end of the last view build that it started, its code loaded with import(): the 'xtm-mounted' mark
 *   of src/app/lazy-mount.ts),
 *   idleFrameMs 8 (#105, agreed suggestion S11: a frame with no change, measured with the Tap blocked, 5 s after
 *   launch, every scenario; the median of 15 frames, each from its start (the requestAnimationFrame time) to the end
 *   of its drawing (a task queued from the frame). Why from the frame's start and not from a task: the time to the
 *   next frame holds up to 16.7 ms of waiting for the screen, so an empty page would pass and fail by chance. It is
 *   what every click and every needle waits behind. Not measured with --live, --live-read or --tap-port).
 *
 * Drawing (GPU audit 1.2, XTM #109; 1.4, Tap #33):
 *  - Chrome draws in software by default (`--disable-gpu`: software raster, SwiftShader WebGL), as CI does, and every
 *    budget and baseline so far is software. `--gpu` draws the way the user's Chrome does: ANGLE on the desktop GL
 *    (`--use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu-rasterization`); on Linux with the NVIDIA
 *    driver Chrome gets `__EGL_VENDOR_LIBRARY_FILENAMES=.../10_nvidia.json` (without it gl-egl picks the AMD iGPU).
 *    The report header prints the WebGL renderer (UNMASKED_RENDERER_WEBGL), read on about:blank before the page loads.
 *  - `--core on|off`: the page's own DSP core, `wbs-web-dsp.wasm` (inserts) and `meter-dsp.wasm` (meters). on: both
 *    load and autoplay is allowed (muted), so the audio engine may start without a click; off: both .wasm requests
 *    fail. Without --core the page loads as before (WASM allowed, no autoplay).
 *  - `--draw S`: after the scenario, S seconds of drawing with nothing clicked: frames a second (requestAnimationFrame),
 *    the main thread's task time a frame, the long tasks, and (Linux, /proc) the CPU % of Chrome's renderer and GPU
 *    process and their CPU ms a frame.
 *  - `--matrix`: runs this tool once per cell, GPU / software × Tap read only (--live-read) / blocked × core on / off,
 *    `--repeat` times (default 3), with `--draw` (default 8 s), and writes one Markdown table: each cell the median of
 *    the runs with min–max. `--before DIR` adds a second build: each cell then runs before and after back to back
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
 * Writes:  a scratch build in the OS temp folder (removed afterwards unless --keep); --json FILE; --write-baseline FILE
 * Needs:   Node 22+, google-chrome or chromium (or CHROME=/path), python3 (serves the build)
 *
 * Usage:
 *     node tools/perf-launch.mjs --help
 *     node tools/perf-launch.mjs                                   # launch, #fadersroute+b=openfield, own build
 *     node tools/perf-launch.mjs --dir dist --scenario tab --to '#coms'
 *     node tools/perf-launch.mjs --dir dist --scenario switches --to '#routing,#discovery,#filters' --rounds 4
 *     node tools/perf-launch.mjs --dir dist --scenario clicks --size 1920x1080 --clicks 16
 *     node tools/perf-launch.mjs --dir dist --live-read                 # the real launch, live Tap answers, no POST
 *     node tools/perf-launch.mjs --dir /tmp/build --budget-file /tmp/loose.json --json /tmp/perf.json
 *     node tools/perf-launch.mjs --dir /tmp/build --baseline docs/perf-baseline.json         # the CI ratchet
 *     node tools/perf-launch.mjs --dir /tmp/build --write-baseline docs/perf-baseline.json --why "COMS built at launch (#nn)"
 *     node tools/perf-launch.mjs --gpu --scenario launch                # drawn on the GPU; prints the GL renderer
 *     nice -n 19 node tools/perf-launch.mjs --matrix --dir /tmp/after --before /tmp/base --hash '#data' --out /tmp/matrix.md
 *
 * Related: tools/screenshot.mjs in WBSps.ca (the same Chrome start), docs/PERFORMANCE.md (the plan and the rules), deploy.py
 */
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');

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
  --idle S         seconds of idle traffic for the flow rate (--live, --live-read, --tap-port) and of the idle
                   style recalc time ('switches') (default 10)
  --live           let the page talk to the Audio Tap on :8467 (default: every request to it is blocked)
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

const { values: o } = parseArgs({
  options: {
    scenario: { type: 'string', default: 'launch' }, dir: { type: 'string' }, hash: { type: 'string', default: '#fadersroute+b=openfield' },
    to: { type: 'string', default: '#coms' }, size: { type: 'string', default: '1600x1000' }, wait: { type: 'string', default: '9000' },
    idle: { type: 'string', default: '10' }, rounds: { type: 'string', default: '3' }, clicks: { type: 'string', default: '16' }, live: { type: 'boolean' }, 'live-read': { type: 'boolean' }, 'tap-port': { type: 'string' }, 'budget-file': { type: 'string' }, top: { type: 'string', default: '15' },
    json: { type: 'string' }, baseline: { type: 'string' }, 'write-baseline': { type: 'string' }, why: { type: 'string' }, keep: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    gpu: { type: 'boolean' }, core: { type: 'string' }, draw: { type: 'string' }, matrix: { type: 'boolean' }, repeat: { type: 'string', default: '3' }, before: { type: 'string' }, out: { type: 'string' }, 'before-draw': { type: 'string' }, 'draw-profile': { type: 'boolean' }, 'forced-trace': { type: 'boolean' },
  },
});
if (o.help) { console.log(HELP); process.exit(0); }
if (!['launch', 'tab', 'switches', 'fader', 'placement', 'clicks'].includes(o.scenario)) { console.error(HELP); process.exit(2); }
if ((o.baseline || o['write-baseline']) && o.scenario !== 'launch') { console.error('--baseline and --write-baseline are for the launch scenario'); process.exit(2); }
if (o['write-baseline'] && !o.why?.trim()) { console.error('--write-baseline needs --why "the reason the baseline changes" (#99)'); process.exit(2); }
if (o.core !== undefined && !['on', 'off'].includes(o.core)) { console.error('--core takes on or off'); process.exit(2); }
if (o.matrix && (o.gpu || o.core || o.live || o['live-read'] || o['tap-port'] || o.baseline || o['write-baseline'])) { console.error('--matrix sets --gpu, --core and the Tap mode itself: not with --gpu, --core, --live, --live-read, --tap-port or a baseline'); process.exit(2); }
if (o['forced-trace'] && o.scenario === 'switches') { console.error('--forced-trace is not for the switches scenario (it traces the switches itself)'); process.exit(2); }
if (!o.matrix && (o.before || o.out)) { console.error('--before and --out are for --matrix'); process.exit(2); }
/** The draw window in seconds (0: none). Why: the matrix compares drawing, so it measures one by default (8 s). */
const drawSecs = Number(o.draw ?? (o.matrix ? 8 : 0));
if (!Number.isFinite(drawSecs) || drawSecs < 0) { console.error('--draw takes seconds'); process.exit(2); }
/**
 * The Chrome flags of the drawing mode. Why (GPU audit 1.2): --disable-gpu measures software raster only; the user's
 * Chrome draws with the GPU (ANGLE on the desktop GL). The software mode stays the default, as CI has no GPU.
 */
const GPU_ARGS = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
const NVIDIA_EGL = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json';
/** Chrome's environment: with --gpu on Linux with the NVIDIA driver, its EGL vendor file (else gl-egl takes the iGPU). */
const chromeEnv = o.gpu && process.platform === 'linux' && existsSync(NVIDIA_EGL) && existsSync('/proc/driver/nvidia')
  ? { ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: NVIDIA_EGL } : process.env;
/** The DSP core's WASM files (GPU audit 1.4, "core"). Why: --core off fails them, so the page runs without its DSP. */
const CORE_WASM = /(meter-dsp|wbs-web-dsp)[^/]*\.wasm$/;

const tapPort = o['tap-port'] ? Number(o['tap-port']) : null;
if (tapPort !== null && (!Number.isInteger(tapPort) || tapPort < 1 || tapPort > 65535 || tapPort === 8467 || o.live)) {
  console.error('--tap-port takes a port other than 8467, and not with --live'); process.exit(2);
}
const liveRead = Boolean(o['live-read']);
if (liveRead && (o.live || tapPort !== null)) { console.error('--live-read is a mode of its own: not with --live or --tap-port'); process.exit(2); }
/** True when the page can reach a Tap (the live one, read only, or a dry-run one). Why: the idle traffic is counted only then. */
const tapReach = Boolean(o.live) || liveRead || tapPort !== null;
const budget = { ...BUDGET, ...(o['budget-file'] ? JSON.parse(readFileSync(o['budget-file'], 'utf8')) : {}) };
const port = () => 20000 + Math.floor(Math.random() * 20000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chromeBin = process.env.CHROME || ['google-chrome', 'chromium', 'chromium-browser', 'google-chrome-stable']
  .find((b) => { try { execFileSync('which', [b], { stdio: 'ignore' }); return true; } catch { return false; } });
if (!chromeBin) { console.error('no Chrome found (set CHROME=/path/to/chrome)'); process.exit(2); }

const procs = [];
const temps = [];
/**
 * Stops Chrome and the server, then removes the profile and the scratch build.
 * Why: other sessions run Chrome and servers on this machine; this tool leaves nothing running and no files behind.
 */
const cleanup = async () => {
  for (const p of procs) { try { p.kill('SIGTERM'); } catch { /* gone */ } }
  await Promise.all(procs.map((p) => (p.exitCode !== null || p.signalCode ? null : new Promise((r) => { p.once('exit', r); setTimeout(r, 3000); }))));
  for (const t of temps) { try { rmSync(t, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the OS clears it */ } }
};
/** Cleans up and exits with the code. Why: every exit path must stop Chrome and the server. */
const done = async (code) => { await cleanup(); process.exit(code); };
process.on('SIGINT', () => done(130));

// 1. The build: a scratch folder with source maps, so that the top functions map back to src/.
let dir = o.dir ? resolve(o.dir) : null;
if (!dir) {
  dir = mkdtempSync(join(tmpdir(), 'xtm-perf-build-'));
  if (!o.keep) temps.push(dir);
  console.log(`building into ${dir} …`);
  const b = spawnSync('npx', ['vite', 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, env: { ...process.env, XTM_SOURCEMAP: '1' }, encoding: 'utf8' });
  if (b.status !== 0) { console.error(`build failed:\n${b.stderr}\n${b.stdout}`); await done(2); }
}
if (!existsSync(join(dir, 'index.html'))) { console.error(`no index.html in ${dir}`); await done(2); }
if (o.matrix) await done(await runMatrix());
/**
 * The raw size of the launch JS in kB (1024 bytes): the entry chunk (the module script of index.html, main-*.js) and
 * the chunks that index.html preloads with it (<link rel="modulepreload">), which launch loads too.
 * Why: #100 (Kathy's amendment): bytes are the cheapest number to measure and the easiest to lose again. A view class
 * imported at the top of src/app.ts puts its code back into the launch JS; the budget shows it. The preloads count:
 * the bundler can move launch code from main-*.js into a shared chunk, and launch still loads it.
 */
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const fileKB = (src) => { const f = join(dir, src.replace(/^\.?\//, '')); return existsSync(f) ? statSync(f).size / 1024 : 0; };
const entrySrc = html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/)?.[1];
const preloads = [...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
const entryJsKB = entrySrc ? Math.round(fileKB(entrySrc)) : null;
const mainJsKB = entrySrc ? Math.round(fileKB(entrySrc) + preloads.reduce((a, p) => a + fileKB(p), 0)) : null;

// 2. Serve it and start Chrome. Blocked mode: every loopback request that is not for this server (the Tap on :8467,
// NMOS :9013/:9014, ST 2138 :9015, …) is blocked, so the measure cannot reach the live Tap.
const sp = port(), dp = port();
const [w, h] = o.size.split('x').map(Number);
procs.push(spawn('python3', ['-m', 'http.server', String(sp), '--bind', '127.0.0.1', '--directory', dir], { stdio: 'ignore' }));
const profile = mkdtempSync(join(tmpdir(), 'xtm-perf-profile-'));
temps.push(profile);
const chromeArgs = ['--headless=new', ...(o.gpu ? GPU_ARGS : ['--disable-gpu']), ...(o.core === 'on' ? ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] : []), '--no-first-run', `--user-data-dir=${profile}`, `--remote-debugging-port=${dp}`, `--window-size=${w},${h}`];
procs.push(spawn(chromeBin, [...chromeArgs, 'about:blank'], { stdio: 'ignore', env: chromeEnv }));

let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${dp}/json`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ }
}
if (!target) { console.error('Chrome did not start'); await done(2); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const tapBytes = { flow: 0, all: 0 };
/** The idle Tap bytes of each path (no query), for the top list. Why: the total alone does not name the big target (#42). */
const tapByPath = new Map();
const reqUrl = new Map();
let blocked = 0;
/**
 * --live-read: each request that was failed because it is not a read, as "METHOD host:port/path" → count.
 * Why: Adam's amendment to S7: a block that is silent hides what the page tried to change; the list says it.
 */
const writesBlocked = new Map();
/** The methods that --live-read lets through. Why: they only read (OPTIONS is the CORS question before a request). */
const READS = new Set(['GET', 'HEAD', 'OPTIONS']);
let counting = false;
/** --core off: the WASM paths that were failed. Why: the report says the core was really kept out. */
const coreBlocked = new Set();
/** The events of the trace of the 'switches' scenario, and the end of that trace. */
const traceEvents = [];
let traceDone = null;
/** Sends one DevTools command and waits for its answer. Why: every step of the measure is a DevTools command. */
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params }));
});
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
  // The Tap traffic: the bytes of each answer from :8467, counted only in the idle window.
  if (m.method === 'Network.requestWillBeSent') reqUrl.set(m.params.requestId, m.params.request.url);
  else if (m.method === 'Tracing.dataCollected') traceEvents.push(...m.params.value);
  else if (m.method === 'Tracing.tracingComplete') traceDone?.();
  else if (m.method === 'Network.dataReceived' && counting) {
    const u = reqUrl.get(m.params.requestId) ?? '';
    if (/:8467\//.test(u) || (tapPort !== null && u.includes(`:${tapPort}/`))) {
      const n = m.params.encodedDataLength || m.params.dataLength;
      tapBytes.all += n;
      if (u.includes('/api/stream/flow')) tapBytes.flow += n;
      const path = new URL(u).pathname;
      tapByPath.set(path, (tapByPath.get(path) ?? 0) + n);
    }
  } else if (m.method === 'Network.loadingFailed' && m.params.blockedReason) blocked++;
  else if (m.method === 'Fetch.requestPaused') {
    // A request to a loopback address on another port than this server fails; all other requests go on.
    const u = new URL(m.params.request.url);
    // --core off: the DSP core's WASM fails, in every Tap mode (before the read/write rule: it is a GET of this server).
    if (o.core === 'off' && CORE_WASM.test(u.pathname)) {
      coreBlocked.add(u.pathname);
      void send('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      return;
    }
    if (o.live) { void send('Fetch.continueRequest', { requestId: m.params.requestId }).catch(() => {}); return; }
    // --live-read: a read goes on to its address (the live Tap too); anything else fails, to every address, and is listed.
    if (liveRead) {
      const method = m.params.request.method;
      const read = READS.has(method);
      if (!read) { const k = `${method} ${u.host}${u.pathname}`; writesBlocked.set(k, (writesBlocked.get(k) ?? 0) + 1); }
      void send(read ? 'Fetch.continueRequest' : 'Fetch.failRequest', read ? { requestId: m.params.requestId } : { requestId: m.params.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      return;
    }
    const tap = /^(127\.\d+\.\d+\.\d+|localhost|\[::1\]|0\.0\.0\.0)$/.test(u.hostname) && u.port !== String(sp);
    // --tap-port: a request for the Tap goes to the dry-run Tap; the page still thinks it talks to :8467.
    if (tap && tapPort !== null && u.port === '8467') {
      u.hostname = '127.0.0.1'; u.port = String(tapPort);
      void send('Fetch.continueRequest', { requestId: m.params.requestId, url: u.href }).catch(() => {});
      return;
    }
    if (tap) blocked++;
    void send(tap ? 'Fetch.failRequest' : 'Fetch.continueRequest', tap ? { requestId: m.params.requestId, errorReason: 'BlockedByClient' } : { requestId: m.params.requestId }).catch(() => {});
  }
};
await new Promise((r) => { ws.onopen = r; });

/**
 * Runs an expression in the page and gives its value.
 * Why: the counts (elements, long tasks, layout shifts, CSS) are read in the page itself.
 */
const evalPage = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
};

/**
 * The WebGL renderer of this Chrome (UNMASKED_RENDERER_WEBGL), read on about:blank before the page loads; the context is
 * dropped at once. Why (GPU audit 1.2): a number is meaningful only with the drawing that made it, GPU or SwiftShader.
 */
const glRenderer = await evalPage(`(()=>{try{const c=document.createElement('canvas').getContext('webgl');if(!c)return 'no WebGL';
  const x=c.getExtension('WEBGL_debug_renderer_info');const v=x?c.getParameter(x.UNMASKED_RENDERER_WEBGL):c.getParameter(c.RENDERER);
  c.getExtension('WEBGL_lose_context')?.loseContext();return v}catch(e){return 'WebGL error: '+e}})()`).catch((e) => `unknown (${e.message})`);
await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
await send('Network.enable');
if (liveRead) {
  // Fetch sees every HTTP request (fetch, XHR, EventSource, beacons) with its method; a WebSocket is blocked by URL.
  await send('Network.setBlockedURLs', { urls: ['ws://*', 'wss://*'] });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
} else if (tapPort !== null) {
  // Fetch moves the HTTP requests (fetch, EventSource) to the dry-run Tap; a WebSocket is not seen by Fetch, so it is blocked.
  await send('Network.setBlockedURLs', { urls: ['ws://*', 'wss://*'] });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
} else if (!o.live) {
  // The URL patterns block the Tap's ports (WebSockets too) and the other loopback names; Fetch blocks every other port on 127.0.0.1.
  await send('Network.setBlockedURLs', { urls: ['*://localhost*', '*://[::1]*', '*://0.0.0.0*', '*:8467*', '*:9013*', '*:9014*', '*:9015*'] });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
} else if (o.core === 'off') {
  // --live with --core off: Fetch sees only the .wasm requests, to fail the core's.
  await send('Fetch.enable', { patterns: [{ urlPattern: '*.wasm*' }] });
}
await send('Page.enable');
await send('Performance.enable');

/** The page's age at which the idle frame is measured (#105). Why: S11 names one time, 5 s after launch. */
const IDLE_FRAME_AT_MS = 5000;
/**
 * Measures 15 frames with no change in a row: each from its start (the requestAnimationFrame time) to a task queued
 * from it (the frame is drawn then). Gives the median, the max, the list and, for the older number, the time to the next
 * frame from a task (the way `timeIt` measures, waiting for the screen included).
 * Why: #105: a frame that costs 20 ms with nothing changing is what each click and each needle waits behind.
 */
async function idleFrames() {
  const l = await evalPage(`(async()=>{const d=[];for(let i=0;i<15;i++)d.push(await new Promise(f=>requestAnimationFrame(ts=>{const c=new MessageChannel();c.port1.onmessage=()=>f(Math.round((performance.now()-ts)*10)/10);c.port2.postMessage(0)})));return d})()`);
  const next = await evalPage(`(async()=>{const t0=performance.now();await new Promise(f=>requestAnimationFrame(()=>{const c=new MessageChannel();c.port1.onmessage=f;c.port2.postMessage(0)}));return Math.round((performance.now()-t0)*10)/10})()`);
  const s = [...l].sort((a, b) => a - b);
  return { idleFrames: l, idleFrameMs: s[Math.floor(s.length / 2)], idleFrameMaxMs: s[s.length - 1], idleFrameNextMs: next };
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
const FORCED_CATS = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.stack', 'blink.user_timing'];
if (o['forced-trace']) await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: FORCED_CATS } });
const forcedFrom = Date.now();
await send('Page.navigate', { url: `http://127.0.0.1:${sp}/index.html${o.hash}` });
const navigatedAt = Date.now();
/** The age of the page in ms (from the navigation). Why: the idle frame is measured at one age, 5 s (#105). */
const pageAge = () => Date.now() - navigatedAt;
const r = {};
// #105 (S11, Kathy's amendment): the conditions are fixed or the number argues with itself: the Tap blocked, 5 s after launch.
if (!o.live && !liveRead && tapPort === null) {
  await sleep(Math.max(0, IDLE_FRAME_AT_MS - pageAge()));
  Object.assign(r, await idleFrames());
}
await sleep(Math.max(0, Number(o.wait) - pageAge()));

/** Counts the long tasks after a time (ms on the page clock). Why: each scenario has its own window. */
const longTasks = (from = 0) => evalPage(`(()=>{const l=__perf.lt.filter(x=>x[0]>=${from});return {count:l.length,totalMs:Math.round(l.reduce((a,b)=>a+b[1],0)),maxMs:Math.round(Math.max(0,...l.map(x=>x[1])))}})()`);
/**
 * Times a change in the page: from the start of FN to the frame after it is drawn.
 * Why: a release or a pick is fast only when its work and its next frame are done; the sync part alone hides a rebuild in the frame.
 */
/**
 * Counts the elements the page makes (added with their children) from now until `madeRead()`.
 * Why: #43 asks that a fader release and a Tap poll with no change re-create no elements; an update in place adds none.
 */
const madeStart = () => evalPage(`(()=>{__perf.made=0;__perf.parsed=0;if(!__perf.mk){const mk=__perf.mk=document.createElement.bind(document);document.createElement=(t,...a)=>{if(__perf.mo&&String(t).toLowerCase()==='template')__perf.parsed++;return mk(t,...a)}}__perf.where={};__perf.mo?.disconnect();__perf.mo=new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)if(n.nodeType===1){const k=(m.target.id||m.target.className?.baseVal||m.target.className||m.target.nodeName)+' > '+n.nodeName.toLowerCase()+(n.classList?.[0]?'.'+n.classList[0]:'');__perf.where[k]=(__perf.where[k]||0)+1;__perf.made+=1+n.getElementsByTagName('*').length}});
  __perf.mo.observe(document,{childList:true,subtree:true});return true})()`);
/**
 * Stops the count of `madeStart` and gives it: the elements made, and the HTML parsed (each <template>: a patchRack
 * that parses the rack). Why the second: a count that a busy machine does not change, as the times do.
 */
const madeRead = async () => {
  const m = await evalPage(`(()=>{__perf.mo?.disconnect();__perf.mo=null;return {made:__perf.made,parsed:__perf.parsed,where:Object.entries(__perf.where).sort((a,b)=>b[1]-a[1]).slice(0,5)}})()`);
  (r.madeWhere ??= []).push(...m.where.map(([k, n]) => `${n}× ${k}`));
  return m;
};
const timeIt = (fn) => evalPage(`(async()=>{const t0=performance.now();const r=(${fn})();if(r===false)return null;await new Promise(f=>requestAnimationFrame(()=>{const c=new MessageChannel();c.port1.onmessage=f;c.port2.postMessage(0)}));return Math.round((performance.now()-t0)*10)/10})()`);

Object.assign(r, { mainJsKB, entryJsKB, preloadChunks: preloads.length, scenario: o.scenario, address: o.hash, live: Boolean(o.live), liveRead, tapPort, gpu: Boolean(o.gpu), glRenderer, core: o.core ?? null, version: (() => { try { return JSON.parse(readFileSync(join(dir, 'version.json'), 'utf8')).version; } catch { return null; } })() });
const launch = await evalPage(`(()=>{
  const css=performance.getEntriesByType('resource').filter(e=>e.renderBlockingStatus==='blocking'&&/\\.css(\\?|$)/.test(e.name));
  return {domElements:document.getElementsByTagName('*').length,
    pickerOptions:Math.max(0,...[...document.querySelectorAll('select.ir-rx-pick')].map(s=>s.children.length)),
    cls:+__perf.ls.reduce((a,b)=>a+b[1],0).toFixed(4),
    shifts:__perf.ls.filter(x=>x[1]>=0.01).map(x=>({at:Math.round(x[0]),value:+x[1].toFixed(4),nodes:x[2]})),
    criticalCssKB:Math.round(css.reduce((a,e)=>a+(e.decodedBodySize||e.encodedBodySize||0),0)/1024),
    firstFrameMs:(m=>m?Math.round(m.startTime):null)(performance.getEntriesByName('xtm-first-frame','mark')[0])}})()`);
Object.assign(r, launch, { longTasks: await longTasks(0) });

// 3. The scenario after launch. Each one changes the address or sends an event; 'clicks' clicks view keys only.
const pageNow = () => evalPage('performance.now()');
/**
 * Waits until the page had no long task for 1 s (at most 15 s).
 * Why: a view that just opened still fits its racks; a time taken then measures that work, not the change.
 */
const settle = async () => {
  for (let i = 0; i < 30; i++) {
    if (await evalPage(`(()=>{const n=performance.now();return n>1000&&!__perf.lt.some(x=>x[0]+x[1]>n-1000)})()`)) break;
    await sleep(500);
  }
  // The time to the next frame with no change: when it is long, the page is busy by itself and the scenario's time includes that.
  r.settledFrameMs = await timeIt('()=>{}');
};
if (o.scenario === 'tab') {
  await settle();
  const from = await pageNow();
  r.tabMs = await timeIt(`()=>{location.hash=${JSON.stringify(o.to)}}`);
  await sleep(2000);
  // #100: a view's code loads on its first show; the build ends after the first frame. The last 'xtm-mounted' mark
  // after the switch is the end of the last build that the switch started. None: no view was built (built already).
  r.tabBuiltMs = await evalPage(`(()=>{const m=performance.getEntriesByName('xtm-mounted','mark').filter(e=>e.startTime>=${from});
    return m.length?Math.round(Math.max(...m.map(e=>e.startTime))-${from}):undefined})()`);
  // the code chunks that the switch fetched: their count, size and the end of the last one (the rest of tabBuiltMs is the build)
  r.tabChunks = await evalPage(`(()=>{const l=performance.getEntriesByType('resource').filter(e=>e.startTime>=${from}&&/\\.js(\\?|$)/.test(e.name));
    return {count:l.length,kB:Math.round(l.reduce((a,e)=>a+(e.decodedBodySize||0),0)/1024),loadedMs:l.length?Math.round(Math.max(...l.map(e=>e.responseEnd))-${from}):0}})()`);
  r.tabLongTasks = await longTasks(from);
  // #73: the shifts after the switch (the rack of the new view filling in), with the nodes that moved.
  Object.assign(r, await evalPage(`(()=>{const l=__perf.ls.filter(x=>x[0]>=${from});
    return {tabCls:+l.reduce((a,b)=>a+b[1],0).toFixed(4),tabShifts:l.filter(x=>x[1]>=0.01).map(x=>({at:Math.round(x[0]-${from}),value:+x[1].toFixed(4),nodes:x[2]}))}})()`));
  r.to = o.to;
} else if (o.scenario === 'switches') {
  // The first visit of each view builds it (lazy mount) and fits its racks the first time: not timed.
  const views = o.to.split(',').map((x) => x.trim()).filter(Boolean);
  for (const v of views) { await evalPage(`location.hash=${JSON.stringify(v)}`); await sleep(1500); }
  await settle();
  // The work of the browser in the timed switches, for each switch: less noisy than the time on a busy machine.
  const perf = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const m0 = await perf();
  await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing'] } });
  const times = [];
  for (let k = 0; k < Number(o.rounds); k++) {
    for (const v of views) {
      times.push(await timeIt(`()=>{location.hash=${JSON.stringify(v)}}`));
      await sleep(400);
    }
  }
  const traced = new Promise((f) => { traceDone = f; });
  await send('Tracing.end');
  await traced;
  r.switchTrace = switchTrace(traceEvents);
  const m1 = await perf(), n = times.length || 1;
  const each = (k, ms) => Math.round(((m1[k] ?? 0) - (m0[k] ?? 0)) * (ms ? 1000 : 1) / n * 10) / 10;
  r.switchWork = { layouts: each('LayoutCount'), styleRecalcs: each('RecalcStyleCount'), layoutMs: each('LayoutDuration', true), styleMs: each('RecalcStyleDuration', true), scriptMs: each('ScriptDuration', true) };
  const sorted = [...times].sort((a, b) => a - b);
  r.switchMs = sorted[Math.floor(sorted.length / 2)] ?? null;
  r.switchMaxMs = sorted.at(-1) ?? null;
  r.switchTimes = times;
  r.to = o.to;
} else if (o.scenario === 'fader') {
  await evalPage(`location.hash='#faders'`);
  await sleep(1000);
  await settle();
  // The move: the level is set to its own value, so the page does the work of a move and the level stays the same.
  const moved = await evalPage(`(()=>{const f=[...document.querySelectorAll('#fadersStage input[data-mf="lvl"]')].find(x=>x.offsetParent);if(!f)return false;__perf.f=f;
    f.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));for(let i=0;i<5;i++)f.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
  await sleep(500);
  // The release alone is timed: the pointer up and the change that a range input sends when it is let go.
  // The work of the browser (script + style + layout) in the release, and in a frame with no change just before it:
  // on a busy machine the time to the next frame swings with other work; the difference of the two is the release's own.
  const work = async () => { const m = Object.fromEntries((await send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return ((m.ScriptDuration ?? 0) + (m.RecalcStyleDuration ?? 0) + (m.LayoutDuration ?? 0)) * 1000; };
  let w0 = await work();
  await timeIt('()=>{}');
  r.idleFrameWorkMs = Math.round((await work()) - w0);
  await madeStart();
  w0 = await work();
  r.faderReleaseMs = moved ? await timeIt(`()=>{const f=__perf.f;f.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}))}`) : null;
  r.faderReleaseWorkMs = Math.round((await work()) - w0);
  if (r.faderReleaseMs === null) r.note = 'no fader level on #faders';
  await sleep(500);
  ({ made: r.faderReleaseMade, parsed: r.faderReleaseParsed } = await madeRead());
} else if (o.scenario === 'placement') {
  await evalPage(`location.hash='#places'`);
  await sleep(1000);
  await settle();
  const from = await pageNow();
  r.placementMs = await timeIt(`()=>{const ks=[...new Set([...document.querySelectorAll('[data-pick]')].map(b=>b.dataset.pick))];const now=localStorage.getItem('xtm.places.pick')||ks[0];
    const k=ks.find(x=>x!==now);if(!k)return false;
    dispatchEvent(new CustomEvent('xtm-pick',{detail:{view:'places',field:k}}))}`);
  if (r.placementMs === null) r.note = 'no place to pick (no [data-pick] keys)';
  await sleep(1000);
  r.placementLongTasks = await longTasks(from);
  // The second pick of the same place changes nothing: it must make no element (#43: no change, no rebuild).
  await madeStart();
  await evalPage(`dispatchEvent(new CustomEvent('xtm-pick',{detail:{view:'places',field:localStorage.getItem('xtm.places.pick')||''}}))`);
  await sleep(1000);
  ({ made: r.placementSameMade, parsed: r.placementSameParsed } = await madeRead());
} else if (o.scenario === 'clicks') {
  await settle();
  r.clicks = await clickKeys(Number(o.clicks));
  await sleep(1500);
  Object.assign(r, await inp());
}

/**
 * The CPU seconds of this Chrome's processes by type (browser, renderer, gpu-process, utility, …), from /proc.
 * Why: with the GPU the drawing moves from the renderer to the GPU process; the page's own numbers do not see that.
 * Null off Linux.
 */
function chromeCpu() {
  if (process.platform !== 'linux') return null;
  let pids = [];
  try { pids = execFileSync('pgrep', ['-f', profile]).toString().trim().split('\n'); } catch { return null; }
  const out = {};
  for (const pid of pids) {
    try {
      const type = (readFileSync(`/proc/${pid}/cmdline`, 'utf8').match(/--type=([\w-]+)/) ?? [, 'browser'])[1];
      const st = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ');
      out[type] = (out[type] ?? 0) + (Number(st[11]) + Number(st[12])) / 100; // utime + stime, USER_HZ 100
    } catch { /* gone */ }
  }
  return out;
}

/**
 * Measures S seconds of drawing: the frames (requestAnimationFrame callbacks, a second), the frame gaps (p50 / p95),
 * the main thread's task time a frame (DevTools TaskDuration), the long tasks, and Chrome's CPU by process.
 * Why (GPU audit 1.4): the matrix compares GPU and software drawing; a launch number does not show the steady cost.
 */
async function drawWindow(secs) {
  const m0 = await metricsNow(), c0 = chromeCpu(), t0 = Date.now(), from = await pageNow();
  const gaps = await evalPage(`new Promise(f=>{const g=[];let last=0;const end=performance.now()+${secs * 1000};
    const k=t=>{if(last)g.push(t-last);last=t;if(t<end)requestAnimationFrame(k);else f(g)};requestAnimationFrame(k)})`);
  const m1 = await metricsNow(), c1 = chromeCpu(), wall = (Date.now() - t0) / 1000;
  const frames = gaps.length, s = [...gaps].sort((a, b) => a - b), q = (p) => (s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))] * 10) / 10 : null);
  const cpu = c0 && c1 ? Object.fromEntries(Object.keys(c1).map((k) => [k, Math.round(((c1[k] ?? 0) - (c0[k] ?? 0)) / wall * 100)])) : null;
  const lt = await longTasks(from);
  return {
    secs, fps: +(frames / wall).toFixed(1), gapP50Ms: q(0.5), gapP95Ms: q(0.95),
    mainMsPerFrame: frames ? Math.round(((m1.TaskDuration ?? 0) - (m0.TaskDuration ?? 0)) * 1000 / frames * 10) / 10 : null,
    longTasks: lt.count, longTasksMs: lt.totalMs, cpuPct: cpu,
    rendererPct: cpu?.renderer ?? null, gpuProcessPct: cpu ? (cpu['gpu-process'] ?? 0) : null,
    cpuMsPerFrame: cpu && frames ? Math.round(((cpu.renderer ?? 0) + (cpu['gpu-process'] ?? 0)) * 10 * wall / frames * 10) / 10 : null,
  };
}

// 4. The idle window: the Tap traffic (only when the page can reach the Tap) and the style recalcs ('switches', #76).
/** The browser's counters now (DevTools Performance.getMetrics). Why: the idle style time is the difference of two reads. */
const metricsNow = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
// The draw window (--draw, GPU audit 1.4): the page drawing with nothing clicked, before the idle window.
// --before-draw (XTM #115): a state the draw window needs (DEMO on, one canvas hidden), set in the page and given time to show.
if (o['before-draw']) { r.beforeDraw = await evalPage(o['before-draw']); await sleep(1500); }
// --draw-profile (XTM #115): the steady cost of a view is in its frames; the launch would fill the top list.
if (o['draw-profile'] && drawSecs > 0) { await send('Profiler.stop'); await send('Profiler.start'); }
if (drawSecs > 0) {
  if (o['forced-trace']) await evalPage(`performance.mark('xtm-draw-start')`);
  r.draw = await drawWindow(drawSecs);
  if (o['forced-trace']) await evalPage(`performance.mark('xtm-draw-end')`);
}
if (o['forced-trace']) {
  const traced = new Promise((f) => { traceDone = f; });
  await send('Tracing.end');
  await traced;
  const mk = (n) => traceEvents.find((e) => e.name === n)?.ts;
  const d0 = mk('xtm-draw-start'), d1 = mk('xtm-draw-end');
  r.forced = forcedByCaller(traceEvents, (Date.now() - forcedFrom) / 1000);
  if (d0 && d1) r.drawForced = forcedByCaller(traceEvents, (d1 - d0) / 1e6, d0, d1);
}
if (tapReach || o.scenario === 'switches') {
  counting = tapReach;
  if (tapReach) await madeStart();
  const i0 = await metricsNow();
  await sleep(Number(o.idle) * 1000);
  const i1 = await metricsNow(), perMin = 60 / Number(o.idle);
  // Why: #76 asks for under 2 s of style recalc a minute when nothing is clicked (the meters, the polls and the fits).
  if (o.scenario === 'switches') {
    r.idleStyleMsPerMin = Math.round(((i1.RecalcStyleDuration ?? 0) - (i0.RecalcStyleDuration ?? 0)) * 1000 * perMin);
    r.idleStyleRecalcsPerMin = Math.round(((i1.RecalcStyleCount ?? 0) - (i0.RecalcStyleCount ?? 0)) * perMin);
    r.idleLayoutMsPerMin = Math.round(((i1.LayoutDuration ?? 0) - (i0.LayoutDuration ?? 0)) * 1000 * perMin);
  }
}
if (tapReach) {
  ({ made: r.idleMade, parsed: r.idleParsed } = await madeRead());
  counting = false;
  r.flowKBps = +(tapBytes.flow / 1024 / Number(o.idle)).toFixed(2);
  r.tapKBps = +(tapBytes.all / 1024 / Number(o.idle)).toFixed(2);
  r.tapKBpsByPath = Object.fromEntries([...tapByPath].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([p, n]) => [p, +(n / 1024 / Number(o.idle)).toFixed(2)]));
} else r.blockedTapRequests = blocked;
if (liveRead) r.writesBlocked = Object.fromEntries([...writesBlocked].sort((a, b) => b[1] - a[1]));

const metrics = Object.fromEntries((await send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
r.styleMs = Math.round((metrics.RecalcStyleDuration ?? 0) * 1000);
r.layoutMs = Math.round((metrics.LayoutDuration ?? 0) * 1000);
r.scriptMs = Math.round((metrics.ScriptDuration ?? 0) * 1000);
const { profile: cpu } = await send('Profiler.stop');
r.top = topSelf(cpu, Number(o.top));

/**
 * Clicks up to N keys that only change the view: each footer drop-up key, then each side panel group key, round again
 * until N clicks. A click is a real mouse press and release (DevTools Input), so the browser times it (Event Timing).
 * Why: #75: INP 302 ms on the user's clicks; the address scenarios do not go through a click handler or its paint.
 * A key whose name says ENGAGE, POWER, START or ON is never clicked (they switch audio on: never in a headless page).
 */
async function clickKeys(n) {
  const done = [];
  r.views = new Set();
  for (let i = 0; done.length < n && i < n * 2; i++) {
    const at = await evalPage(`(()=>{const ks=[...document.querySelectorAll('.fv-group:not(.fv-find) > .fv-group-btn, .apk-side:not([hidden]) .apk-side-key')]
      .filter(k=>k.getClientRects().length&&!/\\b(ENGAGE|POWER|START|ON)\\b/i.test(k.textContent||''));
      if(!ks.length)return null;const k=ks[${i}%ks.length],b=k.getBoundingClientRect();
      if(b.width<2||b.height<2||b.bottom<0||b.top>innerHeight)return null;
      return {x:b.left+b.width/2,y:b.top+b.height/2,name:(k.textContent||'').trim().replace(/\\s+/g,' ').slice(0,30)}})()`);
    if (!at) continue;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
    done.push(at.name);
    await sleep(700);
    // the view the click left (the address is written when the page is idle): clicks that show nothing time nothing
    r.views.add(await evalPage('location.hash.split("/")[0]'));
  }
  r.views = [...r.views];
  return done;
}

/**
 * Reads the Event Timing entries of the clicks: per interaction the longest entry, the INP (the slowest; with under
 * 50 clicks the INP is the slowest one), the median, and the split of the slowest: input delay (to the handler),
 * handler (processing), presentation (from the handler's end to the paint).
 * Why: #75: the user's INP was mostly presentation delay (289 of 302 ms): work after the handler, before the paint.
 */
async function inp() {
  const ev = await evalPage('__perf.ev');
  const by = new Map();
  for (const [iid, name, st, ps, pe, dur] of ev) if (!by.has(iid) || by.get(iid).dur < dur) by.set(iid, { name, st, ps, pe, dur });
  const all = [...by.values()].sort((a, b) => a.dur - b.dur);
  const w = all.at(-1);
  const ms = (x) => Math.round(x * 10) / 10;
  return {
    // no click over 16 ms: under the threshold, so 0 here (null when no key was clicked)
    interactions: all.length, inpMs: w ? w.dur : (r.clicks?.length ? 0 : null), inpMedianMs: all.length ? all[Math.floor(all.length / 2)].dur : null,
    inpSplit: w ? { event: w.name, inputDelayMs: ms(w.ps - w.st), handlerMs: ms(w.pe - w.ps), presentationMs: ms(w.st + w.dur - w.pe) } : null,
    inpAll: [...all].sort((a, b) => a.st - b.st).map((x) => x.dur), // in the order of the clicks
  };
}

/**
 * Reads the trace of the switches: the task of each switch (the 'hashchange' task, marked by the page at its start,
 * without the frame after it), and the style recalcs and layouts inside those tasks. A layout inside a task of script
 * is a forced one: the browser's own layout is in the frame.
 * Why: #86: "no forced layout over 5 ms inside the switch". On a busy machine, the trace says what the switch did;
 * the time to the next frame says also what the machine did.
 */
function switchTrace(evs) {
  // Complete events (X) have their length; B/E pairs are joined per thread.
  const spans = [], open = new Map();
  for (const e of evs) {
    if (e.ph === 'X') spans.push({ name: e.name, tid: e.tid, ts: e.ts, dur: e.dur ?? 0, args: e.args });
    else if (e.ph === 'B') open.set(`${e.tid}|${e.name}`, e);
    else if (e.ph === 'E') {
      const b = open.get(`${e.tid}|${e.name}`);
      if (b) { open.delete(`${e.tid}|${e.name}`); spans.push({ name: e.name, tid: e.tid, ts: b.ts, dur: e.ts - b.ts, args: { ...b.args, ...e.args } }); }
    }
  }
  const marks = evs.filter((e) => e.name === 'xtm-switch');
  const tasks = spans.filter((x) => x.name === 'RunTask');
  const handlers = marks.map((m) => tasks.filter((t) => t.tid === m.tid && m.ts >= t.ts && m.ts <= t.ts + t.dur).sort((a, b) => a.dur - b.dur)[0]).filter(Boolean);
  const lays = spans.filter((x) => x.name === 'Layout' || x.name === 'UpdateLayoutTree');
  const inside = lays.filter((f) => handlers.some((h) => h.tid === f.tid && f.ts >= h.ts && f.ts < h.ts + h.dur));
  const ms = (us) => Math.round(us / 100) / 10;
  // #76: every style recalc in the trace (forced or in the frame), the longest and the count over 50 ms.
  const styleSpans = spans.filter((x) => x.name === 'UpdateLayoutTree');
  const styles = styleSpans.map((x) => x.dur);
  // the five longest, with the elements they styled and the switch they followed: a recalc of the whole page (a class
  // on <html>/<body> that many rules test) shows as the page's element count, a first show as the stage's own count
  const viewAt = (ts) => { let v = '?'; for (const m of marks) if (m.ts <= ts) v = m.args?.data?.detail ?? m.args?.detail ?? v; return String(v).replace(/^"|"$/g, ''); };
  const styleTop = [...styleSpans].sort((a, b) => b.dur - a.dur).slice(0, 5).map((x) => ({ ms: ms(x.dur), elements: x.args?.elementCount ?? x.args?.data?.elementCount ?? null, after: viewAt(x.ts) }));
  const hs = handlers.map((h) => ms(h.dur)).sort((a, b) => a - b);
  return {
    handlers: hs.length, handlerMedianMs: hs[Math.floor(hs.length / 2)] ?? null, handlerMaxMs: hs.at(-1) ?? null,
    forcedInside: inside.length, forcedInsideMs: ms(inside.reduce((a, f) => a + f.dur, 0)), forcedInsideMaxMs: ms(Math.max(0, ...inside.map((f) => f.dur))),
    styleRecalcs: styles.length, styleMaxMs: ms(Math.max(0, ...styles)), styleOver50: styles.filter((d) => d > 50000).length, styleTop,
  };
}

/**
 * Lists the forced style recalcs and layouts of a trace by the JS line that forced them (the first frame of the
 * stack, source-mapped), with the count a second and the time, the most first.
 * Why: #106: a canvas font set or fillText on a canvas in the page makes Chrome resolve the canvas's style; when a
 * frame has written a class, that is a style recalc of the page before the text. Only the stack names the line.
 */
function forcedByCaller(evs, secs, from = -Infinity, to = Infinity) {
  const by = new Map();
  let all = 0, allUs = 0;
  for (const e of evs) {
    if (e.ph !== 'X' || (e.name !== 'UpdateLayoutTree' && e.name !== 'Layout') || e.ts < from || e.ts > to) continue;
    const st = e.args?.beginData?.stackTrace ?? e.args?.data?.stackTrace;
    if (!st?.length) continue;
    // Trace frames count lines and columns from 1; mapped() takes the DevTools protocol's count from 0.
    const place = (f) => `${mapped({ url: f.url, lineNumber: (f.lineNumber ?? 1) - 1, columnNumber: (f.columnNumber ?? 1) - 1 })}${f.functionName ? ` (${f.functionName})` : ''}`;
    // The Rosetta canvas wrapper (fillText / measureText in the language shown) is the first frame of every text call:
    // name the line that called it.
    const places = st.slice(0, 4).map(place);
    const i = places.findIndex((x) => !x.includes('rosetta.ts'));
    const at = i > 0 ? `${places[i]} via rosetta` : places[Math.max(0, i)];
    const k = `${e.name === 'Layout' ? 'layout' : 'style'} ${at}`;
    const b = by.get(k) ?? { at: k, n: 0, us: 0 };
    b.n++; b.us += e.dur ?? 0; by.set(k, b); all++; allUs += e.dur ?? 0;
  }
  const r1 = (x) => Math.round(x * 10) / 10;
  return {
    count: all, perSec: r1(all / secs), ms: r1(allUs / 1000),
    top: [...by.values()].sort((a, b) => b.n - a.n).slice(0, 12).map((b) => ({ at: b.at, n: b.n, perSec: r1(b.n / secs), ms: r1(b.us / 1000) })),
  };
}

/**
 * Sums the self time of each function in a CPU profile and maps the top ones through the source map.
 * Why: a long task is fixed in src/, not in the bundle; the minified name and column say nothing alone.
 */
function topSelf(prof, n) {
  const byNode = new Map(prof.nodes.map((x) => [x.id, x]));
  const self = new Map();
  prof.samples.forEach((s, i) => self.set(s, (self.get(s) ?? 0) + (prof.timeDeltas[i] ?? 0)));
  const byFn = new Map();
  for (const [nid, us] of self) {
    const cf = byNode.get(nid)?.callFrame;
    if (!cf) continue;
    const key = `${cf.functionName}|${cf.url}|${cf.lineNumber}|${cf.columnNumber}`;
    byFn.set(key, { cf, us: (byFn.get(key)?.us ?? 0) + us });
  }
  return [...byFn.values()].sort((a, b) => b.us - a.us).slice(0, n)
    .map(({ cf, us }) => ({ ms: Math.round(us / 100) / 10, fn: cf.functionName || '(anonymous)', at: mapped(cf) }));
}

/**
 * Gives the src/ place of a bundle place, or the bundle place when there is no map.
 * Why: the scratch build has source maps; a deploy build (dist/) has none, and its names stay minified.
 */
function mapped(cf) {
  if (!cf.url) return '(native)';
  let path;
  try { path = new URL(cf.url).pathname; } catch { return cf.url; }
  const file = join(dir, decodeURIComponent(path));
  const base = `${path.split('/').pop()}:${cf.lineNumber + 1}:${cf.columnNumber + 1}`;
  const map = mapOf(`${file}.map`);
  if (!map) return base;
  const p = map.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber });
  return p.source ? `${resolve(dirname(file), p.source).replace(`${ROOT}/`, '')}:${p.line}${p.name ? ` ${p.name}` : ''}` : base;
}

/** Loads a source map once (source-map-js, which postcss brings). Why: the profile names the same bundle many times. */
function mapOf(file) {
  mapOf.cache ??= new Map();
  if (!mapOf.cache.has(file)) {
    let c = null;
    try {
      if (existsSync(file)) { const { SourceMapConsumer } = createRequire(join(ROOT, 'package.json'))('source-map-js'); c = new SourceMapConsumer(JSON.parse(readFileSync(file, 'utf8'))); }
    } catch { /* no map reader: keep the bundle places */ }
    mapOf.cache.set(file, c);
  }
  return mapOf.cache.get(file);
}

// 5. The budget: each number that applies to this run, against its limit.
const checks = [
  ['firstFrameMs', r.firstFrameMs], ['domElements', r.domElements], ['pickerOptions', r.pickerOptions], ['longTasksMs', r.longTasks.totalMs], ['cls', r.cls], ['criticalCssKB', r.criticalCssKB],
  ['mainJsKB', r.mainJsKB], ['tabMs', r.tabMs], ['tabBuiltMs', r.tabBuiltMs], ['switchMs', r.switchMs], ['switchTaskMs', r.switchTrace?.handlerMedianMs], ['switchForcedMaxMs', r.switchTrace?.forcedInsideMaxMs], ['switchStyleMaxMs', r.switchTrace?.styleMaxMs], ['idleStyleMsPerMin', r.idleStyleMsPerMin], ['faderReleaseMs', r.faderReleaseMs], ['placementMs', r.placementMs], ['flowKBps', r.flowKBps], ['inpMs', r.inpMs], ['tabCls', r.tabCls], ['idleFrameMs', r.idleFrameMs],
].filter(([, v]) => typeof v === 'number').map(([k, v]) => ({ key: k, value: v, budget: budget[k], over: v > budget[k] }));
r.budget = checks;

console.log(`XTM perf: ${r.scenario} ${r.address}${r.to ? ` → ${r.to}` : ''}  (build ${r.version ?? '?'}, Tap ${o.live ? 'LIVE' : liveRead ? 'LIVE, read only' : tapPort !== null ? `dry run on :${tapPort}` : 'blocked'})`);
console.log(`  drawing: ${o.gpu ? 'GPU (--gpu)' : 'software (--disable-gpu)'}, renderer ${glRenderer}${o.core ? `; core ${o.core}${o.core === 'off' ? ` (${coreBlocked.size ? [...coreBlocked].join(', ') : 'no core WASM was asked for'} failed)` : ''}` : ''}`);
for (const c of checks) console.log(`  ${c.over ? '✘' : '✔'} ${c.key.padEnd(15)} ${String(c.value).padStart(9)}  budget ${c.budget}`);
if (r.draw) {
  const d = r.draw;
  console.log(`  draw ${d.secs} s: ${d.fps} fps (gap p50 ${d.gapP50Ms} / p95 ${d.gapP95Ms} ms), main ${d.mainMsPerFrame} ms a frame, long tasks ${d.longTasks} (${d.longTasksMs} ms)` +
    (d.cpuPct ? `; CPU % ${Object.entries(d.cpuPct).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(', ')}; renderer + GPU process ${d.cpuMsPerFrame} ms a frame` : ''));
}
if (tapReach) {
  console.log(`  Tap traffic when idle: ${r.tapKBps} kB/s in all, ${r.flowKBps} kB/s of it /api/stream/flow (${o.idle} s)`);
  console.log(`    busiest: ${Object.entries(r.tapKBpsByPath).map(([p, k]) => `${p} ${k}`).join(' · ') || 'none'}`);
}
else console.log(`  Tap requests blocked: ${r.blockedTapRequests}`);
if (liveRead) {
  const w = Object.entries(r.writesBlocked);
  console.log(`  writes blocked (live read): ${w.reduce((a, [, n]) => a + n, 0)} requests, the Tap got none of them${w.length ? '' : ' (the page sent none)'}`);
  for (const [k, n] of w) console.log(`    ${String(n).padStart(4)}× ${k}`);
}
const made = [['the fader release', r.faderReleaseMade, r.faderReleaseParsed], ['the same place picked again', r.placementSameMade, r.placementSameParsed], [`${o.idle} s idle with the Tap polled`, r.idleMade, r.idleParsed]].filter(([, v]) => typeof v === 'number');
if (made.length) console.log(`  elements made (HTML parsed): ${made.map(([k, v, p]) => `${v} (${p}) in ${k}`).join('; ')}${r.madeWhere?.length ? `\n    where: ${r.madeWhere.join('; ')}` : ''}`);
if (r.idleFrames) console.log(`  a frame with no change, 5 s after launch: median ${r.idleFrameMs} ms, max ${r.idleFrameMaxMs} ms (${r.idleFrames.join(', ')}); to the next frame from a task ${r.idleFrameNextMs} ms`);
if (r.settledFrameMs !== undefined) console.log(`  a frame with no change before the ${r.scenario}: ${r.settledFrameMs} ms (to the next frame from a task)`);
if (r.faderReleaseWorkMs !== undefined) console.log(`  script + style + layout: ${r.faderReleaseWorkMs} ms in the release, ${r.idleFrameWorkMs} ms in a frame with no change`);
console.log(`  long tasks ${r.longTasks.count} (max ${r.longTasks.maxMs} ms)  style ${r.styleMs} ms  layout ${r.layoutMs} ms  script ${r.scriptMs} ms`);
if (r.shifts.length) console.log(`  layout shifts ≥ 0.01: ${r.shifts.map((s) => `${s.value} at ${s.at} ms (${s.nodes || '?'})`).join('; ')}`);
if (r.tabShifts?.length) console.log(`  layout shifts ≥ 0.01 after the switch: ${r.tabShifts.map((s) => `${s.value} at +${s.at} ms (${s.nodes || '?'})`).join('; ')}`);
if (r.mainJsKB !== null) console.log(`  launch JS: main-*.js ${r.entryJsKB} kB + ${r.preloadChunks} preloaded chunks = ${r.mainJsKB} kB (raw)`);
if (r.tabChunks) console.log(`  code fetched by the switch: ${r.tabChunks.count} chunks, ${r.tabChunks.kB} kB, all in at +${r.tabChunks.loadedMs} ms`);
const after = r.tabLongTasks ?? r.placementLongTasks;
if (after) console.log(`  long tasks after the ${r.scenario === 'tab' ? 'switch' : 'pick'}: ${after.count}, ${after.totalMs} ms (max ${after.maxMs} ms)`);
if (r.switchTimes) {
  console.log(`  switches: median ${r.switchMs} ms, max ${r.switchMaxMs} ms (${r.switchTimes.join(', ')})`);
  const w = r.switchWork;
  console.log(`  each switch (mean, all the page's work then): ${w.layouts} layouts ${w.layoutMs} ms, ${w.styleRecalcs} style recalcs ${w.styleMs} ms, script ${w.scriptMs} ms`);
  const t = r.switchTrace;
  console.log(`  trace: ${t.handlers} switch handlers, median ${t.handlerMedianMs} ms, max ${t.handlerMaxMs} ms; forced recalcs/layouts inside them ${t.forcedInside} (${t.forcedInsideMs} ms, max ${t.forcedInsideMaxMs} ms)`);
  console.log(`  style recalcs in the traced switches: ${t.styleRecalcs}, max ${t.styleMaxMs} ms, ${t.styleOver50} over 50 ms`);
  if (t.styleTop?.length) console.log(`  longest style recalcs: ${t.styleTop.map((x) => `${x.ms} ms ${x.elements ?? '?'} elements after ${x.after}`).join('; ')}`);
}
if (r.idleStyleMsPerMin !== undefined) console.log(`  idle (${o.idle} s, nothing clicked), for each minute: ${r.idleStyleRecalcsPerMin} style recalcs ${r.idleStyleMsPerMin} ms, layout ${r.idleLayoutMsPerMin} ms`);
if (r.clicks) {
  console.log(`  clicks: ${r.clicks.length} (${[...new Set(r.clicks)].join(', ')}); ${r.interactions} timed over 16 ms; ${r.views.length} views shown after them`);
  if (r.inpSplit) console.log(`  INP ${r.inpMs} ms (median ${r.inpMedianMs} ms; in click order ${r.inpAll.join(', ')}); the slowest (${r.inpSplit.event}): input delay ${r.inpSplit.inputDelayMs} ms, handler ${r.inpSplit.handlerMs} ms, presentation ${r.inpSplit.presentationMs} ms`);
}
for (const [k, what] of [['forced', 'the whole run'], ['drawForced', 'the draw window']]) {
  const f = r[k];
  if (!f) continue;
  console.log(`  forced recalcs/layouts in ${what}: ${f.count} (${f.perSec}/s, ${f.ms} ms)`);
  for (const t of f.top) console.log(`    ${String(t.n).padStart(6)} (${t.perSec}/s, ${t.ms} ms)  ${t.at}`);
}
if (r.beforeDraw !== undefined) console.log(`  before the draw window: ${JSON.stringify(r.beforeDraw)}`);
if (r.note) console.log(`  note: ${r.note}`);
console.log(`  top self time${o['draw-profile'] && drawSecs > 0 ? ' (the draw window only)' : ''}:`);
for (const t of r.top) console.log(`    ${String(t.ms).padStart(8)} ms  ${t.fn}  ${t.at}`);
if (o.keep && !o.dir) console.log(`  build kept: ${dir}`);
if (o.json) writeFileSync(o.json, JSON.stringify(r, null, 1) + '\n');
const over = checks.filter((c) => c.over);
console.log(over.length ? `✘ over budget: ${over.map((c) => c.key).join(', ')}` : '✔ in budget');
let code = over.length ? 1 : 0;
if (o.baseline) {
  const worse = compareBaseline(JSON.parse(readFileSync(o.baseline, 'utf8')));
  if (worse === null) await done(2);
  code = worse.length ? 1 : 0;
}
if (o['write-baseline']) writeBaseline(o['write-baseline']);
ws.close();
await done(code);

/**
 * --matrix: runs this tool once per cell (GPU / software × Tap read only / blocked × core on / off; × before / after
 * with --before), --repeat rounds in rotation, and gives one Markdown table: each number the median of the runs with
 * min–max. Gives the exit code (0; 2 when no run of a cell gave numbers).
 * Why (GPU audit 1.4, Tap #33): the matrix of 2026-12-13 ran from scratch scripts that a reboot clears; one run per
 * cell on a loaded machine was noise. Rotation puts every cell, and before next to after, under the same load.
 */
async function runMatrix() {
  const builds = o.before ? [['before', resolve(o.before)], ['after', dir]] : [[null, dir]];
  for (const [, d] of builds) if (!existsSync(join(d, 'index.html'))) { console.error(`no index.html in ${d}`); return 2; }
  const cells = [];
  for (const gpu of [true, false]) for (const tap of ['read', 'blocked']) for (const core of ['on', 'off']) cells.push({ gpu, tap, core });
  const rounds = Math.max(1, Number(o.repeat) || 3);
  const out = mkdtempSync(join(tmpdir(), 'xtm-perf-matrix-'));
  temps.push(out);
  const self = new URL(import.meta.url).pathname;
  const pass = ['--scenario', o.scenario, '--hash', o.hash, '--to', o.to, '--size', o.size, '--wait', o.wait, '--idle', o.idle, '--rounds', o.rounds, '--clicks', o.clicks, '--draw', String(drawSecs), ...(o['before-draw'] ? ['--before-draw', o['before-draw']] : []), ...(o['draw-profile'] ? ['--draw-profile'] : []), ...(o['budget-file'] ? ['--budget-file', o['budget-file']] : [])];
  const results = new Map(); // key → [run json]
  const key = (c, b) => `${b ?? ''}|${c.gpu}|${c.tap}|${c.core}`;
  const load = () => { try { return readFileSync('/proc/loadavg', 'utf8').split(' ')[0]; } catch { return '?'; } };
  const loads = [load()];
  const total = rounds * cells.length * builds.length;
  const started = new Date();
  let n = 0;
  console.log(`matrix: ${cells.length} cells × ${builds.length} build(s) × ${rounds} rounds = ${total} runs (${o.scenario} ${o.hash}, draw ${drawSecs} s)`);
  for (let i = 1; i <= rounds; i++) {
    for (const c of cells) {
      for (const [b, d] of builds) {
        const f = join(out, `${++n}.json`);
        const args = [self, ...pass, '--dir', d, '--core', c.core, '--json', f, ...(c.gpu ? ['--gpu'] : []), ...(c.tap === 'read' ? ['--live-read'] : [])];
        const run = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: Number(o.wait) + (drawSecs + Number(o.idle) + 120) * 1000, killSignal: 'SIGINT' });
        let j = null;
        try { j = JSON.parse(readFileSync(f, 'utf8')); } catch { /* the run failed */ }
        if (j) { if (!results.has(key(c, b))) results.set(key(c, b), []); results.get(key(c, b)).push(j); }
        loads.push(load());
        console.log(`  ${String(n).padStart(3)}/${total} round ${i} ${c.gpu ? 'GPU' : 'software'} ${c.tap} core ${c.core}${b ? ` ${b}` : ''}: ${j?.draw ? `${j.draw.fps} fps, ${j.draw.cpuMsPerFrame ?? '?'} ms CPU a frame` : `FAILED (exit ${run.status}${run.signal ? ` ${run.signal}` : ''}) ${(run.stderr || '').trim().split('\n').at(-1) ?? ''}`}  load ${loads.at(-1)}`);
      }
    }
  }
  /** The median (min–max) of one number over a cell's runs. Why: one run on a loaded machine is noise (S11). */
  const mm = (runs, fn) => {
    const xs = runs.map(fn).filter((x) => typeof x === 'number').sort((a, b) => a - b);
    if (!xs.length) return '–';
    const r1 = (x) => Math.round(x * 10) / 10;
    const med = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
    return `${r1(med)} (${r1(xs[0])}–${r1(xs.at(-1))})`;
  };
  const renderers = new Map();
  for (const runs of results.values()) for (const j of runs) renderers.set(j.gpu ? 'GPU' : 'software', j.glRenderer);
  const versions = [...new Set([...results.values()].flat().map((j) => j.version).filter(Boolean))];
  const lines = [];
  lines.push(`### XTM page matrix: ${o.scenario} \`${o.hash}\`, ${o.size}, draw ${drawSecs} s after ${o.wait} ms`);
  lines.push('');
  lines.push(`${started.toISOString().slice(0, 16).replace('T', ' ')} UTC; ${rounds} runs a cell in rotation${o.before ? ', before and after back to back' : ''}; load ${Math.min(...loads.map(Number).filter(Number.isFinite))}–${Math.max(...loads.map(Number).filter(Number.isFinite))} on ${(() => { try { return execFileSync('nproc').toString().trim(); } catch { return '?'; } })()} threads; build ${versions.join(', ') || '?'}${o.before ? ` (before ${builds[0][1]}, after ${builds[1][1]})` : ''}.`);
  lines.push(`GPU: ${renderers.get('GPU') ?? '?'}. Software: ${renderers.get('software') ?? '?'}.`);
  lines.push('Each number: the median of the runs (min–max). Tap "read only" = `--live-read` (GETs and streams, every POST failed); "blocked" = no request reaches a Tap. Core = `wbs-web-dsp.wasm` + `meter-dsp.wasm`: on with autoplay (muted), off failed.');
  lines.push('');
  lines.push(`| ${o.before ? 'build | ' : ''}Chrome | Tap | core | runs | fps | frame gap p95 ms | main ms a frame | long tasks ms | renderer % | GPU process % | CPU ms a frame |`);
  lines.push(`|${o.before ? '---|' : ''}---|---|---|---|---|---|---|---|---|---|---|`);
  let empty = 0;
  for (const c of cells) {
    for (const [b] of builds) {
      const runs = results.get(key(c, b)) ?? [];
      if (!runs.length) empty++;
      const dr = (fn) => mm(runs, (j) => (j.draw ? fn(j.draw) : undefined));
      lines.push(`| ${b ? `${b} | ` : ''}${c.gpu ? 'GPU' : 'software'} | ${c.tap === 'read' ? 'live, read only' : 'blocked'} | ${c.core} | ${runs.length}/${rounds} | ${dr((x) => x.fps)} | ${dr((x) => x.gapP95Ms)} | ${dr((x) => x.mainMsPerFrame)} | ${dr((x) => x.longTasksMs)} | ${dr((x) => x.rendererPct)} | ${dr((x) => x.gpuProcessPct)} | ${dr((x) => x.cpuMsPerFrame)} |`);
    }
  }
  const md = lines.join('\n') + '\n';
  console.log(`\n${md}`);
  if (o.out) { writeFileSync(o.out, md); console.log(`table written: ${o.out}`); }
  if (o.json) writeFileSync(o.json, JSON.stringify(Object.fromEntries(results), null, 1) + '\n');
  return empty ? 2 : 0;
}

/** The numbers that a baseline holds. Why: the same keys are written and compared (#99, #157). */
function baselineNumbers() { return { domElements: r.domElements, longTasksMs: r.longTasks.totalMs, cls: r.cls, mainJsKB: r.mainJsKB }; }

/**
 * Compares this launch with a committed baseline: each number against the baseline plus its tolerance.
 * Why: #99: a change that builds every view at launch again must fail CI and say both numbers, now and baseline.
 * Gives the keys over the limit, or null when the baseline cannot be compared (no why, another address or size).
 */
function compareBaseline(b) {
  if (!b.why?.trim()) { console.error(`✘ ${o.baseline}: no "why" line; a baseline is changed only with a reason`); return null; }
  if ((b.address ?? o.hash) !== o.hash || (b.size ?? o.size) !== o.size) {
    console.error(`✘ ${o.baseline} was measured at ${b.address} ${b.size}, this run at ${o.hash} ${o.size}: run with --hash '${b.address}' --size ${b.size}`);
    return null;
  }
  const tol = typeof b.tolerance === 'number' ? b.tolerance : 0.10;
  const clsTol = typeof b.clsTolerance === 'number' ? b.clsTolerance : 0.02;
  const now = baselineNumbers();
  console.log(`baseline ${o.baseline} (build ${b.build ?? '?'}; why: ${b.why})`);
  const worse = [];
  for (const k of Object.keys(now)) {
    if (typeof b[k] !== 'number' || typeof now[k] !== 'number') {
      console.log(`  ✘ ${k.padEnd(15)} now ${now[k] ?? 'not measured'}  baseline ${b[k] ?? 'not in the file'}`);
      worse.push(k);
      continue;
    }
    // the layout shift: not rounded, and an absolute tolerance (a share of a number near 0 is 0)
    const limit = k === 'cls' ? b[k] + clsTol : Math.round(b[k] * (1 + tol));
    const bad = now[k] > limit;
    if (bad) worse.push(k);
    const pct = b[k] ? `${now[k] >= b[k] ? '+' : ''}${Math.round((now[k] / b[k] - 1) * 100)} %` : '';
    console.log(`  ${bad ? '✘' : '✔'} ${k.padEnd(15)} now ${String(now[k]).padStart(7)}  baseline ${String(b[k]).padStart(7)}  ${pct.padStart(7)}  limit ${k === 'cls' ? `${limit.toFixed(4)} (+${clsTol})` : `${limit} (+${Math.round(tol * 100)} %)`}`);
  }
  console.log(worse.length ? `✘ over the baseline: ${worse.join(', ')}. Fix the launch, or raise the baseline with a reason:\n  node tools/perf-launch.mjs --dir BUILD --write-baseline ${o.baseline} --why "…"` : '✔ within the baseline');
  return worse;
}

/**
 * Writes this run as the new baseline, with the reason.
 * Why: Kathy's amendment to S9: the baseline is honest only when moving it is a decision with a line that says why.
 */
function writeBaseline(file) {
  const b = { scenario: 'launch', address: o.hash, size: o.size, tolerance: 0.10, clsTolerance: 0.02, ...baselineNumbers(), build: r.version, measured: new Date().toISOString().slice(0, 10), why: o.why.trim() };
  writeFileSync(file, JSON.stringify(b, null, 1) + '\n');
  console.log(`baseline written: ${file} (domElements ${b.domElements}, longTasksMs ${b.longTasksMs}, cls ${b.cls}, mainJsKB ${b.mainJsKB})`);
}
