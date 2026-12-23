/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What stands at a position. It is drawn on its mark in the place and moves with it, so what you see is what is mixed.
 * The user picks it on the M456B POSITION (its WHAT screen). This browser keeps it for each place, as the names.
 *
 * Why: the user asked for it (user, 2026-12-06: "gathering can be anything pupit", "three podium", "drum set",
 * "guitar", "WYSIWYG").
 * Why a separate file: the list and the drawings of the properties are one kit. Used by: set.ts, client.ts, faces.ts,
 * editor.ts, coms-gear.ts, view.ts, PLACE.CONCERTHALL and PLACE.STUDIOAUDIENCE.
 */

import type { Draw, V3 } from './set';
import { headsetIcon } from './coms-gear';

/** All properties, in the order of the WHAT list. */
export const PROPERTIES = ['NONE', 'MIC', 'PODIUM', 'PULPIT', 'TABLE', 'DRUMS', 'GUITAR', 'BASS', 'KEYS', 'CHAIR', 'STAND', 'TIMPANI',
  // The backline (user, 2026-12-09: "i would like to be able to place" backline, instruments, stage monitoring).
  'COMBO', 'STACK', 'MODELER', 'BASS CAB', 'KEYS AMP', 'LESLIE', 'PEDALS',
  // The instruments: guitars and keys, percussion, mallets, winds, strings, the DJ.
  'ACOUSTIC', 'ELECTRIC', 'SYNTH', 'PIANO', 'GRAND', 'ORGAN',
  'CONGAS', 'BONGOS', 'CAJON', 'PERC', 'CHIMES', 'GONG',
  'XYLO', 'MARIMBA', 'VIBES', 'SNARE', 'BASSDRUM', 'CYMBALS',
  'SAX', 'TRUMPET', 'TROMBONE', 'FLUTE', 'CLARINET',
  'VIOLIN', 'VIOLA', 'CELLO', 'UPRIGHT', 'HARP',
  'DJ', 'CDJ', 'SAMPLER', 'LAPTOP',
  // Stage monitoring and audio hardware.
  'WEDGE', 'IEM', 'SIDEFILL', 'DRUMFILL', 'DI BOX', 'STAGEBOX', 'WIRELESS',
  // A talent that talks wears one (user, 2026-12-12: "the annoucers should always have a headset with them").
  'HEADSET'] as const;
/** One property. */
export type Property = (typeof PROPERTIES)[number];

/** Draws a box at (X, Z) on y0: the sides that the camera sees, then the top. Why: most properties and the intercom gear are boxes. */
export function box(draw: Draw, across: number, ahead: number, width: number, aheadSize: number, base: number, height: number, top: string, side: string, edge?: string): void {
  const [left, right, near, far, roofHeight] = [across - width / 2, across + width / 2, ahead - aheadSize / 2, ahead + aheadSize / 2, base + height];
  const eye = draw.eye;
  const faces: [V3[], number][] = [
    [[[left, base, far], [right, base, far], [right, roofHeight, far], [left, roofHeight, far]], eye[2] > far ? 1 : 0],
    [[[left, base, near], [right, base, near], [right, roofHeight, near], [left, roofHeight, near]], eye[2] < near ? 1 : 0],
    [[[left, base, near], [left, base, far], [left, roofHeight, far], [left, roofHeight, near]], eye[0] < left ? 1 : 0],
    [[[right, base, near], [right, base, far], [right, roofHeight, far], [right, roofHeight, near]], eye[0] > right ? 1 : 0],
  ];
  // Only the sides that the camera sees.
  for (const [face, seen] of faces) if (seen) draw.polygon(face, side, edge);
  if (eye[1] > roofHeight) draw.polygon([[left, roofHeight, near], [right, roofHeight, near], [right, roofHeight, far], [left, roofHeight, far]], top, edge);
}

/** Draws a flat circle (the head of a drum, a cymbal) at height y. */
function flatCircle(draw: Draw, across: number, ground: number, ahead: number, radius: number, fill: string, stroke?: string): void {
  const points: V3[] = Array.from({ length: 20 }, (_, index) => { const angle = (index / 20) * Math.PI * 2; return [across + Math.cos(angle) * radius, ground, ahead + Math.sin(angle) * radius]; });
  draw.polygon(points, fill, stroke);
}

/** Draws a stand: a line from `from` to `to`. */
function rod(draw: Draw, from: V3, to: V3, width = 1.5): void {
  const [fromHorizontal, fromVertical] = draw.project(from), [toHorizontal, toVertical] = draw.project(to);
  draw.context.strokeStyle = '#9aa0a8'; draw.context.lineWidth = width * draw.pixelRatio;
  draw.context.beginPath(); draw.context.moveTo(fromHorizontal, fromVertical); draw.context.lineTo(toHorizontal, toVertical); draw.context.stroke();
}

/** Draws a drum: its shell (discs up its side) and its head. */
function drum(draw: Draw, across: number, base: number, ahead: number, radius: number, height: number, shell: string): void {
  for (let index = 0; index < 4; index++) flatCircle(draw, across, base + (height * index) / 4, ahead, radius, shell);
  flatCircle(draw, across, base + height, ahead, radius, '#e8e4da', '#55595f');
}

/**
 * Draws the upright body of an instrument that faces the camera (a guitar, a cello): an ellipse w × h metres, its
 * centre `up` metres above the floor, and a neck `neck` metres above the body.
 */
function upright(draw: Draw, across: number, ground: number, ahead: number, width: number, height: number, up: number, neck: number, fill: string): void {
  const [centreHorizontal, centreVertical] = draw.project([across, ground + up, ahead]), scale = draw.ppm([across, ground, ahead]);
  if (neck) {
    const [neckHorizontal, neckVertical] = draw.project([across, ground + up + height / 2 + neck, ahead]);
    draw.context.strokeStyle = '#2b2118'; draw.context.lineWidth = Math.max(draw.pixelRatio, 0.05 * scale); draw.context.beginPath(); draw.context.moveTo(centreHorizontal, centreVertical); draw.context.lineTo(neckHorizontal, neckVertical); draw.context.stroke();
  }
  draw.context.fillStyle = fill; draw.context.beginPath(); draw.context.ellipse(centreHorizontal, centreVertical, (width / 2) * scale, (height / 2) * scale, 0, 0, Math.PI * 2); draw.context.fill();
  draw.context.strokeStyle = '#000'; draw.context.lineWidth = draw.pixelRatio; draw.context.stroke();
}

/** Draws the chair of a player (the winds hold the instrument in front of it). */
function seated(draw: Draw, across: number, ground: number, ahead: number): void {
  box(draw, across, ahead + 0.15, 0.45, 0.45, ground, 0.45, '#1c1e22', '#1c1e22', '#333');
}

/** Draws a straight tube from `from` to `to` in a colour (a flute, the pipe of a trumpet). */
function tube(draw: Draw, from: V3, to: V3, colour: string, width = 0.04): void {
  const [fromHorizontal, fromVertical] = draw.project(from), [toHorizontal, toVertical] = draw.project(to), scale = draw.ppm(from);
  draw.context.strokeStyle = colour; draw.context.lineWidth = Math.max(draw.pixelRatio, width * scale); draw.context.lineCap = 'round';
  draw.context.beginPath(); draw.context.moveTo(fromHorizontal, fromVertical); draw.context.lineTo(toHorizontal, toVertical); draw.context.stroke(); draw.context.lineCap = 'butt';
}

/** Draws bars on a frame (the mallets): n bars from long to short, w wide, at height h. */
function bars(draw: Draw, across: number, ground: number, ahead: number, width: number, count: number, height: number, bar: string): void {
  for (const offsetAcross of [-width / 2 + 0.05, width / 2 - 0.05]) rod(draw, [across + offsetAcross, ground, ahead], [across + offsetAcross, ground + height, ahead]);
  for (let index = 0; index < count; index++) {
    const barAcross = across - width / 2 + (width * (index + 0.5)) / count, barLength = 0.5 - (0.3 * index) / count;
    box(draw, barAcross, ahead, (width / count) * 0.8, barLength, ground + height, 0.025, bar, bar, '#00000055');
  }
}

/** Draws a loudspeaker box: its cabinet, with the grille on the side of the listener (−Z: the side of the camera). */
function cab(draw: Draw, across: number, ahead: number, width: number, aheadSize: number, base: number, height: number): void {
  box(draw, across, ahead, width, aheadSize, base, height, '#24262b', '#1a1b1f', '#3a3d44');
  const radius = Math.min(width, height) * 0.32, [centreHorizontal, centreVertical] = draw.project([across, base + height / 2, ahead - aheadSize / 2]), scale = draw.ppm([across, base, ahead - aheadSize / 2]);
  draw.context.fillStyle = '#0d0e10'; draw.context.beginPath(); draw.context.ellipse(centreHorizontal, centreVertical, radius * scale, radius * scale, 0, 0, Math.PI * 2); draw.context.fill();
}

/** Draws a property at (X, Z) on the ground y, below its column. Why: the set draws the property of each position. */
export function drawProperty(draw: Draw, property: Property, across: number, ground: number, ahead: number): void {
  const { colours: colours } = draw, wood = '#5a3a22', dark = '#1c1e22', metal = '#c9a227';
  switch (property) {
    case 'HEADSET': {
      const [headHorizontal, headVertical] = draw.project([across, ground + 1.6, ahead]), scale = draw.ppm([across, ground + 1.6, ahead]);
      headsetIcon(draw.context, headHorizontal, headVertical, Math.max(10 * draw.pixelRatio, 0.5 * scale), '#d8dde3');
      break;
    }
    case 'MIC':
      rod(draw, [across, ground, ahead], [across, ground + 1.55, ahead]);
      flatCircle(draw, across, ground, ahead, 0.18, dark);
      flatCircle(draw, across, ground + 1.58, ahead, 0.05, '#bbb', '#333');
      break;
    case 'PODIUM':
      box(draw, across, ahead - 0.3, 0.6, 0.45, ground, 1.1, '#3b3f46', colours.seat, colours.board);
      flatCircle(draw, across, ground + 1.32, ahead - 0.42, 0.03, '#bbb');
      rod(draw, [across, ground + 1.1, ahead - 0.42], [across, ground + 1.32, ahead - 0.42], 1);
      break;
    case 'PULPIT':
      box(draw, across, ahead - 0.35, 1.0, 0.6, ground, 0.25, wood, wood, colours.board);
      box(draw, across, ahead - 0.35, 0.8, 0.5, ground + 0.25, 1.0, '#6b4528', wood, colours.board);
      break;
    case 'TABLE':
      box(draw, across, ahead - 0.4, 1.4, 0.7, ground + 0.7, 0.06, colours.seat, colours.edge, colours.board);
      for (const [offsetAcross, offsetAhead] of [[-0.62, -0.3], [0.62, -0.3], [-0.62, 0.3], [0.62, 0.3]]) rod(draw, [across + offsetAcross, ground, ahead - 0.4 + offsetAhead], [across + offsetAcross, ground + 0.7, ahead - 0.4 + offsetAhead]);
      break;
    case 'DRUMS':
      drum(draw, across, ground, ahead - 0.25, 0.28, 0.4, '#7a1f22');          // the kick
      drum(draw, across - 0.42, ground + 0.55, ahead - 0.05, 0.17, 0.12, '#7a1f22'); // the snare
      drum(draw, across + 0.42, ground + 0.45, ahead + 0.05, 0.2, 0.25, '#7a1f22');  // the floor tom
      drum(draw, across - 0.15, ground + 0.72, ahead - 0.3, 0.12, 0.12, '#7a1f22');
      drum(draw, across + 0.15, ground + 0.72, ahead - 0.3, 0.12, 0.12, '#7a1f22');
      for (const [offsetAcross, offsetAhead, height] of [[-0.6, -0.35, 1.05], [0.6, -0.4, 1.2], [-0.7, 0.05, 0.85]] as const) {
        rod(draw, [across + offsetAcross, ground, ahead + offsetAhead], [across + offsetAcross, ground + height, ahead + offsetAhead], 1);
        flatCircle(draw, across + offsetAcross, ground + height, ahead + offsetAhead, 0.22, metal, '#7a6418');
      }
      break;
    case 'GUITAR':
    case 'BASS': {
      // The amplifier behind, the guitar on its stand.
      box(draw, across, ahead + 0.35, property === 'BASS' ? 0.6 : 0.55, 0.3, ground, property === 'BASS' ? 0.8 : 0.5, dark, dark, '#444');
      const [guitarHorizontal, guitarVertical] = draw.project([across, ground + 0.35, ahead - 0.2]), [neckHorizontal, neckVertical] = draw.project([across + 0.1, ground + (property === 'BASS' ? 1.3 : 1.05), ahead - 0.2]), scale = draw.ppm([across, ground, ahead - 0.2]);
      draw.context.strokeStyle = '#2b2b2b'; draw.context.lineWidth = 0.05 * scale; draw.context.beginPath(); draw.context.moveTo(guitarHorizontal, guitarVertical); draw.context.lineTo(neckHorizontal, neckVertical); draw.context.stroke();
      draw.context.fillStyle = property === 'BASS' ? '#1d3b6b' : '#b5651d'; draw.context.beginPath(); draw.context.ellipse(guitarHorizontal, guitarVertical, 0.18 * scale, 0.24 * scale, 0, 0, Math.PI * 2); draw.context.fill();
      draw.context.strokeStyle = '#000'; draw.context.lineWidth = draw.pixelRatio; draw.context.stroke();
      break;
    }
    case 'KEYS':
      rod(draw, [across - 0.5, ground, ahead], [across - 0.5, ground + 0.85, ahead]); rod(draw, [across + 0.5, ground, ahead], [across + 0.5, ground + 0.85, ahead]);
      box(draw, across, ahead, 1.25, 0.35, ground + 0.85, 0.1, '#f2f0ea', dark, '#333');
      break;
    case 'CHAIR':
      box(draw, across, ahead, 0.5, 0.5, ground, 0.45, colours.seat, colours.edge);
      box(draw, across, ahead - 0.26, 0.5, 0.08, ground, 0.9, colours.seat, colours.edge);
      break;
    case 'STAND':
      // An orchestra desk (the concert hall): the chair, and the music stand in front of it.
      box(draw, across, ahead + 0.15, 0.5, 0.5, ground, 0.45, dark, dark, '#333');
      box(draw, across, ahead + 0.15 - 0.26, 0.5, 0.08, ground, 0.9, dark, dark, '#333');
      rod(draw, [across, ground, ahead - 0.45], [across, ground + 1.05, ahead - 0.45]);
      box(draw, across, ahead - 0.45, 0.5, 0.04, ground + 1.05, 0.35, '#2b2b2b', '#2b2b2b', '#555');
      break;
    case 'TIMPANI':
      // A pair of copper kettles, with their heads up.
      for (const offsetAcross of [-0.4, 0.4]) {
        for (let index = 0; index < 5; index++) flatCircle(draw, across + offsetAcross, ground + 0.16 * index, ahead, 0.3 + 0.04 * Math.sin((index / 4) * Math.PI), '#9a5a2a');
        flatCircle(draw, across + offsetAcross, ground + 0.8, ahead, 0.34, '#e8e4da', '#55595f');
      }
      break;
    // ── the backline ──
    case 'COMBO': cab(draw, across, ahead + 0.3, 0.6, 0.28, ground, 0.5); break;
    case 'STACK':
      cab(draw, across, ahead + 0.3, 0.75, 0.36, ground, 0.75);
      box(draw, across, ahead + 0.3, 0.75, 0.3, ground + 0.75, 0.28, '#24262b', '#1a1b1f', metal);
      break;
    case 'MODELER':
      box(draw, across, ahead - 0.2, 0.55, 0.3, ground, 0.07, '#3b3f46', dark, '#555');
      for (let index = 0; index < 4; index++) flatCircle(draw, across - 0.2 + index * 0.13, ground + 0.075, ahead - 0.28, 0.025, '#ddd');
      cab(draw, across, ahead + 0.35, 0.5, 0.3, ground, 0.45);
      break;
    case 'BASS CAB':
      cab(draw, across, ahead + 0.3, 0.6, 0.45, ground, 1.2);
      box(draw, across, ahead + 0.3, 0.6, 0.4, ground + 1.2, 0.2, '#24262b', '#1a1b1f', '#c0c0c0');
      break;
    case 'KEYS AMP': cab(draw, across, ahead + 0.3, 0.55, 0.35, ground, 0.6); break;
    case 'LESLIE':
      box(draw, across, ahead + 0.3, 0.58, 0.55, ground, 1.05, '#6b4528', wood, '#2b1a0d');
      box(draw, across, ahead + 0.3 - 0.28, 0.4, 0.02, ground + 0.65, 0.25, '#2b2118', '#2b2118');
      break;
    case 'PEDALS':
      box(draw, across, ahead - 0.25, 0.7, 0.32, ground, 0.05, '#2b2b2b', dark, '#555');
      for (let index = 0; index < 5; index++) box(draw, across - 0.26 + index * 0.13, ahead - 0.25, 0.1, 0.14, ground + 0.05, 0.05, ['#c0392b', '#2e86de', '#f1c40f', '#27ae60', '#8e44ad'][index]!, dark);
      break;
    // ── guitars and keys ──
    case 'ACOUSTIC':
      rod(draw, [across, ground, ahead - 0.15], [across, ground + 0.3, ahead - 0.15]);
      upright(draw, across, ground, ahead - 0.2, 0.38, 0.48, 0.42, 0.45, '#c8964a');
      break;
    case 'ELECTRIC':
      rod(draw, [across, ground, ahead - 0.15], [across, ground + 0.3, ahead - 0.15]);
      upright(draw, across, ground, ahead - 0.2, 0.32, 0.4, 0.4, 0.5, '#9b1c1c');
      break;
    case 'SYNTH':
      rod(draw, [across - 0.4, ground, ahead], [across + 0.4, ground + 0.9, ahead]); rod(draw, [across + 0.4, ground, ahead], [across - 0.4, ground + 0.9, ahead]);
      box(draw, across, ahead, 1.0, 0.3, ground + 0.9, 0.08, '#e8e4da', '#2b2b2b', '#333');
      for (let index = 0; index < 6; index++) flatCircle(draw, across - 0.4 + index * 0.16, ground + 0.985, ahead + 0.08, 0.02, '#f39c12');
      break;
    case 'PIANO':
      box(draw, across, ahead + 0.25, 1.5, 0.6, ground, 1.25, dark, '#141518', '#333');
      box(draw, across, ahead - 0.12, 1.4, 0.25, ground + 0.7, 0.06, '#f2f0ea', dark, '#333');
      break;
    case 'GRAND': {
      // The case seen from above (the curve of the bentside), with its lid up.
      const points: V3[] = [[across - 0.75, ground + 0.95, ahead - 0.6], [across + 0.75, ground + 0.95, ahead - 0.6], [across + 0.75, ground + 0.95, ahead + 0.1], [across + 0.3, ground + 0.95, ahead + 0.6], [across - 0.2, ground + 0.95, ahead + 1.1], [across - 0.75, ground + 0.95, ahead + 1.1]];
      for (const [legAcross, , legAhead] of [points[0]!, points[1]!, points[4]!]) rod(draw, [legAcross, ground, legAhead], [legAcross, ground + 0.95, legAhead], 2);
      draw.polygon(points, dark, '#444');
      draw.polygon([[across - 0.75, ground + 0.95, ahead - 0.5], [across + 0.7, ground + 0.95, ahead + 0.05], [across - 0.15, ground + 1.9, ahead + 0.9]], '#0e0f11', '#444');
      box(draw, across, ahead - 0.68, 1.4, 0.16, ground + 0.7, 0.06, '#f2f0ea', dark, '#333');
      break;
    }
    case 'ORGAN':
      box(draw, across, ahead + 0.25, 1.4, 0.55, ground, 1.05, '#6b4528', wood, '#2b1a0d');
      box(draw, across, ahead - 0.1, 1.2, 0.2, ground + 0.75, 0.05, '#f2f0ea', dark, '#333');
      box(draw, across, ahead - 0.1, 1.2, 0.2, ground + 0.85, 0.05, '#f2f0ea', dark, '#333');
      box(draw, across, ahead - 0.35, 1.0, 0.35, ground, 0.06, '#2b2118', wood);
      break;
    // ── percussion ──
    case 'CONGAS':
      for (const [offsetAcross, radius, height] of [[-0.22, 0.14, 0.75], [0.0, 0.15, 0.78], [0.22, 0.16, 0.72]] as const) drum(draw, across + offsetAcross, ground, ahead, radius, height, '#8a5a2b');
      break;
    case 'BONGOS':
      rod(draw, [across, ground, ahead], [across, ground + 0.6, ahead]);
      drum(draw, across - 0.1, ground + 0.6, ahead, 0.1, 0.14, '#8a5a2b'); drum(draw, across + 0.11, ground + 0.6, ahead, 0.12, 0.14, '#8a5a2b');
      break;
    case 'CAJON': box(draw, across, ahead, 0.3, 0.3, ground, 0.48, '#c8964a', '#a87a3a', '#5a3a22'); break;
    case 'PERC':
      // A table of hand percussion (shakers, tambourine).
      box(draw, across, ahead, 0.8, 0.45, ground + 0.8, 0.04, dark, dark, '#444');
      for (const [offsetAcross, offsetAhead] of [[-0.6, -0.2], [0.6, -0.2]]) rod(draw, [across + offsetAcross / 1.6, ground, ahead + offsetAhead], [across + offsetAcross / 1.6, ground + 0.8, ahead + offsetAhead]);
      flatCircle(draw, across - 0.2, ground + 0.85, ahead, 0.11, '#c9a227', '#7a6418');
      tube(draw, [across + 0.1, ground + 0.86, ahead], [across + 0.25, ground + 0.86, ahead + 0.1], '#e67e22', 0.05);
      break;
    case 'CHIMES':
      rod(draw, [across - 0.35, ground, ahead], [across - 0.35, ground + 1.8, ahead]); rod(draw, [across + 0.35, ground, ahead], [across + 0.35, ground + 1.8, ahead]); rod(draw, [across - 0.35, ground + 1.8, ahead], [across + 0.35, ground + 1.8, ahead]);
      for (let index = 0; index < 9; index++) tube(draw, [across - 0.3 + index * 0.075, ground + 1.75, ahead], [across - 0.3 + index * 0.075, ground + 1.75 - (1.1 - index * 0.06), ahead], '#d4c27a', 0.025);
      break;
    case 'GONG': {
      rod(draw, [across - 0.55, ground, ahead], [across - 0.55, ground + 1.6, ahead]); rod(draw, [across + 0.55, ground, ahead], [across + 0.55, ground + 1.6, ahead]); rod(draw, [across - 0.55, ground + 1.6, ahead], [across + 0.55, ground + 1.6, ahead]);
      upright(draw, across, ground, ahead, 0.9, 0.9, 0.95, 0, '#b8862b');
      break;
    }
    case 'XYLO': bars(draw, across, ground, ahead, 1.3, 14, 0.85, '#a0522d'); break;
    case 'MARIMBA': bars(draw, across, ground, ahead, 1.9, 16, 0.85, '#7b3f1d'); break;
    case 'VIBES': bars(draw, across, ground, ahead, 1.3, 14, 0.85, '#b8bcc4'); break;
    case 'SNARE': rod(draw, [across, ground, ahead], [across, ground + 0.62, ahead]); drum(draw, across, ground + 0.62, ahead, 0.18, 0.15, '#c0c4cc'); break;
    case 'BASSDRUM':
      rod(draw, [across - 0.3, ground, ahead], [across - 0.3, ground + 0.5, ahead]); rod(draw, [across + 0.3, ground, ahead], [across + 0.3, ground + 0.5, ahead]);
      upright(draw, across, ground, ahead, 0.85, 0.85, 0.75, 0, '#e8e4da');
      break;
    case 'CYMBALS':
      box(draw, across, ahead, 0.6, 0.35, ground + 0.75, 0.04, dark, dark, '#444');
      flatCircle(draw, across - 0.15, ground + 0.8, ahead, 0.2, metal, '#7a6418'); flatCircle(draw, across + 0.17, ground + 0.82, ahead, 0.2, metal, '#7a6418');
      break;
    // ── winds, on a chair ──
    case 'SAX':
      seated(draw, across, ground, ahead);
      tube(draw, [across + 0.05, ground + 1.15, ahead - 0.15], [across + 0.05, ground + 0.65, ahead - 0.18], '#c9a227', 0.07);
      tube(draw, [across + 0.05, ground + 0.65, ahead - 0.18], [across + 0.18, ground + 0.8, ahead - 0.2], '#c9a227', 0.12);
      break;
    case 'TRUMPET':
      seated(draw, across, ground, ahead);
      tube(draw, [across, ground + 1.2, ahead - 0.1], [across, ground + 1.2, ahead - 0.6], '#d4a92a', 0.05);
      flatCircle(draw, across, ground + 1.2, ahead - 0.62, 0.07, '#d4a92a', '#7a6418');
      break;
    case 'TROMBONE':
      seated(draw, across, ground, ahead);
      tube(draw, [across - 0.05, ground + 1.2, ahead - 0.1], [across - 0.05, ground + 1.1, ahead - 0.95], '#d4a92a', 0.03);
      tube(draw, [across + 0.06, ground + 1.22, ahead - 0.1], [across + 0.06, ground + 1.22, ahead - 0.55], '#d4a92a', 0.04);
      flatCircle(draw, across + 0.06, ground + 1.22, ahead - 0.58, 0.11, '#d4a92a', '#7a6418');
      break;
    case 'FLUTE': seated(draw, across, ground, ahead); tube(draw, [across - 0.05, ground + 1.2, ahead - 0.1], [across + 0.55, ground + 1.15, ahead - 0.15], '#d8dbe0', 0.025); break;
    case 'CLARINET': seated(draw, across, ground, ahead); tube(draw, [across, ground + 1.15, ahead - 0.12], [across, ground + 0.65, ahead - 0.35], '#1c1e22', 0.04); break;
    // ── strings ──
    case 'VIOLIN': seated(draw, across, ground, ahead); upright(draw, across + 0.12, ground, ahead - 0.1, 0.18, 0.3, 1.1, 0.22, '#8a3b12'); break;
    case 'VIOLA': seated(draw, across, ground, ahead); upright(draw, across + 0.12, ground, ahead - 0.1, 0.21, 0.34, 1.1, 0.24, '#7a3410'); break;
    case 'CELLO': seated(draw, across, ground, ahead); upright(draw, across, ground, ahead - 0.3, 0.4, 0.7, 0.5, 0.5, '#7a3410'); break;
    case 'UPRIGHT': upright(draw, across, ground, ahead - 0.1, 0.6, 1.05, 0.65, 0.75, '#6b2e0e'); break;
    case 'HARP': {
      const [baseHorizontal, baseVertical] = draw.project([across, ground, ahead]), [topHorizontal, topVertical] = draw.project([across, ground + 1.8, ahead]), [frameHorizontal, frameVertical] = draw.project([across + 0.7, ground + 1.6, ahead]), scale = draw.ppm([across, ground, ahead]);
      draw.context.strokeStyle = '#c9a227'; draw.context.lineWidth = 0.07 * scale;
      draw.context.beginPath(); draw.context.moveTo(baseHorizontal, baseVertical); draw.context.lineTo(topHorizontal, topVertical); draw.context.quadraticCurveTo(frameHorizontal, frameVertical - 0.3 * scale, frameHorizontal, frameVertical); draw.context.lineTo(baseHorizontal + 0.1 * scale, baseVertical); draw.context.stroke();
      draw.context.strokeStyle = 'rgba(240,230,200,0.7)'; draw.context.lineWidth = draw.pixelRatio;
      for (let index = 1; index < 9; index++) { const fraction = index / 9; draw.context.beginPath(); draw.context.moveTo(baseHorizontal + (frameHorizontal - baseHorizontal) * fraction * 0.15, baseVertical - (baseVertical - topVertical) * fraction); draw.context.lineTo(baseHorizontal + (frameHorizontal - baseHorizontal) * fraction, frameVertical + (baseVertical - frameVertical) * (1 - fraction) * 0.1); draw.context.stroke(); }
      break;
    }
    // ── the DJ ──
    case 'DJ':
    case 'CDJ':
    case 'SAMPLER':
    case 'LAPTOP': {
      // The booth table, then what is on it.
      box(draw, across, ahead - 0.25, 1.4, 0.6, ground, 0.95, dark, '#141518', '#3a3d44');
      const top = ground + 0.95;
      if (property === 'DJ') { for (const offsetAcross of [-0.45, 0.45]) { box(draw, across + offsetAcross, ahead - 0.25, 0.42, 0.35, top, 0.08, '#2b2b2b', dark); flatCircle(draw, across + offsetAcross, top + 0.085, ahead - 0.25, 0.15, '#111', '#666'); } box(draw, across, ahead - 0.25, 0.3, 0.35, top, 0.09, '#3b3f46', dark); }
      if (property === 'CDJ') { for (const offsetAcross of [-0.45, 0.45]) { box(draw, across + offsetAcross, ahead - 0.25, 0.32, 0.4, top, 0.1, '#2b2b2b', dark); flatCircle(draw, across + offsetAcross, top + 0.105, ahead - 0.2, 0.1, '#444', '#999'); } box(draw, across, ahead - 0.25, 0.3, 0.38, top, 0.1, '#3b3f46', dark); }
      if (property === 'SAMPLER') { box(draw, across, ahead - 0.25, 0.4, 0.3, top, 0.06, '#3b3f46', dark); for (let index = 0; index < 4; index++) for (let column = 0; column < 4; column++) box(draw, across - 0.12 + index * 0.08, ahead - 0.34 + column * 0.06, 0.06, 0.045, top + 0.06, 0.01, ['#e74c3c', '#f39c12', '#2ecc71', '#3498db'][column]!, dark); }
      if (property === 'LAPTOP') { box(draw, across, ahead - 0.3, 0.36, 0.25, top, 0.02, '#b8bcc4', '#888'); draw.polygon([[across - 0.18, top + 0.02, ahead - 0.18], [across + 0.18, top + 0.02, ahead - 0.18], [across + 0.18, top + 0.26, ahead - 0.13], [across - 0.18, top + 0.26, ahead - 0.13]], '#2c3e50', '#888'); }
      break;
    }
    // ── stage monitoring and audio hardware ──
    case 'WEDGE': {
      // A floor wedge. Its face slopes up toward the performer (+Z from the camera: the far side).
      const [left, right] = [across - 0.3, across + 0.3], near = ahead + 0.1, far = ahead + 0.55;
      draw.polygon([[left, ground, near], [right, ground, near], [right, ground + 0.18, near], [left, ground + 0.18, near]], '#1a1b1f', '#3a3d44');
      draw.polygon([[left, ground + 0.18, near], [right, ground + 0.18, near], [right, ground + 0.42, far], [left, ground + 0.42, far]], '#0d0e10', '#3a3d44');
      break;
    }
    case 'IEM':
      box(draw, across, ahead + 0.3, 0.48, 0.4, ground, 0.6, '#2b2b2b', dark, '#555');
      for (const offsetAcross of [-0.15, 0.15]) rod(draw, [across + offsetAcross, ground + 0.6, ahead + 0.15], [across + offsetAcross, ground + 0.85, ahead + 0.15], 1);
      box(draw, across + 0.4, ahead - 0.1, 0.07, 0.03, ground + 1.1, 0.1, '#1c1e22', dark);
      break;
    case 'SIDEFILL':
      cab(draw, across, ahead, 0.6, 0.6, ground, 0.6);
      cab(draw, across, ahead, 0.5, 0.45, ground + 0.6, 0.8);
      break;
    case 'DRUMFILL':
      cab(draw, across, ahead, 0.55, 0.55, ground, 0.55);
      cab(draw, across, ahead, 0.4, 0.35, ground + 0.55, 0.55);
      break;
    case 'DI BOX': box(draw, across, ahead - 0.2, 0.12, 0.18, ground, 0.06, '#3b5a8a', '#2c4366', '#1a2a44'); break;
    case 'STAGEBOX':
      box(draw, across, ahead, 0.5, 0.35, ground, 0.32, '#2b2b2b', dark, '#666');
      tube(draw, [across, ground + 0.1, ahead + 0.18], [across + 0.6, ground, ahead + 0.9], '#111', 0.05);
      break;
    case 'WIRELESS':
      box(draw, across, ahead + 0.25, 0.6, 0.55, ground, 1.0, '#1c1e22', '#141518', '#444');
      for (let index = 0; index < 4; index++) box(draw, across, ahead + 0.25 - 0.28, 0.48, 0.01, ground + 0.2 + index * 0.18, 0.12, '#2c3e50', '#2c3e50', '#2ecc71');
      for (const offsetAcross of [-0.2, 0.2]) rod(draw, [across + offsetAcross, ground + 1.0, ahead + 0.25], [across + offsetAcross * 1.3, ground + 1.35, ahead + 0.25], 1);
      break;
    default:
  }
}
