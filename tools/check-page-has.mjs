#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-page-has.mjs: finds the CSS (Cascading Style Sheets) rules that make the whole page restyle on small changes (#76).
 *
 *   page :has   html:has(…), body:has(…) or :root:has(…), unless the argument is only "> body.<class>" (the theme
 *               rules: they change only when the theme changes)
 *   style :has  a :has(…) that tests the style attribute ([style…]): inline styles change on each meter and fader frame
 *
 * Why: a trace showed 8,765 style recalcs in 81 s. Chrome checks a :has() on <html> again each time an element that its
 * argument names changes; with [style*=…] in it, that is every inline style change on the page. Put a class on the
 * element from the code that changes the state instead (src/app/lower-unit-switcher.ts markBothFaders).
 *
 * Reads the CSS files tracked in the XTM (Ward-Beck XTM console) and in each of its module repositories (git ls-files: css/ and each module web/ folder, not dist/).
 *
 * Usage: node tools/check-page-has.mjs [--self-test]   Exit 1 on any such rule.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';

const ROOT = resolve(dirname(decodeURIComponent(new URL(import.meta.url).pathname)), '..');

/**
 * Returns the faults of one CSS text: one string per rule that breaks a rule above.
 *
 * Why: one function for the files and for the self-test, so the self-test proves what the check does.
 */
export function faults(css) {
  const out = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (commentText) => commentText.replace(/[^\n]/g, ' '));
  text.split('\n').forEach((line, lineIndex) => {
    for (const match of line.matchAll(/(^|[\s,>+~(])(html|body|:root):has\(/g)) {
      const argumentText = argument(line, match.index + match[0].length);
      if (!/^>\s*body(\.[\w-]+)+$/.test(argumentText.trim())) out.push(`${lineIndex + 1}: page :has  ${line.trim().slice(0, 140)}`);
    }
    for (const match of line.matchAll(/:has\(/g)) {
      if (/\[\s*style\b/.test(argument(line, match.index + match[0].length))) out.push(`${lineIndex + 1}: style :has  ${line.trim().slice(0, 140)}`);
    }
  });
  return out;
}

/**
 * Returns the text inside the brackets that open just before index at (up to the bracket that closes them).
 *
 * Why: a :has() argument can hold brackets of its own (:not(…), [attribute]), so a regular expression cannot find its end.
 */
function argument(line, at) {
  let depth = 1, position = at;
  for (; position < line.length && depth; position++) {
    if (line[position] === '(') depth++;
    else if (line[position] === ')') depth--;
  }
  return line.slice(at, depth ? position : position - 1);
}

/**
 * Returns the CSS files to check: those git tracks in the XTM (not dist/) and in each module repository it holds.
 *
 * Why: the module repositories keep their own CSS (SUB MODULE - Faders.WBSps.ca/web/faders.css), and dist/ is a build of the same rules.
 */
function cssFiles() {
  const listFiles = (directory) => {
    try { return execFileSync('git', ['-C', directory, 'ls-files', '--', '*.css'], { encoding: 'utf8' }).split('\n').filter(Boolean); } catch { return []; }
  };
  const files = listFiles(ROOT).filter((file) => !file.startsWith('dist/')).map((file) => join(ROOT, file));
  const subs = existsSync(join(ROOT, '.gitmodules')) ? [...readFileSync(join(ROOT, '.gitmodules'), 'utf8').matchAll(/path = (.+)/g)].map((match) => match[1].trim()) : [];
  for (const submodule of subs) {
    if (!existsSync(join(ROOT, submodule, 'web'))) continue;
    files.push(...listFiles(join(ROOT, submodule)).filter((file) => file.startsWith('web/')).map((file) => join(ROOT, submodule, file)));
  }
  return files;
}

if (process.argv.includes('--self-test')) {
  const cases = [
    ['html:has(> body.theme-mxl) { background: #000; }', 0],
    ['html:has(#fadersStage:not([style*="display: none"])) .mf-turn { visibility: hidden; }', 2],
    ['body:has(.open) .x { color: red; }', 1],
    [':root:has(.a) { --x: 1; }', 1],
    ['.rack:has(> .wbs-bay) { overflow: hidden; }', 0],
    ['.mod:has(.bar[style*="width"]) { color: red; }', 1],
    ['/* html:has(.a) in a comment */ .a { color: red; }', 0],
    ['html.xtm-faders-both .mf-turn:not(.mf-eq) { visibility: hidden; }', 0],
  ];
  let bad = 0;
  for (const [css, want] of cases) {
    const got = faults(css).length;
    console.log(`${got === want ? 'ok  ' : 'FAIL'} ${want} fault(s): ${css}`);
    if (got !== want) bad++;
  }
  if (bad) process.exit(1);
}

let faultCount = 0;
for (const file of cssFiles()) {
  for (const fault of faults(readFileSync(file, 'utf8'))) { console.log(`${file.slice(ROOT.length + 1)}:${fault}`); faultCount++; }
}
console.log(faultCount ? `${faultCount} rule(s) that restyle the whole page (#76)` : 'no page-wide :has() rule');
process.exit(faultCount ? 1 : 0);
