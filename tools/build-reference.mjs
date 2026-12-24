#!/usr/bin/env node
// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
/**
 * Writes the reference of the whole console: every group, view, page, module, button, knob, fader and list (read from the
 * running app in headless Chrome), and every storage key, Tap address and file's own account of its logic (read from the
 * source). The REFERENCE view under DOCUMENTATION shows it (user, 2026-12-24: "all buttons all logic for pages for
 * strage groups for lists for anything shall be in the documentation").
 *
 * Reads:   dist/ (build first: npx vite build), the source tree, docs/REFERENCE-LOGIC.md (the rules written by hand)
 * Writes:  public/reference.json, docs/REFERENCE.md
 * Status:  active
 * Rerun:   safe: writes only those two files
 * Needs:   Node 22+, Chrome, the workspace's tools/screenshot.mjs (SCREENSHOT=/path to override)
 *
 * Usage:
 *     node tools/build-reference.mjs            after a change to a face, a key or a storage name
 *     node tools/build-reference.mjs --check    exit 1 when a storage key or Tap address of the source is not in it
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['node_modules', 'dist', 'target', '.git', 'public', 'test', 'tools', 'blockly-media']);

/** Gives every TypeScript source file below `folder`. */
function sources(folder) {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (SKIP.has(name) || name.startsWith('_')) return [];
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !name.endsWith('.d.ts') ? [path] : [];
  }).sort();
}

/** Reads the source: the storage keys, the Tap addresses and each file's own account. */
function readSource() {
  const storage = new Map(), addresses = new Map(), files = [];
  const note = (map, key, file) => map.set(key, (map.get(key) ?? new Set()).add(file));
  for (const path of sources(root)) {
    const file = relative(root, path), text = readFileSync(path, 'utf8');
    for (const match of text.matchAll(/['`]((?:xtm[._]|wbs\.)[A-Za-z0-9_.\-]*(?:\$\{[^}`]*\}[A-Za-z0-9_.\-]*)*)['`]/g)) {
      if (/Storage|[A-Z_]*KEY|tapeStore|key/i.test(text) && !/\.(js|ts|css|json|png|svg|html)$/.test(match[1])) note(storage, match[1].replace(/\$\{[^}]*\}/g, '<…>'), file);
    }
    for (const match of text.matchAll(/(\/api\/[A-Za-z0-9_\-/]*)/g)) note(addresses, match[1].replace(/\/$/, ''), file);
    const account = /\/\*\*\n([\s\S]*?)\*\//.exec(text);
    if (account) {
      const words = account[1].split('\n').map((line) => line.replace(/^\s*\* ?/, '')).join('\n').trim();
      if (words.length > 60) files.push({ file, words });
    }
  }
  const list = (map) => [...map].sort(([first], [second]) => first.localeCompare(second)).map(([name, where]) => ({ name, files: [...where] }));
  // the group of a storage key: its first two words (xtm.clock, xtm.pod …)
  const groupOf = (name) => name.split(/[._]/).slice(0, 2).join('.');
  return { storage: list(storage).map((entry) => ({ ...entry, group: groupOf(entry.name) })), addresses: list(addresses), files };
}

const source = readSource();
const out = join(root, 'public/reference.json');

if (process.argv.includes('--check')) {
  const written = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : { storage: [], addresses: [] };
  const missing = ['storage', 'addresses'].flatMap((section) => source[section]
    .filter((entry) => !written[section].some((other) => other.name === entry.name)).map((entry) => `${section}: ${entry.name} (${entry.files[0]})`));
  if (missing.length) console.log(`not in the reference (run node tools/build-reference.mjs):\n  ${missing.join('\n  ')}`);
  process.exit(missing.length ? 1 : 0);
}

const screenshot = process.env.SCREENSHOT ?? [join(root, '../tools/screenshot.mjs'), join(root, '../../tools/screenshot.mjs')].find(existsSync);
if (!screenshot || !existsSync(join(root, 'dist/index.html'))) { console.error('needs dist/ (npx vite build) and tools/screenshot.mjs (SCREENSHOT=…)'); process.exit(2); }
const printed = execFileSync(process.execPath, [screenshot, '#loudness/wbs-ca', '--serve', join(root, 'dist'), '--size', '1600x1000', '--wait', '6000',
  '--eval', readFileSync(join(root, 'tools/reference-collect.js'), 'utf8').replace(/^\/\/.*\n/gm, ''), '--out', join(root, 'dist/reference-shot.png')],
  { encoding: 'utf8', maxBuffer: 1 << 27, timeout: 600000 });
const line = printed.split('\n').find((text) => text.startsWith('eval: '));
const app = JSON.parse(JSON.parse(line.slice(6)));
const rules = readFileSync(join(root, 'docs/REFERENCE-LOGIC.md'), 'utf8');
const reference = { rules, ...app, ...source };
writeFileSync(out, JSON.stringify(reference));

const cell = (text) => String(text ?? '').replace(/\|/g, '\\|');
const table = (controls) => controls.length
  ? ['| Module | Group | Kind | Name | What it does | Count |', '|---|---|---|---|---|---|',
    ...controls.map((control) => `| ${cell([control.model, control.module].filter(Boolean).join(' · '))} | ${cell(control.group)} | ${control.kind} | ${cell(control.name)} | ${cell(control.about)}${control.choices.length ? ` Choices: ${cell(control.choices.join(', '))}.` : ''} | ${control.count} |`)].join('\n')
  : 'No controls.';
const markdown = [
  '# Reference: the whole console',
  '',
  'Written by `tools/build-reference.mjs`; do not edit (the hand-written rules are [REFERENCE-LOGIC.md](REFERENCE-LOGIC.md)).',
  '',
  rules.replace(/^# .*\n/, ''),
  '## Groups',
  '',
  '| Group | Views |', '|---|---|',
  ...app.groups.map((group) => `| ${group.name} | ${group.views.join(', ')} |`),
  '',
  '## Views',
  '',
  ...[...app.views, ...app.chrome].flatMap((view) => [`### ${view.name ?? view.view}`, '', `${view.about ?? ''}${view.pages?.length ? `\n\nPages: ${view.pages.join(', ')}.` : ''}`, '', table(view.controls), '']),
  '## Storage keys (this browser)',
  '',
  '| Group | Key | Files |', '|---|---|---|',
  ...source.storage.map((entry) => `| ${cell(entry.group)} | \`${cell(entry.name)}\` | ${entry.files.join(', ')} |`),
  '',
  '## Tap addresses',
  '',
  '| Address | Files |', '|---|---|',
  ...source.addresses.map((entry) => `| \`${entry.name}\` | ${entry.files.join(', ')} |`),
  '',
  '## Logic, file by file',
  '',
  ...source.files.flatMap((entry) => [`### ${entry.file}`, '', '```text', entry.words.replace(/```/g, "'''"), '```', '']),
].join('\n');
writeFileSync(join(root, 'docs/REFERENCE.md'), markdown);
const controls = app.views.reduce((total, view) => total + view.controls.reduce((sum, control) => sum + control.count, 0), 0);
console.log(`${app.groups.length} groups, ${app.views.length} views, ${controls} controls, ${source.storage.length} storage keys, ${source.addresses.length} Tap addresses, ${source.files.length} files`);
console.log(`empty views: ${app.views.filter((view) => !view.controls.length).map((view) => view.view).join(' ') || 'none'}`);
