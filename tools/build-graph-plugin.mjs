/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: writes <outDir>.graph.json beside a build (never inside it): for each file of the build, the source files
 * it was made from. tools/proofs.mjs turns the files that a test page loaded into the sources that the test depends on.
 *
 * The sources of a chunk are its own modules and everything they import statically (a constant inlined from another file
 * must still count). Cascading Style Sheets imports and URL (Uniform Resource Locator) references are followed by proofs.mjs.
 *
 * Writes:  <outDir>.graph.json
 * Related: tools/proofs.mjs, vite.config.ts
 */
import { writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';

export function buildGraph(root) {
  const files = {};
  let outputDirectory = resolve(root, 'dist');
  const collect = (context, bundle) => {
    for (const [fileName, output] of Object.entries(bundle)) {
      if (output.type !== 'chunk') continue;
      const seen = new Set();
      const queue = [...Object.keys(output.modules ?? {}), ...(output.facadeModuleId ? [output.facadeModuleId] : [])];
      while (queue.length) {
        const identifier = queue.pop();
        if (seen.has(identifier)) continue;
        seen.add(identifier);
        queue.push(...(context.getModuleInfo(identifier)?.importedIds ?? []));
      }
      const sources = [...seen].map((identifier) => {
        // the three fields of a module.json that menu-card-plugin.mjs gives: the file is still a source of the chunk
        const card = identifier.startsWith('\0menu-card:') ? identifier.slice('\0menu-card:'.length, -'.js'.length) : '';
        if (identifier.startsWith('\0') && !card) return identifier.replace('\0', 'virtual:');
        const path = card || identifier.split('?')[0];
        return relative(root, path).split(sep).join('/');
      });
      for (const name of [fileName, ...(output.viteMetadata?.importedCss ?? []), ...(output.viteMetadata?.importedAssets ?? [])]) {
        files[name] = [...new Set([...(files[name] ?? []), ...sources])].sort();
      }
    }
  };
  return {
    main: {
      name: 'wbs-build-graph',
      enforce: 'post',
      configResolved(configuration) { outputDirectory = resolve(configuration.root, configuration.build.outDir); },
      generateBundle(_outputOptions, bundle) { collect(this, bundle); },
      closeBundle() { writeFileSync(`${outputDirectory}.graph.json`, JSON.stringify({ format: 1, files })); },
    },
    // workers are builds of their own: their files join the same graph
    worker: () => [{ name: 'wbs-build-graph-worker', generateBundle(_outputOptions, bundle) { collect(this, bundle); } }],
  };
}
