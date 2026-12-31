/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * stand-in-page.mjs: a page without a browser for the unit tests: jsdom, with the parts that it does not have, and a
 * loader for the TypeScript of the console.
 *
 * Why: each test of a view needs the same window, observers and bundle. No request leaves this process: fetch is refused
 * until the test gives its own.
 *
 * Used by: check-tap-refusals.mjs, check-newer-tap.mjs, check-flow-rows.mjs, check-hostile-text.mjs, check-lab-manager.mjs.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import { menuCard } from './menu-card-plugin.mjs';
import { placementListing } from './placement-listing-plugin.mjs';

/** Stands in for an observer that jsdom does not have. */
class Observer { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
/** Says that each watched element is on screen. */
class OnScreen extends Observer {
  constructor(report) { super(); this.report = report; }
  observe(target) { this.report([{ target, isIntersecting: true, intersectionRatio: 1 }], this); }
}

const startTimer = globalThis.setTimeout;
/** A timer of a minute or more does not keep the test running. Why: a page reads some things again each hour. */
globalThis.setTimeout = (work, milliseconds, ...values) => {
  const timer = startTimer(work, milliseconds, ...values);
  if (milliseconds >= 60_000) timer.unref();
  return timer;
};

/** Opens a page with this `body` at `url` and puts its names into this process. Gives its window. */
export function openPage(body = '', url = 'https://xtm.wbsps.ca/') {
  const { window } = new JSDOM(`<!doctype html><body>${body}</body>`, { url, pretendToBeVisual: true });
  window.ResizeObserver = Observer;
  window.IntersectionObserver = OnScreen;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.CSS = { escape: (text) => text, supports: () => false };
  window.Element.prototype.checkVisibility = () => true;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  globalThis.window = window;
  for (const name of Object.getOwnPropertyNames(window)) if (!(name in globalThis)) globalThis[name] = window[name];
  for (const name of ['Event', 'EventTarget', 'CustomEvent', 'KeyboardEvent', 'MouseEvent']) globalThis[name] = window[name];
  for (const name of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[name] = window[name].bind(window);
  globalThis.fetch = window.fetch = async (address) => { throw new TypeError(`no request leaves this test: ${address}`); };
  return window;
}

/** Bundles files of the console and gives what they export: `exports` is the text of a small module. */
export async function load(exports) {
  const entry = 'virtual:stand-in-page';
  const output = await build({
    input: entry, write: false, platform: 'browser', logLevel: 'silent', output: { format: 'esm', codeSplitting: false },
    moduleTypes: { '.css': 'empty', '.wasm': 'empty', '.png': 'empty', '.webp': 'empty', '.svg': 'text' },
    transform: { define: { __BUILD_STAMP__: '"0.0.0"', __APP_VERSION__: '"0.0.0"', 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false' } },
    plugins: [{ name: 'stand-in-page', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? { code: exports, moduleType: 'ts' } : null) }, menuCard(), placementListing(process.cwd())],
  });
  return import(`data:text/javascript;base64,${Buffer.from(output.output[0].code).toString('base64')}`);
}

/** Gives an answer of a stand-in Tap. */
export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Waits until `ready` gives true, at most `milliseconds`. Gives its last answer. */
export async function until(ready, milliseconds = 3000) {
  const end = Date.now() + milliseconds;
  while (!ready() && Date.now() < end) await new Promise((resolve) => setTimeout(resolve, 10));
  return !!ready();
}
