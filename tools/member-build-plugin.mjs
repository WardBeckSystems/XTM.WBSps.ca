/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: a member's own build (XTM (Ward-Beck XTM console) #184). vite.config.ts adds it only when WBS_RECIPE names a recipe
 * (build.wbs.json, tools/member-recipe.mjs); without it the build is the whole console, as before.
 *
 * What it does, at build time only (no source file is changed on disk):
 *  - src/app.ts: the import() of each view not in the recipe becomes a rejected promise (the stage says it did not
 *    load), so its module faces and their chunks leave the bundle. A line is a view's when it names the view's stage
 *    (getElementById('…Stage'), ['…Stage', …] or a constant that holds it); the Generators and the CBC (Canadian Broadcasting Corporation) set by NO_STAGE.
 *  - import.meta.glob of a dropped view's repository (`WEB RTC`, `CODEC`, the MXL (Media eXchange Layer) VIDEO buckets) globs nothing, as a build
 *    without that clone does.
 *  - SUB MODULE - Rosetta.WBSps.ca/web/locales.ts: LANGUAGES and CYCLE keep only the recipe's languages; dist/rosetta/<code>.json
 *    of the others go.
 *  - src/app/bridge/bridge-parts.ts: the import() of each part of the meter bridge that the recipe does not name
 *    becomes a rejected promise (its cell says NOT IN THIS BUILD), so its code and its module's chunks leave the
 *    bundle (XTM #454). A recipe from before the bridge has no `bridge` field and keeps every part.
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
const NO_STAGE = { '../SUB MODULE - Generators.WBSps.ca/web': ['generators', 'reftones', 'arpeggio'], './tap/cbc-bucket': ['cbc'] };
/** import.meta.glob patterns of a view's repository: the view that needs it. */
const GLOBS = [['/SUB MODULE - WebRTC.WBSps.ca/web/', 'webrtc'], ['/SUB MODULE - Codec-Link.WBSps.ca/web/', 'codec']];
/** The MXL VIDEO buckets' folders by view (src/app/video-buckets.ts). */
const VIDEO_FOLDER = {
  vbptz: 'PTZ', vbccu: 'CCU', vbvmix: 'VISION-MIXER', vbvrouter: 'VIDEO-ROUTER', vbmv: 'MULTIVIEWER', vbreplay: 'REPLAY',
  vbconditioning: 'CONDITIONING', vbgateways: 'GATEWAYS', vbtsig: 'TEST-SIGNALS', vbgfx: 'GRAPHICS', vbtally: 'TALLY',
  vbencode: 'ENCODE', vbvmeasure: 'VIDEO-MEASURE', vblighting: 'LIGHTING', vblightplace: 'LIGHTING-PLACEMENT', vbvlc: 'VLC-REMOTE', vbcompanions: 'COMPANIONS',
  vbavplayer: 'AV-PLAYER',
};
const LANG_ANCHOR = 'export const LANGUAGES: Language[] = [';
const CYCLE_ANCHOR = "export const CYCLE = ['en', 'fr', 'de', 'nl', 'uk']";

/** The index of the `]` that closes the `[` at `open`, strings and comments skipped. */
function closeOf(source, open) {
  let depth = 0;
  for (let position = open; position < source.length; position++) {
    const character = source[position];
    if (character === '/' && source[position + 1] === '/') { position = source.indexOf('\n', position); if (position < 0) break; continue; }
    if (character === "'" || character === '"' || character === '`') { for (position++; position < source.length && source[position] !== character; position++) if (source[position] === '\\') position++; continue; }
    if (character === '[') depth++;
    else if (character === ']' && --depth === 0) return position;
  }
  return -1;
}

/** src/app.ts with the import() of each dropped view rejected. Gives the code and the specifiers dropped. */
export function dropViewImports(source, dropped, stageToView) {
  const stageVariables = new Map([...source.matchAll(/const (\w+) = document\.getElementById\('(\w+)'\)/g)].map((match) => [match[1], match[2]]));
  const gone = [];
  const out = source.split('\n').map((line) => {
    if (!line.includes('import(')) return line;
    let views = null;
    const stage = /getElementById\('(\w+)'\)/.exec(line)?.[1] ?? /\['(\w+Stage)'/.exec(line)?.[1]
      ?? [...line.matchAll(/\b(\w+)\b/g)].map((match) => stageVariables.get(match[1])).find(Boolean);
    if (stage && stageToView.has(stage)) views = [stageToView.get(stage)];
    else for (const [specifier, stageViews] of Object.entries(NO_STAGE)) if (line.includes(`import('${specifier}')`)) views = stageViews;
    if (!views || !views.every((view) => dropped.has(view))) return line;
    return line.replace(/import\('([^']+)'\)/g, (_, specifier) => {
      gone.push(specifier);
      return `Promise.reject(new Error(${JSON.stringify(`${specifier}: not in this member build (WBS_RECIPE)`)}))`;
    });
  });
  return { code: out.join('\n'), gone };
}

/**
 * src/app/bridge/bridge-parts.ts with the import() of each dropped part rejected. Gives the code and the parts dropped.
 * Throws when a dropped part or its import() is not found: a changed catalogue must never give a quiet full build.
 */
export function dropBridgeParts(source, droppedParts) {
  let code = source;
  const gone = [];
  for (const part of droppedParts) {
    const at = code.indexOf(`identifier: '${part}',`);
    const next = at < 0 ? -1 : code.indexOf("identifier: '", at + 1);
    const load = at < 0 ? null : /load: \(\) => import\('([^']+)'\)\.then\(\(code\) => code\.\w+\)/.exec(code.slice(at, next < 0 ? undefined : next));
    if (!load) throw new Error(`member build: the bridge part ${part} or its import() changed in src/app/bridge/bridge-parts.ts; tools/member-build-plugin.mjs must follow it`);
    const start = at + load.index;
    code = code.slice(0, start) + `load: () => Promise.reject(new Error(${JSON.stringify(`${part}: not in this member build (WBS_RECIPE)`)}))` + code.slice(start + load[0].length);
    gone.push(part);
  }
  return { code, gone };
}

/** The import.meta.glob patterns of dropped repositories changed to match nothing; the MXL VIDEO glob to the chosen folders. */
export function dropGlobs(source, dropped) {
  return source.replace(/(import\.meta\.glob[^;]*?\(\s*)'([^']+)'/g, (all, head, pat) => {
    if (pat.includes('/SUB MODULE - MXL-Video.WBSps.ca/*/web/')) {
      const keep = Object.entries(VIDEO_FOLDER).filter(([view]) => !dropped.has(view)).map(([, folder]) => folder);
      const set = keep.length === 0 ? '__none__' : keep.length === 1 ? keep[0] : `{${keep.join(',')}}`;
      return `${head}'${pat.replace('/SUB MODULE - MXL-Video.WBSps.ca/*/web/', `/SUB MODULE - MXL-Video.WBSps.ca/${set}/web/`)}'`;
    }
    const hit = GLOBS.find(([folder, view]) => pat.includes(folder) && dropped.has(view));
    return hit ? `${head}'${pat.replace(hit[0], '/__not_in_this_member_build__/')}'` : all;
  });
}

/** The plugin. `recipe` is tools/member-recipe.mjs resolveRecipe's answer; `root` the XTM folder. */
export function memberBuild(root, recipe) {
  const dropped = new Set(recipe.droppedViews);
  const stageToView = stageViews(root);
  const normalise = (id) => id.split('?')[0].split(sep).join('/');
  const is = (id, tail) => normalise(id).endsWith(tail);
  let outputDirectory = 'dist';
  return {
    name: 'wbs-member-build',
    enforce: 'pre',
    apply: 'build',
    configResolved(configuration) { outputDirectory = resolve(configuration.root, configuration.build.outDir); },
    buildStart() {
      this.info?.(`member build "${recipe.name}": ${recipe.buckets.join(', ') || '(modules only)'}; ${recipe.views.length} views kept, ${dropped.size} dropped`);
    },
    transform(source, id) {
      if (!/\.(ts|mts|js|mjs)$/.test(normalise(id)) || normalise(id).includes('/node_modules/')) return null;
      let code = source;
      if (is(id, '/src/app.ts')) {
        const withoutViews = dropViewImports(code, dropped, stageToView);
        code = withoutViews.code;
        this.info?.(`member build: ${withoutViews.gone.length} view imports left out of src/app.ts`);
      }
      if (recipe.droppedBridgeParts?.length && is(id, '/src/app/bridge/bridge-parts.ts')) {
        const withoutParts = dropBridgeParts(code, recipe.droppedBridgeParts);
        code = withoutParts.code;
        this.info?.(`member build: ${withoutParts.gone.length} parts of the meter bridge left out`);
      }
      if (recipe.languages && is(id, '/SUB MODULE - Rosetta.WBSps.ca/web/locales.ts')) {
        const at = code.indexOf(LANG_ANCHOR);
        const end = at < 0 ? -1 : closeOf(code, at + LANG_ANCHOR.length - 1);
        if (end < 0 || !code.includes(CYCLE_ANCHOR)) this.error('member build: LANGUAGES or CYCLE changed in SUB MODULE - Rosetta.WBSps.ca/web/locales.ts; tools/member-build-plugin.mjs must follow it');
        const keep = JSON.stringify(recipe.languages);
        code = code.slice(0, end + 1) + `.filter((l) => ${keep}.includes(l.code))` + code.slice(end + 1);
        code = code.replace(CYCLE_ANCHOR, `${CYCLE_ANCHOR}.filter((c) => ${keep}.includes(c))`);
      }
      if (code.includes('import.meta.glob')) code = dropGlobs(code, dropped);
      return code === source ? null : { code, map: null };
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('id="selectConsoleBackground"')) return html;
        if (recipe.looks) {
          html = html.replace(/(<select id="selectConsoleBackground"[^>]*>)([\s\S]*?)(<\/select>)/, (_, opening, body, closing) =>
            opening + body.replace(/\s*<option value="([^"]+)">[^<]*<\/option>/g, (option, value) => (recipe.looks.includes(value) ? option : '')) + closing);
        }
        const groups = recipe.hiddenBuckets.map((group) => JSON.stringify(group));
        const css = groups.length ? groups.map((group) => `#footerViewMenu .fv-group[data-group=${group}],.apk-side-group[data-group=${group}]`).join(',') + '{display:none!important}' : '';
        const information = { name: recipe.name, buckets: recipe.buckets, views: recipe.views, looks: recipe.looks, languages: recipe.languages, bridge: recipe.bridgeParts };
        return { html, tags: [
          { tag: 'style', attrs: { id: 'xtm-member-build' }, children: css, injectTo: 'head' },
          { tag: 'script', children: `window.XTM_MEMBER_BUILD=${JSON.stringify(information)};`, injectTo: 'head' },
        ] };
      },
    },
    closeBundle() {
      // the words of the languages not chosen (public/rosetta, copied into the build): only real files of the
      // build's own folder, never through a link
      if (!recipe.languages) return;
      const rosettaDirectory = resolve(outputDirectory, 'rosetta');
      if (!existsSync(rosettaDirectory) || lstatSync(rosettaDirectory).isSymbolicLink()) return;
      for (const fileName of readdirSync(rosettaDirectory)) {
        const match = /^([a-z]{2,3})\.json$/.exec(fileName);
        const filePath = resolve(rosettaDirectory, fileName);
        if (match && !recipe.languages.includes(match[1]) && lstatSync(filePath).isFile()) rmSync(filePath);
      }
    },
  };
}
