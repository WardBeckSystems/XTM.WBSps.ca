#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-places.mjs: checks the placements, a file each (Placements.WBSps.ca/Places/<KEY>/*.json, their order and
 * columns in its index.json; drawn by src/modules/venue/pick.ts, mixed by the TAP's /api/sports, /api/places).
 *
 *   every field   a unique key (a-z 0-9), a name of 12 letters or fewer, a column the catalogue has, what it is,
 *                 half its size (metres > 0), a room [a, b] 0 … 1 or none, a floor of known shapes
 *   its patch     sixteen positions, then (sports) the talent and athletes; a talker each its own M7886 turret
 *   its marks     sixteen, each inside the circle (x² + y² ≤ 1), each its own place (0.05 apart), who 1 … 8 letters
 *   every column  at least one field
 *
 * Usage: node tools/check-places.mjs   (every placement file). Exit 1 on any fault.
 */
import { readFileSync, readdirSync } from 'node:fs';

const DIR = 'Placements.WBSps.ca', INDEX = JSON.parse(readFileSync(`${DIR}/index.json`, 'utf8'));
// a folder per placement: Places/<KEY>/<rack>.<key>.json (the PLACE.* folders beside them are the place repos)
const all = readdirSync(`${DIR}/Places`).filter((k) => !k.startsWith('PLACE.')).flatMap((k) => readdirSync(`${DIR}/Places/${k}`).filter((f) => /^(venue|sports|places)\..*\.json$/.test(f)).map((f) => ({ f, d: JSON.parse(readFileSync(`${DIR}/Places/${k}/${f}`, 'utf8')) })));
const MICS = new Set(['Shotgun', 'Ambience condenser', 'Radio lavalier', 'Boundary', 'MEMS capsule', 'Desk dynamic', 'Line in (DI)', 'Line in (radio / comms)', 'Small-diaphragm condenser', 'Measurement condenser', 'Vocal dynamic', 'Large-diaphragm condenser', 'Hydrophone', 'Instrument dynamic', 'Parabolic dish', 'Infrasound sensor', 'Commentary headset', 'Handheld reporter', 'Gooseneck condenser']);
// past the sixteen positions: the talent (ANNOUNCER BOOTH, FIELD LEVEL) and the athletes (FIELD OF PLAY), all to the console
const AT = new Set(['ANNOUNCER BOOTH', 'FIELD LEVEL', 'FIELD OF PLAY']);
// each placement's patch list: sixteen positions (then, for sports, the talent and the athletes), each named, a known
// microphone type and a pickup pattern; any talent that talks has its own M7886 announcer turret (1 … 8, each once)
for (const { f, d } of all) {
  if (f !== `${d.rack}.${d.key}.json`) console.log(`${f}: named ${d.rack}.${d.key}.json`);
  if (!Array.isArray(d.patch) || d.patch.length < 16) { console.log(`${f}: ${d.patch?.length ?? 0} channels (16 or more)`); continue; }
  d.patch.forEach((p, i) => { if (p.ch !== i + 1 || !p.name || !MICS.has(p.mic) || !p.pattern || (i >= 16 && (!AT.has(p.at) || p.to !== 'CONSOLE'))) console.log(`${f}: channel ${i + 1} ${JSON.stringify(p)}`); });
  const boxes = d.patch.filter((p) => p.box).map((p) => p.box);
  if (boxes.some((b, i) => b !== `M7886 ${i + 1}`) || boxes.length > 8) console.log(`${f}: turrets ${boxes.join(', ')}`);
}
// the drop-up's racks as catalogues, in the index's order (the drawing's checks below)
const files = ['sports', 'places'];
const catOf = (rack) => ({ columns: INDEX[rack].columns, fields: INDEX[rack].order.map((k) => all.find(({ d }) => d.rack === rack && d.key === k)?.d).filter(Boolean).map((d) => ({ ...d, home: d.patch.slice(0, 16).map((p) => [p.x, p.y, p.name]) })) });
const SHAPES = { rect: ['at', 'size'], poly: ['pts'], line: ['pts', 'stroke'], circle: ['at', 'r'], track: ['at', 'straight', 'r', 'width', 'fill'], box: ['at', 'size', 'h', 'fill'], wall: ['pts', 'h', 'fill'], path: ['pts', 'width', 'fill'], lanes: ['at', 'size', 'n', 'along', 'stroke'], grid: ['at', 'size', 'step', 'stroke'], stands: ['shape', 'from', 'to', 'tiers', 'rise'], text: ['at', 's', 'size'] };
const xz = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
let bad = 0, n = 0;
const say = (f, m) => { bad++; console.log(`${f}: ${m}`); };
for (const file of files) {
  const cat = catOf(file);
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
