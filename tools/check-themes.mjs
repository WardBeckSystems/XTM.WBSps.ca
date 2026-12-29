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
 *  - The checks cover css/xtm.css, css/xtm-tail.css, the views' CSS (Cascading Style Sheets) (tools/view-css-plugin.mjs VIEW_CSS: each loads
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
import fileSystem from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { THEMES as MODES, TAIL } from './theme-css-plugin.mjs';
import { VIEW_CSS } from './view-css-plugin.mjs';
import { readPage } from './page-parts.mjs';

const root = path.resolve(path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), '..');
const postcss = createRequire(path.join(root, 'package.json'))('postcss');

/** theme file → the classes its selectors may use (the clock popup carries its own class) */
const THEMES = {
  'wbs-ca.css': ['theme-wbs-ca'],
  'wbs-com.css': ['theme-wbs-dark'],
  'mxl.css': ['theme-mxl'],
  'apk.css': ['theme-apk'],
  'wbs-uk.css': ['theme-wbs-uk'],
  'leitch.css': ['theme-leitch'],
  'wireframe.css': ['theme-wireframe', 'theme-wbs-ca'],
  'autocad.css': ['theme-autocad', 'theme-wbs-dark'],
  'mccurdy-ca.css': ['theme-mccurdy-dark'],
  'mccurdy-com.css': ['theme-mccurdy', 'theme-mccurdy-light'],
};

/**
 * The most :has( allowed in all the app's CSS (#45: 55 at the finding, 44 now). Why: a new :has() is seen in review.
 * Lower it when you take one out. 45 since British Ward Beck (2026-12-13): its file's html:has(> body.theme-wbs-uk),
 * a child argument, and only one theme loads at a time. 46 since LEITCHclocks.com (2026-12-17): the same in its file.
 */
const HAS_MAXIMUM = 47;
/** A compound selector that is a big subtree. Why: a :has() with a descendant argument there restyles a big part of the page. */
const BIG = /(^|[\s>+~,(])(html|body|footer|\.routing-unit|\.wbs-bay|\.wbs-rack|\.routing-console-rack|#[A-Za-z0-9]+Stage)(?=[.#[:]|$)[^\s>+~,]*:has\(\s*(?!>)/;
/**
 * The :has() on big subtrees that are known and left (#45). Why: the check fails on a new one, not on these.
 * Empty since #45: the stage's bay is the class rack-has-bay (src/app/rack-ratio.ts markBay), the FADERS + FADER ROUTE
 * pair html.xtm-faders-both (lower-unit-switcher.ts), and the dead Generators rules are gone.
 */
const HAS_BIG_LEFT = new Set([]);

/** Properties a @keyframes may not animate (#74). Why: each frame of them is a paint of the element (and its glow). */
const PAINT_PROPERTIES = /^(box-shadow|text-shadow|filter|-webkit-filter|backdrop-filter|background(-color|-image|-position)?|color|border(-[a-z]+)?-color|outline-color|fill|stroke)$/;

const files = [];
const walk = (filePath) => {
  const sheetText = fileSystem.readFileSync(filePath, 'utf8');
  for (const match of sheetText.matchAll(/@import\s+(?:url\()?["']([^"')]+)["']\)?/g)) walk(path.resolve(path.dirname(filePath), match[1]));
  files.push(filePath);
};
walk(path.join(root, 'css/xtm.css'));
walk(path.join(root, TAIL));
for (const view of VIEW_CSS) walk(path.join(root, view.css));

const themeDirectory = path.join(root, 'css/themes');
const bad = [];
for (const filePath of files) if (path.dirname(filePath) === themeDirectory) bad.push(`${path.relative(root, filePath)}: imported by css/xtm.css or css/xtm-tail.css (#45: a theme is loaded only when it shows, index.html xtmThemeCss)`);
for (const [mode, themeFile] of Object.entries(MODES)) if (!THEMES[themeFile]) bad.push(`tools/theme-css-plugin.mjs: ${mode} → css/themes/${themeFile}, not one of the themes here`);
for (const themeFile of Object.keys(THEMES)) {
  if (!fileSystem.existsSync(path.join(themeDirectory, themeFile))) bad.push(`css/themes/${themeFile}: missing`);
  else if (!Object.values(MODES).includes(themeFile)) bad.push(`css/themes/${themeFile}: no mode loads it (tools/theme-css-plugin.mjs THEMES)`);
}
// the looks' names (#153): the address name → its file's name is the alias where the two differ
const looksWant = Object.keys(MODES).sort().join(' ');
const aliasWant = Object.entries(MODES).map(([mode, themeFile]) => [themeFile.replace('.css', ''), mode]).filter(([fileStem, mode]) => fileStem !== mode).map((pair) => pair.join('=')).sort().join(' ');
for (const fileName of ['index.html', 'src/core/looks.ts']) {
  const source = fileName === 'index.html' ? readPage(root) : fileSystem.readFileSync(path.join(root, fileName), 'utf8');
  const names = (text = '') => [...text.matchAll(/'([a-z-]+)'/g)].map((match) => match[1]);
  const looks = names(source.match(/\bLOOKS = \[([^\]]*)\]/)?.[1]).sort().join(' ');
  const pairs = names(source.match(/\bLOOK_ALIASES\b[^=]*= \{([^}]*)\}/)?.[1]);
  const alias = pairs.flatMap((name, nameIndex) => (nameIndex % 2 ? [] : [`${name}=${pairs[nameIndex + 1]}`])).sort().join(' ');
  if (looks !== looksWant) bad.push(`${fileName}: LOOKS is "${looks}", the themes are "${looksWant}" (#153)`);
  if (alias !== aliasWant) bad.push(`${fileName}: LOOK_ALIASES is "${alias}", the theme files give "${aliasWant}" (#153)`);
}
const sheets = [...files, ...Object.keys(THEMES).map((themeFile) => path.join(themeDirectory, themeFile)).filter((filePath) => fileSystem.existsSync(filePath))];

let hasCount = 0;
let keyframeCount = 0;
for (const filePath of sheets) {
  const relativePath = path.relative(root, filePath);
  const own = path.dirname(filePath) === themeDirectory ? THEMES[path.basename(filePath)] : null;
  if (path.dirname(filePath) === themeDirectory && !own) { bad.push(`${relativePath}: not one of the themes (${Object.keys(THEMES).join(', ')})`); continue; }
  const source = fileSystem.readFileSync(filePath, 'utf8');
  hasCount += source.replace(/\/\*[\s\S]*?\*\//g, '').split(':has(').length - 1;
  const syntaxTree = postcss.parse(source);
  syntaxTree.walkAtRules(/keyframes$/i, (atRule) => {
    keyframeCount++;
    const properties = new Set();
    atRule.walkDecls((declaration) => { if (PAINT_PROPERTIES.test(declaration.prop)) properties.add(declaration.prop); });
    if (properties.size) bad.push(`${relativePath}:${atRule.source.start.line}  @keyframes ${atRule.params}\n    animates ${[...properties].join(', ')} (#74): draw it one time on a ::after and animate its opacity / transform`);
  });
  syntaxTree.walkRules((rule) => {
    if (rule.parent.type === 'atrule' && /keyframes/i.test(rule.parent.name)) return;
    for (const selector of rule.selectors) {
      const at = `${relativePath}:${rule.source.start.line}  ${selector}`;
      if (BIG.test(selector) && !HAS_BIG_LEFT.has(`${relativePath}  ${selector}`)) bad.push(`${at}\n    :has() with a descendant argument on a big subtree (#45): use a class that the JS sets, or :has(> …)`);
      const used = [...new Set([...selector.matchAll(/\.(theme-[a-z-]+)/g)].map((match) => match[1]))];
      if (!own) { if (used.length) bad.push(`${at}\n    names ${used.join(', ')} outside css/themes/`); continue; }
      if (!used.some((className) => own.includes(className))) bad.push(`${at}\n    does not name its theme (${own.join(' / ')})`);
      const other = used.filter((className) => !own.includes(className));
      if (other.length) bad.push(`${at}\n    names another theme: ${other.join(', ')}`);
    }
  });
}
if (hasCount > HAS_MAXIMUM) bad.push(`${hasCount} :has( in the app's CSS, more than ${HAS_MAXIMUM} (#45): use a class that the JS sets, or raise HAS_MAX in review`);

/*
 * The silk screen follows the theme (user, 2026-12-25: "the silk should always follow the theme"): outside css/themes/,
 * a rule for lettering (a label, a legend, a heading of a module) takes its colour from a variable of the theme, never a
 * colour of its own. Why: a written colour stays when the theme changes.
 */
const LETTERING = /(-lbl|-label|-silk|-hd|-head|legend|\[data-title\]|wbs-mod-does|wbs-mod-top|\.mod-id)(?![a-z])/i;
/** A written colour: a hexadecimal value, a colour function, or a name of a colour. */
const WRITTEN_COLOUR = /^(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|(white|black|gr[ae]y|red|green|blue|orange|yellow|amber)\b)/i;
/** The sheets that paint their own plate, so that the lettering contrasts with that plate, or that code colours by data. */
const OWN_PLATE = new Set([
  'SUB MODULE - Compressor.WBSps.ca/web/M406K.css', 'SUB MODULE - Generators.WBSps.ca/web/arpeggio.css', 'SUB MODULE - Generators.WBSps.ca/web/views/ot157.css',
  'SUB MODULE - Loudness.WBSps.ca/web/hud.css', 'SUB MODULE - M460-Router.WBSps.ca/web/m460-router.css', 'SUB MODULE - Monitor.WBSps.ca/web/mccurdy-amplifiers.css',
  'SUB MODULE - Sprockets.WBSps.ca/web/sprockets.css', 'SUB MODULE - Studio-Clock.WBSps.ca/web/clocks.css', 'SUB MODULE - Timer.WBSps.ca/web/speaker.css',
  'SUB MODULE - WebRouter/src/sa141.css', 'SUB MODULE - WebRouter/src/web-router.css', 'css/components/clock-popup.css', 'css/components/insert-rack.css',
  'css/components/mccurdy-selector.css', 'css/components/module-board.css',
]);
// every tracked sheet, the modules' own repositories too: most are imported by their code, not by css/xtm.css
const tracked = execFileSync('git', ['ls-files', '--recurse-submodules', '*.css'], { cwd: root, encoding: 'utf8' }).split('\n');
for (const relativePath of tracked) {
  const filePath = path.join(root, relativePath);
  // the built files, the themes, and the pages that are not the console (their own sites)
  if (!relativePath || /(^|\/)(dist|public|docs|spec)\/|^css\/themes\/|Microcom-Simulator\//.test(relativePath) || OWN_PLATE.has(relativePath)) continue;
  postcss.parse(fileSystem.readFileSync(filePath, 'utf8')).walkRules((rule) => {
    const lettering = rule.selectors.find((selector) => LETTERING.test(selector.trim().split(/\s+/).pop()));
    // a lamp or a state (lit, rolling, an update waiting) is a signal, not the silk screen; a painted studio panel has its own plate
    if (!lettering || /\.(lit|on|rolling|has-update|has-new-version|pg-label|pg-head|rc-cbc-studio-panel)\b/.test(lettering)) return;
    rule.walkDecls(/^(color|fill|--wbs-legend)$/, (declaration) => {
      if (WRITTEN_COLOUR.test(declaration.value.trim())) bad.push(`${relativePath}:${declaration.source.start.line}  ${lettering}\n    ${declaration.prop}: ${declaration.value} is a colour of its own: the silk screen takes the theme's (var(--wbs-legend, …))`);
    });
  });
}

if (bad.length) {
  console.error(`✘ themes not separate, :has() over budget, or a painting animation: ${bad.length} rule(s)\n` + bad.join('\n'));
  process.exit(1);
}
console.log(`✔ themes separate: ${Object.keys(THEMES).length} theme files, loaded one at a time, no theme class anywhere else (${sheets.length} stylesheets); ${hasCount} :has( (max ${HAS_MAXIMUM}), none new on a big subtree; ${keyframeCount} @keyframes, none painting`);
