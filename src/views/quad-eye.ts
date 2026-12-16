/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The eight-channel audio eye of the S482 audio monitor: four stereo pairs on one clock.
 *
 * Why: the user asked for it (user, 2026-12-16, with a drawing: "a variant of the audio eye … 8 channel … instead of
 * fading after 75 % they fade after 20 % and 4 of them draw simultaneously as 4 stereo pairs. Think about a swim lane
 * clock where you have 4 quadrants going around").
 *
 * - One turn is 60 s, 15 s for each quadrant. Four hands a quarter turn apart: 1/2 begins at the top at each minute
 *   (and so at the top of the hour), then 3/4 at the right, 5/6 at the foot and 7/8 at the left.
 * - Each hand has its colour: 1/2 red, 3/4 green, 5/6 blue, 7/8 orange (user, 2026-12-16, with a picture of a pool's
 *   pace clock: "red green blue and orange instead of all red"). The tokens --eye-hand1…4 are in web-router.css.
 * - Two swim lanes: the odd channel (1, 3, 5, 7) inside, the even channel (2, 4, 6, 8) outside.
 * - A trail is gone after 20 % of the turn (12 s), so the next pair draws over an empty lane.
 * - A stream with fewer channels has only the hands of its own pairs.
 *
 * Why a separate file: the other eyes draw all channels at one hand (scanalyzer-eye.ts). Both use eye-history.ts.
 */
import { EyeTrack, eyeTrack, eyeAngle, fadeTicks, QUAD_TURN_S, type EyeFlow } from './eye-history';

/** The part of the turn after which a trail is gone, and the number of its fade steps. */
const TRAIL = 0.2, FADE_STEPS = 12;
const TAU = Math.PI * 2;

/** Draws the eye of `flow` (null: an empty dial) into `canvas`, at the time `now` (unix s). */
export function drawQuadEye(canvas: HTMLCanvasElement, flow: EyeFlow | null, now = Date.now() / 1000): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, c0 = w / 2, k = w / 320;
  const cs = getComputedStyle(canvas);
  const ink = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
  const grid = ink('--eye-grid', 'rgba(255,255,255,0.22)'), odd = ink('--eye-ch1', '#fff'), even = ink('--eye-ch2', '#ffc478');
  const hands = ['#ff3b30', '#2fd158', '#4a9eff', '#ff9f1a'].map((d, i) => ink(`--eye-hand${i + 1}`, d));
  const outer = c0 - 4 * k, inner = 50 * k, lane = (outer - inner) / 2;
  const at = (a: number, r: number): [number, number] => [c0 + Math.cos(a) * r, c0 + Math.sin(a) * r];
  ctx.clearRect(0, 0, w, w);
  // The lanes and the four quadrants.
  ctx.lineWidth = Math.max(1, k);
  ctx.strokeStyle = grid;
  for (const r of [inner, inner + lane, outer]) { ctx.beginPath(); ctx.arc(c0, c0, r, 0, TAU); ctx.stroke(); }
  for (let q = 0; q < 4; q++) { const a = (q * TAU) / 4; ctx.beginPath(); ctx.moveTo(...at(a, inner)); ctx.lineTo(...at(a, outer)); ctx.stroke(); }
  if (!flow) return;
  const track = eyeTrack(flow, now);
  const pairs = Math.min(4, Math.ceil(track.channels / 2));
  for (let c = 0; c < Math.min(8, track.channels); c++) {
    const base = inner + lane * ((c % 2) + 0.5), reach = lane * 0.5;
    const group = EyeTrack.group(base, QUAD_TURN_S, 1.5);
    ctx.strokeStyle = c % 2 ? even : odd;
    ctx.lineWidth = 2;
    const quarter = (Math.floor(c / 2) * TAU) / 4;
    fadeTicks(ctx, FADE_STEPS, (path) => track.each(c, now, TRAIL * QUAD_TURN_S, group, (t, lo, hi) => {
      const p = path((now - t) / (TRAIL * QUAD_TURN_S));
      if (!p) return;
      const a = eyeAngle(t, QUAD_TURN_S) + quarter;
      p.moveTo(...at(a, base + lo * reach));
      p.lineTo(...at(a, base + Math.max(hi * reach, lo * reach + 0.8)));
    }));
  }
  // The hands, each with the numbers of its pair at its root.
  ctx.lineCap = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(23 * k)}px Helvetica, Arial, sans-serif`;
  for (let p = 0; p < pairs; p++) {
    const a = eyeAngle(now, QUAD_TURN_S) + (p * TAU) / 4;
    ctx.strokeStyle = ctx.fillStyle = hands[p];
    ctx.lineWidth = 3 * k;
    ctx.beginPath(); ctx.moveTo(...at(a, inner)); ctx.lineTo(...at(a, outer)); ctx.stroke();
    const two = 2 * p + 2 <= track.channels;
    ctx.fillText(two ? `${2 * p + 1}${2 * p + 2}` : `${2 * p + 1}`, ...at(a, inner - 18 * k));
  }
}
