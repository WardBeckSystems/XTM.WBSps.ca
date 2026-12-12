#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * plugin-faces.mjs: the module faces the XTM draws (InsertFace.panel, src/modules/insert-rack.ts) written as JSON for
 * the VST3 / CLAP / standalone plugins, so a plugin's panel is the website's: one source for where every knob, key,
 * lamp, legend and wire sits (Ward-Beck-Plugin-Core panel `Face::from_json` draws it with egui).
 *
 *   writes   <module clone>/SOFTWARE/plugin/face.json for each module below whose clone has a plugin crate
 *            (clones: ../WBSps.ca/Github.WardBeckSystems/MODULES/<CAT>/MODULES.<CAT>.<ID>-…, or --modules DIR)
 *   --check  writes nothing: exit 1 if a face.json differs from the face the XTM draws (run before a release)
 *   --out D  writes D/<ID>.json instead (to look at them)
 *
 * The faces' functions (a knob's `fmt`) are left out: the plugin prints its own parameter's value.
 *
 * Usage: node tools/plugin-faces.mjs [--check] [--modules DIR] [--out DIR]
 */
import { createServer } from 'vite';
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: o } = parseArgs({ options: { check: { type: 'boolean' }, modules: { type: 'string' }, out: { type: 'string' } } });
const MODULES = resolve(o.modules ?? '../WBSps.ca/Github.WardBeckSystems/MODULES');

/** the faces the plugins draw: id → the face's file (its export is named by the id) */
const FACES = {
  M404: 'Filters.WBSps.ca/web/M404.ts', M462: 'Filters.WBSps.ca/web/M462.ts', M462A: 'Filters.WBSps.ca/web/M462A.ts',
  M462B: 'Filters.WBSps.ca/web/M462B.ts', M402B: 'Filters.WBSps.ca/web/M402B.ts', M464: 'Filters.WBSps.ca/web/M464.ts',
  M406B: 'Compressor.WBSps.ca/web/M406B.ts', M466: 'Compressor.WBSps.ca/web/M466.ts', M467: 'Compressor.WBSps.ca/web/M467.ts',
};

/** the module's clone (MODULES/<CAT>/MODULES.<CAT>.<ID>-…), if it has a plugin crate */
function cloneOf(id) {
  if (!existsSync(MODULES)) return null;
  for (const cat of readdirSync(MODULES)) {
    const dir = join(MODULES, cat);
    let names = [];
    try { names = readdirSync(dir); } catch { continue; }
    const hit = names.find((n) => n.startsWith(`MODULES.${cat}.${id}-`));
    if (hit && existsSync(join(dir, hit, 'SOFTWARE/plugin/Cargo.toml'))) return join(dir, hit, 'SOFTWARE/plugin');
  }
  return null;
}

const server = await createServer({
  root: process.cwd(), configFile: false, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] },
});
let bad = 0;
try {
  for (const [id, file] of Object.entries(FACES)) {
    const face = (await server.ssrLoadModule(`/${file}`))[id];
    if (!face?.panel) { console.log(`${id}: no panel in ${file}`); bad++; continue; }
    const json = `${JSON.stringify({ id, model: face.model ?? id, brand: 'WBS', label: face.label, source: `XTM.WBSps.ca/${file}`, panel: face.panel }, null, 1)}\n`;
    if (o.out) {
      mkdirSync(o.out, { recursive: true });
      writeFileSync(join(o.out, `${id}.json`), json);
      continue;
    }
    const crate = cloneOf(id);
    if (!crate) { console.log(`${id}: no plugin crate under ${MODULES}`); continue; }
    const path = join(crate, 'face.json');
    const was = existsSync(path) ? readFileSync(path, 'utf8') : '';
    if (was === json) continue;
    if (o.check) { console.log(`${id}: ${path} differs from the XTM's face`); bad++; continue; }
    writeFileSync(path, json);
    console.log(`${id}: wrote ${path}`);
  }
} finally {
  await server.close();
}
process.exit(bad ? 1 : 0);
