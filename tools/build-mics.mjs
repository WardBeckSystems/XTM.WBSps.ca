/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * build-mics.mjs — the M470R's microphone catalogue (Faders.WBSps.ca/web/mic-panel.ts) from the Microphones.Like.audio
 * submodule: every microphone's maker, model, transducer type, tube, its body drawing and its polar patterns
 * (drawings/drawings.json through drawings/render.js), packed small.
 *
 * Reads:  Microphones.Like.audio/Research/microphones.json, Microphones.Like.audio/drawings/drawings.json
 * Writes: public/microphones.json
 * Rerun:  after the submodule moves:  node tools/build-mics.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bodyOf, patternsOf } from '../Microphones.Like.audio/drawings/render.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const db = resolve(root, 'Microphones.Like.audio');
const recs = JSON.parse(readFileSync(resolve(db, 'Research/microphones.json'), 'utf8'));
const map = JSON.parse(readFileSync(resolve(db, 'drawings/drawings.json'), 'utf8'));

const rows = recs
  .filter((r) => r.classification?.product_type !== 'rf-component' && r.identity?.manufacturer && r.identity?.model)
  .map((r) => ({ maker: r.identity.manufacturer.trim(), model: r.identity.model.trim(), type: r.classification.transducer_type ?? '',
    tube: r.classification.is_tube ? 1 : 0, body: bodyOf(r, map), patterns: patternsOf(r, map) }))
  .sort((a, b) => a.maker.localeCompare(b.maker) || a.model.localeCompare(b.model, undefined, { numeric: true }));
const makers = [...new Set(rows.map((r) => r.maker))];
const out = { source: 'Microphones.Like.audio (LikeDotAudio/APK.softapp.DATABASE.Microphones.Like.audio)',
  makers, mics: rows.map((r) => [makers.indexOf(r.maker), r.model, r.type, r.tube, r.body, r.patterns]) };
writeFileSync(resolve(root, 'public/microphones.json'), JSON.stringify(out));
console.log(`${rows.length} microphones, ${makers.length} makers → public/microphones.json`);
