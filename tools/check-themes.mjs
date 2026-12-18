/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The themes are separate (user, 2026-12-03: "touches can be made to one and not the other"):
 * every rule for a theme lives in css/themes/<theme>.css, and nowhere else.
 *
 *  - no stylesheet outside css/themes/ may name a theme class (.theme-…);
 *  - every selector in css/themes/<theme>.css names its own theme's class, and no other theme's;
 *  - each look has one address name, and its theme file's name opens it too (#153): the lists of index.html and
 *    src/core/looks.ts are those of tools/theme-css-plugin.mjs THEMES;
 *  - css/xtm.css and css/xtm-tail.css do not import a theme (#45): the page loads only the theme it shows
 *    (index.html xtmThemeCss, tools/theme-css-plugin.mjs), and each theme of the plugin has its file here.
 *  - The checks cover css/xtm.css, css/xtm-tail.css, the views' CSS (tools/view-css-plugin.mjs VIEW_CSS: each loads
 *    with its view, #45) and the themes.
 *
 * And the :has() audit (#45): each :has() makes the style calculation of the 100k-element page dearer.
 *  - no more than HAS_MAX :has( in all of those (lower HAS_MAX when you take one out);
 *  - no :has() with a descendant argument on a big subtree (html, body, a stage, .routing-unit, a bay, a rack, the
 *    footer). A child argument (:has(> x)) is fine: it is checked again only when a child changes. Use a class that
 *    the JS sets in its place. The ones in HAS_BIG_LEFT are known (#45, left open) and allowed until they go.
 *
 * And the animation audit (#74): an animation that runs all the time must not paint every frame.
 *  - no @keyframes may animate box-shadow, background, filter, text-shadow or a colour: draw the glow one time (on a
 *    ::after) and animate its opacity or transform, which the compositor runs without a paint.
 *
 * Run: node tools/check-themes.mjs   (exit 1 with a list when a rule is out of place)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { THEMES as MODES, TAIL } from './theme-css-plugin.mjs';
import { VIEW_CSS } from './view-css-plugin.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const postcss = createRequire(path.join(root, 'package.json'))('postcss');

/** theme file → the classes its selectors may use (the clock popup carries its own class) */
const THEMES = {
  'wbs-ca.css': ['theme-wbs-ca'],
  'wbs-com.css': ['theme-wbs-dark'],
  'mxl.css': ['theme-mxl'],
  'apk.css': ['theme-apk'],
  'wbs-uk.css': ['theme-wbs-uk'],
  'leitch.css': ['theme-leitch'],
  'mccurdy-ca.css': ['theme-mccurdy-dark'],
  'mccurdy-com.css': ['theme-mccurdy', 'theme-mccurdy-light'],
};

/**
 * The most :has( allowed in all the app's CSS (#45: 55 at the finding, 44 now). Why: a new :has() is seen in review.
 * Lower it when you take one out. 45 since British Ward Beck (2026-12-13): its file's html:has(> body.theme-wbs-uk),
 * a child argument, and only one theme loads at a time. 46 since LEITCHclocks.com (2026-12-17): the same in its file.
 */
const HAS_MAX = 46;
/** A compound selector that is a big subtree. Why: a :has() with a descendant argument there restyles a big part of the page. */
const BIG = /(^|[\s>+~,(])(html|body|footer|\.routing-unit|\.wbs-bay|\.wbs-rack|\.routing-console-rack|#[A-Za-z0-9]+Stage)(?=[.#[:]|$)[^\s>+~,]*:has\(\s*(?!>)/;
/**
 * The :has() on big subtrees that are known and left (#45). Why: the check fails on a new one, not on these.
 * Empty since #45: the stage's bay is the class rack-has-bay (src/app/rack-ratio.ts markBay), the FADERS + FADER ROUTE
 * pair html.xtm-faders-both (lower-unit-switcher.ts), and the dead Generators rules are gone.
 */
const HAS_BIG_LEFT = new Set([]);

/** Properties a @keyframes may not animate (#74). Why: each frame of them is a paint of the element (and its glow). */
const PAINT_PROPS = /^(box-shadow|text-shadow|filter|-webkit-filter|backdrop-filter|background(-color|-image|-position)?|color|border(-[a-z]+)?-color|outline-color|fill|stroke)$/;

const files = [];
const walk = (f) => {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/@import\s+(?:url\()?["']([^"')]+)["']\)?/g)) walk(path.resolve(path.dirname(f), m[1]));
  files.push(f);
};
walk(path.join(root, 'css/xtm.css'));
walk(path.join(root, TAIL));
for (const v of VIEW_CSS) walk(path.join(root, v.css));

const themeDir = path.join(root, 'css/themes');
const bad = [];
for (const f of files) if (path.dirname(f) === themeDir) bad.push(`${path.relative(root, f)}: imported by css/xtm.css or css/xtm-tail.css (#45: a theme is loaded only when it shows, index.html xtmThemeCss)`);
for (const [mode, t] of Object.entries(MODES)) if (!THEMES[t]) bad.push(`tools/theme-css-plugin.mjs: ${mode} → css/themes/${t}, not one of the themes here`);
for (const t of Object.keys(THEMES)) {
  if (!fs.existsSync(path.join(themeDir, t))) bad.push(`css/themes/${t}: missing`);
  else if (!Object.values(MODES).includes(t)) bad.push(`css/themes/${t}: no mode loads it (tools/theme-css-plugin.mjs THEMES)`);
}
// the looks' names (#153): the address name → its file's name is the alias where the two differ
const looksWant = Object.keys(MODES).sort().join(' ');
const aliasWant = Object.entries(MODES).map(([mode, t]) => [t.replace('.css', ''), mode]).filter(([f, m]) => f !== m).map((x) => x.join('=')).sort().join(' ');
for (const f of ['index.html', 'src/core/looks.ts']) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  const names = (s = '') => [...s.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
  const looks = names(src.match(/\bLOOKS = \[([^\]]*)\]/)?.[1]).sort().join(' ');
  const pairs = names(src.match(/\bLOOK_ALIASES\b[^=]*= \{([^}]*)\}/)?.[1]);
  const alias = pairs.flatMap((n, i) => (i % 2 ? [] : [`${n}=${pairs[i + 1]}`])).sort().join(' ');
  if (looks !== looksWant) bad.push(`${f}: LOOKS is "${looks}", the themes are "${looksWant}" (#153)`);
  if (alias !== aliasWant) bad.push(`${f}: LOOK_ALIASES is "${alias}", the theme files give "${aliasWant}" (#153)`);
}
const sheets = [...files, ...Object.keys(THEMES).map((t) => path.join(themeDir, t)).filter((f) => fs.existsSync(f))];

let hasCount = 0;
let keyframeCount = 0;
for (const f of sheets) {
  const rel = path.relative(root, f);
  const own = path.dirname(f) === themeDir ? THEMES[path.basename(f)] : null;
  if (path.dirname(f) === themeDir && !own) { bad.push(`${rel}: not one of the themes (${Object.keys(THEMES).join(', ')})`); continue; }
  const src = fs.readFileSync(f, 'utf8');
  hasCount += src.replace(/\/\*[\s\S]*?\*\//g, '').split(':has(').length - 1;
  const ast = postcss.parse(src);
  ast.walkAtRules(/keyframes$/i, (a) => {
    keyframeCount++;
    const props = new Set();
    a.walkDecls((d) => { if (PAINT_PROPS.test(d.prop)) props.add(d.prop); });
    if (props.size) bad.push(`${rel}:${a.source.start.line}  @keyframes ${a.params}\n    animates ${[...props].join(', ')} (#74): draw it one time on a ::after and animate its opacity / transform`);
  });
  ast.walkRules((r) => {
    if (r.parent.type === 'atrule' && /keyframes/i.test(r.parent.name)) return;
    for (const sel of r.selectors) {
      const at = `${rel}:${r.source.start.line}  ${sel}`;
      if (BIG.test(sel) && !HAS_BIG_LEFT.has(`${rel}  ${sel}`)) bad.push(`${at}\n    :has() with a descendant argument on a big subtree (#45): use a class that the JS sets, or :has(> …)`);
      const used = [...new Set([...sel.matchAll(/\.(theme-[a-z-]+)/g)].map((m) => m[1]))];
      if (!own) { if (used.length) bad.push(`${at}\n    names ${used.join(', ')} outside css/themes/`); continue; }
      if (!used.some((c) => own.includes(c))) bad.push(`${at}\n    does not name its theme (${own.join(' / ')})`);
      const other = used.filter((c) => !own.includes(c));
      if (other.length) bad.push(`${at}\n    names another theme: ${other.join(', ')}`);
    }
  });
}
if (hasCount > HAS_MAX) bad.push(`${hasCount} :has( in the app's CSS, more than ${HAS_MAX} (#45): use a class that the JS sets, or raise HAS_MAX in review`);

if (bad.length) {
  console.error(`✘ themes not separate, :has() over budget, or a painting animation: ${bad.length} rule(s)\n` + bad.join('\n'));
  process.exit(1);
}
console.log(`✔ themes separate: ${Object.keys(THEMES).length} theme files, loaded one at a time, no theme class anywhere else (${sheets.length} stylesheets); ${hasCount} :has( (max ${HAS_MAX}), none new on a big subtree; ${keyframeCount} @keyframes, none painting`);
