#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-places.mjs: checks the placements, a file each (SUB MODULE - Placements.WBSps.ca/Places/<KEY>/*.json, their order and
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

const PLACEMENTS_DIRECTORY = 'SUB MODULE - Placements.WBSps.ca', INDEX = JSON.parse(readFileSync(`${PLACEMENTS_DIRECTORY}/index.json`, 'utf8'));
// a folder per placement: Places/<KEY>/<rack>.<key>.json (the PLACE.* folders beside them are the place repositories)
const all = readdirSync(`${PLACEMENTS_DIRECTORY}/Places`).filter((folder) => !folder.startsWith('PLACE.')).flatMap((folder) => readdirSync(`${PLACEMENTS_DIRECTORY}/Places/${folder}`).filter((fileName) => /^(venue|sports|places)\..*\.json$/.test(fileName)).map((fileName) => ({ fileName, placement: JSON.parse(readFileSync(`${PLACEMENTS_DIRECTORY}/Places/${folder}/${fileName}`, 'utf8')) })));
const MICROPHONES = new Set(['Shotgun', 'Ambience condenser', 'Radio lavalier', 'Boundary', 'MEMS capsule', 'Desk dynamic', 'Line in (DI)', 'Line in (radio / comms)', 'Small-diaphragm condenser', 'Measurement condenser', 'Vocal dynamic', 'Large-diaphragm condenser', 'Hydrophone', 'Instrument dynamic', 'Parabolic dish', 'Infrasound sensor', 'Commentary headset', 'Handheld reporter', 'Gooseneck condenser']);
// past the sixteen positions: the talent (ANNOUNCER BOOTH, FIELD LEVEL) and the athletes (FIELD OF PLAY), all to the console
const POSITIONS = new Set(['ANNOUNCER BOOTH', 'FIELD LEVEL', 'FIELD OF PLAY', 'ON THE WALL', 'ON A STAND', 'OVER THE FAR END']);
// each placement's patch list: sixteen positions (then, for sports, the talent and the athletes), each named, a known
// microphone type and a pickup pattern; any talent that talks has its own M7886 announcer turret (1 … 8, each once)
for (const { fileName, placement } of all) {
  if (fileName !== `${placement.rack}.${placement.key}.json`) console.log(`${fileName}: named ${placement.rack}.${placement.key}.json`);
  if (!Array.isArray(placement.patch) || placement.patch.length < 16) { console.log(`${fileName}: ${placement.patch?.length ?? 0} channels (16 or more)`); continue; }
  placement.patch.forEach((patchLine, lineIndex) => { if (patchLine.ch !== lineIndex + 1 || !patchLine.name || !MICROPHONES.has(patchLine.mic) || !patchLine.pattern || (lineIndex >= 16 && (!POSITIONS.has(patchLine.at) || patchLine.to !== 'CONSOLE'))) console.log(`${fileName}: channel ${lineIndex + 1} ${JSON.stringify(patchLine)}`); });
  const boxes = placement.patch.filter((patchLine) => patchLine.box).map((patchLine) => patchLine.box);
  if (boxes.some((box, boxIndex) => box !== `M7886 ${boxIndex + 1}`) || boxes.length > 8) console.log(`${fileName}: turrets ${boxes.join(', ')}`);
}
// the drop-up's racks as catalogues, in the index's order (the drawing's checks below)
const files = ['sports', 'places'];
const catalogueOf = (rack) => ({ columns: INDEX[rack].columns, fields: INDEX[rack].order.map((key) => all.find(({ placement }) => placement.rack === rack && placement.key === key)?.placement).filter(Boolean).map((placement) => ({ ...placement, home: placement.patch.slice(0, 16).map((patchLine) => [patchLine.x, patchLine.y, patchLine.name]) })) });
const SHAPES = { rect: ['at', 'size'], poly: ['pts'], line: ['pts', 'stroke'], circle: ['at', 'r'], track: ['at', 'straight', 'r', 'width', 'fill'], box: ['at', 'size', 'h', 'fill'], wall: ['pts', 'h', 'fill'], path: ['pts', 'width', 'fill'], lanes: ['at', 'size', 'n', 'along', 'stroke'], grid: ['at', 'size', 'step', 'stroke'], stands: ['shape', 'from', 'to', 'tiers', 'rise'], text: ['at', 's', 'size'] };
const isPair = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
let bad = 0, fieldCount = 0;
const say = (fileName, message) => { bad++; console.log(`${fileName}: ${message}`); };
for (const file of files) {
  const catalogue = catalogueOf(file);
  const keys = new Set(), used = new Set();
  for (const field of catalogue.fields) {
    fieldCount++;
    const at = `${file} ${field.key}`;
    if (!/^[a-z0-9]+$/.test(field.key ?? '')) say(at, 'key must be a-z 0-9');
    if (keys.has(field.key)) say(at, 'key twice'); keys.add(field.key);
    if (!field.name || field.name.length > 12) say(at, `name "${field.name}" (1 … 12 letters)`);
    if (!catalogue.columns.includes(field.col)) say(at, `column ${field.col} is not one of ${catalogue.columns}`); used.add(field.col);
    if (!field.what) say(at, 'what it is is missing');
    if (!isPair(field.half) || field.half.some((value) => value <= 0)) say(at, 'half must be [across, ahead] metres > 0');
    if (field.room != null && (!isPair(field.room) || field.room.some((value) => value < 0 || value > 1))) say(at, 'room must be [a, b] 0 … 1 or null');
    for (const [shapeIndex, shape] of (field.floor ?? []).entries()) {
      const need = SHAPES[shape.t];
      if (!need) { say(at, `floor ${shapeIndex}: no shape "${shape.t}"`); continue; }
      for (const part of need) if (shape[part] == null) say(at, `floor ${shapeIndex} (${shape.t}): ${part} is missing`);
      for (const part of shape.t === 'text' ? ['at'] : ['at', 'size']) if (shape[part] != null && !isPair(shape[part])) say(at, `floor ${shapeIndex} (${shape.t}): ${part} must be [x, z]`);
      if (shape.pts && !(shape.pts.length >= 2 && shape.pts.every(isPair))) say(at, `floor ${shapeIndex} (${shape.t}): pts must be [x, z] points`);
    }
    if (!Array.isArray(field.home) || field.home.length !== 16) { say(at, `${field.home?.length ?? 0} marks (16)`); continue; }
    field.home.forEach((mark, markIndex) => {
      const [across, ahead, who] = mark;
      if (!(Number.isFinite(across) && Number.isFinite(ahead)) || Math.hypot(across, ahead) > 1 + 1e-9) say(at, `mark ${markIndex + 1} (${across}, ${ahead}) outside the circle`);
      if (!who || who.length > 8) say(at, `mark ${markIndex + 1} who "${who}" (1 … 8 letters)`);
      for (const other of field.home.slice(markIndex + 1)) if (Math.hypot(across - other[0], ahead - other[1]) <= 0.05) say(at, `mark ${markIndex + 1} (${across}, ${ahead}) on another`);
    });
  }
  for (const column of catalogue.columns) if (!used.has(column)) say(file, `column ${column} has no field`);
}
console.log(bad ? `${bad} faults in ${fieldCount} fields` : `${fieldCount} fields, all good`);
process.exit(bad ? 1 : 0);
