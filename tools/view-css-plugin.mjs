/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: a view's CSS (Cascading Style Sheets) loads with the view's code, not in the first stylesheet (#45).
 *
 * Why: css/xtm.css imported every module repository's web/*.css, so the first paint waited for the CSS of some 40 views that
 * nobody had opened. Since #100 a view's code loads with import() on its first show. Its CSS can come with it.
 *
 * What it does:
 *  - Build and development server: puts `import "<the repository's css>";` at the top of each file in the repository's web/ folder (VIEW_CSS).
 *    Vite then puts the CSS into the same chunk as the code that makes those elements, and loads it (a <link>) before
 *    the chunk's code runs: the view never shows without its CSS. A chunk that two views share brings it for both.
 *    A file that a worker of the folder loads gets none in the development server: a worker has no document, so the
 *    import stops it (the build makes the workers without this plugin).
 *    The module repositories are not changed (no imports between repositories: the XTM (Ward-Beck XTM console) build decides this).
 *  - Build: fails when a VIEW_CSS file is in a chunk that loads at launch (an entry or a chunk it imports statically:
 *    a file of its folder loads at launch; keep that CSS in css/xtm.css or add the file to `skip`), when no file
 *    imported it, or when css/xtm.css still imports it.
 *
 * The cascade: these <link>s are put before css/xtm-tail.css and the theme (index.html xtmCssBeforeTail). In
 * css/xtm.css they were after every other part but the tail and the themes, and they stay there.
 *
 * Reads:   VIEW_CSS (below), css/xtm.css, css/xtm-tail.css
 * Writes:  nothing; it changes the code Vite builds
 * Related: index.html (xtmCssBeforeTail), tools/theme-css-plugin.mjs (the tail, the themes), tools/check-themes.mjs,
 *          docs/PERFORMANCE.md
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

/**
 * Each view CSS: the file, and the folder whose code makes its elements. skip: files of that folder that load at
 * launch and make none of them (the state of the console, a report): the CSS is not put on them.
 * Why only these: their code is in no launch chunk (#100), and no other folder's code makes elements that only their
 * rules style. The other module CSS stays in css/xtm.css: some of the code of Generators, WebRouter, Loudness, Phase,
 * Monitor, LTC (Linear Timecode), the venue, Channels, Computer, Echo and Visualizers runs at launch; and the FADERS' classes (mf-…) are
 * also on the A566, the STAGE, the LOUDSPEAKERS and the NIELSEN rack.
 * A new entry: check that no other folder makes its classes (grep them), and compare the view before and after.
 */
export const VIEW_CSS = [
  { css: 'SUB MODULE - P160.WBSps.ca/web/p160.css', directory: 'SUB MODULE - P160.WBSps.ca/web' },
  { css: 'SUB MODULE - Timer.WBSps.ca/web/timer.css', directory: 'SUB MODULE - Timer.WBSps.ca/web' },
  { css: 'SUB MODULE - Studio-Clock.WBSps.ca/web/clocks.css', directory: 'SUB MODULE - Studio-Clock.WBSps.ca/web', skip: ['clock-list.ts'] },
  { css: 'SUB MODULE - Time-Frame.WBSps.ca/web/time-frame.css', directory: 'SUB MODULE - Time-Frame.WBSps.ca/web' },
  { css: 'SUB MODULE - Paging-Router.WBSps.ca/web/paging.css', directory: 'SUB MODULE - Paging-Router.WBSps.ca/web' },
  { css: 'SUB MODULE - Signal-Presence.WBSps.ca/web/signal-presence.css', directory: 'SUB MODULE - Signal-Presence.WBSps.ca/web' },
  { css: 'SUB MODULE - Leveler.WBSps.ca/web/leveler.css', directory: 'SUB MODULE - Leveler.WBSps.ca/web' },
  { css: 'SUB MODULE - Expander.WBSps.ca/web/expander.css', directory: 'SUB MODULE - Expander.WBSps.ca/web' },
  { css: 'SUB MODULE - RMS-Limiter.WBSps.ca/web/rms-limiter.css', directory: 'SUB MODULE - RMS-Limiter.WBSps.ca/web' },
  { css: 'SUB MODULE - PreMix.WBSps.ca/web/premix.css', directory: 'SUB MODULE - PreMix.WBSps.ca/web' },
  { css: 'SUB MODULE - PL400.WBSps.ca/web/pl400.css', directory: 'SUB MODULE - PL400.WBSps.ca/web' },
  { css: 'SUB MODULE - Cart-Library.WBSps.ca/web/library.css', directory: 'SUB MODULE - Cart-Library.WBSps.ca/web' },
  { css: 'SUB MODULE - Loop-Player.WBSps.ca/web/pl800.css', directory: 'SUB MODULE - Loop-Player.WBSps.ca/web' },
  { css: 'SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STAGE.WBSps.ca/web/stage.css', directory: 'SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STAGE.WBSps.ca/web' },
  { css: 'SUB MODULE - A566.WBSps.ca/web/a566.css', directory: 'SUB MODULE - A566.WBSps.ca/web' },
  { css: 'SUB MODULE - COMS.WBSps.ca/web/coms.css', directory: 'SUB MODULE - COMS.WBSps.ca/web' },
  { css: 'SUB MODULE - Captioner.WBSps.ca/web/captioner.css', directory: 'SUB MODULE - Captioner.WBSps.ca/web' },
  { css: 'SUB MODULE - Distribution.WBSps.ca/web/distribution.css', directory: 'SUB MODULE - Distribution.WBSps.ca/web' },
  { css: 'SUB MODULE - CLD.WBSps.ca/web/cld.css', directory: 'SUB MODULE - CLD.WBSps.ca/web' },
  { css: 'SUB MODULE - ANC.WBSps.ca/web/anc.css', directory: 'SUB MODULE - ANC.WBSps.ca/web', skip: ['captions.ts'] },
  { css: 'SUB MODULE - NDI.WBSps.ca/web/ndi.css', directory: 'SUB MODULE - NDI.WBSps.ca/web' },
  { css: 'SUB MODULE - MXL-Explorer.WBSps.ca/web/mxl-explorer.css', directory: 'SUB MODULE - MXL-Explorer.WBSps.ca/web' },
  { css: 'SUB MODULE - NMOS-Explorer.WBSps.ca/web/nmos-explorer.css', directory: 'SUB MODULE - NMOS-Explorer.WBSps.ca/web' },
  { css: 'SUB MODULE - Browser.WBSps.ca/web/browser.css', directory: 'SUB MODULE - Browser.WBSps.ca/web' },
  { css: 'SUB MODULE - Stream-Deck.WBSps.ca/web/streamdeck.css', directory: 'SUB MODULE - Stream-Deck.WBSps.ca/web' },
  { css: 'SUB MODULE - Touch-Panel-Builder.WBSps.ca/web/touchpanel.css', directory: 'SUB MODULE - Touch-Panel-Builder.WBSps.ca/web' },
  { css: 'SUB MODULE - RPC.WBSps.ca/web/rpc.css', directory: 'SUB MODULE - RPC.WBSps.ca/web' },
  { css: 'SUB MODULE - Ward-Beck-OBS-Plugin/web/obs.css', directory: 'SUB MODULE - Ward-Beck-OBS-Plugin/web' },
  { css: 'SUB MODULE - Statebase.WBSps.ca/web/statebase.css', directory: 'SUB MODULE - Statebase.WBSps.ca/web', skip: ['statebase.ts'] },
  { css: 'SUB MODULE - NMOS-IS-04.WBSps.ca/web/is04.css', directory: 'SUB MODULE - NMOS-IS-04.WBSps.ca/web' },
  { css: 'SUB MODULE - NMOS-IS-12.WBSps.ca/web/is12.css', directory: 'SUB MODULE - NMOS-IS-12.WBSps.ca/web' },
  { css: 'SUB MODULE - NMOS-BCP-008.WBSps.ca/web/bcp008.css', directory: 'SUB MODULE - NMOS-BCP-008.WBSps.ca/web', skip: ['rack-report.ts'] },
  { css: 'SUB MODULE - NMOS-IS-07.WBSps.ca/web/is07.css', directory: 'SUB MODULE - NMOS-IS-07.WBSps.ca/web' },
  { css: 'SUB MODULE - Ember-Plus.WBSps.ca/web/ember.css', directory: 'SUB MODULE - Ember-Plus.WBSps.ca/web' },
  { css: 'SUB MODULE - SNMP.WBSps.ca/web/snmp.css', directory: 'SUB MODULE - SNMP.WBSps.ca/web' },
  { css: 'SUB MODULE - MIDI.WBSps.ca/web/midi.css', directory: 'SUB MODULE - MIDI.WBSps.ca/web' },
  { css: 'SUB MODULE - OSC.WBSps.ca/web/osc.css', directory: 'SUB MODULE - OSC.WBSps.ca/web' },
  { css: 'SUB MODULE - MOS.WBSps.ca/web/mos.css', directory: 'SUB MODULE - MOS.WBSps.ca/web' },
  { css: 'SUB MODULE - SMPTE-ST2138.WBSps.ca/web/st2138.css', directory: 'SUB MODULE - SMPTE-ST2138.WBSps.ca/web' },
  { css: 'SUB MODULE - Reverb.WBSps.ca/web/reverb.css', directory: 'SUB MODULE - Reverb.WBSps.ca/web' },
  { css: 'SUB MODULE - Multi-Tap-Echo.WBSps.ca/web/multi-tap-echo.css', directory: 'SUB MODULE - Multi-Tap-Echo.WBSps.ca/web' },
  { css: 'SUB MODULE - Sprockets.WBSps.ca/web/sprockets.css', directory: 'SUB MODULE - Sprockets.WBSps.ca/web' },
  { css: 'SUB MODULE - Scanalyzers.WBSps.ca/web/scanalyzers.css', directory: 'SUB MODULE - Scanalyzers.WBSps.ca/web' },
  { css: 'SUB MODULE - RTA.WBSps.ca/web/rta.css', directory: 'SUB MODULE - RTA.WBSps.ca/web' },
  { css: 'SUB MODULE - Norcy-Analyzer.WBSps.ca/web/norcy.css', directory: 'SUB MODULE - Norcy-Analyzer.WBSps.ca/web' },
  { css: 'SUB MODULE - Transfer-Function.WBSps.ca/web/tf.css', directory: 'SUB MODULE - Transfer-Function.WBSps.ca/web' },
];

/** The code files the CSS import is put on. Why: not the CSS itself, a worker or a ?url / ?raw import. */
const CODE = /\.(ts|tsx|js|mjs)$/;

/** A worker that a file starts: `new Worker(new URL('./worker.ts', import.meta.url)`. */
const WORKER_START = /new\s+(?:Shared)?Worker\(\s*new\s+URL\(\s*['"](\.[^'"]+)['"]/g;
/** A file beside it that a file loads. An `import type` loads nothing. */
const LOADED = /(?:^|[;\n])\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s*)?['"](\.[^'"]+)['"]|\bimport\(\s*['"](\.[^'"]+)['"]/g;

/**
 * Gives the files of `directory` that its workers load: each worker and what it imports, step by step. Only relative
 * imports count. Why: these run with no document. It is read once, when the server first needs it.
 */
export function workerFiles(directory) {
  const found = new Set();
  const fileOf = (from, name) => ['', '.ts', '.js', '/index.ts'].map((ending) => resolve(dirname(from), name) + ending).find((path) => CODE.test(path) && existsSync(path));
  const follow = (path) => {
    if (!path || found.has(path)) return;
    found.add(path);
    for (const [, name, lazyName] of readFileSync(path, 'utf8').matchAll(LOADED)) follow(fileOf(path, name ?? lazyName));
  };
  for (const name of readdirSync(directory, { recursive: true })) {
    if (!CODE.test(name)) continue;
    const path = join(directory, name);
    for (const [, workerName] of readFileSync(path, 'utf8').matchAll(WORKER_START)) follow(fileOf(path, workerName));
  }
  return found;
}

/**
 * The plugin. Why: vite.config.ts adds it to the build of the app (and the development server).
 * Takes `root`, the XTM folder (the module repositories are in it), and the options: `partial`, a member build (XTM#184) that leaves views out, so a view CSS imported by
 *   no code is no error
 */
export function viewCss(root, { partial = false } = {}) {
  const views = VIEW_CSS.map((view) => ({
    css: resolve(root, view.css),
    directory: resolve(root, view.directory) + sep,
    skip: new Set((view.skip ?? []).map((fileName) => resolve(root, view.directory, fileName))),
  }));
  let build = false;
  return {
    name: 'wbs-view-css',
    enforce: 'pre',
    configResolved(configuration) { build = configuration.command === 'build'; },
    buildStart() {
      if (!build) return;
      // Why: a CSS in both places would load at launch and again with its view (two copies in the cascade)
      for (const sheet of ['css/xtm.css', 'css/xtm-tail.css']) {
        const sheetSource = readFileSync(resolve(root, sheet), 'utf8');
        for (const view of VIEW_CSS) {
          const name = view.css.split('/').pop();
          if (sheetSource.includes(`/${view.css}"`) || new RegExp(`@import[^;]*/${name.replace('.', '\\.')}["']`).test(sheetSource)) this.error(`${sheet} imports ${view.css}, which loads with its view (tools/view-css-plugin.mjs VIEW_CSS, #45)`);
        }
      }
    },
    transform(code, id) {
      if (id.includes('?') || !CODE.test(id)) return null;
      const view = views.find((candidate) => id.startsWith(candidate.directory));
      if (!view || view.skip.has(id)) return null;
      if (!build && (view.workers ??= workerFiles(view.directory)).has(id)) return null;
      return { code: `import ${JSON.stringify(view.css)};\n${code}`, map: null };
    },
    generateBundle(_, bundle) {
      if (!build) return;
      // the launch chunks: each entry and the chunks it imports statically (Vite links their CSS in <head> at launch)
      const launch = new Set();
      const add = (fileName) => {
        const chunk = bundle[fileName];
        if (!chunk || chunk.type !== 'chunk' || launch.has(fileName)) return;
        launch.add(fileName);
        chunk.imports.forEach(add);
      };
      for (const chunk of Object.values(bundle)) if (chunk.type === 'chunk' && chunk.isEntry) add(chunk.fileName);
      const seen = new Set();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const moduleId of Object.keys(chunk.modules)) {
          const view = views.find((candidate) => candidate.css === moduleId);
          if (!view) continue;
          seen.add(moduleId);
          if (launch.has(chunk.fileName)) this.error(`${moduleId} is in ${chunk.fileName}, which loads at launch: a file of its folder loads at launch (keep the CSS in css/xtm.css, or add that file to skip if it makes none of its elements; tools/view-css-plugin.mjs, #45)`);
        }
      }
      // a member build (XTM#184, partial) leaves views out: their CSS is then rightly imported by nothing
      if (!partial) for (const view of views) if (!seen.has(view.css)) this.error(`${view.css}: no built code imports it (tools/view-css-plugin.mjs VIEW_CSS, #45)`);
    },
  };
}
