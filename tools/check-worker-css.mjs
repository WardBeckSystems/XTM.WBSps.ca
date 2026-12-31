#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-worker-css.mjs: the development server gives no CSS (Cascading Style Sheets) to a worker of a view.
 *
 *   workers   each worker in the folders of VIEW_CSS (tools/view-css-plugin.mjs), with all that it imports: no CSS
 *   views     the code that starts the worker still brings the CSS of its view
 *   types     an `import type` is not followed, because it loads nothing
 *
 * Why: under `npx vite` a CSS import stopped the worker of SCANALYZERS, so its analysis did not start. The built site
 * was right, because a build makes the workers without that plugin.
 *
 * Usage: node tools/check-worker-css.mjs   Exit 1 on any fault. The server only transforms files: it opens no port.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { VIEW_CSS, viewCss, workerFiles } from './view-css-plugin.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
let faults = 0;
/** Prints a fault and counts it. */
const check = (passed, what) => { if (!passed) { console.log(`FAIL ${what}`); faults++; } };

/** Each worker of the view folders, with the file that starts it. */
const workers = VIEW_CSS.flatMap(({ directory }) => readdirSync(join(ROOT, directory), { recursive: true }).filter((name) => /\.(ts|js)$/.test(name)).flatMap((name) =>
  [...readFileSync(join(ROOT, directory, name), 'utf8').matchAll(/new Worker\(new URL\('\.\/([^']+)'/g)].map((found) => ({ starter: join(directory, name), worker: join(directory, name, '..', found[1]) }))));
check(workers.some(({ worker }) => worker.includes('Scanalyzers')), 'the worker of SCANALYZERS was not found');

const cache = mkdtempSync(join(tmpdir(), 'xtm-worker-css-'));
const server = await createServer({ root: ROOT, configFile: false, cacheDir: cache, logLevel: 'error', appType: 'custom', plugins: [viewCss(ROOT)], optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, watch: null } });
/** Gives the addresses of all that `address` loads, itself too. */
async function loads(address, seen = new Set()) {
  if (seen.has(address)) return seen;
  seen.add(address);
  await server.transformRequest(address);
  const loaded = await server.moduleGraph.getModuleByUrl(address);
  for (const next of loaded?.ssrImportedModules?.size ? [] : loaded?.importedModules ?? []) if (!next.url.includes('node_modules')) await loads(next.url, seen);
  return seen;
}
try {
  for (const { starter, worker } of workers) {
    const files = [...await loads(`/${worker}?worker_file&type=module`)];
    check(files.length > 1, `${worker}: nothing of what it imports was read`);
    check(!files.some((file) => /\.css(\?|$)/.test(file)), `${worker} loads ${files.filter((file) => /\.css(\?|$)/.test(file)).join(', ')}`);
    const code = (await server.transformRequest(`/${starter}`)).code;
    check(/import [^\n]*\.css/.test(code), `${starter} no longer brings the CSS of its view`);
  }
} finally { await server.close(); rmSync(cache, { recursive: true, force: true }); }

const folder = mkdtempSync(join(tmpdir(), 'xtm-worker-files-'));
try {
  for (const [name, text] of Object.entries({
    'view.ts': "new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });",
    'worker.ts': "import type { Shape } from './shape';\nimport { one } from './engine';\nexport { two } from './more';\nvoid import('./late');",
    'engine.ts': '', 'more.ts': '', 'late.ts': '', 'shape.ts': '',
  })) writeFileSync(join(folder, name), text);
  const names = [...workerFiles(folder)].map((path) => path.slice(folder.length + 1)).sort().join(' ');
  check(names === 'engine.ts late.ts more.ts worker.ts', `types: the worker loads ${names}`);
} finally { rmSync(folder, { recursive: true, force: true }); }

console.log(faults ? `worker CSS: ${faults} fault(s)` : `worker CSS: passed (${workers.length} worker(s))`);
process.exit(faults ? 1 : 0);
