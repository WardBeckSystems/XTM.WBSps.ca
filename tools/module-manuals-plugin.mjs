/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: the files manuals/<folder>.json and manuals/index.json, which the help over a module reads.
 *
 * Why: the manual of a module is kept only in the repository of that module (user, 2026-12-31). So the XTM (Ward-Beck XTM console)
 * keeps no copy: the build takes the text from the manual.json of each repository, and the development server reads it at
 * each request.
 *
 * Reads:   manual.json and module.json of each folder with modules (tools/build-manuals.mjs)
 * Writes:  nothing in the repository; manuals/*.json in the build
 * Related: src/modules/module-manual.ts (the reader)
 */
import { manualFolders, helpFiles, readFolder } from './build-manuals.mjs';

/** Makes the plugin. */
export function moduleManuals() {
  const read = () => helpFiles(manualFolders().map(readFolder));
  return {
    name: 'wbs-module-manuals',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = /\/manuals\/([^/?]+\.json)(?:\?|$)/.exec(request.url ?? '')?.[1];
        const text = name && read().get(`manuals/${decodeURIComponent(name)}`);
        if (!text) { next(); return; }
        response.setHeader('Content-Type', 'application/json');
        response.end(text);
      });
    },
    generateBundle() {
      for (const [fileName, source] of read()) this.emitFile({ type: 'asset', fileName, source });
    },
  };
}
