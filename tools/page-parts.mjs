/*!
 * Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio).
 * Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0).
 */
/**
 * page-parts — index.html is a shell (and automation.html takes one part); its long scripts and panel templates are files in html/.
 *
 * Purpose: keep one file per job (WardBeckSystems/WBSps.ca-Site-building-tools#56) with the served page unchanged.
 * Function: a line holding only `<!-- include: html/FILE -->` stands for that file, byte for byte. The Vite plugin
 *           puts the files in before Vite (and the other plugins) read the page; tools that read the source page use
 *           readPage(). A part has no header of its own: every line of it is served.
 * Usage: plugins: [pageParts(__dirname), …]   |   readPage(root)   |   partFiles(root)
 * Related: index.html, html/, vite.config.ts
 */
import { readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

const INCLUDE = /^[ \t]*<!-- include: (html\/[\w./-]+) -->\n/gm;

/** `html` with every include line replaced by its file. Why: the served page is the whole page. */
export const assemblePage = (html, root) => html.replace(INCLUDE, (line, file) => readFileSync(join(root, file), 'utf8'));

/** index.html of `root` as it is served (before the build's own changes). Why: tools read markup that is in the parts. */
export const readPage = (root) => assemblePage(readFileSync(join(root, 'index.html'), 'utf8'), root);

/** The files index.html includes, from `root`. Why: a proof of the page depends on them too. */
export const partFiles = (root) => [...readFileSync(join(root, 'index.html'), 'utf8').matchAll(INCLUDE)].map((found) => found[1]);

/** The pages whose include lines the Vite plugin replaces. */
const SHELLS = ['index.html', 'automation.html'];

/** The Vite plugin: the parts go into the pages of SHELLS; in the development server a changed part reloads the page. */
export function pageParts(root) {
  const shells = SHELLS.map((name) => resolve(root, name));
  const folder = resolve(root, 'html') + sep;
  return {
    name: 'xtm-page-parts',
    transformIndexHtml: { order: 'pre', handler: (html, context) => (shells.includes(resolve(context.filename)) ? assemblePage(html, root) : html) },
    handleHotUpdate({ file, server }) {
      if (resolve(file).startsWith(folder)) server.ws.send({ type: 'full-reload' });
    },
  };
}
