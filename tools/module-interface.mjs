#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-interface.mjs: each module repository declares what it takes from outside itself, in module-interface.json.
 *
 * The list is read from the module's own files: imports of the shell (the XTM (Ward-Beck XTM console) src/, css/, assembly/, tools/), imports of
 * other modules, npm packages, its Rust crate's needs, and paths into folders beside the XTM. docs/SDK.md has the format.
 *
 * A module may declare more than it takes. So the words SUB and --test, which this tool once read from a check command
 * with a space in its path, stay valid where a module declares them; --write takes them out.
 *
 * Usage:
 *     node tools/module-interface.mjs --write [<repository>...] [--shell-commit <commit>]
 *     node tools/module-interface.mjs --check [<repository>...]   # exit 1: a module takes something it does not declare
 *     node tools/module-interface.mjs --audit                     # which modules are self-contained, and why not
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readCheckCommand } from './check-command.mjs';

export const FORMAT = 1;
/** The version of what the shell gives a module. Change it when a module must change to work with a new shell. */
export const INTERFACE_VERSION = 1;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHELL_REPOSITORY = 'https://github.com/WardBeckSystems/XTM.WBSps.ca.git';
const readText = (file) => readFileSync(file, 'utf8');
const posix = (path) => path.split(sep).join('/');

/** Every module repository: the XTM's submodules and the placement repositories. */
export function modulePaths() {
  return ['', 'SUB MODULE - Placements.WBSps.ca/'].flatMap((parent) => existsSync(join(ROOT, parent, '.gitmodules'))
    ? [...readText(join(ROOT, parent, '.gitmodules')).matchAll(/^\s*path\s*=\s*"?(.+?)"?\s*$/gm)].map((match) => parent + match[1]) : [])
    .filter((path) => existsSync(join(ROOT, path, '.git'))).sort();
}

export function takes(path, modules = modulePaths()) {
  const directory = join(ROOT, path);
  const files = execFileSync('git', ['-C', directory, 'ls-files', '-z', '-co', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0')
    .filter((file) => file && !file.startsWith('test/results/') && existsSync(join(directory, file)) && statSync(join(directory, file)).isFile());
  const shell = new Set(), others = new Set(), packages = new Set(), workspace = new Set(), git = new Set(), outside = new Set();
  const classify = (file, specifier) => {
    const target = posix(relative(ROOT, resolve(directory, dirname(file), specifier.split(/[?#]/)[0])));
    if (target === path || target.startsWith(`${path}/`)) return;
    const owner = modules.filter((candidate) => target === candidate || target.startsWith(`${candidate}/`)).sort((first, second) => second.length - first.length)[0];
    if (target.startsWith('..')) outside.add(target); else (owner ? others : shell).add(target);
  };
  for (const file of files) {
    if (/\.(ts|tsx|js|mjs|css)$/.test(file)) {
      const text = readText(join(directory, file)).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      const pattern = file.endsWith('.css') ? /@import\s+(?:url\()?["']([^"']+)["']/g
        : /(?:(?:import|export)\s[^'"`;]*?from\s+|^\s*import\s+|import\(\s*|new URL\(\s*)['"]([^'"\n]+)['"]/gm;
      for (const [, specifier] of text.matchAll(pattern)) {
        if (specifier.startsWith('.')) classify(file, specifier);
        else if (!file.endsWith('.css') && /^(@[\w.-]+\/)?[a-z0-9][\w.-]*(\/[\w.\/-]*)?$/.test(specifier) && !specifier.startsWith('node/')) packages.add(specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/'));
      }
    } else if (file.endsWith('Cargo.toml')) {
      const text = readText(join(directory, file)).replace(/^\s*#.*$/gm, '');
      for (const [, name] of text.matchAll(/^([\w-]+)\.workspace\s*=\s*true|^([\w-]+)\s*=\s*\{[^}]*workspace\s*=\s*true/gm)) if (name && !['version', 'edition', 'license-file', 'publish', 'license'].includes(name)) workspace.add(name);
      if (/\.workspace\s*=\s*true|workspace\s*=\s*true/.test(text) && !/^\[workspace\]/m.test(text)) workspace.add('(the workspace itself)');
      for (const [, url] of text.matchAll(/git\s*=\s*"([^"]+)"/g)) git.add(url);
      for (const [, dependency] of text.matchAll(/path\s*=\s*"(\.\.[^"]*)"/g)) classify(file, dependency);
    }
  }
  const specification = existsSync(join(directory, 'test', 'module-test.json')) ? JSON.parse(readText(join(directory, 'test', 'module-test.json'))) : null;
  for (const command of specification?.checks ?? []) {
    const { script } = readCheckCommand(command);
    if (script && !script.startsWith(`${path}/`)) (modules.some((other) => script.startsWith(`${other}/`)) ? others : shell).add(script);
  }
  const sorted = (set) => [...set].sort();
  const needsTap = workspace.size > 0;
  const reasons = [
    ...(others.size ? [`imports other modules: ${[...new Set([...others].map((target) => target.split('/web/')[0]))].join(', ')}`] : []),
    ...(needsTap ? ['its Rust crate builds only inside the Audio Tap workspace'] : []),
    ...(outside.size ? [`reaches outside the XTM: ${sorted(outside).join(', ')}`] : []),
    ...(specification ? [] : ['has no tests (test/module-test.json)']),
  ];
  return {
    format: FORMAT, interfaceVersion: INTERFACE_VERSION, path,
    shell: { repository: SHELL_REPOSITORY, commit: null },
    takes: { shell: sorted(shell), otherModules: sorted(others), packages: sorted(packages), audioTapWorkspace: sorted(workspace), gitCrates: sorted(git), outside: sorted(outside) },
    selfContained: reasons.length === 0, notYet: reasons,
  };
}

function main() {
  const { values: options, positionals } = parseArgs({ allowPositionals: true, options: { write: { type: 'boolean' }, check: { type: 'boolean' }, audit: { type: 'boolean' }, 'shell-commit': { type: 'string' } } });
  const modules = modulePaths(), chosen = positionals.length ? positionals.map((name) => name.replace(/\/$/, '')) : modules;
  if (!options.write && !options.check && !options.audit) { console.log('usage: node tools/module-interface.mjs --write|--check|--audit [<repository>...]'); return 2; }
  let faults = 0;
  const all = chosen.map((path) => {
    const now = takes(path, modules), file = join(ROOT, path, 'module-interface.json');
    const declared = existsSync(file) ? JSON.parse(readText(file)) : null;
    now.shell.commit = options['shell-commit'] ?? declared?.shell?.commit ?? null;
    if (options.write) writeFileSync(file, `${JSON.stringify(now, null, 2)}\n`);
    if (options.check) {
      if (!declared) { console.log(`${path}: no module-interface.json`); faults++; }
      else for (const [kind, list] of Object.entries(now.takes)) {
        const extra = list.filter((item) => !declared.takes?.[kind]?.includes(item));
        if (extra.length) { console.log(`${path}: takes and does not declare (${kind}): ${extra.join(', ')}`); faults++; }
      }
    }
    return now;
  });
  if (options.audit) {
    for (const item of all.filter((entry) => !entry.selfContained)) console.log(`NOT YET  ${item.path}: ${item.notYet.join('; ')}`);
    console.log(`SELF-CONTAINED (with the pinned shell): ${all.filter((entry) => entry.selfContained).map((entry) => entry.path).join(' ')}`);
    console.log(`${all.filter((entry) => entry.selfContained).length} of ${all.length} self-contained`);
  }
  if (options.check) console.log(`${chosen.length} module interfaces, ${faults} fault(s)`);
  return faults ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
