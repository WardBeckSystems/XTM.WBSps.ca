#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-nielsen-sources.mjs: checks that a NIELSEN decoder can take any audio (src/modules/nielsen-sources.ts).
 *
 *   any       the INPUT list holds every flow of GET /api/racks/flows: an INTERCOM line, a router output, NDI (Network Device Interface) receive, an
 *             AES67 receiver, the WEB BROWSER microphone, a fader output, a flow of another domain (not only the old few
 *             of GET /api/mxl)
 *   names     a router output shows its masking-tape name (namedFlows); the screen name is that name
 *   stream    the list has no groups of its own and is long, so it opens as the STREAM MANAGER (families + search),
 *             as every other flow picker
 *   lazy      fetchSources is the only network call; building the list makes none
 *
 * Why: user, 2026-12-13: "i should be able to route any audio into a neilsen". Runs the file in Node with jsdom and a
 * fake fetch (no browser, no Tap). The Tap side is tested by cargo test -p wbs-watermark-app
 * (any_flow_can_be_watched_and_is_read).
 *
 * Usage: node tools/check-nielsen-sources.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
const domWindow = dom.window;
for (const globalName of ['window', 'document', 'Element', 'HTMLElement', 'Node', 'localStorage', 'navigator', 'location', 'addEventListener']) {
  Object.defineProperty(globalThis, globalName, { value: globalName === 'window' ? domWindow : domWindow[globalName], configurable: true, writable: true });
}
domWindow.IntersectionObserver = globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };

const FLOWS = [
  { id: 'wbs-flow-master-stereo', label: 'Ward-Beck Master Bus (Float32 5.1)', channels: 6, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-coms-line3', label: 'COMS Line 3 Transmit', channels: 1, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-router-out-2', label: 'ROUTER OUT 2', channels: 6, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-ndi-rx1', label: 'NDI RX 1', channels: 2, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-rx3', label: 'RX 3', channels: 8, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-flow-browser-mic', label: 'BROWSER MIC', channels: 1, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-flow-browser-tab', label: 'BROWSER TAB', channels: 2, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-faders-aux', label: 'FADERS AUX 1-4', channels: 4, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-faders-master', label: 'FADERS MASTER', channels: 2, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'wbs-flow-bit-spitter-16', label: 'ABS-1 Bit Spitter (16 ch)', channels: 16, rate: 48000, domain: 'domain-wbs-dmf-01' },
  { id: 'd72362ef-aec9-5b0f-a18d-912108000000', label: 'Sweep', channels: 2, rate: 48000, domain: 'Ward-Beck Test Signals' },
];
let calls = 0;
globalThis.fetch = domWindow.fetch = async (url) => {
  calls++;
  if (!String(url).endsWith('/api/racks/flows')) throw new Error(`unexpected call ${url}`);
  return { ok: true, json: async () => ({ flows: FLOWS }) };
};
domWindow.xtmWebRouter = { routerOutLabel: (outputNumber) => (outputNumber === 2 ? 'PROGRAM A' : `ROUTER OUT ${outputNumber}`) };

const out = await build({ input: 'src/modules/nielsen-sources.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { fetchSources, sourceChoices, sourceName } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);
const streamManagerBuild = await build({ input: 'src/views/xtm/lib/stream-manager.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { STREAM_MANAGER_MINIMUM } = await import(`data:text/javascript;base64,${Buffer.from(streamManagerBuild.output[0].code).toString('base64')}`);

let bad = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? ` (${more})` : ''}`); if (!ok) bad++; };

const flows = await fetchSources();
check('lazy: one call to /api/racks/flows', calls === 1, `${calls}`);
const choices = sourceChoices(flows);
check('lazy: building the list makes no call', calls === 1);
const values = choices.map((choice) => choice.value);
check('any: NONE first', choices[0].value === '' && choices[0].label === 'NONE');
for (const id of FLOWS.map((flow) => flow.id)) check(`any: ${id} offered`, values.includes(id));
const rtr = choices.find((choice) => choice.value === 'wbs-router-out-2');
check('names: router output by its masking tape', rtr?.label === 'PROGRAM A (6)', rtr?.label);
check('names: screen shows the same name', sourceName(flows, 'wbs-router-out-2') === 'PROGRAM A');
check('names: a lost source shows SOURCE GONE, never its id (XTM issue 444)', sourceName(flows, 'wbs-gone') === 'SOURCE GONE', sourceName(flows, 'wbs-gone'));
check('names: channel count like the other pickers', choices.find((choice) => choice.value === 'wbs-coms-line3')?.label === 'COMS Line 3 Transmit (1)');
check('stream: no groups of its own, long enough for the STREAM MANAGER', choices.every((choice) => !choice.group) && choices.length >= STREAM_MANAGER_MINIMUM, `${choices.length} ≥ ${STREAM_MANAGER_MINIMUM}`);
check('names: the tooltip says which channels decode', /decodes ch 1-2/.test(choices.find((choice) => choice.value === 'wbs-rx3')?.title ?? ''));

globalThis.fetch = domWindow.fetch = async () => { throw new Error('no Tap'); };
check('no TAP: null, the old list stays', (await fetchSources()) === null);

console.log(bad ? `${bad} fault(s)` : 'all ok');
process.exit(bad ? 1 : 0);
