/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The swim-lane audio flux capacitor: each stereo pair has a hand of its own on one clock (the S482, and each eye of more than two
 * channels).
 *
 * Why: the user asked for it (user, 2026-12-16, with a drawing: "a variant of the audio eye … 8 channel … instead of
 * fading after 75 % they fade after 20 % and 4 of them draw simultaneously as 4 stereo pairs. Think about a swim lane
 * clock where you have 4 quadrants going around").
 *
 * - One turn is 60 s, shared by the hands: 15 s each for four pairs, 20 s each for three (6 channels: thirds). Four hands a quarter turn apart: 1/2 begins at the top at each minute
 *   (and so at the top of the hour), then 3/4 at the left, 5/6 at the foot and 7/8 at the right: the hands turn
 *   clockwise, so 3/4 follows 1/2 to the top (user, 2026-12-17: "the 78 and 34 need to change places").
 * - Each hand has its colour: 1/2 red, 3/4 green, 5/6 blue, 7/8 orange (user, 2026-12-16, with a picture of a pool's
 *   pace clock: "red green blue and orange instead of all red"). The tokens --eye-hand1…4 are in web-router.css.
 * - Two swim lanes: the odd channel (1, 3, 5, 7) inside, the even channel (2, 4, 6, 8) outside. The left (odd) channel
 *   draws in its hand's colour, the right stays white (user, 2026-12-17).
 * - A trail is gone after 80 % of the way to the next hand (12 s with four hands, 16 s with three), so the next pair draws over an empty lane.
 * - The count of hands is the rule of fluxLanes (flux-history.ts): one a pair (three for 6 channels), up to eight; two channels a hand.
 * - A stream with fewer channels has only the hands of its own pairs.
 *
 * Why a separate file: the other eyes draw all channels at one hand (flux-capacitor.ts). Both use flux-history.ts.
 */
import { FluxTrack, fluxTrack, fluxAngle, fluxLanes, fadeTicks, fitText, QUAD_TURN_S, type FluxFlow } from './flux-history';

/** The part of the way to the next hand after which a trail is gone, and the number of its fade steps. */
const TRAIL = 0.8, FADE_STEPS = 12;
const TAU = Math.PI * 2;

/**
 * Draws the eye of `flow` (null: an empty dial) into `canvas`, at the time `now` (unix s). `over`: it draws over what is
 * there (the dial face of flux-capacitor.ts), with this text in the hub.
 */
export function drawQuadFlux(canvas: HTMLCanvasElement, flow: FluxFlow | null, now = Date.now() / 1000, over: string | null = null): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, c0 = w / 2, k = w / 320;
  if (!w) return; // not laid out yet
  const cs = getComputedStyle(canvas);
  const ink = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
  const grid = ink('--eye-grid', 'rgba(255,255,255,0.22)'), right = ink('--eye-ch1', '#fff');
  const hands = ['#ff3b30', '#2fd158', '#4a9eff', '#ff9f1a'].map((d, i) => ink(`--eye-hand${i + 1}`, d));
  const n = flow ? Math.max(1, flow.channel_count || flow.channels?.length || 1) : 8;
  const many = fluxLanes(Math.max(3, n)), { hands: turns, per } = many;
  const outer = c0 - (over === null ? 4 : 13) * k, inner = (over === null ? 50 : 62) * k, lane = (outer - inner) / per;
  const at = (a: number, r: number): [number, number] => [c0 + Math.cos(a) * r, c0 + Math.sin(a) * r];
  if (over === null) ctx.clearRect(0, 0, w, w);
  // The lanes and the share of each hand.
  ctx.lineWidth = Math.max(1, k);
  ctx.strokeStyle = grid;
  for (let i = 0; i <= per; i++) { ctx.beginPath(); ctx.arc(c0, c0, inner + i * lane, 0, TAU); ctx.stroke(); }
  for (let q = 0; q < turns; q++) { const a = (q * TAU) / turns; ctx.beginPath(); ctx.moveTo(...at(a, inner)); ctx.lineTo(...at(a, outer)); ctx.stroke(); }
  if (!flow) return;
  const track = fluxTrack(flow, now);
  const trail = (TRAIL * QUAD_TURN_S) / turns;
  for (let c = 0; c < track.channels; c++) {
    const base = inner + lane * ((c % per) + 0.5), reach = lane * 0.5;
    const group = FluxTrack.group(base, QUAD_TURN_S, 1.5);
    ctx.strokeStyle = c % 2 ? right : hands[Math.floor(c / per) % hands.length];
    ctx.lineWidth = 2;
    const quarter = -(Math.floor(c / per) * TAU) / turns;
    fadeTicks(ctx, FADE_STEPS, (path) => track.each(c, now, trail, group, (t, lo, hi) => {
      const p = path((now - t) / trail);
      if (!p) return;
      const a = fluxAngle(t, QUAD_TURN_S) + quarter;
      p.moveTo(...at(a, base + lo * reach));
      p.lineTo(...at(a, base + Math.max(hi * reach, lo * reach + 0.8)));
    }));
  }
  // The hands, each with the numbers of its pair at its root.
  ctx.lineCap = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let p = 0; p < many.used; p++) {
    const a = fluxAngle(now, QUAD_TURN_S) - (p * TAU) / turns;
    ctx.strokeStyle = ctx.fillStyle = hands[p % hands.length];
    ctx.lineWidth = 3 * k;
    ctx.beginPath(); ctx.moveTo(...at(a, inner)); ctx.lineTo(...at(a, outer)); ctx.stroke();
    const first = p * per + 1, last = Math.min(track.channels, first + per - 1);
    const pair = last === first ? `${first}` : last < 10 && per === 2 ? `${first}${last}` : `${first}-${last}`;
    // A long label (17-20) is smaller and farther in, so that it is clear of its hand and of the hub text.
    const long = pair.length > 2;
    ctx.font = `700 ${Math.round((long ? 10 : turns > 4 || over !== null ? 15 : 23) * k)}px Helvetica, Arial, sans-serif`;
    ctx.fillText(pair, ...at(a, inner - (long ? 17 : over === null ? 18 : 12) * k));
  }
  // The name and the format in the hub.
  (over ?? '').split(' · ').filter(Boolean).slice(0, 2).forEach((line, i) => {
    ctx.fillStyle = ink('--eye-label', '#94a3b8');
    ctx.font = `${i ? '' : 'bold '}${Math.round(7 * k)}px monospace`;
    ctx.fillText(fitText(ctx, line, 2 * (inner - (turns > 4 ? 31 : 24) * k)), c0, c0 + (i ? 5 : -5) * k);
  });
}
