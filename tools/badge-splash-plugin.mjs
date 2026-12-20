/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: the two cast badges written into index.html, so the opening screen shows its badge on the first paint.
 *
 * Why: the opening screen (user, 2026-12-20: "this should be the loading screen above the opening do you want to allow
 * for audio", "and the message first thing") is the badge of the look, large and centred, before anything else of the
 * page. A badge fetched as a picture, or drawn by the app's code, comes after the first paint; written into the page it
 * is there with the first paint and adds nothing to the launch JavaScript (the performance gate, tools/perf-launch.mjs mainJsKB).
 * The badges stay one file each in public/ (mccurdy-badge.svg, wbs-ca-badge.svg); this copies them in at build time.
 *
 * What it does:
 *  - Replaces the marker `<!-- xtm-splash-badges -->` in index.html with two `<template>`s, #xtmBadgeMcCurdy and
 *    #xtmBadgeWardBeck, each holding its badge's SVG (Scalable Vector Graphics) without its comments.
 *    The script after the marker clones the one of the look into the opening screen (#xtmSplash).
 *  - Runs for the development server too, so `npm run dev` shows the same first screen.
 *
 * Reads:   public/mccurdy-badge.svg, public/wbs-ca-badge.svg
 * Writes:  nothing (the badges are in the built index.html)
 * Related: index.html (#xtmSplash, its style and script), src/app/audio-notice.ts (the question under the badge),
 *          src/views/xtm/lib/brand-badges.ts (the badges' files by look)
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const MARKER = '<!-- xtm-splash-badges -->';

/** The SVG of one badge file, without its XML (Extensible Markup Language) comments and blank lines. */
const badgeMarkup = (file) => readFileSync(file, 'utf8')
  .replace(/<!--[\s\S]*?-->/g, '')
  .split('\n').map((line) => line.trimEnd()).filter((line) => line.trim()).join('\n');

/**
 * Makes the plugin. `root` is the XTM (Ward-Beck XTM console) folder (public/ is in it).
 * Why: vite.config.ts gives its own folder, as for themeCss.
 */
export function badgeSplash(root) {
  const publicDirectory = join(root, 'public');
  return {
    name: 'wbs-badge-splash',
    transformIndexHtml(html) {
      if (!html.includes(MARKER)) return html;
      const templates = `<template id="xtmBadgeMcCurdy">${badgeMarkup(join(publicDirectory, 'mccurdy-badge.svg'))}</template>\n`
        + `<template id="xtmBadgeWardBeck">${badgeMarkup(join(publicDirectory, 'wbs-ca-badge.svg'))}</template>`;
      return html.replace(MARKER, templates);
    },
  };
}
