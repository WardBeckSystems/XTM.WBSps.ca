/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: each theme is its own stylesheet, and the page loads only the theme it shows (#45).
 *
 * Why: before, css/xtm.css imported all seven themes (189 kB) into the one render-blocking stylesheet, and only one
 * theme is on at a time. Now the first paint waits only for the stylesheet of the theme it shows (20 to 44 kB).
 *
 * What it does:
 *  - Build: minifies each css/themes/<theme>.css and writes it as assets/theme-<mode>-<hash>.css. Bundles and
 *    minifies css/xtm-tail.css (the parts after the views' CSS, #45) as assets/xtm-tail-<hash>.css.
 *  - Build and dev: puts one small script at the end of <head> of index.html (after the main stylesheet). The script
 *    gives the page the address of each theme file (window.XTM_THEME_CSS) and of the tail (window.XTM_TAIL_CSS), and
 *    calls xtmThemeCss(xtmBootSkin(), true). Those two functions are in index.html: they pick the theme and write the
 *    tail's <link> and the theme's <link> before the first paint.
 *  - In dev the addresses are the source files (/css/themes/<theme>.css, /css/xtm-tail.css).
 *
 * Only a page that has xtmThemeCss in it gets the script (index.html). controls.html imports the tail and the seven
 * themes itself.
 *
 * Reads:   css/themes/*.css (the seven themes of THEMES), css/xtm-tail.css and its @imports
 * Writes:  assets/theme-<mode>-<hash>.css and assets/xtm-tail-<hash>.css in the build; the script in index.html
 * Needs:   lightningcss (Vite's CSS minifier, in node_modules)
 * Related: index.html (xtmBootSkin, xtmThemeCss, xtmCssBeforeTail, applyMode), tools/view-css-plugin.mjs,
 *          tools/check-themes.mjs, docs/PERFORMANCE.md
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

/** The mode that index.html applyMode takes, and its theme file. Why: one list for the build and the dev server. */
export const THEMES = {
  'wbs-ca': 'wbs-ca.css',
  'wbs-dark': 'wbs-com.css',
  mxl: 'mxl.css',
  apk: 'apk.css',
  'wbs-uk': 'wbs-uk.css',
  'mccurdy-dark': 'mccurdy-ca.css',
  'mccurdy-light': 'mccurdy-com.css',
};

/** The tail of the app's CSS (#45). Why: one name for the build, the dev server and tools/check-themes.mjs. */
export const TAIL = 'css/xtm-tail.css';

/** A file name with a hash of its content. Why: a new file gets a new name, so a browser never keeps an old copy. */
const hashed = (assetsDir, stem, source) => `${assetsDir}/${stem}-${createHash('sha256').update(source).digest('base64url').slice(0, 8)}.css`;

/**
 * Bundles css/xtm-tail.css (its @imports) and minifies it.
 * Why: it is not in Vite's CSS (index.html writes its <link> itself, after the views' CSS), so the plugin builds it.
 */
function buildTail(root, assetsDir) {
  const { bundle } = createRequire(resolve(root, 'package.json'))('lightningcss');
  const source = bundle({ filename: resolve(root, TAIL), minify: true }).code.toString();
  return { fileName: hashed(assetsDir, 'xtm-tail', source), source };
}

/**
 * Minifies each theme and gives its file name with a hash of its content.
 * Why: a new theme file gets a new name, so a browser never keeps an old copy (the same as Vite's own assets).
 */
function buildThemes(root, assetsDir) {
  const { transform } = createRequire(resolve(root, 'package.json'))('lightningcss');
  return Object.entries(THEMES).map(([mode, file]) => {
    const path = resolve(root, 'css/themes', file);
    const source = transform({ filename: path, code: readFileSync(path), minify: true }).code.toString();
    return { mode, fileName: hashed(assetsDir, `theme-${mode}`, source), source };
  });
}

/**
 * The plugin. Why: vite.config.ts adds it to the build of the app.
 * @param {string} root the XTM folder (css/themes/ is in it)
 */
export function themeCss(root) {
  let build = false;
  let assetsDir = 'assets';
  /** @type {{ mode: string, fileName: string, source: string }[]} */
  let built = [];
  /** @type {{ fileName: string, source: string } | null} */
  let tail = null;
  return {
    name: 'wbs-theme-css',
    configResolved(c) {
      build = c.command === 'build';
      assetsDir = c.build.assetsDir || 'assets';
    },
    buildStart() {
      if (!build) return;
      built = buildThemes(root, assetsDir);
      for (const t of built) this.emitFile({ type: 'asset', fileName: t.fileName, source: t.source });
      tail = buildTail(root, assetsDir);
      this.emitFile({ type: 'asset', fileName: tail.fileName, source: tail.source });
    },
    transformIndexHtml: {
      // after Vite has put the main stylesheet in <head>: the theme's <link> must come after it (the themes are last
      // in the cascade, as they were at the end of css/xtm.css)
      order: 'post',
      handler(html) {
        if (!html.includes('xtmThemeCss')) return html;
        const map = Object.fromEntries(build
          ? built.map((t) => [t.mode, `./${t.fileName}`])
          : Object.entries(THEMES).map(([mode, file]) => [mode, `/css/themes/${file}`]));
        const tailUrl = build && tail ? `./${tail.fileName}` : `/${TAIL}`;
        return [{ tag: 'script', injectTo: 'head', children: `window.XTM_THEME_CSS=${JSON.stringify(map)};window.XTM_TAIL_CSS=${JSON.stringify(tailUrl)};xtmThemeCss(xtmBootSkin(),true);` }];
      },
    },
  };
}
