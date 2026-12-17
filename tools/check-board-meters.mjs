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
 *   page     a module that lives only in the page (VU, PPM, the scanalyzers) says SILENT over the page's meters at rest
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
const w = dom.window;
for (const k of ['window', 'document', 'Element', 'HTMLElement', 'Node', 'localStorage', 'navigator', 'location', 'addEventListener']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? w : w[k], configurable: true, writable: true });
}
// each element is on screen
globalThis.IntersectionObserver = w.IntersectionObserver = class {
  constructor(fn) { this.fn = fn; }
  observe(el) { setTimeout(() => this.fn([{ target: el, isIntersecting: true, intersectionRatio: 1 }])); }
  unobserve() {} disconnect() {}
};

let on = true, level = -120, width = 1;
const device = (id) => ({ id, label: id, kind: 'test', on, reads: [`${id}-in`], writes: [`${id}-out`], endpoints: [], extra: null });
globalThis.fetch = w.fetch = async (url) => {
  const u = new URL(url), id = u.searchParams.get('flow');
  const body = u.pathname === '/api/plugins' ? [{ name: 'test', devices: ['studio-zone-1', 'arena-zone-1', 'arena-zone-2'].map(device) }]
    : u.pathname === '/api/racks/flows' ? { flows: ['studio-zone-1', 'arena-zone-1', 'arena-zone-2'].flatMap((d) => [`${d}-in`, `${d}-out`]).map((f) => ({ id: f, label: f, channels: 1, domain: 'test' })) }
    : u.pathname === '/api/params' ? { params: [] }
    : { id, channels: width, peak_dbfs: Array(width).fill(level), metering: { source: 'ring' } };
  return { ok: true, json: async () => body };
};

const out = await build({ input: 'src/modules/board-meters.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { BoardMeters, pageHeard } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? ` (${more})` : ''}`); if (!ok) bad++; };
/** Opens the meters of zone 2 of the arena, waits for its levels, and gives both sides. */
async function sides() {
  const el = document.body.appendChild(document.createElement('div'));
  const m = new BoardMeters({ model: 'M495', name: 'TEST', engine: { plugin: 'test', device: '*-zone-*' }, io: { in: 'audio', out: 'audio' } }, 2, null, () => {}, [], () => ['arena-zone-2-out'], () => null);
  m.start(el);
  await new Promise((r) => setTimeout(r, 900));
  m.stop();
  el.remove();
  return { i: m.side('in'), o: m.side('out') };
}

let s = await sides();
check('zone: the device is the one of the face', s.o.name === 'arena-zone-2-out' && s.i.name === 'arena-zone-2-in', `${s.i.name} > ${s.o.name}`);
check('silent: both sides say SILENT', s.i.state === 'SILENT' && s.o.state === 'SILENT', `${s.i.state} > ${s.o.state}`);
on = false;
s = await sides();
check('off: OUT says OFF, IN says SILENT', s.i.state === 'SILENT' && s.o.state === 'OFF', `${s.i.state} > ${s.o.state}`);
level = -20;
s = await sides();
check('signal: no word over a level', s.i.state === '' && s.o.state === '', `${s.i.state} > ${s.o.state}`);
width = 12;
s = await sides();
check('wide: 12 channels are two pages', s.o.pages === 2 && s.o.dbs.length === 8, `${s.o.pages} pages`);
/** The IN of a page meter (card meter: 'page') over the page's levels `l`. */
const pageIn = (l) => new BoardMeters({ model: 'M405', name: 'VU', engine: null, io: { in: 'audio', out: 'none' }, meter: 'page' }, 1, null, () => {}, [], () => [], () => ({ online: true, in: pageHeard(l), out: null, from: 'MXL FLOW', to: '' })).side('in');
s = { i: pageIn({ dbfs: [-60, -60, -60, -60], hasAudio: false }) };
check('page: the page at rest says SILENT', s.i.state === 'SILENT', s.i.state || `${s.i.dbs}`);
s = { i: pageIn({ dbfs: [-18, -18, -12, -120], hasAudio: true }) };
check('page: a signal shows its level', s.i.state === '' && s.i.dbs[0] === -18, s.i.state);
process.exit(bad ? 1 : 0);
