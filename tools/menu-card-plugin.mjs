/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: `import CARD from '.../module.json?menu'` gives only the model, name and description of each module.
 *
 * Why: the switcher's protocol keys need these three fields for their tooltips and FIND. The whole cards (21 kilobytes, with
 * their guides and ports) were in the launch JavaScript (XTM (Ward-Beck XTM console) issue 292). Used by: vite.config.ts.
 */
import { readFileSync } from 'node:fs';

const QUERY = '?menu';

export function menuCard() {
  return {
    name: 'wbs-menu-card',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!source.endsWith(`module.json${QUERY}`)) return null;
      const found = await this.resolve(source.slice(0, -QUERY.length), importer, { skipSelf: true });
      // the \0 keeps the other plugins off it (the JSON (JavaScript Object Notation) reader would read it as a file)
      return found ? `\0menu-card:${found.id}.js` : null;
    },
    load(identifier) {
      if (!identifier.startsWith('\0menu-card:')) return null;
      const file = identifier.slice('\0menu-card:'.length, -'.js'.length);
      this.addWatchFile(file);
      const card = JSON.parse(readFileSync(file, 'utf8'));
      return `export default ${JSON.stringify({ modules: card.modules.map(({ model, name, does }) => ({ model, name, does })) })};`;
    },
  };
}
