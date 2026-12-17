/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The facts of the Audio Tap for the module READMEs: routes, answers, examples, devices and parameters, in facts.json.
 *
 * Why a file: a README must come out the same on each machine and in CI, where no Tap runs. `--facts` makes the file
 * from a test Tap; all other runs only read it.
 *
 * The test Tap is never the live one. It runs in its own user, network, mount, host-name and process namespace
 * (unshare), with an empty configuration, an own /dev/shm and no sound card, no USB, no D-Bus and no host name of this
 * machine. So no name, address or setting of a person can get into a public README. All of it ends with the namespace.
 *
 * Used by: ../module-readme.mjs (`--facts`), and by itself inside the namespace (`--harvest`).
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, hostname, tmpdir, userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TAP = 'http://127.0.0.1:8467';
/** The flow that the examples use as a source: the Tap's own reference tone. */
const TONE = 'wbs-flow-ref-tone';

/** The routes that the Tap's build-time catalogue lists from its tests, not from its API. */
const NOT_ROUTES = new Set(['/api/other', '/api/ingest/nothing', '/api/egress/../x', '/api/receiver#rx3']);
/** The routes that the catalogue lists with a POST that the plugin does not answer (it finds the path beside another POST). */
const READ_ONLY = new Set(['/api/anc/panels', '/api/touchpanel/values', '/api/mxl/explorer', '/api/mxl/explorer/flow']);
/** The POST bodies of the routes that no parameter describes (from the doc comment at the head of each crate). */
const BODIES = {
  '/api/arpeggio': [{ bpm: 120 }],
  '/api/shepard': [{ dir: 'up', level_db: -20 }],
  '/api/mxl/low_tone': [{ hz: 100 }],
  '/api/mxlsdk': [{ reader: 'WBS' }],
  '/api/test_tone': [{ freq: 1000 }],
  '/api/testpoint': [{ stop: true }],
  '/api/receiver': [{ slot: 'rx1', kind: 'mxl', ref: TONE }, { slot: 'rx1', stop: true }],
  '/api/ams81': [{ slot: 'rx1', select: 'LoRo' }],
  '/api/router': [{ out: 1, inputs: [TONE] }],
  '/api/hw': [{ source: 'wbs_hw1.monitor', sink: 'wbs_hw2', on: false }],
  '/api/aes67': [{ flow_id: TONE, enabled: true }, { flow_id: TONE, enabled: false }],
  '/api/batch': [{ active: false }],
  '/api/discovery': [{ auto: { sap: false } }],
  '/api/bitspitter8': [{ active: false }],
  '/api/system_volume': [{ percent: 50 }],
  '/api/is12': [{ control: true }],
  '/api/st2138': [{ control: true }],
  '/api/snmp': [{ transmit: true }, { transmit: false }],
  '/api/is04': [{ add: 'http://192.0.2.10:8010', query: true }, { remove: 'http://192.0.2.10:8010' }],
  '/api/is07': [{ advertise: true }],
  '/api/bcp008': [{ delay: 3 }],
  '/api/ember': [{ control: true }, { add: '192.0.2.10:9000' }, { remove: '192.0.2.10:9000' }],
  '/api/codec': [{ link: 1, name: 'REMOTE 1' }],
  '/api/bluetooth': [{ scan: false }],
  '/api/microcom/open': [{}],
  '/api/microcom/send': [{ id: 1, data: { t: 'getmeta', facility: 0 } }],
  '/api/microcom/close': [{ id: 1 }],
  '/api/statebase': [{ 'demo.note': 'HELLO' }],
  '/api/logic': [{ panic: true }],
  '/api/bitbuddy': [{ active: false }],
  '/api/inserts': [{ slot: 'network', add: 'M466' }, { slot: 'network', index: 0, remove: true }],
  '/api/webrtc': [{ turn: '' }],
  '/api/stage': [{ n: 1, flow: TONE }],
  '/api/timer': [{ chan: 'A', set: '00:10:00' }],
  '/api/rpc': [{ control: true }, { call: { method: 'GetAlive', params: ['C1'] } }],
  '/api/carts': [{ screw: 0 }],
  '/api/loops': [{ loop: 0 }],
  '/api/faders': [{ ch: 1, flow: TONE, level_db: -6 }, { ch: 1, aux: 2, on: true }, { group: 1, level_db: -3 }],
  '/api/cinema': [{ flow: TONE }],
  '/api/dist': [{ id: 'DA', from: TONE }],
  '/api/premix': [{ id: 'M457', input: 1, flow: TONE }, { id: 'M457', input: 1, level_db: -6 }],
  '/api/pods': [{ id: 'POD16', select: 1 }, { id: 'POD16', manual: true }],
  '/api/a566': [{ hold: true }],
  '/api/coms': [{ threshold_db: -20 }],
  '/api/paging': [{ station: 1, set: { src: TONE, group: 'ALL' } }, { station: 1, talk: true }, { station: 1, talk: false }],
  '/api/sprockets': [{ fps: '24' }],
  '/api/signal-presence': [{ n: 1, flow: TONE }, { n: 1, threshold_db: -50 }],
  '/api/matrix': [{ in: 1, flow: TONE }, { out: 1, name: 'MTX 1' }],
  '/api/anc': [{ gen: { enable: true } }],
  '/api/midi/analyzer': [{ pause: true }, { clear: true }],
  '/api/touchpanel': [{ add: { kind: 'button', x: 2, y: 3 } }, { set: { id: 'fader-1', value: -10 } }],
};

/** The queries of the GET routes that answer nothing without one. */
const QUERIES = { '/api/microcom/poll': '?id=1', '/api/mxl/explorer/flow': `?domain=domain-wbs-dmf-01&flow=${TONE}`, '/api/anc/panels': '?panel=stn1', '/api/mxlsdk/compare': `?flow=${TONE}` };

for (const v of ['arena', 'stadium', 'studio', 'gathering', 'audience', 'concerthall', 'openfield', 'bobsleigh', 'tennis', 'pingpong', 'hockey', 'boxing', 'swimming', 'sports', 'places']) BODIES[`/api/${v}`] = [{ n: 1, flow: TONE, level_db: -6 }];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Asks the test Tap, at most 20 s. Gives { status, type, text }. Why: a route that streams must not hold the harvest. */
async function ask(path, body) {
  try {
    const r = await fetch(TAP + path, { method: body === undefined ? 'GET' : 'POST', body: body === undefined ? undefined : JSON.stringify(body), headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120_000) });
    return { status: r.status, type: r.headers.get('content-type') ?? '', text: await r.text() };
  } catch (e) { return { status: 0, type: '', text: String(e.message) }; }
}
/** The same, as JSON (null when the answer is none). */
async function askJson(path, body) {
  const r = await ask(path, body);
  try { return { status: r.status, json: JSON.parse(r.text) }; } catch { return { status: r.status, json: null, type: r.type, text: r.text.slice(0, 200) }; }
}

/**
 * Cuts an answer to what a reader needs: one item of a list, the first keys of an object, three levels, short texts.
 *
 * Why: GET /api/coms is 200 kB. "…" says in words what is cut, so nobody reads the example as the whole answer.
 */
export function cut(v, depth = 0) {
  const keys = [14, 8, 5][depth] ?? 4;
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== 'object' || x === null)) return v.length > 4 ? [...v.slice(0, 2).map((x) => cut(x, depth + 1)), `… ${v.length - 2} more`] : v.map((x) => cut(x, depth + 1));
    if (depth >= 3) return [`… ${v.length} items`];
    return v.length > 1 ? [cut(v[0], depth + 1), `… ${v.length - 1} more`] : v.map((x) => cut(x, depth + 1));
  }
  if (v && typeof v === 'object') {
    const e = Object.entries(v);
    if (depth >= 3 && e.length) return { '…': `${e.length} keys` };
    const out = Object.fromEntries(e.slice(0, keys).map(([k, x]) => [k, cut(x, depth + 1)]));
    if (e.length > keys) out['…'] = `${e.length - keys} more key${e.length - keys > 1 ? 's' : ''}`;
    return out;
  }
  if (typeof v === 'string' && v.length > 70) return `${v.slice(0, 60)} …`;
  if (typeof v === 'number' && !Number.isInteger(v)) return +v.toPrecision(6);
  return v;
}

/** The values of a place in the paths, in short: "1 … 48", or a list. */
function span(vals) {
  const u = [...new Set(vals)];
  const n = u.map(Number).sort((a, b) => a - b);
  if (n.every(Number.isInteger) && n.length > 2 && n.at(-1) - n[0] === n.length - 1) return `${n[0]} … ${n.at(-1)}`;
  return u.length > 10 ? `${u.slice(0, 9).join(', ')}, …` : u.join(', ');
}
/**
 * Puts the parameters that differ only in a number on one line: faders/3/level → faders/<n>/level, n = 1 … 128.
 *
 * Why: the registry has more than 10,000. A model number (m457) is not such a number.
 */
export function group(list) {
  const by = new Map();
  for (const x of list) {
    const at = [];
    const path = x.path.split('/').map((seg) => {
      const m = /^([a-z-]*?)(\d{1,3})$/i.exec(seg);
      if (!m || /^[mw]$/i.test(m[1])) return seg;
      at.push(m[2]);
      return `${m[1]}<${'nmk'[at.length - 1] ?? 'x'}>`;
    }).join('/');
    const { path: _p, label, body: _b, rpc, ...rest } = x;
    const key = JSON.stringify([path, rest]);
    const e = by.get(key) ?? { path, first: x.path, label, rpc, ...rest, at: [] };
    at.forEach((v, i) => { (e.at[i] ??= []).push(v); });
    by.set(key, e);
  }
  return [...by.values()].map((e) => ({ ...e, at: e.at.length ? e.at.map(span) : undefined }));
}

/** Reads all of the test Tap, inside the namespace, and writes it to `out`. */
async function harvest(out, words) {
  for (let i = 0; i < 600 && (await ask('/api/status')).status !== 200; i++) await sleep(500);
  await sleep(8000); // each plugin starts its work some seconds after the port opens
  await ask('/api/microcom/open', {}); // connection 1, for its poll
  const plugins = (await askJson('/api/plugins')).json;
  const params = (await askJson('/api/params')).json.params;
  const version = (await askJson('/api/version')).json;
  const rpc = {};
  for (const m of (await askJson('/api/rpc/methods')).json?.methods ?? []) if (m.path) (rpc[m.path] ??= []).push(m.name);
  const facts = { tap: version?.tap_version ?? '', plugins: {}, inserts: {} };
  const owner = {};
  for (const p of plugins) for (const e of p.endpoints) if (e.get && !(e.path in owner)) owner[e.path] = p.name;
  for (const p of plugins) {
    const routes = [];
    for (const e of p.endpoints) {
      if (NOT_ROUTES.has(e.path) || (owner[e.path] && owner[e.path] !== p.name)) continue;
      const r = { path: e.path + (QUERIES[e.path] ?? ''), get: e.get, post: e.post && !READ_ONLY.has(e.path) };
      if (e.get) {
        const a = await askJson(r.path);
        r.answer = a.json === null ? undefined : cut(a.json);
        r.status = a.status;
        if (a.json === null) r.type = a.type;
      }
      routes.push(r);
    }
    facts.plugins[p.name] = { routes, devices: [], params: [] };
  }
  // the parameters, as the registry gives them, before any example changes a value
  for (const x of params) {
    const row = { path: x.path, label: x.label, kind: x.kind, min: x.min, max: x.max, unit: x.unit, step: x.step, options: x.options, get: !!x.get, set: !!x.set, body: x.set?.body, rpc: rpc[x.path] };
    if (x.module === 'racks') continue;
    (facts.plugins[x.module] ??= { routes: [], devices: [], params: [] }).params.push(row);
  }
  for (const f of Object.values(facts.plugins)) f.params = group(f.params);
  // the POST examples: on the test Tap only
  for (const [name, f] of Object.entries(facts.plugins)) {
    for (const r of f.routes.filter((x) => x.post)) {
      const bodies = [...(BODIES[r.path] ?? [])];
      // and the first settings of the registry on this route, with their own value now
      for (const x of params.filter((y) => y.module === name && y.set?.path === r.path && y.kind !== 'action' && y.value !== null && y.value !== '')) {
        if (bodies.length >= 2) break;
        bodies.push(JSON.parse(x.set.body.replace('$v', JSON.stringify(x.value))));
      }
      r.examples = [];
      for (const body of bodies.slice(0, 3)) {
        const a = await askJson(r.path, body);
        const same = a.json && r.answer && typeof a.json === 'object' && Object.keys(a.json).slice(0, 14).join() === Object.keys(r.answer).filter((k) => k !== '…').join();
        r.examples.push({ body, status: a.status, error: a.status >= 400 ? a.text : undefined, answer: same ? undefined : a.json === null ? undefined : cut(a.json, 1), same: !!same });
      }
    }
  }
  // the devices after the examples: a routed one names its flows
  await sleep(3000);
  for (const p of (await askJson('/api/plugins')).json) {
    if (p.name === 'racks') continue;
    facts.plugins[p.name].devices = p.devices.map((d) => ({ id: d.id, label: d.label, kind: d.kind, reads: d.reads, writes: d.writes, channels: d.extra?.channels, rate: d.extra?.rate }));
  }
  const flows = (await askJson('/api/mxl')).json;
  facts.flows = Object.fromEntries((flows?.flows ?? []).map((f) => [f.id ?? f.flow_id, { label: f.label ?? f.name, channels: f.channels ?? f.channel_count, rate: f.rate ?? f.sample_rate }]));
  // the inserts: each module gets the reference tone, then says what it sends
  const racks = (await askJson('/api/racks')).json;
  for (const m of racks.modules) {
    const body = { id: m.id, source: TONE };
    const post = await askJson('/api/racks', body);
    facts.inserts[m.id] = { name: m.name, year: m.year, category: m.category, max: racks.max_channels, body, status: post.status };
  }
  await sleep(6000);
  const mid = (await askJson('/api/racks')).json;
  for (const [id, f] of Object.entries(facts.inserts)) {
    const e = Object.entries(mid.racks[id]?.settings ?? {}).find(([k, v]) => typeof v === 'number' && k !== 'sel');
    if (!e) continue;
    f.set = { id, settings: { [e[0]]: e[1] } };
    f.setStatus = (await askJson('/api/racks', f.set)).status;
  }
  const after = (await askJson('/api/racks')).json;
  for (const [id, f] of Object.entries(facts.inserts)) {
    const r = after.racks[id];
    if (r) {
      f.state = { ...cut({ ...r, settings: undefined, in_dbfs: undefined, out_dbfs: undefined, meters: undefined, ways: undefined, outs: undefined }, 0), settings: cut(r.settings, 1), in_dbfs: ['…'], out_dbfs: ['…'] };
      f.meters = Object.keys(r.meters ?? {});
      f.out = { flow: r.out_flow, label: r.out_label, channels: r.channels, rate: r.rate };
      f.keyed = !!r.keyed;
      f.ways = Object.keys(after.racks[id]).filter((k) => /way|outs/.test(k)).map((k) => [k, cut(r[k], 2)]);
      f.error = r.error;
    }
    const low = id.toLowerCase();
    f.params = params.filter((x) => x.module === 'racks' && x.path.split('/')[1] === low)
      .map((x) => ({ path: x.path, label: x.label, kind: x.kind, min: x.min, max: x.max, unit: x.unit, step: x.step, options: x.options, get: !!x.get, set: !!x.set, rpc: rpc[x.path] }));
  }
  // the whole answers, with each insert at work: the simulated Tap of the pictures
  const answers = {};
  for (const path of Object.keys(owner).filter((p) => p !== '/api/mxl/rings')) { const a = await askJson(path + (QUERIES[path] ?? '')); if (a.status === 200 && a.json !== null) answers[path] = a.json; }
  let text = JSON.stringify({ facts, answers });
  text = text.replace(/"boot":\d+/g, '"boot":1000000000');
  // a last look: nothing of this machine or its user may be in the file
  for (const [from, to] of [[process.env.HOME, '~'], [process.env.HOME.replace(/\/home$/, ''), '~'], [words.pop(), '/path/to/Ward-Beck-Audio-Tap']]) text = text.replaceAll(from, to);
  const bad = words.filter((w) => w.length > 2 && text.toLowerCase().includes(w.toLowerCase()));
  if (bad.length) { console.error(`the facts hold words of this machine or its user: ${bad.join(', ')}`); writeFileSync(`${out}.bad`, text); process.exit(1); }
  writeFileSync(out, text);
}

/** Starts a test Tap in its own namespaces and gives { facts, answers }: the short facts and the whole answer of each GET route. `bin` is the Tap's binary. */
export function tapFacts(bin) {
  const dir = mkdtempSync(join(tmpdir(), 'module-readme-tap-'));
  const me = fileURLToPath(import.meta.url);
  for (const d of ['home', 'run', 'empty']) mkdirSync(join(dir, d));
  writeFileSync(join(dir, 'hostname'), 'wbs-tap\n');
  writeFileSync(join(dir, 'meminfo'), 'MemTotal: 16000000 kB\nMemFree: 8000000 kB\nMemAvailable: 8000000 kB\nSwapTotal: 0 kB\nSwapFree: 0 kB\n');
  writeFileSync(join(dir, 'loadavg'), '0.50 0.50 0.50 1/300 1000\n');
  writeFileSync(join(dir, 'cpuinfo'), [0, 1, 2, 3].map((n) => `processor\t: ${n}\nmodel name\t: Example CPU\ncpu MHz\t\t: 3000.000\n\n`).join(''));
  const words = [hostname(), userInfo().username, homedir().split('/').pop(), readFileSync('/etc/hostname', 'utf8').trim(), resolve(dirname(bin), '../..')]; // the last: the Tap's folder
  const script = `
ip link set lo up; ip link add eth0 type dummy; ip addr add 192.0.2.20/24 dev eth0; ip link set eth0 up; ip route add default dev eth0; hostname wbs-tap
mount -t tmpfs none /dev/shm; mount -t tmpfs none /run
for d in /media /mnt /proc/asound /dev/snd /dev/dri /sys/bus/usb/devices /sys/class/bluetooth /sys/class/drm; do [ -d $d ] && mount --bind "$D/empty" $d; done
mount --bind "$D/meminfo" /proc/meminfo; mount --bind "$D/loadavg" /proc/loadavg; mount --bind "$D/hostname" /etc/hostname; mount --bind "$D/cpuinfo" /proc/cpuinfo
touch /run/ward-beck-audio-tap; mount --bind "$BIN" /run/ward-beck-audio-tap
cd "$D/home"
env -i PATH=/usr/bin:/bin HOME="$D/home" XDG_RUNTIME_DIR="$D/run" LANG=C.UTF-8 TZ=UTC WBS_PORT=8467 WBS_PROCESSES=one WBS_DRY_RUN=1 WBS_TEST_MODE=1 \\
  WBS_AES67_TTL=0 WBS_NO_BROWSER=1 WBS_PROFILE=full WBS_LAUNCH_URL=http://127.0.0.1 WBS_PANEL_PORTS=0 WBS_SNMP=1 \\
  WBS_CONFIG="$D/home/tap.json" WBS_LOG_FILE="$D/home/log/tap.log" nice -n 19 /run/ward-beck-audio-tap --no-browser > "$D/tap.out" 2>&1 &
HOME="$D/home" exec "$NODE" "$ME" --harvest "$D/facts.json" "$WORDS"`;
  const r = spawnSync('unshare', ['-rnumpf', '--mount-proc', 'sh', '-c', script], {
    env: { PATH: '/usr/sbin:/usr/bin:/sbin:/bin', D: dir, BIN: bin, NODE: process.execPath, ME: me, WORDS: JSON.stringify(words) }, stdio: ['ignore', 'inherit', 'inherit'], timeout: 30 * 60_000,
  });
  if (r.status !== 0) throw new Error(`the test Tap gave no facts (exit ${r.status}); its output: ${dir}/tap.out`);
  const got = JSON.parse(readFileSync(join(dir, 'facts.json'), 'utf8'));
  rmSync(dir, { recursive: true, force: true });
  return got;
}

if (process.argv[2] === '--harvest') await harvest(process.argv[3], JSON.parse(process.argv[4]));
