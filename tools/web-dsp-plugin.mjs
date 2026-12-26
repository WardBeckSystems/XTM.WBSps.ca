/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Gives the module DSP (Digital Signal Processing) WebAssembly (public/wbs-web-dsp.wasm) a name with the digest of
 * its bytes in the build, and says the name in index.html (<meta name="wbs-web-dsp">).
 *
 * Why (XTM (Ward-Beck XTM console) #309): under one name for all builds a cache can keep an old copy. The page's loaders
 * (src/audio/engine/inserts.ts, LTC.WBSps.ca web/NRC.ts) read the meta, and the service worker fetches what index.html
 * names under ./assets/. The plain name stays in the build for the pages that have no meta: the Tap's one-file page and
 * pages opened before this build.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function webDspName(root) {
  const named = () => {
    const bytes = readFileSync(resolve(root, 'public/wbs-web-dsp.wasm'));
    return { bytes, fileName: `assets/wbs-web-dsp-${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.wasm` };
  };
  return {
    name: 'wbs-web-dsp-name',
    apply: 'build',
    generateBundle() {
      const { bytes, fileName } = named();
      this.emitFile({ type: 'asset', fileName, source: bytes });
    },
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'wbs-web-dsp', content: `./${named().fileName}` }, injectTo: 'head' }],
  };
}
