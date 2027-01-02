#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * plugin-faces.mjs: the module faces the XTM (Ward-Beck XTM console) draws (InsertFace.panel, src/modules/insert-rack.ts) written as JSON (JavaScript Object Notation) for
 * the VST3 / CLAP (CLever Audio Plug-in) / standalone plugins, so a plugin's panel is the website's: one source for where every knob, key,
 * lamp, legend and wire sits (Ward-Beck-Plugin-Core panel `Face::from_json` draws it with egui).
 *
 *   writes   <module clone>/SOFTWARE/plugin/face.json for each module below whose clone has a plugin crate
 *            (clones: ../WBSps.ca/Github.WardBeckSystems/MODULES/<CAT>/MODULES.<CAT>.<ID>-…, or --modules FOLDER)
 *   --check  writes nothing: exit 1 if a face.json differs from the face the XTM draws (run before a release)
 *   --out D  writes D/<ID>.json instead (to look at them)
 *   --core   writes only the faces of the newer modules (CORE_FACES: the M466 parts, M466S and the repository modules, whose
 *            DSP (Digital Signal Processing) is in Ward-Beck-Plugin-Core inserts) to ../Ward-Beck-Plugin-Core/modules/faces/<ID>.json, for the
 *            wbs-modules plugin bundle (user, 2026-12-14: "all the new compressor and filters as well" as VSTs)
 *
 * The faces' functions (a knob's `fmt`) are left out: the plugin prints its own parameter's value.
 *
 * Usage: node tools/plugin-faces.mjs [--check] [--core] [--modules FOLDER] [--out FOLDER]
 */
import { createServer } from 'vite';
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: options } = parseArgs({ options: { check: { type: 'boolean' }, core: { type: 'boolean' }, modules: { type: 'string' }, out: { type: 'string' } } });
const MODULES = resolve(options.modules ?? '../WBSps.ca/Github.WardBeckSystems/MODULES');

/** the faces the plugins draw: id → the face's file (its export is named by the id) */
const FACES = {
  M404: 'SUB MODULE - Filters.WBSps.ca/web/M404.ts', M462: 'SUB MODULE - Filters.WBSps.ca/web/M462.ts', M462A: 'SUB MODULE - Filters.WBSps.ca/web/M462A.ts',
  M462B: 'SUB MODULE - Filters.WBSps.ca/web/M462B.ts', M402B: 'SUB MODULE - Filters.WBSps.ca/web/M402B.ts', M464: 'SUB MODULE - Filters.WBSps.ca/web/M464.ts',
  M406B: 'SUB MODULE - Compressor.WBSps.ca/web/M406B.ts', M466: 'SUB MODULE - Compressor.WBSps.ca/web/M466.ts', M467: 'SUB MODULE - Compressor.WBSps.ca/web/M467.ts',
};

/** the newer modules' faces: id → [file, export]; an export in lower case is a factory called with (id, labels) */
const CORE_FACES = {
  M466C: ['SUB MODULE - Compressor.WBSps.ca/web/M466parts.ts', 'M466C'], M466L: ['SUB MODULE - Compressor.WBSps.ca/web/M466parts.ts', 'M466L'],
  M466D: ['SUB MODULE - Compressor.WBSps.ca/web/M466parts.ts', 'M466D'], M466S: ['SUB MODULE - Filters.WBSps.ca/web/M466S.ts', 'M466S'],
  M464V: ['SUB MODULE - Variable-Filter.WBSps.ca/web/M464V.ts', 'm464v'], M462P: ['SUB MODULE - Parametric-EQ.WBSps.ca/web/M462P.ts', 'm462p'],
  M402G: ['SUB MODULE - Graphic-EQ.WBSps.ca/web/M402G.ts', 'm402g'], M404F: ['SUB MODULE - FIR-Filter.WBSps.ca/web/M404F.ts', 'makeFirFilterFace'],
  M467E: ['SUB MODULE - Expander.WBSps.ca/web/M467E.ts', 'makeExpanderFace'], M466R: ['SUB MODULE - RMS-Limiter.WBSps.ca/web/M466R.ts', 'm466r'],
  M406L: ['SUB MODULE - Leveler.WBSps.ca/web/M406L.ts', 'makeLevelerFace'],
  M466X: ['SUB MODULE - Multiband-Limiter.WBSps.ca/web/M466X.ts', 'm466x'],
};
const CORE_DIRECTORY = resolve('../Ward-Beck-Plugin-Core/modules/faces');
/** The names face.json keeps for the panel's fields (a file format that the Rust plugins read, so it is not renamed). */
const FILE_KEYS = { diameter: 'd', width: 'w', height: 'h', text: 's', reverberationTime: 'rt', minimum: 'min', maximum: 'max' };
/** Writes a panel and its items with the file's names; every other value passes unchanged. */
const asFileKeys = (key, value) => (value && typeof value === 'object' && (value.kind || value.items)
  ? Object.fromEntries(Object.entries(value).map(([name, field]) => [Object.hasOwn(FILE_KEYS, name) ? FILE_KEYS[name] : name, field]))
  : value);

/** a tape store that holds nothing (the factories that name their tapes take one) */
const NO_TAPES = { get: () => '', set: () => {}, all: () => ({}) };

/** the module's clone (MODULES/<CAT>/MODULES.<CAT>.<ID>-…), if it has a plugin crate */
function cloneOf(id) {
  if (!existsSync(MODULES)) return null;
  for (const cat of readdirSync(MODULES)) {
    const categoryDirectory = join(MODULES, cat);
    let names = [];
    try { names = readdirSync(categoryDirectory); } catch { continue; }
    const hit = names.find((name) => name.startsWith(`MODULES.${cat}.${id}-`));
    if (hit && existsSync(join(categoryDirectory, hit, 'SOFTWARE/plugin/Cargo.toml'))) return join(categoryDirectory, hit, 'SOFTWARE/plugin');
  }
  return null;
}

const server = await createServer({
  root: process.cwd(), configFile: false, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] },
});
let bad = 0;
try {
  for (const [id, file] of options.core ? [] : Object.entries(FACES)) {
    const face = (await server.ssrLoadModule(`/${file}`))[id];
    if (!face?.panel) { console.log(`${id}: no panel in ${file}`); bad++; continue; }
    const json = `${JSON.stringify({ id, model: face.model ?? id, brand: 'WBS', label: face.label, source: `XTM.WBSps.ca/${file}`, panel: face.panel }, asFileKeys, 1)}\n`;
    if (options.out) {
      mkdirSync(options.out, { recursive: true });
      writeFileSync(join(options.out, `${id}.json`), json);
      continue;
    }
    const crate = cloneOf(id);
    if (!crate) { console.log(`${id}: no plugin crate under ${MODULES}`); continue; }
    const path = join(crate, 'face.json');
    const was = existsSync(path) ? readFileSync(path, 'utf8') : '';
    if (was === json) continue;
    if (options.check) { console.log(`${id}: ${path} differs from the XTM's face`); bad++; continue; }
    writeFileSync(path, json);
    console.log(`${id}: wrote ${path}`);
  }
  if (options.core) {
    // the repository modules' faces reach the dot screens, which read the page's address and storage: give them empty ones
    const { JSDOM } = await import('jsdom');
    const { window } = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
    for (const globalName of ['window', 'document', 'location', 'localStorage', 'sessionStorage', 'navigator', 'MutationObserver', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'Event', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'ResizeObserver']) {
      if (!(globalName in globalThis) || globalName === 'navigator') { try { Object.defineProperty(globalThis, globalName, { value: window[globalName] ?? (globalName === 'ResizeObserver' ? class { observe() {} unobserve() {} disconnect() {} } : globalName === 'matchMedia' ? () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) : undefined), configurable: true, writable: true }); } catch { /* read-only */ } }
    }
    mkdirSync(CORE_DIRECTORY, { recursive: true });
    for (const [id, [file, name]] of Object.entries(CORE_FACES)) {
      const loadedModule = await server.ssrLoadModule(`/${file}`);
      const face = typeof loadedModule[name] === 'function' ? loadedModule[name](id, NO_TAPES) : loadedModule[name];
      if (!face?.panel) { console.log(`${id}: no panel in ${file}`); bad++; continue; }
      const json = `${JSON.stringify({ id, model: face.model ?? id, brand: 'WBS', label: face.label, units: face.units ?? 1, source: `XTM.WBSps.ca/${file}`, panel: face.panel }, asFileKeys, 1)}\n`;
      const path = join(CORE_DIRECTORY, `${id}.json`);
      const was = existsSync(path) ? readFileSync(path, 'utf8') : '';
      if (was === json) continue;
      if (options.check) { console.log(`${id}: ${path} differs from the XTM's face`); bad++; continue; }
      writeFileSync(path, json);
      console.log(`${id}: wrote ${path}`);
    }
  }
} finally {
  await server.close();
}
process.exit(bad ? 1 : 0);
