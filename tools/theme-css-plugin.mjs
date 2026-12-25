/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: each theme is its own stylesheet, and the page loads only the theme it shows (#45).
 *
 * Why: before, css/xtm.css imported all seven themes (189 kilobytes) into the one render-blocking stylesheet, and only one
 * theme is on at a time. Now the first paint waits only for the stylesheet of the theme it shows (20 to 44 kilobytes).
 *
 * What it does:
 *  - Build: minifies each css/themes/<theme>.css and writes it as assets/theme-<mode>-<hash>.css. Bundles and
 *    minifies css/xtm-tail.css (the parts after the views' CSS (Cascading Style Sheets), #45) as assets/xtm-tail-<hash>.css.
 *  - Build and development server: puts one small script at the end of <head> of index.html (after the main stylesheet). The script
 *    gives the page the address of each theme file (window.XTM_THEME_CSS) and of the tail (window.XTM_TAIL_CSS), and
 *    calls xtmThemeCss(xtmBootSkin(), true). Those two functions are in index.html: they pick the theme and write the
 *    tail's <link> and the theme's <link> before the first paint.
 *  - Build: a small script before the first stylesheet <link> preloads the critical sheet and the theme (preloadEarly),
 *    so they do not wait for that stylesheet to arrive.
 *  - In the development server the addresses are the source files (/css/themes/<theme>.css, /css/xtm-tail.css).
 *  - Build: the critical sheet (#45). From each part of css/xtm.css and css/xtm-tail.css it keeps the rules that
 *    css/critical.json names (the rules of the meter bridge, the footer, the drawer: tools/critical-css.mjs finds
 *    them), plus the @keyframes and @property, and writes them as assets/xtm-critical-<hash>.css. It takes Vite's
 *    <link> of the main stylesheet out of <head> and gives its address to the script (window.XTM_MAIN_CSS):
 *    index.html xtmThemeCss writes the critical sheet and the theme while <head> parses (the first paint waits for
 *    them), and loads the main sheet and the tail without blocking the first paint. When both are in it turns them
 *    on and the critical sheet off, in one task, and the stages show (CRITICAL_STAGES is hidden until then).
 *
 * Only a page that has xtmThemeCss in it gets the script (index.html). controls.html imports the tail and the seven
 * themes itself.
 *
 * Reads:   css/themes/*.css (the themes of THEMES), css/xtm-tail.css and its @imports, css/xtm.css's @imports,
 *          css/critical.json
 * Writes:  assets/theme-<mode>-<hash>.css, assets/xtm-tail-<hash>.css and assets/xtm-critical-<hash>.css in the
 *          build; the script in index.html (and it takes the main stylesheet's <link> out of index.html)
 * Needs:   lightningcss (Vite's CSS minifier) and postcss, in node_modules
 * Related: index.html (xtmBootSkin, xtmThemeCss, xtmCssBeforeTail, applyMode), tools/view-css-plugin.mjs,
 *          tools/critical-css.mjs, src/app/lazy-mount.ts (a view is built when the main sheet is in),
 *          tools/check-themes.mjs, docs/PERFORMANCE.md
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, relative, resolve, sep } from 'node:path';

/** The mode that index.html applyMode takes, and its theme file. Why: one list for the build and the development server. */
export const THEMES = {
  'wbs-ca': 'wbs-ca.css',
  'wbs-dark': 'wbs-com.css',
  mxl: 'mxl.css',
  apk: 'apk.css',
  'wbs-uk': 'wbs-uk.css',
  leitch: 'leitch.css',
  norcy: 'norcy.css',
  wireframe: 'wireframe.css',
  blueprint: 'blueprint.css',
  autocad: 'autocad.css',
  winamp: 'winamp.css',
  'mccurdy-dark': 'mccurdy-ca.css',
  'mccurdy-light': 'mccurdy-com.css',
};

/** The tail of the app's CSS (#45). Why: one name for the build, the development server and tools/check-themes.mjs. */
export const TAIL = 'css/xtm-tail.css';

/** The critical rules (#45): written by tools/critical-css.mjs, read by the build. */
export const CRITICAL = 'css/critical.json';

/**
 * The elements the critical sheet does not style: the stages (the views under the meter bridge). Why: one list for
 * tools/critical-css.mjs (a rule is critical when it matches an element outside these) and for the rule that hides
 * them until the main sheet is in (html.xtm-css-wait). A view never shows half styled.
 */
export const CRITICAL_STAGES = '.routing-unit, #schematicStage';

/**
 * The parts of the app's CSS in cascade order: each @import of css/xtm.css, then of css/xtm-tail.css, bundled and
 * minified by lightningcss. Why: tools/critical-css.mjs and the build must see the same rules, with the same
 * selector text.
 * @returns {{ file: string, code: string }[]} file: the part's path from the XTM (Ward-Beck XTM console) folder
 */
export function cssParts(root) {
  const { bundle } = createRequire(resolve(root, 'package.json'))('lightningcss');
  const parts = [];
  for (const sheet of ['css/xtm.css', TAIL]) {
    const sheetSource = readFileSync(resolve(root, sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of sheetSource.matchAll(/@import\s+"([^"]+)"/g)) {
      const path = resolve(root, dirname(sheet), match[1]);
      parts.push({ file: relative(root, path).split(sep).join('/'), code: bundle({ filename: path, minify: true }).code.toString() });
    }
  }
  return parts;
}

/**
 * The style rules of a part, in order, as postcss nodes (not those inside @keyframes).
 * Why: tools/critical-css.mjs lines them up with the browser's rules; the build keeps those named.
 */
export function styleRules(root, code) {
  const postcss = createRequire(resolve(root, 'package.json'))('postcss');
  const out = [];
  postcss.parse(code).walkRules((rule) => { if (!/keyframes$/i.test(rule.parent?.name ?? '')) out.push(rule); });
  return out;
}

/**
 * Builds the critical sheet from css/critical.json. Null when the file is missing (the build then loads the main
 * sheet as before, render-blocking).
 * Why: the build takes the rules from the CSS of today, so a changed rule is never stale here: only a selector
 * that is new or renamed is missing (tools/critical-css.mjs --check finds it), and that only until the main sheet
 * is in, a moment after the first paint.
 */
function buildCritical(root, assetsDirectory) {
  // XTM_CRITICAL=0: no critical sheet (the main sheet blocks the first paint, as before): for a before/after compare
  if (process.env.XTM_CRITICAL === '0') return null;
  let keep;
  try { keep = JSON.parse(readFileSync(resolve(root, CRITICAL), 'utf8')).rules; } catch { return null; }
  const requireFromRoot = createRequire(resolve(root, 'package.json'));
  const postcss = requireFromRoot('postcss');
  const { transform } = requireFromRoot('lightningcss');
  let css = '';
  for (const part of cssParts(root)) {
    const want = new Set(keep[part.file] ?? []);
    const tree = postcss.parse(part.code);
    tree.walk((node) => {
      if (node.type === 'rule' && !/keyframes$/i.test(node.parent?.name ?? '') && !want.has(node.selector)) node.remove();
      // a font is a url() Vite rewrites: only in the main sheet; the stages that use it are hidden until then
      else if (node.type === 'atrule' && /^font-face$/i.test(node.name)) node.remove();
    });
    // a @media / @supports / @container with no rule left goes
    let again = true;
    while (again) {
      again = false;
      tree.walkAtRules((atRule) => { if (atRule.nodes && atRule.nodes.length === 0) { atRule.remove(); again = true; } });
    }
    css += tree.toString();
  }
  // the stages wait for the main sheet (index.html xtmThemeCss removes the class)
  css += `html.xtm-css-wait :is(${CRITICAL_STAGES}){visibility:hidden}`;
  const source = transform({ filename: 'xtm-critical.css', code: Buffer.from(css), minify: true }).code.toString();
  return { fileName: hashed(assetsDirectory, 'xtm-critical', source), source };
}

/** A file name with a hash of its content. Why: a new file gets a new name, so a browser never keeps an old copy. */
const hashed = (assetsDirectory, stem, source) => `${assetsDirectory}/${stem}-${createHash('sha256').update(source).digest('base64url').slice(0, 8)}.css`;

/**
 * Bundles css/xtm-tail.css (its @imports) and minifies it.
 * Why: it is not in Vite's CSS (index.html writes its <link> itself, after the views' CSS), so the plugin builds it.
 */
function buildTail(root, assetsDirectory) {
  const { bundle } = createRequire(resolve(root, 'package.json'))('lightningcss');
  const source = bundle({ filename: resolve(root, TAIL), minify: true }).code.toString();
  return { fileName: hashed(assetsDirectory, 'xtm-tail', source), source };
}

/**
 * Minifies each theme and gives its file name with a hash of its content.
 * Why: a new theme file gets a new name, so a browser never keeps an old copy (the same as Vite's own assets).
 */
function buildThemes(root, assetsDirectory, only) {
  const { transform } = createRequire(resolve(root, 'package.json'))('lightningcss');
  return Object.entries(THEMES).filter(([mode]) => !only || only.includes(mode)).map(([mode, file]) => {
    const path = resolve(root, 'css/themes', file);
    const source = transform({ filename: path, code: readFileSync(path), minify: true }).code.toString();
    return { mode, fileName: hashed(assetsDirectory, `theme-${mode}`, source), source };
  });
}

/**
 * Puts a script before the first stylesheet <link> of the built page: it preloads the critical sheet and the theme of
 * the opening look.
 * Why: the script at the end of <head> that writes those two <link>s is an inline script after the stylesheet of the
 * launch code, so it runs only when that stylesheet has arrived: the two were asked one network round trip later,
 * and the first paint waited for it. A preload does not block the paint and changes no cascade order: the <link>s
 * written later take the answers already on their way.
 */
export function preloadEarly(html, criticalAddress, themeAddresses) {
  // the tag Vite wrote (an address under ./), at the start of its line: a comment of index.html names the tag too
  const found = /^[ \t]*<link rel="stylesheet"[^>]*href="\.\//m.exec(html);
  if (!found) return html;
  const firstStylesheet = found.index;
  const script = `<script>(function(){var themes=${JSON.stringify(themeAddresses)};[${JSON.stringify(criticalAddress)},themes[xtmBootSkin()]||themes['wbs-dark']].forEach(function(address){var preload=document.createElement('link');preload.rel='preload';preload.as='style';preload.href=address;preload.setAttribute('fetchpriority','high');document.head.appendChild(preload);});})();</script>\n  `;
  return html.slice(0, firstStylesheet) + script + html.slice(firstStylesheet);
}

/**
 * The plugin. Why: vite.config.ts adds it to the build of the app.
 * Takes `root`, the XTM folder (css/themes/ is in it), and `only`, the looks to build (a member build's recipe, XTM#184); all when not given
 */
export function themeCss(root, only) {
  let build = false;
  let assetsDirectory = 'assets';
  /** @type {{ mode: string, fileName: string, source: string }[]} */
  let built = [];
  /** @type {{ fileName: string, source: string } | null} */
  let tail = null;
  /** @type {{ fileName: string, source: string } | null} */
  let critical = null;
  return {
    name: 'wbs-theme-css',
    configResolved(configuration) {
      build = configuration.command === 'build';
      assetsDirectory = configuration.build.assetsDir || 'assets';
    },
    buildStart() {
      if (!build) return;
      built = buildThemes(root, assetsDirectory, only);
      for (const theme of built) this.emitFile({ type: 'asset', fileName: theme.fileName, source: theme.source });
      tail = buildTail(root, assetsDirectory);
      this.emitFile({ type: 'asset', fileName: tail.fileName, source: tail.source });
      critical = buildCritical(root, assetsDirectory);
      if (critical) this.emitFile({ type: 'asset', fileName: critical.fileName, source: critical.source });
      else if (process.env.XTM_CRITICAL !== '0') this.warn(`${CRITICAL} is missing: the main stylesheet blocks the first paint (node tools/critical-css.mjs, #45)`);
    },
    transformIndexHtml: {
      // after Vite has put the main stylesheet in <head>: the theme's <link> must come after it (the themes are last
      // in the cascade, as they were at the end of css/xtm.css)
      order: 'post',
      handler(html) {
        if (!html.includes('xtmThemeCss')) return html;
        const map = Object.fromEntries(build
          ? built.map((theme) => [theme.mode, `./${theme.fileName}`])
          : Object.entries(THEMES).map(([mode, file]) => [mode, `/css/themes/${file}`]));
        const tailUrl = build && tail ? `./${tail.fileName}` : `/${TAIL}`;
        // the main stylesheet: its <link> leaves <head>, xtmThemeCss loads it without blocking the first paint
        let main = null;
        if (build && critical) {
          const links = [...html.matchAll(/<link rel="stylesheet"(?: crossorigin)? href="(\.\/[^"]*\/main-[^"]+\.css)">\n?/g)];
          if (links.length !== 1) throw new Error(`wbs-theme-css: found ${links.length} main stylesheet <link>s in index.html, expected 1 (#45)`);
          main = links[0][1];
          html = html.replace(links[0][0], '');
        }
        const more = main ? `window.XTM_CRITICAL_CSS=${JSON.stringify(`./${critical.fileName}`)};window.XTM_MAIN_CSS=${JSON.stringify(main)};` : '';
        // before the first stylesheet <link> still in <head>: fetch the critical sheet and the theme beside it
        if (main) html = preloadEarly(html, `./${critical.fileName}`, map);
        return { html, tags: [{ tag: 'script', injectTo: 'head', children: `window.XTM_THEME_CSS=${JSON.stringify(map)};window.XTM_TAIL_CSS=${JSON.stringify(tailUrl)};${more}xtmThemeCss(xtmBootSkin(),true);` }] };
      },
    },
  };
}
