/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: a member's own build (XTM#184). vite.config.ts adds it only when WBS_RECIPE names a recipe
 * (build.wbs.json, tools/member-recipe.mjs); without it the build is the whole console, as before.
 *
 * What it does, at build time only (no source file is changed on disk):
 *  - src/app.ts: the import() of each view not in the recipe becomes a rejected promise (the stage says it did not
 *    load), so its module faces and their chunks leave the bundle. A line is a view's when it names the view's stage
 *    (getElementById('…Stage'), ['…Stage', …] or a const that holds it); the Generators and the CBC set by NO_STAGE.
 *  - import.meta.glob of a dropped view's repo (WEB RTC, CODEC, the MXL VIDEO buckets) globs nothing, as a build
 *    without that clone does.
 *  - src/app/lower-unit-switcher.ts: MODES keeps only the recipe's views (its keys go from the footer, FIND and the
 *    address; the switcher's own rule for a view the build does not have). The file is read, never written.
 *  - Rosetta.WBSps.ca/web/locales.ts: LANGUAGES and CYCLE keep only the recipe's languages; dist/rosetta/<code>.json
 *    of the others go.
 *  - index.html: the buckets not chosen are off the footer and the side menus (a <style>), the looks not chosen are
 *    not in the THEME choice, and window.XTM_MEMBER_BUILD names the recipe (the BUILD panel shows it).
 *  The looks' stylesheets: vite.config.ts gives tools/theme-css-plugin.mjs the recipe's looks.
 *
 * Why: the user asked for it (XTM#184: "a member can keep their own build ... with only the modules they chose ... so
 * their page loads less"). Each rewrite is anchored on the text of today's source; a changed anchor stops the build
 * with its name, never a quiet full build.
 *
 * Reads:   the resolved recipe (tools/member-recipe.mjs resolveRecipe), src/app.ts, the switcher's STAGES
 * Writes:  the build only (and removes dist/rosetta/<code>.json of the languages not chosen, in the build's outDir)
 * Related: vite.config.ts, tools/member-recipe.mjs, tools/member-build.sh, tools/theme-css-plugin.mjs
 */
import { existsSync, lstatSync, readdirSync, rmSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { stageViews } from './member-recipe.mjs';

/** import() lines of src/app.ts that name no stage: the views their code builds (one build fills three TONES tabs). */
const NO_STAGE = { '../Generators.WBSps.ca/web': ['generators', 'reftones', 'arpeggio'], './tap/cbc-bucket': ['cbc'] };
/** import.meta.glob patterns of a view's repo: the view that needs it. */
const GLOBS = [['/WebRTC.WBSps.ca/web/', 'webrtc'], ['/Codec-Link.WBSps.ca/web/', 'codec']];
/** The MXL VIDEO buckets' folders by view (src/app/video-buckets.ts). */
const VIDEO_FOLDER = {
  vbptz: 'PTZ', vbccu: 'CCU', vbvmix: 'VISION-MIXER', vbvrouter: 'VIDEO-ROUTER', vbmv: 'MULTIVIEWER', vbreplay: 'REPLAY',
  vbconditioning: 'CONDITIONING', vbgateways: 'GATEWAYS', vbtsig: 'TEST-SIGNALS', vbgfx: 'GRAPHICS', vbtally: 'TALLY',
  vbencode: 'ENCODE', vbvmeasure: 'VIDEO-MEASURE', vblighting: 'LIGHTING',
};
const MODES_ANCHOR = 'const MODES = (Object.keys(STAGES) as LowerUnitMode[]).filter(';
const LANG_ANCHOR = 'export const LANGUAGES: Language[] = [';
const CYCLE_ANCHOR = "export const CYCLE = ['en', 'fr', 'de', 'nl', 'uk']";

/** The index of the `]` that closes the `[` at `open`, strings and comments skipped. */
function closeOf(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === "'" || c === '"' || c === '`') { for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++; continue; }
    if (c === '[') depth++;
    else if (c === ']' && --depth === 0) return i;
  }
  return -1;
}

/** src/app.ts with the import() of each dropped view rejected. Gives the code and the specifiers dropped. */
export function dropViewImports(src, dropped, stageToView) {
  const vars = new Map([...src.matchAll(/const (\w+) = document\.getElementById\('(\w+)'\)/g)].map((m) => [m[1], m[2]]));
  const gone = [];
  const out = src.split('\n').map((line) => {
    if (!line.includes('import(')) return line;
    let views = null;
    const stage = /getElementById\('(\w+)'\)/.exec(line)?.[1] ?? /\['(\w+Stage)'/.exec(line)?.[1]
      ?? [...line.matchAll(/\b(\w+)\b/g)].map((m) => vars.get(m[1])).find(Boolean);
    if (stage && stageToView.has(stage)) views = [stageToView.get(stage)];
    else for (const [spec, vs] of Object.entries(NO_STAGE)) if (line.includes(`import('${spec}')`)) views = vs;
    if (!views || !views.every((v) => dropped.has(v))) return line;
    return line.replace(/import\('([^']+)'\)/g, (_, spec) => {
      gone.push(spec);
      return `Promise.reject(new Error(${JSON.stringify(`${spec}: not in this member build (WBS_RECIPE)`)}))`;
    });
  });
  return { code: out.join('\n'), gone };
}

/** The import.meta.glob patterns of dropped repos changed to match nothing; the MXL VIDEO glob to the chosen folders. */
export function dropGlobs(src, dropped) {
  return src.replace(/(import\.meta\.glob[^;]*?\(\s*)'([^']+)'/g, (all, head, pat) => {
    if (pat.includes('/MXL-Video/*/web/')) {
      const keep = Object.entries(VIDEO_FOLDER).filter(([v]) => !dropped.has(v)).map(([, f]) => f);
      const set = keep.length === 0 ? '__none__' : keep.length === 1 ? keep[0] : `{${keep.join(',')}}`;
      return `${head}'${pat.replace('/MXL-Video/*/web/', `/MXL-Video/${set}/web/`)}'`;
    }
    const hit = GLOBS.find(([dir, v]) => pat.includes(dir) && dropped.has(v));
    return hit ? `${head}'${pat.replace(hit[0], '/__not_in_this_member_build__/')}'` : all;
  });
}

/** The plugin. `r` is tools/member-recipe.mjs resolveRecipe's answer; `root` the XTM folder. */
export function memberBuild(root, r) {
  const dropped = new Set(r.droppedViews);
  const stageToView = stageViews(root);
  const norm = (id) => id.split('?')[0].split(sep).join('/');
  const is = (id, tail) => norm(id).endsWith(tail);
  let outDir = 'dist';
  return {
    name: 'wbs-member-build',
    enforce: 'pre',
    apply: 'build',
    configResolved(c) { outDir = resolve(c.root, c.build.outDir); },
    buildStart() {
      this.info?.(`member build "${r.name}": ${r.buckets.join(', ') || '(modules only)'}; ${r.views.length} views kept, ${dropped.size} dropped`);
    },
    transform(src, id) {
      if (!/\.(ts|mts|js|mjs)$/.test(norm(id)) || norm(id).includes('/node_modules/')) return null;
      let code = src;
      if (is(id, '/src/app.ts')) {
        const d = dropViewImports(code, dropped, stageToView);
        code = d.code;
        this.info?.(`member build: ${d.gone.length} view imports left out of src/app.ts`);
      }
      if (is(id, '/src/app/lower-unit-switcher.ts')) {
        if (!code.includes(MODES_ANCHOR)) this.error(`member build: "${MODES_ANCHOR}" is no longer in src/app/lower-unit-switcher.ts; tools/member-build-plugin.mjs must follow it`);
        code = code.replace(MODES_ANCHOR, `const MODES = (Object.keys(STAGES) as LowerUnitMode[]).filter((m) => ${JSON.stringify(r.views)}.includes(m)).filter(`);
      }
      if (r.languages && is(id, '/Rosetta.WBSps.ca/web/locales.ts')) {
        const at = code.indexOf(LANG_ANCHOR);
        const end = at < 0 ? -1 : closeOf(code, at + LANG_ANCHOR.length - 1);
        if (end < 0 || !code.includes(CYCLE_ANCHOR)) this.error('member build: LANGUAGES or CYCLE changed in Rosetta.WBSps.ca/web/locales.ts; tools/member-build-plugin.mjs must follow it');
        const keep = JSON.stringify(r.languages);
        code = code.slice(0, end + 1) + `.filter((l) => ${keep}.includes(l.code))` + code.slice(end + 1);
        code = code.replace(CYCLE_ANCHOR, `${CYCLE_ANCHOR}.filter((c) => ${keep}.includes(c))`);
      }
      if (code.includes('import.meta.glob')) code = dropGlobs(code, dropped);
      return code === src ? null : { code, map: null };
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('id="selectConsoleBackground"')) return html;
        if (r.looks) {
          html = html.replace(/(<select id="selectConsoleBackground"[^>]*>)([\s\S]*?)(<\/select>)/, (_, a, body, z) =>
            a + body.replace(/\s*<option value="([^"]+)">[^<]*<\/option>/g, (o, v) => (r.looks.includes(v) ? o : '')) + z);
        }
        const groups = r.hiddenBuckets.map((g) => JSON.stringify(g));
        const css = groups.length ? groups.map((g) => `#footerViewMenu .fv-group[data-group=${g}],.apk-side-group[data-group=${g}]`).join(',') + '{display:none!important}' : '';
        const info = { name: r.name, buckets: r.buckets, views: r.views, looks: r.looks, languages: r.languages };
        return { html, tags: [
          { tag: 'style', attrs: { id: 'xtm-member-build' }, children: css, injectTo: 'head' },
          { tag: 'script', children: `window.XTM_MEMBER_BUILD=${JSON.stringify(info)};`, injectTo: 'head' },
        ] };
      },
    },
    closeBundle() {
      // the words of the languages not chosen (public/rosetta, copied into the build): only real files of the
      // build's own folder, never through a link
      if (!r.languages) return;
      const dir = resolve(outDir, 'rosetta');
      if (!existsSync(dir) || lstatSync(dir).isSymbolicLink()) return;
      for (const f of readdirSync(dir)) {
        const m = /^([a-z]{2,3})\.json$/.exec(f);
        const p = resolve(dir, f);
        if (m && !r.languages.includes(m[1]) && lstatSync(p).isFile()) rmSync(p);
      }
    },
  };
}
