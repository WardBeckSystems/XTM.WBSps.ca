#!/usr/bin/env node
/* Writes the colour tokens of the REALISTIC look from its style guide.
 *
 * Purpose:  css/themes/realistic.css is the output of ../WBSps.ca/styleguide-realistic.html: the guide's :root tokens are copied between the
 *           "GUIDE TOKENS" markers of the css (user, 2026-12-22: the guides are the inputs, the style sheet their output).
 * Reads:    ../WBSps.ca/styleguide-realistic.html (the :root block), css/themes/realistic.css
 * Writes:   css/themes/realistic.css (only between the markers)
 * Rerun:    node tools/build-realistic-tokens.mjs          (write)
 *           node tools/build-realistic-tokens.mjs --check  (exit 1 when the css is behind the guide)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const guide = readFileSync(resolve(root, '../WBSps.ca/styleguide-realistic.html'), 'utf8');
const cssPath = resolve(root, 'css/themes/realistic.css');
const css = readFileSync(cssPath, 'utf8');
const rootBlock = /:root\s*\{([\s\S]*?)\}/.exec(guide)?.[1] ?? '';
const tokens = Object.fromEntries([...rootBlock.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]));
// guide token → the look's token
const MAP = { 'bg-chassis': 'chassis', 'bg-panel': 'panel', 'bg-channel': 'channel', 'bg-recess': 'recess', 'border-hairline': 'hairline', 'border-dim': 'dim',
  'ink-primary': 'ink', 'ink-secondary': 'ink-2', 'ink-muted': 'ink-3', 'vu-cream': 'cream', 'vu-amber': 'amber', 'vu-glow': 'glow', 'signal-red': 'red', 'signal-red-glow': 'red-glow',
  'radius-rack': 'radius-rack', 'radius-control': 'radius-control', 'font-display': 'font' };
const missing = Object.keys(MAP).filter((name) => !tokens[name]);
if (missing.length) { console.error(`the guide lacks: ${missing.join(', ')}`); process.exit(2); }
const block = `/* GUIDE TOKENS (written by tools/build-realistic-tokens.mjs from styleguide-realistic.html: do not edit) */\n  ${Object.entries(MAP).map(([from, to]) => `--rl-${to}: ${tokens[from]};`).join(' ')}\n  /* END GUIDE TOKENS */`;
const pattern = /\/\* GUIDE TOKENS[\s\S]*?\/\* END GUIDE TOKENS \*\//;
if (!pattern.test(css)) { console.error('realistic.css has no GUIDE TOKENS markers'); process.exit(2); }
const next = css.replace(pattern, block);
if (process.argv.includes('--check')) {
  if (next !== css) { console.error('realistic.css is behind its style guide: run node tools/build-realistic-tokens.mjs'); process.exit(1); }
  console.log(`realistic.css matches its guide (${Object.keys(MAP).length} tokens)`); process.exit(0);
}
writeFileSync(cssPath, next);
console.log(`realistic.css: ${Object.keys(MAP).length} tokens from the guide${next === css ? ' (no change)' : ''}`);
