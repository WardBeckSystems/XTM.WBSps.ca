#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-board-meters.mjs: checks what the IN and OUT meters of a circuit board say (src/modules/board-meters.ts).
 *
 *   silent   a module that is on and has no signal says SILENT on both sides
 *   off      a module that is not on says OFF at OUT (a fader with no ON, a zone with MUTE); its IN still says SILENT
 *   signal   a level shows no word, also when the module says that it is not on
 *   wide     an output that its module made again with more channels gets its pages
 *   zone     a module of a place finds its device by the flow that its face carries (M495)
 *   page     a module that lives only in the page (VU (Volume Unit), PPM (Peak Programme Meter), the scanalyzers) says SILENT over the page's meters at rest
 *            (-60 dBFS before the first frame, no signal), and shows a level with a signal
 *
 * Why: user: each board has an IN and an OUT meter that tells the truth (#165). Runs the file in Node with jsdom and a
 * fake fetch (no browser, no Tap). tools/check-module-pcb.mjs checks the boards in Chrome.
 *
 * Usage: node tools/check-board-meters.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
const domWindow = dom.window;
for (const globalName of ['window', 'document', 'Element', 'HTMLElement', 'Node', 'localStorage', 'navigator', 'location', 'addEventListener']) {
  Object.defineProperty(globalThis, globalName, { value: globalName === 'window' ? domWindow : domWindow[globalName], configurable: true, writable: true });
}
// each element is on screen
globalThis.IntersectionObserver = domWindow.IntersectionObserver = class {
  constructor(callback) { this.callback = callback; }
  observe(element) { setTimeout(() => this.callback([{ target: element, isIntersecting: true, intersectionRatio: 1 }])); }
  unobserve() {} disconnect() {}
};

let on = true, level = -120, width = 1;
const device = (id) => ({ id, label: id, kind: 'test', on, reads: [`${id}-in`], writes: [`${id}-out`], endpoints: [], extra: null });
globalThis.fetch = domWindow.fetch = async (url) => {
  const requestUrl = new URL(url), id = requestUrl.searchParams.get('flow');
  const body = requestUrl.pathname === '/api/plugins' ? [{ name: 'test', devices: ['studio-zone-1', 'arena-zone-1', 'arena-zone-2'].map(device) }]
    : requestUrl.pathname === '/api/racks/flows' ? { flows: ['studio-zone-1', 'arena-zone-1', 'arena-zone-2'].flatMap((zone) => [`${zone}-in`, `${zone}-out`]).map((flow) => ({ id: flow, label: flow, channels: 1, domain: 'test' })) }
    : requestUrl.pathname === '/api/params' ? { params: [] }
    : { id, channels: width, peak_dbfs: Array(width).fill(level), metering: { source: 'ring' } };
  return { ok: true, json: async () => body };
};

const out = await build({ input: 'src/modules/board-meters.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { BoardMeters, pageHeard } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? ` (${more})` : ''}`); if (!ok) bad++; };
/** Opens the meters of zone 2 of the arena, waits for its levels, and gives both sides. */
async function sides() {
  const host = document.body.appendChild(document.createElement('div'));
  const meters = new BoardMeters({ model: 'M495', name: 'TEST', engine: { plugin: 'test', device: '*-zone-*' }, io: { in: 'audio', out: 'audio' } }, 2, null, () => {}, [], () => ['arena-zone-2-out'], () => null);
  meters.start(host);
  await new Promise((wake) => setTimeout(wake, 900));
  meters.stop();
  host.remove();
  return { input: meters.side('in'), output: meters.side('out') };
}

let sideStates = await sides();
check('zone: the device is the one of the face', sideStates.output.name === 'arena-zone-2-out' && sideStates.input.name === 'arena-zone-2-in', `${sideStates.input.name} > ${sideStates.output.name}`);
check('silent: both sides say SILENT', sideStates.input.state === 'SILENT' && sideStates.output.state === 'SILENT', `${sideStates.input.state} > ${sideStates.output.state}`);
on = false;
sideStates = await sides();
check('off: OUT says OFF, IN says SILENT', sideStates.input.state === 'SILENT' && sideStates.output.state === 'OFF', `${sideStates.input.state} > ${sideStates.output.state}`);
level = -20;
sideStates = await sides();
check('signal: no word over a level', sideStates.input.state === '' && sideStates.output.state === '', `${sideStates.input.state} > ${sideStates.output.state}`);
width = 12;
sideStates = await sides();
check('wide: 12 channels are two pages', sideStates.output.pages === 2 && sideStates.output.levels.length === 8, `${sideStates.output.pages} pages`);
/** The IN of a page meter (card meter: 'page') over the page's levels `levels`. */
const pageIn = (levels) => new BoardMeters({ model: 'M405', name: 'VU', engine: null, io: { in: 'audio', out: 'none' }, meter: 'page' }, 1, null, () => {}, [], () => [], () => ({ online: true, in: pageHeard(levels), out: null, from: 'MXL FLOW', to: '' })).side('in');
sideStates = { input: pageIn({ dbfs: [-60, -60, -60, -60], hasAudio: false }) };
check('page: the page at rest says SILENT', sideStates.input.state === 'SILENT', sideStates.input.state || `${sideStates.input.levels}`);
sideStates = { input: pageIn({ dbfs: [-18, -18, -12, -120], hasAudio: true }) };
check('page: a signal shows its level', sideStates.input.state === '' && sideStates.input.levels[0] === -18, sideStates.input.state);
process.exit(bad ? 1 : 0);
