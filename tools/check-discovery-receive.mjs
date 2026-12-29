#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-discovery-receive.mjs: checks that DISCOVERY can put a found stream on a receiver before the RECEIVERS view
 * was ever opened (Ward-Beck-Audio-Tap issue 133).
 *
 *   lines       the router has its sixteen receiver lines from the start
 *   key         a found stream with an SDP (Session Description Protocol) description has a receiver key
 *   pick        a pick posts that stream to the Tap's receiver
 *   view        the RECEIVERS view, opened later, shows the pick
 *
 * Why: on a fresh install DISCOVERY offered no receiver key and gave no reason. Runs the router and DISCOVERY in jsdom
 * with a pretend Tap: no request leaves the process.
 *
 * Usage: node tools/check-discovery-receive.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import { menuCard } from './menu-card-plugin.mjs';

const dom = new JSDOM('<!doctype html><body><div id="router"></div><div id="receivers"></div><div id="discovery"></div></body>', { pretendToBeVisual: true, url: 'http://xtm.test/' });
for (const globalName of ['window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'Storage', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'SVGElement', 'MutationObserver', 'CustomEvent', 'Event', 'FocusEvent', 'MouseEvent', 'KeyboardEvent', 'CSS', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'innerWidth', 'innerHeight', 'scrollX', 'scrollY']) {
  Object.defineProperty(globalThis, globalName, { value: dom.window[globalName], configurable: true, writable: true });
}
for (const globalName of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[globalName] = dom.window[globalName].bind(dom.window);
globalThis.__APP_VERSION__ = '0';
// jsdom has no layout: each watched element comes on screen at once, so that the views' polls run.
globalThis.IntersectionObserver = dom.window.IntersectionObserver = class {
  constructor(tell) { this.tell = tell; }
  observe(target) { queueMicrotask(() => this.tell([{ target, isIntersecting: true }])); }
  unobserve() {}
  disconnect() {}
};
globalThis.ResizeObserver = dom.window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
console.warn = console.info = () => {};
dom.window.matchMedia = globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
dom.window.Element.prototype.getClientRects = () => [{}];
dom.window.Element.prototype.checkVisibility = () => true;
dom.window.Element.prototype.scrollIntoView = () => {};

/** The SDP description of the found stream. */
const SDP = 'v=0\r\no=- 1 1 IN IP4 192.0.2.7\r\ns=Studio desk\r\nc=IN IP4 239.69.1.1/16\r\nm=audio 5004 RTP/AVP 96\r\na=rtpmap:96 L24/48000/2\r\n';
/** What was posted to the pretend Tap. */
const posts = [];
globalThis.fetch = dom.window.fetch = (address, options) => {
  const path = new URL(String(address), 'http://xtm.test/').pathname;
  if (options?.method === 'POST') posts.push({ path, body: JSON.parse(options.body) });
  if (path === '/api/discovery') {
    const heard = { key: 'sap|one', name: 'Studio desk', protocol: 'sap', sdp: SDP, multicast_ip: '239.69.1.1', port: 5004, channels: 2, sample_rate: 48000 };
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ wild: [heard], mine: [], wrapped: [], events: [], listening: true }) });
  }
  return Promise.reject(new TypeError('the pretend Tap has no such path'));
};

const noListing = { name: 'no-listing', resolveId: (source) => (source.startsWith('virtual:') ? `\0${source}` : null), load: (moduleName) => (moduleName.startsWith('\0virtual:') ? 'export default {};' : null) };
const entry = { name: 'entry', resolveId: (source) => (source === 'entry' ? '\0entry' : null), load: (moduleName) => (moduleName === '\0entry' ? `export { WebRouter } from '${process.cwd()}/SUB MODULE - WebRouter/src/web-router.ts'; export { DiscoveryView } from '${process.cwd()}/src/views/discovery-view.ts';` : null) };
const out = await build({ input: 'entry', plugins: [entry, noListing, menuCard()], write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty', '.svg': 'dataurl' }, transform: { define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false' } }, logLevel: 'silent' });
const { WebRouter, DiscoveryView } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
/** Waits for the pretend Tap's answers. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));
const errors = [];
process.on('uncaughtException', (error) => errors.push(error));
process.on('unhandledRejection', (error) => errors.push(error));

// As at the start of the page: the router runs, no view of it was opened.
const router = new WebRouter(document.getElementById('router')).start();
window.xtmWebRouter = router;
check(router.receiveLineList().length === 16, `16 receiver lines from the start (got ${router.receiveLineList().length})`);

new DiscoveryView(document.getElementById('discovery')).build();
await settle();
const receiveKey = document.querySelector('#dvWild [data-rx-to]');
check(!!receiveKey, `the found stream has an RX key (status "${document.querySelector('#dvStatus')?.textContent}", ${errors[0]?.message ?? 'no error'})`);
receiveKey?.click();
const choice = document.querySelector('.dm-menu [data-value="0"]') ?? [...document.querySelectorAll('.dm-menu [role="option"]')][0];
check(!!choice, 'the key lists the receiver lines');
choice?.click();
await settle();
const receive = posts.find((post) => post.path === '/api/receiver');
check(receive?.body.slot === 'rx1' && receive.body.kind === 'aoip' && receive.body.ref === SDP.trim(), `the pick posts the SDP to RX 1 (${JSON.stringify(receive?.body)})`);
check(document.querySelector('#dvWild [data-rx-to]')?.textContent === 'RX 1', 'the key names its line');

router.mountReceivers(document.getElementById('receivers'));
const picker = document.querySelector('#receivers [data-rx8-pick="0"]');
check(picker?.value === SDP.trim(), 'the RECEIVERS view, opened later, shows the pick');
check(document.querySelectorAll('#receivers [data-rx8-pick]').length === 16, 'sixteen pickers');

router.destroy();
console.log(bad ? `${bad} fault(s)` : 'DISCOVERY receives before the RECEIVERS view opens: ok');
process.exit(bad ? 1 : 0);
