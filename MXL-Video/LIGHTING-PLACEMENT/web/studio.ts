/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The studio of LIGHTING PLACEMENT: where every fixture hangs and aims, its drawing in three dimensions on a canvas, and
 * the geometry that turns a pointer on the canvas back into a place in the studio.
 *
 * Why a separate file: the geometry and the drawing, apart from the rack's controls (index.ts).
 * Units are metres: `across` to the camera's right, `up` from the floor, `toCamera` towards the cameras.
 */

export const ZONES = ['KEY', 'FILL', 'BACK', 'SET'];
export const FIXTURES = 24;

/** One fixture: where it hangs, and the point of the floor or set that it lights. */
export interface Fixture { across: number; up: number; toCamera: number; aimAcross: number; aimToCamera: number }
export type Point = [number, number, number];
/** The camera that looks at the studio: it orbits the middle of the floor. */
export interface Camera { turn: number; tilt: number; distance: number }
/** What one fixture gives now: 0 … 1, and its colour temperature in kelvin. */
export interface Light { level: number; kelvin: number }

export const HALF_WIDTH = 6, HALF_DEPTH = 5, CEILING = 5;
export const HOME_CAMERA: Camera = { turn: 0.35, tilt: 0.5, distance: 20 };

/** Where the fixtures of a zone hang at first: two bars of twelve. KEY front left, FILL front right, BACK behind the talent, SET at the backdrop. */
export function defaultFixtures(): Fixture[] {
  const bars = [
    { from: -5.5, to: -0.5, up: 4.2, toCamera: 3.4, aimFrom: -1.6, aimTo: 0.4, aimToCamera: 0.3 },
    { from: 0.5, to: 5.5, up: 3.8, toCamera: 3.4, aimFrom: -0.4, aimTo: 1.6, aimToCamera: 0.3 },
    { from: -5, to: 5, up: 4.6, toCamera: -1.8, aimFrom: -2, aimTo: 2, aimToCamera: -0.2 },
    { from: -5.5, to: 5.5, up: 4.4, toCamera: -3.6, aimFrom: -5.5, aimTo: 5.5, aimToCamera: -4.8 },
  ];
  return bars.flatMap((bar) => Array.from({ length: FIXTURES }, (_, number) => {
    const row = Math.floor(number / (FIXTURES / 2)), share = (number % (FIXTURES / 2)) / (FIXTURES / 2 - 1);
    return {
      across: bar.from + (bar.to - bar.from) * share, up: bar.up + row * 0.35, toCamera: bar.toCamera + row * 0.6,
      aimAcross: bar.aimFrom + (bar.aimTo - bar.aimFrom) * share, aimToCamera: bar.aimToCamera,
    };
  }));
}

/** The camera's place and its three directions. */
function frame(camera: Camera): { eye: Point; right: Point; above: Point; ahead: Point } {
  const sineTurn = Math.sin(camera.turn), cosineTurn = Math.cos(camera.turn), sineTilt = Math.sin(camera.tilt), cosineTilt = Math.cos(camera.tilt);
  const eye: Point = [sineTurn * cosineTilt * camera.distance, 1 + sineTilt * camera.distance, cosineTurn * cosineTilt * camera.distance];
  return { eye, right: [cosineTurn, 0, -sineTurn], above: [-sineTurn * sineTilt, cosineTilt, -cosineTurn * sineTilt], ahead: [-sineTurn * cosineTilt, -sineTilt, -cosineTurn * cosineTilt] };
}
const dot = (first: Point, second: Point): number => first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
/** The pixels of one metre at a distance of one metre. */
const lens = (width: number, height: number): number => Math.min(width, height * 1.5) * 1.15;

/** Where a point of the studio stands on the canvas, and how far ahead of the camera it is. */
export function project(camera: Camera, width: number, height: number, point: Point): { left: number; top: number; far: number } {
  const { eye, right, above, ahead } = frame(camera);
  const offset: Point = [point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]];
  const far = Math.max(0.1, dot(offset, ahead)), scale = lens(width, height) / far;
  return { left: width / 2 + dot(offset, right) * scale, top: height / 2 - dot(offset, above) * scale, far };
}

/** The point at height `up` under a place of the canvas (undefined: the ray never reaches that height). */
export function onLevel(camera: Camera, width: number, height: number, left: number, top: number, up: number): Point | undefined {
  const { eye, right, above, ahead } = frame(camera);
  const sideways = (left - width / 2) / lens(width, height), upwards = (height / 2 - top) / lens(width, height);
  const ray: Point = [ahead[0] + right[0] * sideways + above[0] * upwards, ahead[1] + right[1] * sideways + above[1] * upwards, ahead[2] + right[2] * sideways + above[2] * upwards];
  const along = (up - eye[1]) / ray[1];
  if (!Number.isFinite(along) || along <= 0) return undefined;
  return [eye[0] + ray[0] * along, up, eye[2] + ray[2] * along];
}

/** The colour of a colour temperature, 3200 K (amber) … 5600 K (white), as `red, green, blue`. */
export function tint(kelvin: number): string {
  const share = Math.max(0, Math.min(1, (kelvin - 3200) / 2400));
  return [255, Math.round(178 + 62 * share), Math.round(105 + 135 * share)].join(', ');
}

/** Draws the studio, its light and its fixtures. `picked` is a fixture's number over all zones (zone × 24 + fixture). */
export function drawStudio(context: CanvasRenderingContext2D, width: number, height: number, camera: Camera, fixtures: Fixture[], lights: Light[], picked: number, ratio: number): void {
  const at = (point: Point) => project(camera, width, height, point);
  const path = (points: Point[]) => {
    context.beginPath();
    points.forEach((point, index) => { const { left, top } = at(point); if (index) context.lineTo(left, top); else context.moveTo(left, top); });
  };
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = '#05060a';
  context.fillRect(0, 0, width, height);
  // the floor, the backdrop and the grid lines of one metre
  path([[-HALF_WIDTH, 0, -HALF_DEPTH], [HALF_WIDTH, 0, -HALF_DEPTH], [HALF_WIDTH, 0, HALF_DEPTH], [-HALF_WIDTH, 0, HALF_DEPTH]]);
  context.fillStyle = '#12141b'; context.fill();
  path([[-HALF_WIDTH, 0, -HALF_DEPTH], [HALF_WIDTH, 0, -HALF_DEPTH], [HALF_WIDTH, CEILING - 1, -HALF_DEPTH], [-HALF_WIDTH, CEILING - 1, -HALF_DEPTH]]);
  context.fillStyle = '#171a24'; context.fill();
  context.strokeStyle = '#262a36'; context.lineWidth = ratio;
  for (let across = -HALF_WIDTH; across <= HALF_WIDTH; across++) { path([[across, 0, -HALF_DEPTH], [across, 0, HALF_DEPTH]]); context.stroke(); }
  for (let toCamera = -HALF_DEPTH; toCamera <= HALF_DEPTH; toCamera++) { path([[-HALF_WIDTH, 0, toCamera], [HALF_WIDTH, 0, toCamera]]); context.stroke(); }
  // the talent's desk and two heads, so that the light has something to fall on
  path([[-1.4, 0.8, 0.4], [1.4, 0.8, 0.4], [1.4, 0, 0.4], [-1.4, 0, 0.4]]);
  context.fillStyle = '#2b2f3c'; context.fill();
  for (const across of [-0.7, 0.7]) {
    const head = at([across, 1.35, 0]), size = lens(width, height) * 0.19 / head.far;
    context.fillStyle = '#3a3f4f';
    context.beginPath(); context.arc(head.left, head.top, size, 0, Math.PI * 2); context.fill();
    context.fillRect(head.left - size * 1.5, head.top + size, size * 3, size * 2.2);
  }
  // the light: each pool where its fixture aims, and its beam, added together
  context.globalCompositeOperation = 'lighter';
  fixtures.forEach((fixture, number) => {
    const light = lights[number]!;
    if (light.level <= 0.005) return;
    const colour = tint(light.kelvin), lamp = at([fixture.across, fixture.up, fixture.toCamera]);
    const onBackdrop = fixture.aimToCamera <= -HALF_DEPTH + 0.3;
    const pool = at([fixture.aimAcross, onBackdrop ? 2 : 0, fixture.aimToCamera]);
    const radius = lens(width, height) * 0.9 / pool.far;
    context.save();
    context.translate(pool.left, pool.top);
    if (!onBackdrop) context.scale(1, Math.max(0.2, Math.sin(camera.tilt)));
    const glow = context.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, `rgba(${colour}, ${0.16 * light.level})`);
    glow.addColorStop(1, `rgba(${colour}, 0)`);
    context.fillStyle = glow;
    context.beginPath(); context.arc(0, 0, radius, 0, Math.PI * 2); context.fill();
    context.restore();
    context.strokeStyle = `rgba(${colour}, ${(number === picked ? 0.5 : 0.05) * light.level})`;
    context.beginPath(); context.moveTo(lamp.left, lamp.top); context.lineTo(pool.left, pool.top); context.stroke();
  });
  context.globalCompositeOperation = 'source-over';
  // the fixtures, far ones first
  fixtures.map((fixture, number) => ({ number, place: at([fixture.across, fixture.up, fixture.toCamera]) })).sort((first, second) => second.place.far - first.place.far).forEach(({ number, place }) => {
    const light = lights[number]!, size = Math.max(3 * ratio, lens(width, height) * 0.09 / place.far);
    context.fillStyle = light.level > 0.005 ? `rgba(${tint(light.kelvin)}, ${0.25 + 0.75 * light.level})` : '#454a58';
    context.beginPath(); context.arc(place.left, place.top, size, 0, Math.PI * 2); context.fill();
    if (number === picked) { context.strokeStyle = '#f4902c'; context.lineWidth = 2 * ratio; context.beginPath(); context.arc(place.left, place.top, size + 3 * ratio, 0, Math.PI * 2); context.stroke(); context.lineWidth = ratio; }
  });
  // the aim of the picked fixture: the ring that is dragged
  const chosen = fixtures[picked];
  if (chosen) {
    const aim = at([chosen.aimAcross, chosen.aimToCamera <= -HALF_DEPTH + 0.3 ? 2 : 0, chosen.aimToCamera]);
    context.strokeStyle = '#f4902c'; context.lineWidth = 2 * ratio;
    context.beginPath(); context.arc(aim.left, aim.top, 7 * ratio, 0, Math.PI * 2); context.stroke();
    context.lineWidth = ratio;
  }
}
