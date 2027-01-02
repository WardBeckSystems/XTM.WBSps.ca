/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The single-file build of the Tap page: tap.html and everything it loads in one file, dist-tap/tap.html.
 *
 * Why: Ward-Beck-Audio-Tap docs/INSTALL-PROFILES.md § 3 (XTM.WBSps.ca#48). The Tap embeds this one file
 * ($WBS_TAP_PAGE, host/build.rs), so the plain install shows the rack offline, with no site folder and no request to
 * another origin. Run: `npm run build:tap`.
 * - Fonts and pictures are inlined as data URLs (assetsInlineLimit), the CSS (Cascading Style Sheets) is one file, the JS one chunk.
 * - The plugin inlineTapPage puts the JS and the CSS into tap.html and drops their files (no new dependency).
 */
import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
// The placement list (virtual:placement-listing): the Tap page imports the venue pick-list too (Tap release 26.12.18 failed
// without it).
import { placementListing } from './tools/placement-listing-plugin.mjs';
import { menuCard } from './tools/menu-card-plugin.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const packageJson = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));
const APP_VERSION = packageJson.version || '1.0.0';
const BANNER = '/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */';

/** Escapes a script for an inline <script>: a "</script" in a string would end the element early. */
const inlineSafe = (code: string): string => code.replace(/<\/(script)/gi, '<\\/$1');

/**
 * Puts each JS chunk and CSS file that tap.html links into the HTML (HyperText Markup Language), and removes those files from the bundle.
 *
 * Why: the Tap serves one file at /tap; a link to assets/… would need more routes in the Tap.
 */
const inlineTapPage = (): Plugin => ({
  name: 'wbs-inline-tap-page',
  enforce: 'post',
  generateBundle(_outputOptions, bundle) {
    const page = bundle['tap.html'];
    if (!page || page.type !== 'asset') return;
    let html = String(page.source);
    for (const [name, item] of Object.entries(bundle)) {
      const scriptPattern = new RegExp(`<script[^>]*src="[^"]*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*></script>`);
      const stylesheetPattern = new RegExp(`<link[^>]*href="[^"]*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`);
      if (item.type === 'chunk' && scriptPattern.test(html)) {
        html = html.replace(scriptPattern, () => `<script type="module">${inlineSafe(item.code)}</script>`);
        delete bundle[name];
      } else if (item.type === 'asset' && name.endsWith('.css') && stylesheetPattern.test(html)) {
        html = html.replace(stylesheetPattern, () => `<style>${String(item.source).replace(/<\/(style)/gi, '<\\/$1')}</style>`);
        delete bundle[name];
      }
    }
    // A modulepreload of an inlined chunk has nothing to load.
    html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, '');
    page.source = html;
  },
});

/**
 * Leaves the PERFORMERS bucket (SUB MODULE - Performers.WBSps.ca/web/index.ts) out of the Tap page.
 *
 * Why: the Tap page shows no PERFORMERS bucket, but its imports reach it: the report readers' 2 MB of WebAssembly broke
 * the size budget, and its links to other origins broke the single-file rule (tools/check-tap-page.mjs).
 */
const noPerformers = (): Plugin => ({
  name: 'wbs-no-performers',
  enforce: 'pre',
  load(id) {
    return /[\\/]SUB MODULE - Performers\.WBSps\.ca[\\/]web[\\/]index\.ts$/.test(id) ? ['mountImport', 'mountEditor', 'mountAirSpace', 'mountGroup'].map((name) => `export function ${name}() {}`).join('\n') : null;
  },
});

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __BUILD_STAMP__: JSON.stringify(APP_VERSION),
  },
  // public/ holds the full XTM's (Ward-Beck XTM console) files (the service worker, the pictures): none belongs in the Tap page.
  publicDir: false,
  plugins: [noPerformers(), inlineTapPage(), placementListing(__dirname), menuCard()],
  build: {
    outDir: 'dist-tap',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      input: { tap: resolve(__dirname, 'tap.html') },
      // A face that reaches src/audio/engine/inserts.ts (as the RX-8's picker did, through WebRouter receiver.ts →
      // ams81.ts → src/modules/insert-rack.ts) would load the module DSP (Digital Signal Processing, wbs-web-dsp.wasm) when it is imported. The
      // Tap page plays no audio, so the audio engine counts as free of side effects here and drops out when unused.
      treeshake: { moduleSideEffects: (id: string) => !/[\\/]src[\\/]audio[\\/]/.test(id) },
      output: { codeSplitting: false, postBanner: BANNER },
    },
  },
});
