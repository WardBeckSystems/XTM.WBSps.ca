/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A Vite plugin: the module `virtual:placement-listing`, the light list of the picked places for the footer's drop-up (#100).
 *
 * Why: the PLACEMENT drop-up shows at launch and needs only four values of each placement file (key, name, column,
 * title). The files are 1 MB with their patch lists and floors. A JSON (JavaScript Object Notation) import of them in the launch code puts the
 * whole files into the launch bundle, because the bundler shares each JSON module with the SPORTS and PLACES racks.
 * This module is built from the files at build time and holds only the four values.
 *
 * What it does:
 *  - Reads SUB MODULE - Placements.WBSps.ca/index.json (the columns and the order of each rack) and Places/<KEY>/<rack>.<key>.json.
 *  - Gives `export default { sports: { columns, fields }, places: { columns, fields } }`, each field
 *    `{ key, name, col, what }`, in the order of index.json.
 *  - Watches the files it read, so the development server makes the list again when a placement file changes.
 *
 * Reads:   SUB MODULE - Placements.WBSps.ca/index.json, SUB MODULE - Placements.WBSps.ca/Places/<KEY>/{sports,places}.*.json
 * Writes:  nothing (the module is in the bundle)
 * Related: src/modules/venue/pick-list.ts (the reader), src/modules/venue/pick-field.ts (the full fields, lazy),
 *          src/virtual-placement-listing.d.ts (its type)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const VIRTUAL_MODULE_ID = 'virtual:placement-listing';
const RESOLVED = '\0' + VIRTUAL_MODULE_ID;

/**
 * Makes the plugin. `root` is the XTM (Ward-Beck XTM console) folder (Placements.WBSps.ca is in it).
 * Why: vite.config.ts gives its own folder, as for themeCss.
 */
export function placementListing(root) {
  const placementsDirectory = join(root, 'SUB MODULE - Placements.WBSps.ca');
  return {
    name: 'wbs-placement-listing',
    resolveId(id) { return id === VIRTUAL_MODULE_ID ? RESOLVED : null; },
    load(id) {
      if (id !== RESOLVED) return null;
      const indexFile = join(placementsDirectory, 'index.json');
      this.addWatchFile(indexFile);
      const index = JSON.parse(readFileSync(indexFile, 'utf8'));
      const out = {};
      for (const rack of ['sports', 'places']) {
        const byKey = new Map();
        for (const name of readdirSync(join(placementsDirectory, 'Places')).filter((folder) => !folder.startsWith('PLACE.')).flatMap((folder) => readdirSync(join(placementsDirectory, 'Places', folder)))) {
          if (!name.startsWith(`${rack}.`) || !name.endsWith('.json')) continue;
          const file = join(placementsDirectory, 'Places', name.split('.')[1].toUpperCase(), name);
          this.addWatchFile(file);
          const field = JSON.parse(readFileSync(file, 'utf8'));
          if (field.rack === rack) byKey.set(field.key, { key: field.key, name: field.name, col: field.col, what: field.what });
        }
        const rackIndex = index[rack] ?? { columns: [], order: [] };
        out[rack] = { columns: rackIndex.columns, fields: rackIndex.order.map((key) => byKey.get(key)).filter(Boolean) };
      }
      return `export default ${JSON.stringify(out)};\n`;
    },
  };
}
