/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The facts of the Audio Tap for the module READMEs: routes, answers, examples, devices and parameters, in facts.json.
 *
 * Why a file: a README must come out the same on each machine and in CI, where no Tap runs. `--facts` makes the file
 * from a test Tap; all other runs only read it.
 *
 * The test Tap is never the live one. It runs in its own user, network, mount, host-name and process namespace
 * (unshare), with an empty configuration, an own /dev/shm and no sound card, no USB (Universal Serial Bus), no D-Bus and no host name of this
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

/** The routes that the Tap's build-time catalogue lists from its tests, not from its API (Application Programming Interface). */
const NOT_ROUTES = new Set(['/api/other', '/api/ingest/nothing', '/api/egress/../x', '/api/receiver#rx3']);
/** The routes that the catalogue lists with a POST that the plugin does not answer (it finds the path beside another POST). */
const READ_ONLY = new Set(['/api/anc/panels', '/api/touchpanel/values', '/api/mxl/explorer', '/api/mxl/explorer/flow']);
/** The POST bodies of the routes that no parameter describes (from the document comment at the head of each crate). */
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
  '/api/sprockets': [{ fps: '24' }, { capture: false }, { av: false }],
  '/api/signal-presence': [{ n: 1, flow: TONE }, { n: 1, threshold_db: -50 }],
  '/api/matrix': [{ in: 1, flow: TONE }, { out: 1, name: 'MTX 1' }],
  '/api/anc': [{ gen: { enable: true } }],
  '/api/midi/analyzer': [{ pause: true }, { clear: true }],
  '/api/touchpanel': [{ add: { kind: 'button', x: 2, y: 3 } }, { set: { id: 'fader-1', value: -10 } }],
};

/** The keys of an answer that stay in the example although they stand after the first ones. Why: a reader needs them, and `cut` counts. */
const KEEP = { '/api/sprockets': ['av'] };

/** The queries of the GET routes that answer nothing without one. */
const QUERIES = { '/api/microcom/poll': '?id=1', '/api/mxl/explorer/flow': `?domain=domain-wbs-dmf-01&flow=${TONE}`, '/api/anc/panels': '?panel=stn1', '/api/mxlsdk/compare': `?flow=${TONE}` };

for (const venue of ['arena', 'stadium', 'studio', 'gathering', 'audience', 'concerthall', 'openfield', 'bobsleigh', 'tennis', 'pingpong', 'hockey', 'boxing', 'swimming', 'sports', 'places']) BODIES[`/api/${venue}`] = [{ n: 1, flow: TONE, level_db: -6 }];

const sleep = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds));
/** Asks the test Tap, at most 20 s. Gives { status, type, text }. Why: a route that streams must not hold the harvest. */
async function ask(path, body) {
  try {
    const response = await fetch(TAP + path, { method: body === undefined ? 'GET' : 'POST', body: body === undefined ? undefined : JSON.stringify(body), headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120_000) });
    return { status: response.status, type: response.headers.get('content-type') ?? '', text: await response.text() };
  } catch (failure) { return { status: 0, type: '', text: String(failure.message) }; }
}
/** The same, as JSON (JavaScript Object Notation; null when the answer is none). */
async function askJson(path, body) {
  const reply = await ask(path, body);
  try { return { status: reply.status, json: JSON.parse(reply.text) }; } catch { return { status: reply.status, json: null, type: reply.type, text: reply.text.slice(0, 200) }; }
}

/**
 * Cuts an answer to what a reader needs: one item of a list, the first keys of an object, three levels, short texts.
 *
 * `keep`: keys of the first level that always stay. Why: GET /api/coms is 200 kilobytes. "…" says in words what is cut, so nobody reads the example as the whole answer.
 */
export function cut(value, depth = 0, keep = []) {
  const keys = [14, 8, 5][depth] ?? 4;
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== 'object' || item === null)) return value.length > 4 ? [...value.slice(0, 2).map((item) => cut(item, depth + 1)), `… ${value.length - 2} more`] : value.map((item) => cut(item, depth + 1));
    if (depth >= 3) return [`… ${value.length} items`];
    return value.length > 1 ? [cut(value[0], depth + 1), `… ${value.length - 1} more`] : value.map((item) => cut(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    const pairs = Object.entries(value);
    if (depth >= 3 && pairs.length) return { '…': `${pairs.length} keys` };
    const shown = pairs.filter(([key], index) => index < keys || keep.includes(key)), more = pairs.length - shown.length;
    const out = Object.fromEntries(shown.map(([key, item]) => [key, cut(item, depth + 1)]));
    if (more) out['…'] = `${more} more key${more > 1 ? 's' : ''}`;
    return out;
  }
  if (typeof value === 'string' && value.length > 70) return `${value.slice(0, 60)} …`;
  if (typeof value === 'number' && !Number.isInteger(value)) return +value.toPrecision(6);
  return value;
}

/** The values of a place in the paths, in short: "1 … 48", or a list. */
function span(values) {
  const distinct = [...new Set(values)];
  const numbers = distinct.map(Number).sort((first, second) => first - second);
  if (numbers.every(Number.isInteger) && numbers.length > 2 && numbers.at(-1) - numbers[0] === numbers.length - 1) return `${numbers[0]} … ${numbers.at(-1)}`;
  return distinct.length > 10 ? `${distinct.slice(0, 9).join(', ')}, …` : distinct.join(', ');
}
/**
 * Puts the parameters that differ only in a number on one line: faders/3/level → faders/<n>/level, n = 1 … 128.
 *
 * Why: the registry has more than 10,000. A model number (m457) is not such a number.
 */
export function group(list) {
  const by = new Map();
  for (const item of list) {
    const at = [];
    const path = item.path.split('/').map((segment) => {
      const match = /^([a-z-]*?)(\d{1,3})$/i.exec(segment);
      if (!match || /^[mw]$/i.test(match[1])) return segment;
      at.push(match[2]);
      return `${match[1]}<${'nmk'[at.length - 1] ?? 'x'}>`;
    }).join('/');
    const { path: ignoredPath, label, body: ignoredBody, rpc, ...rest } = item;
    const key = JSON.stringify([path, rest]);
    const seen = by.get(key) ?? { path, first: item.path, label, rpc, ...rest, at: [] };
    at.forEach((value, index) => { (seen.at[index] ??= []).push(value); });
    by.set(key, seen);
  }
  return [...by.values()].map((entry) => ({ ...entry, at: entry.at.length ? entry.at.map(span) : undefined }));
}

/** Reads all of the test Tap, inside the namespace, and writes it to `out`. */
async function harvest(out, words) {
  for (let index = 0; index < 600 && (await ask('/api/status')).status !== 200; index++) await sleep(500);
  await sleep(8000); // each plugin starts its work some seconds after the port opens
  await ask('/api/microcom/open', {}); // connection 1, for its poll
  const plugins = (await askJson('/api/plugins')).json;
  const params = (await askJson('/api/params')).json.params;
  const version = (await askJson('/api/version')).json;
  const rpc = {};
  for (const method of (await askJson('/api/rpc/methods')).json?.methods ?? []) if (method.path) (rpc[method.path] ??= []).push(method.name);
  const facts = { tap: version?.tap_version ?? '', plugins: {}, inserts: {} };
  const owner = {};
  for (const plugin of plugins) for (const endpoint of plugin.endpoints) if (endpoint.get && !(endpoint.path in owner)) owner[endpoint.path] = plugin.name;
  for (const plugin of plugins) {
    const routes = [];
    for (const failure of plugin.endpoints) {
      if (NOT_ROUTES.has(failure.path) || (owner[failure.path] && owner[failure.path] !== plugin.name)) continue;
      const record = { path: failure.path + (QUERIES[failure.path] ?? ''), get: failure.get, post: failure.post && !READ_ONLY.has(failure.path) };
      if (failure.get) {
        const answer = await askJson(record.path);
        record.answer = answer.json === null ? undefined : cut(answer.json, 0, KEEP[failure.path]);
        record.status = answer.status;
        if (answer.json === null) record.type = answer.type;
      }
      routes.push(record);
    }
    facts.plugins[plugin.name] = { routes, devices: [], params: [] };
  }
  // the parameters, as the registry gives them, before any example changes a value
  for (const item of params) {
    const row = { path: item.path, label: item.label, kind: item.kind, min: item.min, max: item.max, unit: item.unit, step: item.step, options: item.options, get: !!item.get, set: !!item.set, body: item.set?.body, rpc: rpc[item.path] };
    if (item.module === 'racks') continue;
    (facts.plugins[item.module] ??= { routes: [], devices: [], params: [] }).params.push(row);
  }
  for (const plugin of Object.values(facts.plugins)) plugin.params = group(plugin.params);
  // the POST examples: on the test Tap only
  for (const [name, plugin] of Object.entries(facts.plugins)) {
    for (const route of plugin.routes.filter((item) => item.post)) {
      const bodies = [...(BODIES[route.path] ?? [])];
      // and the first settings of the registry on this route, with their own value now
      for (const item of params.filter((other) => other.module === name && other.set?.path === route.path && other.kind !== 'action' && other.value !== null && other.value !== '')) {
        if (bodies.length >= 2) break;
        bodies.push(JSON.parse(item.set.body.replace('$v', JSON.stringify(item.value))));
      }
      route.examples = [];
      for (const body of bodies.slice(0, 3)) {
        const answer = await askJson(route.path, body);
        const same = answer.json && route.answer && typeof answer.json === 'object' && Object.keys(cut(answer.json, 0, KEEP[route.path])).join() === Object.keys(route.answer).join();
        route.examples.push({ body, status: answer.status, error: answer.status >= 400 ? answer.text : undefined, answer: same ? undefined : answer.json === null ? undefined : cut(answer.json, 1), same: !!same });
      }
    }
  }
  // the devices after the examples: a routed one names its flows
  await sleep(3000);
  for (const plugin of (await askJson('/api/plugins')).json) {
    if (plugin.name === 'racks') continue;
    facts.plugins[plugin.name].devices = plugin.devices.map((device) => ({ id: device.id, label: device.label, kind: device.kind, reads: device.reads, writes: device.writes, channels: device.extra?.channels, rate: device.extra?.rate }));
  }
  const flows = (await askJson('/api/mxl')).json;
  facts.flows = Object.fromEntries((flows?.flows ?? []).map((flow) => [flow.id ?? flow.flow_id, { label: flow.label ?? flow.name, channels: flow.channels ?? flow.channel_count, rate: flow.rate ?? flow.sample_rate }]));
  // the inserts: each module gets the reference tone, then says what it sends
  const racks = (await askJson('/api/racks')).json;
  for (const module of racks.modules) {
    const body = { id: module.id, source: TONE };
    const post = await askJson('/api/racks', body);
    facts.inserts[module.id] = { name: module.name, year: module.year, category: module.category, max: racks.max_channels, body, status: post.status };
  }
  await sleep(6000);
  const mid = (await askJson('/api/racks')).json;
  for (const [id, insert] of Object.entries(facts.inserts)) {
    const failure = Object.entries(mid.racks[id]?.settings ?? {}).find(([key, value]) => typeof value === 'number' && key !== 'sel');
    if (!failure) continue;
    insert.set = { id, settings: { [failure[0]]: failure[1] } };
    insert.setStatus = (await askJson('/api/racks', insert.set)).status;
  }
  const after = (await askJson('/api/racks')).json;
  for (const [id, plugin] of Object.entries(facts.inserts)) {
    const rack = after.racks[id];
    if (rack) {
      plugin.state = { ...cut({ ...rack, settings: undefined, in_dbfs: undefined, out_dbfs: undefined, meters: undefined, ways: undefined, outs: undefined }, 0), settings: cut(rack.settings, 1), in_dbfs: ['…'], out_dbfs: ['…'] };
      plugin.meters = Object.keys(rack.meters ?? {});
      plugin.out = { flow: rack.out_flow, label: rack.out_label, channels: rack.channels, rate: rack.rate };
      plugin.keyed = !!rack.keyed;
      plugin.ways = Object.keys(after.racks[id]).filter((key) => /way|outs/.test(key)).map((key) => [key, cut(rack[key], 2)]);
      plugin.error = rack.error;
    }
    const low = id.toLowerCase();
    plugin.params = params.filter((item) => item.module === 'racks' && item.path.split('/')[1] === low)
      .map((item) => ({ path: item.path, label: item.label, kind: item.kind, min: item.min, max: item.max, unit: item.unit, step: item.step, options: item.options, get: !!item.get, set: !!item.set, rpc: rpc[item.path] }));
  }
  // the whole answers, with each insert at work: the simulated Tap of the pictures
  const answers = {};
  for (const path of Object.keys(owner).filter((path) => path !== '/api/mxl/rings')) { const answer = await askJson(path + (QUERIES[path] ?? '')); if (answer.status === 200 && answer.json !== null) answers[path] = answer.json; }
  let text = JSON.stringify({ facts, answers });
  text = text.replace(/"boot":\d+/g, '"boot":1000000000');
  // a last look: nothing of this machine or its user may be in the file
  for (const [from, to] of [[process.env.HOME, '~'], [process.env.HOME.replace(/\/home$/, ''), '~'], [words.pop(), '/path/to/Ward-Beck-Audio-Tap']]) text = text.replaceAll(from, to);
  const bad = words.filter((word) => word.length > 2 && text.toLowerCase().includes(word.toLowerCase()));
  if (bad.length) { console.error(`the facts hold words of this machine or its user: ${bad.join(', ')}`); writeFileSync(`${out}.bad`, text); process.exit(1); }
  writeFileSync(out, text);
}

/** Starts a test Tap in its own namespaces and gives { facts, answers }: the short facts and the whole answer of each GET route. `bin` is the Tap's binary. */
export function tapFacts(bin) {
  const directory = mkdtempSync(join(tmpdir(), 'module-readme-tap-'));
  const me = fileURLToPath(import.meta.url);
  for (const folder of ['home', 'run', 'empty']) mkdirSync(join(directory, folder));
  writeFileSync(join(directory, 'hostname'), 'wbs-tap\n');
  writeFileSync(join(directory, 'meminfo'), 'MemTotal: 16000000 kB\nMemFree: 8000000 kB\nMemAvailable: 8000000 kB\nSwapTotal: 0 kB\nSwapFree: 0 kB\n');
  writeFileSync(join(directory, 'loadavg'), '0.50 0.50 0.50 1/300 1000\n');
  writeFileSync(join(directory, 'cpuinfo'), [0, 1, 2, 3].map((processor) => `processor\t: ${processor}\nmodel name\t: Example CPU\ncpu MHz\t\t: 3000.000\n\n`).join(''));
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
  const run = spawnSync('unshare', ['-rnumpf', '--mount-proc', 'sh', '-c', script], {
    env: { PATH: '/usr/sbin:/usr/bin:/sbin:/bin', D: directory, BIN: bin, NODE: process.execPath, ME: me, WORDS: JSON.stringify(words) }, stdio: ['ignore', 'inherit', 'inherit'], timeout: 30 * 60_000,
  });
  if (run.status !== 0) throw new Error(`the test Tap gave no facts (exit ${run.status}); its output: ${directory}/tap.out`);
  const got = JSON.parse(readFileSync(join(directory, 'facts.json'), 'utf8'));
  rmSync(directory, { recursive: true, force: true });
  return got;
}

if (process.argv[2] === '--harvest') await harvest(process.argv[3], JSON.parse(process.argv[4]));
