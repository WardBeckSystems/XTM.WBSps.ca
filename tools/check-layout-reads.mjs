#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-layout-reads.mjs: finds loops that read layout and also write styles (layout thrashing, issue #40).
 *
 * What: it parses each .ts file (rolldown's parser). For each loop (for, for-of, for-in, while, do, and the
 * callback of forEach / map / some / every / filter / find / reduce), it looks for both of these in the loop body:
 *   read   offsetWidth/Height/Top/Left, clientWidth/Height, scrollWidth/Height, getBoundingClientRect(),
 *          getComputedStyle()
 *   write  an assignment to `.style.<x>`, `.style.cssText` or `.className`, style.setProperty/removeProperty,
 *          classList.add/remove/toggle/replace
 * It reports the innermost such loop. A function made inside the loop (an event handler, a rAF callback) does not
 * count: it does not run in the loop.
 *
 * Why: a read after a write in the same frame makes the browser lay out the whole page again. In a loop, that is one
 * layout for each element (55 s of forced layouts in the trace of 2026-12-11). docs/PERFORMANCE.md "Rules for new
 * code": read all, then write. The queues in src/app/frame-batch.ts (measure / mutate) do this for a fitter.
 *
 * A loop that is correct (for example, each write goes to a detached element) is kept with the comment
 * `layout-ok: <reason>` on the loop's first line or on the line above it.
 *
 * Usage: node tools/check-layout-reads.mjs [--all] [--strict] [--self-test] [paths…]
 *   (no path)    src/                    --all     src/ and the web/ folder of every module repository
 *   --strict     exit 1 when it finds a loop (default: print warnings, exit 0; CI runs it as a warning first)
 *   --self-test  check a known bad sample and a known good sample; exit 1 if the result is wrong
 * In GitHub Actions each finding is also a ::warning annotation.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { parseAst } from 'rolldown/parseAst';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');

/** Properties whose read forces a layout. */
const READ_PROPS = new Set(['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft', 'clientWidth', 'clientHeight',
  'scrollWidth', 'scrollHeight']);
/** Calls that force a layout or a style recalc. */
const READ_CALLS = new Set(['getBoundingClientRect', 'getComputedStyle']);
/** classList methods that change the style. */
const CLASS_WRITES = new Set(['add', 'remove', 'toggle', 'replace']);
/** style methods that change the style. */
const STYLE_WRITES = new Set(['setProperty', 'removeProperty']);
/** Array methods whose callback runs as a loop, at once. */
const LOOP_CALLS = new Set(['forEach', 'map', 'some', 'every', 'filter', 'find', 'findIndex', 'reduce', 'flatMap']);
/** Loop statements (ESTree), and the field that holds the body. */
const LOOPS = new Set(['ForStatement', 'ForOfStatement', 'ForInStatement', 'WhileStatement', 'DoWhileStatement']);
/** Functions made in the code. Why: a function body runs later, not in the loop that makes it. */
const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

/** The name of a member's property or of an identifier, or ''. Why: the checks compare names only (no types). */
function nameOf(node) {
  if (!node) return '';
  if (node.type === 'MemberExpression' && !node.computed) return node.property.name ?? '';
  if (node.type === 'Identifier') return node.name;
  return '';
}

/**
 * Tells if `node` is a layout read; gives its name or ''.
 *
 * Why: these are the reads that make the browser lay out the page when a write came before them.
 */
function readOf(node) {
  if (node.type === 'MemberExpression' && READ_PROPS.has(nameOf(node))) return nameOf(node);
  if (node.type === 'CallExpression' && READ_CALLS.has(nameOf(node.callee))) return nameOf(node.callee) + '()';
  return '';
}

/**
 * Tells if `node` is a style write; gives its text or ''.
 *
 * Why: a style write makes the layout dirty, so that the next read lays out the page again.
 */
function writeOf(node) {
  if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression') {
    const left = node.left;
    if (nameOf(left) === 'className') return '.className =';
    if (nameOf(left.object) === 'style') return `.style.${nameOf(left) || '[…]'} =`;
  }
  if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression') {
    const method = nameOf(node.callee);
    const owner = nameOf(node.callee.object);
    if (owner === 'classList' && CLASS_WRITES.has(method)) return `classList.${method}()`;
    if (owner === 'style' && STYLE_WRITES.has(method)) return `style.${method}()`;
  }
  return '';
}

/** Gives the child nodes of an ESTree node. Why: the walk needs no visitor table for each node type. */
function children(node) {
  const out = [];
  for (const [k, v] of Object.entries(node)) {
    if (k === 'type' || !v || typeof v !== 'object') continue;
    if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') out.push(c); }
    else if (typeof v.type === 'string') out.push(v);
  }
  return out;
}

/** Gives the callback of an array loop call (`xs.forEach(fn)`), or null. Why: that callback runs as a loop body. */
function loopCallback(node) {
  if (node.type !== 'CallExpression' || node.callee.type !== 'MemberExpression') return null;
  if (!LOOP_CALLS.has(nameOf(node.callee))) return null;
  const fn = node.arguments[0];
  return fn && (fn.type === 'ArrowFunctionExpression' || fn.type === 'FunctionExpression') ? fn : null;
}

/**
 * Collects the reads and writes in `node` that run in the same loop, without the bodies of functions made there.
 *
 * Why: a handler or a rAF callback made in the loop runs after the loop, so its reads and writes do not alternate.
 * The callback of an inner forEach does run in the loop, so it counts.
 */
function scan(node, acc) {
  // `x.clientWidth = …` is a write to a field, not a layout read: skip the left side of such an assignment.
  const skip = node.type === 'AssignmentExpression' && READ_PROPS.has(nameOf(node.left)) ? node.left : null;
  if (!skip) {
    const r = readOf(node);
    if (r) acc.reads.push(r);
  }
  const w = writeOf(node);
  if (w) acc.writes.push(w);
  const cb = loopCallback(node);
  for (const child of children(node)) {
    if (child === skip || (FUNCTIONS.has(child.type) && child !== cb)) continue;
    scan(child, acc);
  }
}

/**
 * Finds the loops of one source file that read layout and write styles; gives the innermost of each nest.
 *
 * Why: the innermost loop is the one to fix. Its outer loops contain the same reads and writes.
 */
function check(file, text) {
  const ast = parseAst(text, { lang: 'ts' }, file);
  const lines = text.split('\n');
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  /** The 0-based line of a character offset (binary search). */
  const lineOf = (pos) => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1; }
    return lo;
  };
  const found = [];
  /** Visits each node; gives true when a loop at or under it was reported. */
  const visit = (node) => {
    let inner = false;
    for (const child of children(node)) if (visit(child)) inner = true;
    const body = LOOPS.has(node.type) ? node.body : loopCallback(node)?.body;
    if (!body || inner) return inner;
    const acc = { reads: [], writes: [] };
    scan(body, acc);
    if (!acc.reads.length || !acc.writes.length) return false;
    const line = lineOf(node.start);
    if (/layout-ok:/.test(lines[line] ?? '') || /layout-ok:/.test(lines[line - 1] ?? '')) return true;
    found.push({ file, line: line + 1, reads: [...new Set(acc.reads)], writes: [...new Set(acc.writes)] });
    return true;
  };
  visit(ast);
  return found;
}

/** Every .ts file under `dir`, without node_modules, dist, target and hidden folders. */
function tsFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === 'target' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...tsFiles(p));
    else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

/** The web/ folders of the module repositories, from .gitmodules. Why: --all checks the faces too. */
function moduleWebDirs() {
  const text = readFileSync(join(ROOT, '.gitmodules'), 'utf8');
  return [...text.matchAll(/^\s*path\s*=\s*(.+)$/gm)].map((m) => join(ROOT, m[1].trim(), 'web')).filter((p) => existsSync(p));
}

/** A known bad loop and the same work read-then-write. Why: --self-test proves that the check finds the bad one only. */
const BAD = `export function fit(els: HTMLElement[]) {
  for (const el of els) {
    const w = el.parentElement!.clientWidth;
    el.style.width = w + 'px';
  }
  els.forEach((el) => { el.classList.toggle('wide', el.getBoundingClientRect().width > 100); });
}`;
const GOOD = `export function fit(els: HTMLElement[]) {
  const ws = els.map((el) => el.parentElement!.clientWidth);
  els.forEach((el, i) => { el.style.width = ws[i] + 'px'; });
  for (const el of els) el.addEventListener('click', () => { el.style.width = el.offsetWidth + 'px'; });
  // layout-ok: each element is new and not in the page
  for (const el of els) { el.style.width = '1px'; void el.offsetWidth; }
}`;

/** Runs the check on the two samples. Why: CI must fail if a change to the check stops it finding a known fault. */
function selfTest() {
  const bad = check('bad.ts', BAD);
  const good = check('good.ts', GOOD);
  const ok = bad.length === 2 && bad[0].line === 2 && bad[1].line === 6 && good.length === 0;
  console.log(`self-test: bad sample ${bad.length} loop(s) (want 2: lines 2, 6), good sample ${good.length} (want 0): ${ok ? 'PASS' : 'FAIL'}`);
  if (!ok) console.log(JSON.stringify({ bad, good }, null, 1));
  return ok;
}

const args = process.argv.slice(2);
const strict = args.includes('--strict');
let ok = true;
if (args.includes('--self-test')) ok = selfTest();
const paths = args.filter((a) => !a.startsWith('--')).map((p) => resolve(p));
const dirs = paths.length ? paths : [join(ROOT, 'src'), ...(args.includes('--all') ? moduleWebDirs() : [])];
const files = dirs.flatMap((d) => (statSync(d).isDirectory() ? tsFiles(d) : [d]));
const found = files.flatMap((f) => check(f, readFileSync(f, 'utf8')));
for (const f of found) {
  const rel = relative(ROOT, f.file);
  const msg = `loop reads ${f.reads.join(', ')} and writes ${f.writes.join(', ')}: read all first, then write (frame-batch.ts)`;
  console.log(`${rel}:${f.line}: ${msg}`);
  if (process.env.GITHUB_ACTIONS) console.log(`::warning file=${rel},line=${f.line}::${msg}`);
}
console.log(`check-layout-reads: ${files.length} files, ${found.length} loop(s) that read layout and write styles`);
if (!ok || (strict && found.length)) process.exit(1);
