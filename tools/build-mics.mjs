/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * build-mics.mjs — the M470R's microphone catalogue (SUB MODULE - Faders.WBSps.ca/web/mic-panel.ts) from the microphones/ folder: every microphone's maker, model, transducer type, tube, its body drawing and its polar patterns
 * (microphones/drawings.json through microphones/render.ts), packed small.
 *
 * Reads:  ../PRIVATE - SITE BUILDING TOOLS/microphones/microphones.json (the private tools repository), microphones/drawings.json
 * Writes: public/microphones.json
 * Rerun:  after the catalogue or the rules change:  node tools/build-mics.mjs  (Node 24: it runs render.ts directly)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bodyOf, patternsOf } from '../microphones/render.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databaseFolder = resolve(root, 'microphones');
const catalogueFile = resolve(root, '../PRIVATE - SITE BUILDING TOOLS/microphones/microphones.json'); // private: not in this public repository
const records = JSON.parse(readFileSync(catalogueFile, 'utf8'));
const map = JSON.parse(readFileSync(resolve(databaseFolder, 'drawings.json'), 'utf8'));

const rows = records
  .filter((record) => record.classification?.product_type !== 'rf-component' && record.identity?.manufacturer && record.identity?.model)
  .map((record) => ({ maker: record.identity.manufacturer.trim(), model: record.identity.model.trim(), type: record.classification.transducer_type ?? '',
    tube: record.classification.is_tube ? 1 : 0, body: bodyOf(record, map), patterns: patternsOf(record, map) }))
  .sort((first, second) => first.maker.localeCompare(second.maker) || first.model.localeCompare(second.model, undefined, { numeric: true }));
const makers = [...new Set(rows.map((row) => row.maker))];
const out = { source: 'recordinghacks.com',
  makers, mics: rows.map((row) => [makers.indexOf(row.maker), row.model, row.type, row.tube, row.body, row.patterns]) };
writeFileSync(resolve(root, 'public/microphones.json'), JSON.stringify(out));
console.log(`${rows.length} microphones, ${makers.length} makers → public/microphones.json`);
