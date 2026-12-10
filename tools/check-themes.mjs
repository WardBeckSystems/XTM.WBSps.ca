/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The themes are separate (user, 2026-12-03: "touches can be made to one and not the other"):
 * every rule for a theme lives in css/themes/<theme>.css, and nowhere else.
 *
 *  - no stylesheet outside css/themes/ may name a theme class (.theme-…);
 *  - every selector in css/themes/<theme>.css names its own theme's class, and no other theme's.
 *
 * Run: node tools/check-themes.mjs   (exit 1 with a list when a rule is out of place)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const postcss = createRequire(path.join(root, 'package.json'))('postcss');

/** theme file → the classes its selectors may use (the clock popup carries its own class) */
const THEMES = {
  'wbs-ca.css': ['theme-wbs-ca'],
  'wbs-com.css': ['theme-wbs-dark'],
  'mxl.css': ['theme-mxl'],
  'apk.css': ['theme-apk'],
  'mccurdy-ca.css': ['theme-mccurdy-dark'],
  'mccurdy-com.css': ['theme-mccurdy', 'theme-mccurdy-light'],
};

const files = [];
const walk = (f) => {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/@import\s+(?:url\()?["']([^"')]+)["']\)?/g)) walk(path.resolve(path.dirname(f), m[1]));
  files.push(f);
};
walk(path.join(root, 'css/xtm.css'));

const themeDir = path.join(root, 'css/themes');
const bad = [];
for (const f of files) {
  const rel = path.relative(root, f);
  const own = path.dirname(f) === themeDir ? THEMES[path.basename(f)] : null;
  if (path.dirname(f) === themeDir && !own) { bad.push(`${rel}: not one of the themes (${Object.keys(THEMES).join(', ')})`); continue; }
  postcss.parse(fs.readFileSync(f, 'utf8')).walkRules((r) => {
    if (r.parent.type === 'atrule' && /keyframes/i.test(r.parent.name)) return;
    for (const sel of r.selectors) {
      const used = [...new Set([...sel.matchAll(/\.(theme-[a-z-]+)/g)].map((m) => m[1]))];
      const at = `${rel}:${r.source.start.line}  ${sel}`;
      if (!own) { if (used.length) bad.push(`${at}\n    names ${used.join(', ')} outside css/themes/`); continue; }
      if (!used.some((c) => own.includes(c))) bad.push(`${at}\n    does not name its theme (${own.join(' / ')})`);
      const other = used.filter((c) => !own.includes(c));
      if (other.length) bad.push(`${at}\n    names another theme: ${other.join(', ')}`);
    }
  });
}
for (const t of Object.keys(THEMES)) if (!files.includes(path.join(themeDir, t))) bad.push(`css/themes/${t}: not imported by css/xtm.css`);

if (bad.length) {
  console.error(`✘ themes not separate: ${bad.length} rule(s)\n` + bad.join('\n'));
  process.exit(1);
}
console.log(`✔ themes separate: ${Object.keys(THEMES).length} theme files, no theme class anywhere else (${files.length} stylesheets)`);
