/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { themeCss, THEMES } from './tools/theme-css-plugin.mjs';
import { pageParts } from './tools/page-parts.mjs';
import { viewCss } from './tools/view-css-plugin.mjs';
import { placementListing } from './tools/placement-listing-plugin.mjs';
import { loadRecipe, resolveRecipe } from './tools/member-recipe.mjs';
import { memberBuild } from './tools/member-build-plugin.mjs';
import { badgeSplash } from './tools/badge-splash-plugin.mjs';
import { buildGraph } from './tools/build-graph-plugin.mjs';
import { menuCard } from './tools/menu-card-plugin.mjs';
import { moduleManuals } from './tools/module-manuals-plugin.mjs';
import { webDspName } from './tools/web-dsp-plugin.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageManifest = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));
const APP_VERSION = packageManifest.version || '1.0.0';

/**
 * A member's own build (XTM (Ward-Beck XTM console)#184): WBS_RECIPE names a recipe (build.wbs.json); the bundle then holds only its buckets'
 * module faces, its looks and its languages (tools/member-build-plugin.mjs). Not set: the whole console, as before.
 */
const RECIPE = process.env.WBS_RECIPE ? resolveRecipe(loadRecipe(resolve(process.env.WBS_RECIPE)), __dirname, { themes: THEMES }) : null;

/** Writes version.json beside the app so running copies can detect a newer deploy. */
const versionFile = (): Plugin => ({
  name: 'wbs-version-file',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({
        version: APP_VERSION,
        buildTime: new Date().toISOString()
      }, null, 2) + '\n'
    });
  },
});

// what each file of the build was made from, for the test proofs (tools/proofs.mjs)
const GRAPH = buildGraph(__dirname);

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __BUILD_STAMP__: JSON.stringify(APP_VERSION),
    // a member build: the switcher keeps only the recipe's views (their keys go from the footer, FIND and the address)
    ...(RECIPE ? { __WBS_VIEWS__: JSON.stringify(RECIPE.views) } : {})
  },
  // each theme its own stylesheet, loaded when it shows, and the tail of the app's CSS (#45: tools/theme-css-plugin.mjs)
  // a view's CSS (Cascading Style Sheets) loads with the view's code, not at launch (#45: tools/view-css-plugin.mjs)
  // the PLACEMENT drop-up's light list of the places, without their patch lists (#100: tools/placement-listing-plugin.mjs)
  // the manuals of the help, from the repository of each module (tools/module-manuals-plugin.mjs)
  // a member build (WBS_RECIPE): its looks only, and its views (tools/member-build-plugin.mjs, XTM#184)
  // the cast badges written into index.html for the opening screen's first paint (tools/badge-splash-plugin.mjs)
  plugins: [pageParts(__dirname), versionFile(), webDspName(__dirname), menuCard(), badgeSplash(__dirname), themeCss(__dirname, RECIPE?.looks ?? undefined), viewCss(__dirname, { partial: !!RECIPE }), placementListing(__dirname), moduleManuals(), ...(RECIPE ? [memberBuild(__dirname, RECIPE)] : []), GRAPH.main],
  worker: { plugins: GRAPH.worker },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    // the source maps stay on the build machine (#36: 4.3 MB shipped beside a 1.9 MB bundle); XTM_SOURCEMAP=1 makes them
    sourcemap: process.env.XTM_SOURCEMAP === '1',
    target: 'es2022',
    rollupOptions: {
      // the app, the control library shown in styleguide.html § 06 (src/styleguide/controls.ts), and the automation editor (AudioAutomation.WBSps.ca)
      input: { main: resolve(__dirname, 'index.html'), controls: resolve(__dirname, 'controls.html'), automation: resolve(__dirname, 'automation.html') },
      output: {
        postBanner: '/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */'
      }
    }
  },
  server: {
    port: 3000
  }
});
