/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the source of a module says about itself: the public items of a Rust crate, the exports and the data-* hooks of
 * a face, each with the first sentence of its doc comment.
 *
 * Why from the source and not from a list: a list gets old. A change of a name in the code makes the README stale, and
 * `module-readme.mjs --check` says so.
 *
 * Used by: ../module-readme.mjs.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** All files under `dir` with extension `ext`, sorted. Build output and tests are left out. */
export function files(dir, ext) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort().flatMap((n) => {
    const p = join(dir, n);
    if (['node_modules', 'target', 'dist', '.git'].includes(n)) return [];
    return statSync(p).isDirectory() ? files(p, ext) : n.endsWith(ext) ? [p] : [];
  });
}

/** The first sentence of a doc comment, without its "Why:" part. At most approx. 160 letters. */
export function firstSentence(doc) {
  let t = doc.replace(/\s+/g, ' ').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\((?!http)[^)]*\)/g, '$1').replace(/\[`([^`\]]+)`\]/g, '`$1`').trim();
  // the reader of a README does not need who asked for it and when
  t = t.replace(/ ?\((?:the )?user[,:] [^()]*(?:\([^()]*\)[^()]*)*\)/gi, '').replace(/[;:,] user, \d{4}-[^()]*\)/g, ')');
  t = t.split(/(?:^| )Why(?: [^.:]{0,40})?:/)[0].split(/ Used by:/)[0].trim();
  // a sentence ends at ". " before a capital, not after "e.g." or "approx."
  const m = /^(.*?(?<!\b(?:e\.g|i\.e|approx|max|min|incl|no|vs))[.!?])(?= [A-Z0-9`"(ÀÉØ])/.exec(t);
  if (m) t = m[1];
  // the visible word is BUCKET
  t = t.split('`').map((x, i) => (i % 2 ? x : x.replace(/(?<!\/)\brack(s?)\b/g, 'bucket$1').replace(/(?<!\/)\bRack(s?)\b/g, 'Bucket$1').replace(/</g, '&lt;'))).join('`');
  if (t.length > 170) t = `${t.slice(0, 160).replace(/[\s,;:(]+\S*$/, '')} …`;
  if ((t.match(/`/g) ?? []).length % 2) t += '`';
  return t.replace(/[:;]$/, '.');
}

/** The public Rust items of the crate whose sources are in `dir` (its lib.rs; or `dir` is one .rs file): [{ name, kind, doc, file, sig }]. */
export function rustItems(dir) {
  const lib = dir.endsWith('.rs') ? dir : join(dir, 'lib.rs');
  if (!existsSync(lib)) return [];
  if (lib === dir) dir = join(dir, '..');
  const out = [];
  const seen = new Set();
  /** Reads one file. `only`: the names that lib.rs passes on, when the module itself is private. */
  const read = (file, only) => {
    if (seen.has(file) || !existsSync(file)) return;
    seen.add(file);
    const lines = readFileSync(file, 'utf8').split('\n');
    let doc = [], owner = null, cfgTest = false, skip = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (skip) { if (/^\}/.test(l)) skip = false; continue; }
      if (/^\s*\/\/\//.test(l)) { doc.push(l.replace(/^\s*\/\/\/ ?/, '')); continue; }
      if (/^\s*#\[cfg\(test\)\]/.test(l)) { cfgTest = true; continue; }
      if (/^\s*#!?\[/.test(l) || /^\s*\/\//.test(l)) continue;
      if (cfgTest) { if (/^(pub )?mod \w+ \{/.test(l)) skip = true; cfgTest = false; doc = []; continue; }
      const im = /^impl(?:<[^>]*>)? (?:([\w:<>', ]+) for )?([\w:]+)/.exec(l);
      if (im) { owner = { type: im[2].split('::').pop(), trait: im[1] }; doc = []; if (/\}\s*$/.test(l) && /\{/.test(l)) owner = null; continue; }
      if (/^\}/.test(l)) { owner = null; doc = []; continue; }
      const mod = /^(pub )?mod (\w+);/.exec(l);
      if (mod) {
        const re = [...readFileSync(file, 'utf8').matchAll(new RegExp(`pub use (?:self::|crate::)?${mod[2]}::(?:\\{([^}]*)\\}|(\\w+|\\*))`, 'g'))].flatMap((m) => (m[1] ?? m[2]).split(',').map((s) => s.trim().split(' as ')[0]).filter(Boolean));
        const base = file.endsWith('lib.rs') || file.endsWith('mod.rs') ? join(file, '..') : file.replace(/\.rs$/, '');
        const at = [join(base, `${mod[2]}.rs`), join(base, mod[2], 'mod.rs')].find(existsSync);
        if (at && (mod[1] || re.length)) read(at, mod[1] || re.includes('*') ? null : new Set(re));
        doc = [];
        continue;
      }
      const it = /^(\s*)pub (?:const |unsafe |async |extern "C" )*(fn|struct|enum|trait|const|static|type) (\w+)/.exec(l) ?? /^(\s*)pub (const) (\w+)/.exec(l);
      if (it && (it[1] === '' || (owner && !owner.trait && it[1].length === 4 && it[2] !== 'struct'))) {
        const own = it[1] === '' ? null : owner.type;
        if (!only || only.has(own ?? it[3])) {
          let sig = l.trim();
          for (let j = i + 1; it[2] === 'fn' && !/[{;]\s*$/.test(sig) && j < i + 12; j++) sig += ` ${lines[j].trim()}`;
          sig = sig.replace(/^pub /, '').replace(/\s*\{.*$/, '').replace(/;$/, '').replace(/\( /g, '(').replace(/,? \)/g, ')').replace(/\s+/g, ' ');
          if (it[2] === 'const' || it[2] === 'static') sig = sig.replace(/ = [&[({ ]*$/, '').replace(/^(.{70}[^,]{0,9})(?=.{6}).*$/, '$1 …');
          const from = relative(dir, file).replace(/(?:^|\/)(?:lib|mod)\.rs$/, '').replace(/\.rs$/, '').replaceAll('/', '::');
          out.push({ name: own ? `${own}::${it[3]}` : it[3], mod: only ? '' : from, kind: it[2], doc: firstSentence(doc.join(' ')), file: relative(dir, file), sig });
        }
      }
      if (l.trim()) doc = [];
    }
  };
  read(lib, null);
  return out;
}

/** The places where the code of a crate states its latency: [sentence]. Only a statement with a figure or a function counts. */
export function rustLatency(dir) {
  const said = [];
  for (const f of dir.endsWith('.rs') ? [dir] : files(dir, '.rs')) {
    const text = readFileSync(f, 'utf8').split(/#\[cfg\(test\)\]/)[0];
    const docs = text.split('\n').map((l) => /^\s*\/\/[/!] ?(.*)$/.exec(l)?.[1] ?? '\u0000').join(' ').split('\u0000');
    for (const d of docs) for (const m of d.matchAll(/(?:^|[.(] )(Latency: [^.]*(?:\.\d[^.]*)*\.)/g)) said.push(m[1].replace(/\s+/g, ' '));
  }
  return [...new Set(said)];
}

/** Reads a Cargo.toml: { name, description, standalone, git }. `standalone`: it builds outside the Tap's workspace. */
export function cargo(file) {
  if (!existsSync(file)) return null;
  const t = readFileSync(file, 'utf8');
  const get = (k) => new RegExp(`^${k}\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"`, 'm').exec(t)?.[1];
  return { name: get('name'), description: get('description'), standalone: !/workspace\s*=\s*true/.test(t) };
}

/** The crates of a repo: the folders that hold a Cargo.toml with a library, the first one of `rust/` first. */
export function crates(dir) {
  const found = [];
  for (const at of ['rust', 'plugin']) {
    const walk = (d, depth) => {
      if (!existsSync(d) || depth > 2) return;
      if (existsSync(join(d, 'Cargo.toml'))) found.push({ dir: relative(dir, d), ...cargo(join(d, 'Cargo.toml')), lib: existsSync(join(d, 'src/lib.rs')) });
      for (const n of readdirSync(d)) if (!['target', 'src', 'node_modules', 'xtask'].includes(n) && statSync(join(d, n)).isDirectory()) walk(join(d, n), depth + 1);
    };
    walk(join(dir, at), 0);
  }
  return found.filter((c) => c.lib);
}

/** The exported functions, classes and constants of the face (web/, src/), each with the first sentence of its doc. */
export function tsExports(dir) {
  const out = [];
  for (const root of ['web', 'src']) {
    for (const f of files(join(dir, root), '.ts')) {
      if (/api-types\.ts$|\.d\.ts$|\.test\.ts$/.test(f)) continue;
      const t = readFileSync(f, 'utf8');
      for (const m of t.matchAll(/^export (?:default )?(?:abstract )?(?:async )?(function|class|const|let)\*? (\w+)([^\n]*)/gm)) {
        const before = t.slice(0, m.index);
        const d = /\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*$/.exec(before)?.[1] ?? '';
        const args = m[1] === 'function' ? signature(t.slice(m.index)) : '';
        out.push({ name: m[2] + args, kind: m[1] === 'let' ? 'const' : m[1], doc: firstSentence(d.replace(/^\s*\* ?/gm, ' ')), file: relative(dir, f) });
      }
    }
  }
  return out;
}
/** The argument names of a function: "(id, tapes?)". Why: the types are in the source, one click away. */
function signature(t) {
  let depth = 0, from = -1, to = -1;
  for (let i = 0; i < Math.min(t.length, 2000); i++) {
    if ('([{<'.includes(t[i])) { if (t[i] === '(' && from < 0) { from = i; depth = 1; continue; } if (from >= 0 && t[i] !== '<') depth++; }
    else if (')]}'.includes(t[i]) && from >= 0 && --depth === 0) { to = i; break; }
  }
  if (to < 0) return '()';
  const parts = [];
  let d = 0, cur = '';
  for (const c of t.slice(from + 1, to)) {
    if ('([{<'.includes(c)) d++;
    if (')]}>'.includes(c)) d = Math.max(0, d - 1);
    if (c === ',' && !d) { parts.push(cur); cur = ''; } else cur += c;
  }
  parts.push(cur);
  return `(${parts.map((p) => /^\s*(\.\.\.)?(\w+\??|\{)/.exec(p)).filter(Boolean).map((m) => (m[2] === '{' ? '{ … }' : (m[1] ?? '') + m[2])).join(', ')})`;
}

/** The data-* attributes of the face: [{ name, files, read }]. `read`: the code looks for it (a click, a paint), so it is a handle. */
export function dataHooks(dir) {
  const by = new Map();
  for (const root of ['web', 'src']) {
    for (const f of files(join(dir, root), '.ts')) {
      const t = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const note = (name, read) => { const e = by.get(name) ?? { name, files: new Set(), read: false }; e.files.add(relative(dir, f)); e.read ||= read; by.set(name, e); };
      for (const m of t.matchAll(/(\[?)(data-[a-z][a-z0-9]*(?:-[a-z0-9]+)*)(?=[\s="'\]~^$*|`>])/g)) note(m[2], m[1] === '[');
      for (const m of t.matchAll(/\.dataset\.(\w+)/g)) note(`data-${m[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, true);
    }
  }
  return [...by.values()].map((e) => ({ ...e, files: [...e.files].sort() })).sort((a, b) => a.name.localeCompare(b.name));
}

/** The lines of the XTM that use the repo's face: [{ file, line }], the mount in src/app.ts first. */
export function usedBy(root, repo) {
  const out = [];
  for (const f of files(join(root, 'src'), '.ts')) {
    readFileSync(f, 'utf8').split('\n').forEach((l) => {
      if (/^\s*(\*|\/\/)/.test(l)) return;
      const m = /(?:from|import\()\s*'(?:\.\.\/)+([^']+)'/.exec(l);
      if (m && m[1].startsWith(`${repo}/`)) out.push({ file: relative(root, f), line: l.trim() });
    });
  }
  return out.sort((a, b) => (b.file === 'src/app.ts') - (a.file === 'src/app.ts'));
}
