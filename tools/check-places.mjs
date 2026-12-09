#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * check-places.mjs: checks the picked places' catalogues (PLACE.SPORTS.WBSps.ca/sports.json,
 * PLACE.PLACES.WBSps.ca/places.json; drawn by src/modules/venue/pick.ts, mixed by the TAP's /api/sports, /api/places).
 *
 *   every field   a unique key (a-z 0-9), a name of 12 letters or fewer, a column the catalogue has, what it is,
 *                 half its size (metres > 0), a room [a, b] 0 … 1 or none, a floor of known shapes
 *   its marks     sixteen, each inside the circle (x² + y² ≤ 1), each its own place (0.05 apart), who 1 … 8 letters
 *   every column  at least one field
 *
 * Usage: node tools/check-places.mjs [file.json …]   (no files: both catalogues). Exit 1 on any fault.
 */
import { readFileSync } from 'node:fs';

const files = process.argv.slice(2).length ? process.argv.slice(2) : ['PLACE.SPORTS.WBSps.ca/sports.json', 'PLACE.PLACES.WBSps.ca/places.json'];
const SHAPES = { rect: ['at', 'size'], poly: ['pts'], line: ['pts', 'stroke'], circle: ['at', 'r'], track: ['at', 'straight', 'r', 'width', 'fill'], box: ['at', 'size', 'h', 'fill'], wall: ['pts', 'h', 'fill'], path: ['pts', 'width', 'fill'], lanes: ['at', 'size', 'n', 'along', 'stroke'], grid: ['at', 'size', 'step', 'stroke'], stands: ['shape', 'from', 'to', 'tiers', 'rise'], text: ['at', 's', 'size'] };
const xz = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
let bad = 0, n = 0;
const say = (f, m) => { bad++; console.log(`${f}: ${m}`); };
for (const file of files) {
  const cat = JSON.parse(readFileSync(file, 'utf8'));
  const keys = new Set(), used = new Set();
  for (const f of cat.fields) {
    n++;
    const at = `${file} ${f.key}`;
    if (!/^[a-z0-9]+$/.test(f.key ?? '')) say(at, 'key must be a-z 0-9');
    if (keys.has(f.key)) say(at, 'key twice'); keys.add(f.key);
    if (!f.name || f.name.length > 12) say(at, `name "${f.name}" (1 … 12 letters)`);
    if (!cat.columns.includes(f.col)) say(at, `column ${f.col} is not one of ${cat.columns}`); used.add(f.col);
    if (!f.what) say(at, 'what it is is missing');
    if (!xz(f.half) || f.half.some((v) => v <= 0)) say(at, 'half must be [across, ahead] metres > 0');
    if (f.room != null && (!xz(f.room) || f.room.some((v) => v < 0 || v > 1))) say(at, 'room must be [a, b] 0 … 1 or null');
    for (const [i, s] of (f.floor ?? []).entries()) {
      const need = SHAPES[s.t];
      if (!need) { say(at, `floor ${i}: no shape "${s.t}"`); continue; }
      for (const k of need) if (s[k] == null) say(at, `floor ${i} (${s.t}): ${k} is missing`);
      for (const k of s.t === 'text' ? ['at'] : ['at', 'size']) if (s[k] != null && !xz(s[k])) say(at, `floor ${i} (${s.t}): ${k} must be [x, z]`);
      if (s.pts && !(s.pts.length >= 2 && s.pts.every(xz))) say(at, `floor ${i} (${s.t}): pts must be [x, z] points`);
    }
    if (!Array.isArray(f.home) || f.home.length !== 16) { say(at, `${f.home?.length ?? 0} marks (16)`); continue; }
    f.home.forEach((m, i) => {
      const [x, y, who] = m;
      if (!(Number.isFinite(x) && Number.isFinite(y)) || Math.hypot(x, y) > 1 + 1e-9) say(at, `mark ${i + 1} (${x}, ${y}) outside the circle`);
      if (!who || who.length > 8) say(at, `mark ${i + 1} who "${who}" (1 … 8 letters)`);
      for (const o of f.home.slice(i + 1)) if (Math.hypot(x - o[0], y - o[1]) <= 0.05) say(at, `mark ${i + 1} (${x}, ${y}) on another`);
    });
  }
  for (const c of cat.columns) if (!used.has(c)) say(file, `column ${c} has no field`);
}
console.log(bad ? `${bad} faults in ${n} fields` : `${n} fields, all good`);
process.exit(bad ? 1 : 0);
