#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-markup-escape.mjs: fails when a template that makes markup gets a new value that is not escaped.
 *
 * Why: the views build HTML (HyperText Markup Language) and SVG (Scalable Vector Graphics) as text and give it to
 * `innerHTML`. A name from the Tap, from the network or from a stored setting must go through escapeMarkup
 * (src/core/escape-markup.ts) first.
 *
 * How: every template literal that holds a tag or an attribute is read with the TypeScript parser. A value in it is
 * safe when its form alone proves it: a literal, arithmetic, a comparison, `.length`, `.toFixed()`, `Number()`,
 * `Math.…`, `escapeMarkup()`, or a choice, a join or a map of safe values. Every other value is listed in
 * tools/markup-escape-baseline.json by file and text. A value that is not in the list, or one more copy of it, fails.
 * The list is what was there when the check was added: it is not a proof that each entry is safe.
 *
 * The TypeScript and JavaScript files of this repository and of the module repositories that are checked out
 * (git submodules, also nested) are read. A submodule that is not checked out is not read.
 *
 * Usage:
 *     node tools/check-markup-escape.mjs            check
 *     node tools/check-markup-escape.mjs --update   write the list again, after you have looked at each new value
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'rolldown/utils';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = join(ROOT, 'tools/markup-escape-baseline.json');
/** Built output, third-party files, the build tools, tests, demonstrations, and the AssemblyScript sources (they make no markup). */
const SKIPPED = /(^|\/)(dist|vendor|node_modules|tools|assembly|test|tests|demo)\/|\.d\.ts$|\.min\.js$|\.test\./;
/** A template is markup when its own text opens or closes a tag, or writes a quoted attribute. */
const MARKUP = /<\/?[a-zA-Z]|[a-z-]=["']/;
const ARITHMETIC = new Set(['-', '*', '/', '%', '**', '<', '>', '<=', '>=', '==', '===', '!=', '!==', 'in', 'instanceof', '&', '|', '^', '<<', '>>', '>>>']);
/** Methods that give a number, or text that holds no markup character. */
const NUMBER_METHODS = new Set(['toFixed', 'toPrecision', 'getTime', 'getFullYear', 'getHours', 'getMinutes', 'getSeconds', 'indexOf']);

/** Gives the values inside `node` whose form does not prove them safe. */
export function unproven(node) {
  if (!node) return [];
  switch (node.type) {
    case 'Literal': return [];
    case 'TemplateLiteral': return node.expressions.flatMap(unproven);
    case 'ParenthesizedExpression': case 'TSAsExpression': case 'TSNonNullExpression': case 'TSSatisfiesExpression':
    case 'ChainExpression': return unproven(node.expression);
    case 'ConditionalExpression': return [...unproven(node.consequent), ...unproven(node.alternate)];
    case 'LogicalExpression': return node.operator === '&&' ? unproven(node.right) : [...unproven(node.left), ...unproven(node.right)];
    case 'BinaryExpression': return ARITHMETIC.has(node.operator) ? [] : [...unproven(node.left), ...unproven(node.right)];
    case 'UnaryExpression': case 'UpdateExpression': return [];
    case 'ArrayExpression': return node.elements.flatMap((element) => unproven(element?.type === 'SpreadElement' ? element.argument : element));
    case 'MemberExpression': return !node.computed && node.property.name === 'length' ? [] : [node];
    case 'CallExpression': {
      const { callee } = node;
      if (callee.type === 'Identifier') return ['escapeMarkup', 'encodeURIComponent', 'Number'].includes(callee.name) ? [] : [node];
      if (callee.type !== 'MemberExpression') return [node];
      const method = callee.property.name;
      if (callee.object.name === 'Math' || NUMBER_METHODS.has(method)) return [];
      if (method === 'join') return [...unproven(callee.object), ...unproven(node.arguments[0])];
      if (method === 'map' || method === 'flatMap') return returned(node.arguments[0]) ?? [node];
      return [node];
    }
    default: return [node];
  }
}

/** Gives the unproven values of what an arrow or a function returns, or null when `node` is not one. */
function returned(node) {
  if (node?.type !== 'ArrowFunctionExpression' && node?.type !== 'FunctionExpression') return null;
  if (node.body.type !== 'BlockStatement') return unproven(node.body);
  const found = [];
  visit(node.body, (inner) => {
    if (inner.type === 'ReturnStatement') found.push(...unproven(inner.argument));
  }, (inner) => /Function/.test(inner.type));
  return found;
}

/** Calls `see` for `node` and each node in it; `stop` leaves a node's inside out. */
function visit(node, see, stop = () => false) {
  if (Array.isArray(node)) { for (const each of node) visit(each, see, stop); return; }
  if (!node || typeof node.type !== 'string') return;
  see(node);
  if (stop(node)) return;
  for (const value of Object.values(node)) if (value && typeof value === 'object') visit(value, see, stop);
}

/** Gives {text of a value: how many times} for the markup templates of the source `text`. */
export function valuesOf(file, text) {
  const { program, errors } = parseSync(file, text);
  assert.equal(errors.length, 0, `${file}: ${errors[0]?.message}`);
  const counts = {}, seen = new Set();
  visit(program, (node) => {
    if (node.type !== 'TemplateLiteral' || !MARKUP.test(node.quasis.map((quasi) => quasi.value.raw).join(' '))) return;
    for (const value of node.expressions.flatMap(unproven)) {
      // a template inside a template is reached twice: count its values one time
      if (seen.has(value.start)) continue;
      seen.add(value.start);
      const words = text.slice(value.start, value.end).replace(/\s+/g, ' ');
      counts[words] = (counts[words] ?? 0) + 1;
    }
  });
  return counts;
}

// the check checks itself first
assert.deepEqual(valuesOf('sample.ts', 'const a = `<p title="${name}">${escapeMarkup(name)} ${list.map((one) => `<i>${one.label}</i>`).join("")} ${count.toFixed(1)}</p>`;'), { name: 1, 'one.label': 1 });
assert.deepEqual(valuesOf('sample.ts', 'const a = `value=\'${name}\'`, b = `<p>${[escapeMarkup(one)].join(separator)}</p>`;'), { name: 1, separator: 1 });
assert.deepEqual(valuesOf('sample.ts', 'const plain = `${name} is here`;'), {});

const files = execFileSync('git', ['-C', ROOT, 'ls-files', '--recurse-submodules', '-z', '*.ts', '*.js', '*.mjs'], { encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\0').filter((file) => file && !SKIPPED.test(file) && existsSync(join(ROOT, file)));
const now = {};
for (const file of files.sort()) {
  const counts = valuesOf(file, readFileSync(join(ROOT, file), 'utf8'));
  if (Object.keys(counts).length) now[file] = Object.fromEntries(Object.entries(counts).sort(([first], [second]) => (first < second ? -1 : 1)));
}

if (process.argv.includes('--update')) {
  writeFileSync(BASELINE, `${JSON.stringify(now, null, 1)}\n`);
  console.log(`check-markup-escape: list written for ${Object.keys(now).length} files`);
} else {
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const faults = [];
  for (const [file, counts] of Object.entries(now)) {
    for (const [words, count] of Object.entries(counts)) {
      if (count > (baseline[file]?.[words] ?? 0)) faults.push(`${file}: \${${words.slice(0, 120)}}`);
    }
  }
  if (faults.length) {
    console.error(`check-markup-escape: ${faults.length} new value(s) go into markup with no escape:\n  ${faults.join('\n  ')}\nUse escapeMarkup (src/core/escape-markup.ts). When the value is markup that this page made, run: node tools/check-markup-escape.mjs --update`);
    process.exit(1);
  }
  console.log(`check-markup-escape: ${files.length} files, no new unescaped value`);
}
