/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: a view's CSS loads with the view's code, not in the first stylesheet (#45).
 *
 * Why: css/xtm.css imported every module repo's web/*.css, so the first paint waited for the CSS of some 40 views that
 * nobody had opened. Since #100 a view's code loads with import() on its first show. Its CSS can come with it.
 *
 * What it does:
 *  - Build and dev: puts `import "<the repo's css>";` at the top of each file in the repo's web/ folder (VIEW_CSS).
 *    Vite then puts the CSS into the same chunk as the code that makes those elements, and loads it (a <link>) before
 *    the chunk's code runs: the view never shows without its CSS. A chunk that two views share brings it for both.
 *    The module repos are not changed (no imports between repos: the XTM's build decides this).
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
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

/**
 * Each view CSS: the file, and the folder whose code makes its elements. skip: files of that folder that load at
 * launch and make none of them (the state of the console, a report): the CSS is not put on them.
 * Why only these: their code is in no launch chunk (#100), and no other folder's code makes elements that only their
 * rules style. The other module CSS stays in css/xtm.css: some of the code of Generators, WebRouter, Loudness, Phase,
 * Monitor, LTC, the venue, Channels, Computer, Echo and Visualizers runs at launch; and the FADERS' classes (mf-…) are
 * also on the A566, the STAGE, the LOUDSPEAKERS and the NIELSEN rack.
 * A new entry: check that no other folder makes its classes (grep them), and compare the view before and after.
 */
export const VIEW_CSS = [
  { css: 'P160.WBSps.ca/web/p160.css', dir: 'P160.WBSps.ca/web' },
  { css: 'Timer.WBSps.ca/web/timer.css', dir: 'Timer.WBSps.ca/web' },
  { css: 'Studio-Clock.WBSps.ca/web/clocks.css', dir: 'Studio-Clock.WBSps.ca/web', skip: ['clock-list.ts'] },
  { css: 'Time-Frame.WBSps.ca/web/time-frame.css', dir: 'Time-Frame.WBSps.ca/web' },
  { css: 'Paging-Router.WBSps.ca/web/paging.css', dir: 'Paging-Router.WBSps.ca/web' },
  { css: 'Signal-Presence.WBSps.ca/web/signal-presence.css', dir: 'Signal-Presence.WBSps.ca/web' },
  { css: 'Leveler.WBSps.ca/web/leveler.css', dir: 'Leveler.WBSps.ca/web' },
  { css: 'Expander.WBSps.ca/web/expander.css', dir: 'Expander.WBSps.ca/web' },
  { css: 'RMS-Limiter.WBSps.ca/web/rms-limiter.css', dir: 'RMS-Limiter.WBSps.ca/web' },
  { css: 'PreMix.WBSps.ca/web/premix.css', dir: 'PreMix.WBSps.ca/web' },
  { css: 'PL400.WBSps.ca/web/pl400.css', dir: 'PL400.WBSps.ca/web' },
  { css: 'Cart-Library.WBSps.ca/web/library.css', dir: 'Cart-Library.WBSps.ca/web' },
  { css: 'Loop-Player.WBSps.ca/web/pl800.css', dir: 'Loop-Player.WBSps.ca/web' },
  { css: 'Placements.WBSps.ca/Places/PLACE.STAGE.WBSps.ca/web/stage.css', dir: 'Placements.WBSps.ca/Places/PLACE.STAGE.WBSps.ca/web' },
  { css: 'A566.WBSps.ca/web/a566.css', dir: 'A566.WBSps.ca/web' },
  { css: 'COMS.WBSps.ca/web/coms.css', dir: 'COMS.WBSps.ca/web' },
  { css: 'Captioner.WBSps.ca/web/captioner.css', dir: 'Captioner.WBSps.ca/web' },
  { css: 'Distribution.WBSps.ca/web/distribution.css', dir: 'Distribution.WBSps.ca/web' },
  { css: 'CLD.WBSps.ca/web/cld.css', dir: 'CLD.WBSps.ca/web' },
  { css: 'ANC.WBSps.ca/web/anc.css', dir: 'ANC.WBSps.ca/web', skip: ['captions.ts'] },
  { css: 'NDI.WBSps.ca/web/ndi.css', dir: 'NDI.WBSps.ca/web' },
  { css: 'MXL-Explorer.WBSps.ca/web/mxl-explorer.css', dir: 'MXL-Explorer.WBSps.ca/web' },
  { css: 'NMOS-Explorer.WBSps.ca/web/nmos-explorer.css', dir: 'NMOS-Explorer.WBSps.ca/web' },
  { css: 'Browser.WBSps.ca/web/browser.css', dir: 'Browser.WBSps.ca/web' },
  { css: 'Stream-Deck.WBSps.ca/web/streamdeck.css', dir: 'Stream-Deck.WBSps.ca/web' },
  { css: 'Touch-Panel-Builder.WBSps.ca/web/touchpanel.css', dir: 'Touch-Panel-Builder.WBSps.ca/web' },
  { css: 'RPC.WBSps.ca/web/rpc.css', dir: 'RPC.WBSps.ca/web' },
  { css: 'Ward-Beck-OBS-Plugin/web/obs.css', dir: 'Ward-Beck-OBS-Plugin/web' },
  { css: 'Statebase.WBSps.ca/web/statebase.css', dir: 'Statebase.WBSps.ca/web', skip: ['statebase.ts'] },
  { css: 'NMOS-IS-04.WBSps.ca/web/is04.css', dir: 'NMOS-IS-04.WBSps.ca/web' },
  { css: 'NMOS-IS-12.WBSps.ca/web/is12.css', dir: 'NMOS-IS-12.WBSps.ca/web' },
  { css: 'NMOS-BCP-008.WBSps.ca/web/bcp008.css', dir: 'NMOS-BCP-008.WBSps.ca/web', skip: ['rack-report.ts'] },
  { css: 'NMOS-IS-07.WBSps.ca/web/is07.css', dir: 'NMOS-IS-07.WBSps.ca/web' },
  { css: 'Ember-Plus.WBSps.ca/web/ember.css', dir: 'Ember-Plus.WBSps.ca/web' },
  { css: 'SNMP.WBSps.ca/web/snmp.css', dir: 'SNMP.WBSps.ca/web' },
  { css: 'MIDI.WBSps.ca/web/midi.css', dir: 'MIDI.WBSps.ca/web' },
  { css: 'OSC.WBSps.ca/web/osc.css', dir: 'OSC.WBSps.ca/web' },
  { css: 'SMPTE-ST2138.WBSps.ca/web/st2138.css', dir: 'SMPTE-ST2138.WBSps.ca/web' },
  { css: 'Reverb.WBSps.ca/web/reverb.css', dir: 'Reverb.WBSps.ca/web' },
  { css: 'Multi-Tap-Echo.WBSps.ca/web/multi-tap-echo.css', dir: 'Multi-Tap-Echo.WBSps.ca/web' },
  { css: 'Sprockets.WBSps.ca/web/sprockets.css', dir: 'Sprockets.WBSps.ca/web' },
  { css: 'Scanalyzers.WBSps.ca/web/scanalyzers.css', dir: 'Scanalyzers.WBSps.ca/web' },
  { css: 'RTA.WBSps.ca/web/rta.css', dir: 'RTA.WBSps.ca/web' },
  { css: 'Transfer-Function.WBSps.ca/web/tf.css', dir: 'Transfer-Function.WBSps.ca/web' },
];

/** The code files the CSS import is put on. Why: not the CSS itself, a worker or a ?url / ?raw import. */
const CODE = /\.(ts|tsx|js|mjs)$/;

/**
 * The plugin. Why: vite.config.ts adds it to the build of the app (and the dev server).
 * @param {string} root the XTM folder (the module repos are in it)
 * @param {{ partial?: boolean }} [opts] partial: a member build (XTM#184) that leaves views out, so a view CSS imported by
 *   no code is no error
 */
export function viewCss(root, { partial = false } = {}) {
  const views = VIEW_CSS.map((v) => ({
    css: resolve(root, v.css),
    dir: resolve(root, v.dir) + sep,
    skip: new Set((v.skip ?? []).map((f) => resolve(root, v.dir, f))),
  }));
  let build = false;
  return {
    name: 'wbs-view-css',
    enforce: 'pre',
    configResolved(c) { build = c.command === 'build'; },
    buildStart() {
      if (!build) return;
      // Why: a CSS in both places would load at launch and again with its view (two copies in the cascade)
      for (const sheet of ['css/xtm.css', 'css/xtm-tail.css']) {
        const src = readFileSync(resolve(root, sheet), 'utf8');
        for (const v of VIEW_CSS) {
          const name = v.css.split('/').pop();
          if (src.includes(`/${v.css}"`) || new RegExp(`@import[^;]*/${name.replace('.', '\\.')}["']`).test(src)) this.error(`${sheet} imports ${v.css}, which loads with its view (tools/view-css-plugin.mjs VIEW_CSS, #45)`);
        }
      }
    },
    transform(code, id) {
      if (id.includes('?') || !CODE.test(id)) return null;
      const v = views.find((x) => id.startsWith(x.dir));
      if (!v || v.skip.has(id)) return null;
      return { code: `import ${JSON.stringify(v.css)};\n${code}`, map: null };
    },
    generateBundle(_, bundle) {
      if (!build) return;
      // the launch chunks: each entry and the chunks it imports statically (Vite links their CSS in <head> at launch)
      const launch = new Set();
      const add = (f) => {
        const c = bundle[f];
        if (!c || c.type !== 'chunk' || launch.has(f)) return;
        launch.add(f);
        c.imports.forEach(add);
      };
      for (const c of Object.values(bundle)) if (c.type === 'chunk' && c.isEntry) add(c.fileName);
      const seen = new Set();
      for (const c of Object.values(bundle)) {
        if (c.type !== 'chunk') continue;
        for (const m of Object.keys(c.modules)) {
          const v = views.find((x) => x.css === m);
          if (!v) continue;
          seen.add(m);
          if (launch.has(c.fileName)) this.error(`${m} is in ${c.fileName}, which loads at launch: a file of its folder loads at launch (keep the CSS in css/xtm.css, or add that file to skip if it makes none of its elements; tools/view-css-plugin.mjs, #45)`);
        }
      }
      // a member build (XTM#184, partial) leaves views out: their CSS is then rightly imported by nothing
      if (!partial) for (const v of views) if (!seen.has(v.css)) this.error(`${v.css}: no built code imports it (tools/view-css-plugin.mjs VIEW_CSS, #45)`);
    },
  };
}
