/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the source of a module says about itself: the public items of a Rust crate, the exports and the data-* hooks of
 * a face, each with the first sentence of its document comment.
 *
 * Why from the source and not from a list: a list gets old. A change of a name in the code makes the README stale, and
 * `module-readme.mjs --check` says so.
 *
 * Used by: ../module-readme.mjs.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** All files under `dir` with extension `ext`, sorted. Build output and tests are left out. */
export function files(directory, extension) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory).sort().flatMap((name) => {
    const path = join(directory, name);
    if (['node_modules', 'target', 'dist', '.git'].includes(name)) return [];
    return statSync(path).isDirectory() ? files(path, extension) : name.endsWith(extension) ? [path] : [];
  });
}

/** The first sentence of a document comment, without its "Why:" part. At most approximately 160 letters. */
export function firstSentence(documentation) {
  let text = documentation.replace(/\s+/g, ' ').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\((?!http)[^)]*\)/g, '$1').replace(/\[`([^`\]]+)`\]/g, '`$1`').trim();
  // the reader of a README does not need who asked for it and when
  text = text.replace(/ ?\((?:the )?user[,:] [^()]*(?:\([^()]*\)[^()]*)*\)/gi, '').replace(/[;:,] user, \d{4}-[^()]*\)/g, ')');
  text = text.split(/(?:^| )Why(?: [^.:]{0,40})?:/)[0].split(/ Used by:/)[0].trim();
  // a sentence ends at ". " before a capital, not after "e.g." or "approximately"
  const match = /^(.*?(?<!\b(?:e\.g|i\.e|approx|max|min|incl|no|vs))[.!?])(?= [A-Z0-9`"(ÀÉØ])/.exec(text);
  if (match) text = match[1];
  // the visible word is BUCKET
  text = text.split('`').map((piece, index) => (index % 2 ? piece : piece.replace(/(?<!\/)\brack(s?)\b/g, 'bucket$1').replace(/(?<!\/)\bRack(s?)\b/g, 'Bucket$1').replace(/</g, '&lt;'))).join('`');
  if (text.length > 170) text = `${text.slice(0, 160).replace(/[\s,;:(]+\S*$/, '')} …`;
  if ((text.match(/`/g) ?? []).length % 2) text += '`';
  return text.replace(/[:;]$/, '.');
}

/** The public Rust items of the crate whose sources are in `dir` (its lib.rs; or `dir` is one .rs file): [{ name, kind, document, file, signal }]. */
export function rustItems(directory) {
  const library = directory.endsWith('.rs') ? directory : join(directory, 'lib.rs');
  if (!existsSync(library)) return [];
  if (library === directory) directory = join(directory, '..');
  const out = [];
  const seen = new Set();
  /** Reads one file. `only`: the names that lib.rs passes on, when the module itself is private. */
  const read = (file, only) => {
    if (seen.has(file) || !existsSync(file)) return;
    seen.add(file);
    const lines = readFileSync(file, 'utf8').split('\n');
    let documentation = [], owner = null, configurationTest = false, skip = false;
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (skip) { if (/^\}/.test(line)) skip = false; continue; }
      if (/^\s*\/\/\//.test(line)) { documentation.push(line.replace(/^\s*\/\/\/ ?/, '')); continue; }
      if (/^\s*#\[cfg\(test\)\]/.test(line)) { configurationTest = true; continue; }
      if (/^\s*#!?\[/.test(line) || /^\s*\/\//.test(line)) continue;
      if (configurationTest) { if (/^(pub )?mod \w+ \{/.test(line)) skip = true; configurationTest = false; documentation = []; continue; }
      const implementation = /^impl(?:<[^>]*>)? (?:([\w:<>', ]+) for )?([\w:]+)/.exec(line);
      if (implementation) { owner = { type: implementation[2].split('::').pop(), trait: implementation[1] }; documentation = []; if (/\}\s*$/.test(line) && /\{/.test(line)) owner = null; continue; }
      if (/^\}/.test(line)) { owner = null; documentation = []; continue; }
      const moduleLine = /^(pub )?mod (\w+);/.exec(line);
      if (moduleLine) {
        const re = [...readFileSync(file, 'utf8').matchAll(new RegExp(`pub use (?:self::|crate::)?${moduleLine[2]}::(?:\\{([^}]*)\\}|(\\w+|\\*))`, 'g'))].flatMap((match) => (match[1] ?? match[2]).split(',').map((name) => name.trim().split(' as ')[0]).filter(Boolean));
        const base = file.endsWith('lib.rs') || file.endsWith('mod.rs') ? join(file, '..') : file.replace(/\.rs$/, '');
        const at = [join(base, `${moduleLine[2]}.rs`), join(base, moduleLine[2], 'mod.rs')].find(existsSync);
        if (at && (moduleLine[1] || re.length)) read(at, moduleLine[1] || re.includes('*') ? null : new Set(re));
        documentation = [];
        continue;
      }
      const it = /^(\s*)pub (?:const |unsafe |async |extern "C" )*(fn|struct|enum|trait|const|static|type) (\w+)/.exec(line) ?? /^(\s*)pub (const) (\w+)/.exec(line);
      if (it && (it[1] === '' || (owner && !owner.trait && it[1].length === 4 && it[2] !== 'struct'))) {
        const own = it[1] === '' ? null : owner.type;
        if (!only || only.has(own ?? it[3])) {
          let signature = line.trim();
          for (let next = index + 1; it[2] === 'fn' && !/[{;]\s*$/.test(signature) && next < index + 12; next++) signature += ` ${lines[next].trim()}`;
          signature = signature.replace(/^pub /, '').replace(/\s*\{.*$/, '').replace(/;$/, '').replace(/\( /g, '(').replace(/,? \)/g, ')').replace(/\s+/g, ' ');
          if (it[2] === 'const' || it[2] === 'static') signature = signature.replace(/ = [&[({ ]*$/, '').replace(/^(.{70}[^,]{0,9})(?=.{6}).*$/, '$1 …');
          const from = relative(directory, file).replace(/(?:^|\/)(?:lib|mod)\.rs$/, '').replace(/\.rs$/, '').replaceAll('/', '::');
          out.push({ name: own ? `${own}::${it[3]}` : it[3], mod: only ? '' : from, kind: it[2], doc: firstSentence(documentation.join(' ')), file: relative(directory, file), sig: signature });
        }
      }
      if (line.trim()) documentation = [];
    }
  };
  read(library, null);
  return out;
}

/** The places where the code of a crate states its latency: [sentence]. Only a statement with a figure or a function counts. */
export function rustLatency(directory) {
  const said = [];
  for (const file of directory.endsWith('.rs') ? [directory] : files(directory, '.rs')) {
    const text = readFileSync(file, 'utf8').split(/#\[cfg\(test\)\]/)[0];
    const documentationLines = text.split('\n').map((line) => /^\s*\/\/[/!] ?(.*)$/.exec(line)?.[1] ?? '\u0000').join(' ').split('\u0000');
    for (const documentation of documentationLines) for (const match of documentation.matchAll(/(?:^|[.(] )(Latency: [^.]*(?:\.\d[^.]*)*\.)/g)) said.push(match[1].replace(/\s+/g, ' '));
  }
  return [...new Set(said)];
}

/** Reads a Cargo.toml: { name, description, standalone, git }. `standalone`: it builds outside the Tap's workspace. */
export function cargo(file) {
  if (!existsSync(file)) return null;
  const text = readFileSync(file, 'utf8');
  const get = (key) => new RegExp(`^${key}\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"`, 'm').exec(text)?.[1];
  return { name: get('name'), description: get('description'), standalone: !/workspace\s*=\s*true/.test(text) };
}

/** Tells if a crate is a plugin of the Audio Tap: its library has the function that the host calls at its start. */
const plugsIn = (directory) => existsSync(directory) && files(directory, '.rs').some((file) => /^pub fn plug\s*\(/m.test(readFileSync(file, 'utf8')));

/**
 * The crates of a repository: the folders that hold a Cargo.toml with a library, the first one of `rust/` first.
 * `plugin`: the Audio Tap has it as a member of its workspace, also when it builds alone.
 */
export function crates(directory) {
  const found = [];
  for (const at of ['rust', 'plugin']) {
    const walk = (folder, depth) => {
      if (!existsSync(folder) || depth > 2) return;
      if (existsSync(join(folder, 'Cargo.toml'))) found.push({ dir: relative(directory, folder), ...cargo(join(folder, 'Cargo.toml')), lib: existsSync(join(folder, 'src/lib.rs')), plugin: plugsIn(join(folder, 'src')) });
      for (const name of readdirSync(folder)) if (!['target', 'src', 'node_modules', 'xtask'].includes(name) && statSync(join(folder, name)).isDirectory()) walk(join(folder, name), depth + 1);
    };
    walk(join(directory, at), 0);
  }
  return found.filter((crate) => crate.lib);
}

/** The exported functions, classes and constants of the face (web/, src/), each with the first sentence of its document. */
export function typescriptExports(directory) {
  const out = [];
  for (const root of ['web', 'src']) {
    for (const file of files(join(directory, root), '.ts')) {
      if (/api-types\.ts$|\.d\.ts$|\.test\.ts$/.test(file)) continue;
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/^export (?:default )?(?:abstract )?(?:async )?(function|class|const|let)\*? (\w+)([^\n]*)/gm)) {
        const before = text.slice(0, match.index);
        const comment = /\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*$/.exec(before)?.[1] ?? '';
        const argumentList = match[1] === 'function' ? signature(text.slice(match.index)) : '';
        out.push({ name: match[2] + argumentList, kind: match[1] === 'let' ? 'const' : match[1], doc: firstSentence(comment.replace(/^\s*\* ?/gm, ' ')), file: relative(directory, file) });
      }
    }
  }
  return out;
}
/** The argument names of a function: "(id, tapes?)". Why: the types are in the source, one click away. */
function signature(text) {
  let depth = 0, from = -1, to = -1;
  for (let index = 0; index < Math.min(text.length, 2000); index++) {
    if ('([{<'.includes(text[index])) { if (text[index] === '(' && from < 0) { from = index; depth = 1; continue; } if (from >= 0 && text[index] !== '<') depth++; }
    else if (')]}'.includes(text[index]) && from >= 0 && --depth === 0) { to = index; break; }
  }
  if (to < 0) return '()';
  const parts = [];
  let nesting = 0, current = '';
  for (const character of text.slice(from + 1, to)) {
    if ('([{<'.includes(character)) nesting++;
    if (')]}>'.includes(character)) nesting = Math.max(0, nesting - 1);
    if (character === ',' && !nesting) { parts.push(current); current = ''; } else current += character;
  }
  parts.push(current);
  return `(${parts.map((part) => /^\s*(\.\.\.)?(\w+\??|\{)/.exec(part)).filter(Boolean).map((match) => (match[2] === '{' ? '{ … }' : (match[1] ?? '') + match[2])).join(', ')})`;
}

/** The data-* attributes of the face: [{ name, files, read }]. `read`: the code looks for it (a click, a paint), so it is a handle. */
export function dataHooks(directory) {
  const by = new Map();
  for (const root of ['web', 'src']) {
    for (const file of files(join(directory, root), '.ts')) {
      const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const note = (name, read) => { const entry = by.get(name) ?? { name, files: new Set(), read: false }; entry.files.add(relative(directory, file)); entry.read ||= read; by.set(name, entry); };
      for (const match of text.matchAll(/(\[?)(data-[a-z][a-z0-9]*(?:-[a-z0-9]+)*)(?=[\s="'\]~^$*|`>])/g)) note(match[2], match[1] === '[');
      for (const match of text.matchAll(/\.dataset\.(\w+)/g)) note(`data-${match[1].replace(/[A-Z]/g, (character) => `-${character.toLowerCase()}`)}`, true);
    }
  }
  return [...by.values()].map((entry) => ({ ...entry, files: [...entry.files].sort() })).sort((first, second) => first.name.localeCompare(second.name));
}

/** The lines of the XTM (Ward-Beck XTM console) that use the repository's face: [{ file, line }], the mount in src/app.ts first. */
export function usedBy(root, repository) {
  const out = [];
  for (const file of files(join(root, 'src'), '.ts')) {
    readFileSync(file, 'utf8').split('\n').forEach((line) => {
      if (/^\s*(\*|\/\/)/.test(line)) return;
      const match = /(?:from|import\()\s*'(?:\.\.\/)+([^']+)'/.exec(line);
      if (match && match[1].startsWith(`${repository}/`)) out.push({ file: relative(root, file), line: line.trim() });
    });
  }
  return out.sort((first, second) => (second.file === 'src/app.ts') - (first.file === 'src/app.ts'));
}
