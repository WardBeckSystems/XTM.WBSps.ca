/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Audio Flux Capacitor: the radial drawing of an MXL ring buffer on a canvas.
 *
 * One turn is 15 s by the UTC clock, with 0 at the top: the hand is at the top at the top of the hour, and at :00, :15,
 * :30 and :45 (user, 2026-12-16). flux-history.ts keeps the 15 s and gives the angles.
 *
 * Why a separate file: the eye drawing is a job of its own, with its own state (the theme colours).
 * data-stream-view.ts uses it for the big eye, the eye of the MXL face and the input rings.
 */

import { FluxTrack, fluxTrack, fluxAngle, fluxLanes, fadeTicks, fitText, FLUX_TURN_S } from './flux-history';
import { drawQuadFlux } from './quad-flux';

/** The age in s after which the audio is gone: 75 % of the turn. The audio fades out with age after the hand passes. */
const FADE_S = 0.75 * FLUX_TURN_S;
/** The number of fade steps between new audio and gone. */
const FADE_STEPS = 16;

/** Draws the audio flux capacitors. */
export class FluxCapacitor {
  /**
   * Draws the radial view of a real MXL ring buffer. The dial does not turn: second 0 is at the top,
   * clockwise. Only the data and the heads move. One or two channels are concentric bands; more are
   * swim lanes (quad-flux.ts), drawn from the min/max bins of the flow. There are two heads: the buffer write head and the meter read
   * head.
   *
   * Why: the Audio Flux Capacitor shows where the audio is in the ring and where the meters read it.
   * `compact` draws a small eye with no labels. `label` is the flow line in the hub, or the reason for an idle eye.
   */
  draw(
    canvas: HTMLCanvasElement,
    flow: any | null,
    isMcDark = false,
    isMcLight = false,
    isWbsCa = false,
    compact = false,
    label: string
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const k = w / 440;

    // The colours come from the --eye-* tokens of the active theme (css/skins/data-themes.css).
    const T = this.eyeTheme(canvas);
    // With a dial face, the scale labels are inside the face, so the bands move in a little.
    // The bands are wide: from just outside the hub (flow line + pointer) to just inside the scale labels.
    // The seconds are in the hub, so the bands go out to the bezel.
    const rOuter = Math.min(w, h) / 2 - (T.faceMid ? 18 : 15) * k;
    const rInner = (compact ? 56 : 76) * k;
    const gridCol = T.grid;
    const writeCol = T.write;
    const meterCol = T.meter;
    const chCols = [T.ch1, T.ch2];

    ctx.clearRect(0, 0, w, h);

    // 0. The dial face in the active meter skin: a lamp-lit face in a dark bezel.
    if (T.faceMid) {
      const rFace = Math.min(w, h) / 2 - 3 * k;
      const ly = cy + (T.faceLightY - 0.5) * 2 * rFace;
      const face = ctx.createRadialGradient(cx, ly, 0, cx, ly, rFace * 1.35);
      face.addColorStop(0, T.faceHi);
      face.addColorStop(0.5, T.faceMid);
      face.addColorStop(1, T.faceLo);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rFace, 0, Math.PI * 2);
      ctx.fillStyle = face;
      ctx.fill();
      ctx.lineWidth = Math.max(2, 5 * k);
      ctx.strokeStyle = T.bezel;
      ctx.stroke();
      ctx.restore();
    }

    const nCh = flow ? Math.max(1, flow.channel_count || flow.channels?.length || 1) : 2;
    // More than one pair: swim lanes, two channels a hand (the rule of fluxLanes).
    if (flow && fluxLanes(nCh).hands > 1) {
      drawQuadFlux(canvas, flow, undefined, compact ? '' : label);
      return;
    }
    const bandH = (rOuter - rInner) / nCh;

    // 1. The band outlines and the spokes of the 15 seconds (small eyes: none, only tracks and heads).
    const sr = flow?.sample_rate || 48000;
    const len = flow?.buffer_length || 10 * sr;
    ctx.save();
    if (!compact) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = gridCol;
    for (let c = 0; c <= nCh; c++) {
      ctx.beginPath();
      ctx.arc(cx, cy, rInner + c * bandH, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let s = 0; s < FLUX_TURN_S; s++) {
      const a = fluxAngle(s, FLUX_TURN_S);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (rInner - 4 * k), cy + Math.sin(a) * (rInner - 4 * k));
      ctx.lineTo(cx + Math.cos(a) * (rOuter + 6 * k), cy + Math.sin(a) * (rOuter + 6 * k));
      ctx.strokeStyle = s === 0 ? T.zero : T.spoke;
      ctx.lineWidth = s === 0 ? 2 : 1;
      ctx.stroke();
      if (!compact) {
        // The seconds are in the hub, as on a clock face.
        const lr = rInner - 14 * k;
        ctx.font = s === 0 ? 'bold 11px monospace' : '9px monospace';
        ctx.fillStyle = s === 0 ? T.zero : T.label;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${s}`, cx + Math.cos(a) * lr, cy + Math.sin(a) * lr);
      }
    }
    }
    ctx.restore();

    if (!flow) {
      ctx.save();
      ctx.fillStyle = T.label;
      ctx.font = `${compact ? 9 : 13}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Idle: show the reason from the caller (none for the input rings). The hub stays blank.
      const why = label.split(' · ')[0];
      if (why) ctx.fillText(compact ? why : why.toUpperCase(), cx, cy);
      ctx.restore();
      return;
    }

    const now = Date.now() / 1000;
    const track = fluxTrack(flow, now);

    // 2. The real min/max bins of each channel, stacked from outer (ch1) to inner (chN).
    ctx.save();
    for (let c = 0; c < nCh; c++) {
      const base = rOuter - (c + 0.5) * bandH;
      const reach = bandH * 0.5;
      ctx.strokeStyle = chCols[c % chCols.length];
      // Solid (user, 2026-12-13: "the eye should be solid"): each tick is as wide as its share of the circle,
      // so the ticks touch and the band reads as one filled envelope, not a ring of dots.
      const group = FluxTrack.group(base, FLUX_TURN_S, 1.3);
      ctx.lineCap = 'butt';
      ctx.lineWidth = Math.max(1.3, ((Math.PI * 2 * base * 0.025 * group) / FLUX_TURN_S) * 1.15);
      // The audio fades with age behind the hand and is gone before the hand comes back around.
      fadeTicks(ctx, FADE_STEPS, (path) => track.each(c, now, FADE_S, group, (t, lo, hi) => {
        const p = path((now - t) / FADE_S);
        if (!p) return;
        const a = fluxAngle(t, FLUX_TURN_S);
        const r0 = base + lo * reach, r1 = base + Math.max(hi * reach, lo * reach + 0.6);
        p.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        p.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      }));
    }
    ctx.restore();

    // The write hand is the clock. The meter hand is behind it by what the meters lag.
    const wA = fluxAngle(now, FLUX_TURN_S);
    const mA = fluxAngle(now - ((((flow.write_head - flow.meter_head) % len) + len) % len) / sr, FLUX_TURN_S);

    // 3. The meter read head: an arm across the bands and a pointer at the centre.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = meterCol;
    ctx.lineWidth = compact ? 1.5 : 2.2;
    ctx.shadowColor = meterCol;
    ctx.shadowBlur = (compact ? 4 : 10) * T.glow;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(mA) * (rInner - 6 * k), cy + Math.sin(mA) * (rInner - 6 * k));
    ctx.lineTo(cx + Math.cos(mA) * (rOuter + 14 * k), cy + Math.sin(mA) * (rOuter + 14 * k));  // A little longer than the write head.
    ctx.stroke();
    const rp = compact ? 14 : 28 * k;
    ctx.translate(cx, cy);
    ctx.rotate(mA);
    ctx.beginPath();
    ctx.moveTo(rp, 0);
    ctx.lineTo(-rp * 0.65, -rp * 0.65);
    ctx.lineTo(-rp * 0.38, 0);
    ctx.lineTo(-rp * 0.65, rp * 0.65);
    ctx.closePath();
    ctx.fillStyle = meterCol;
    ctx.fill();
    if (T.faceMid) {
      // The needle hub, as on the meter.
      ctx.beginPath();
      ctx.arc(0, 0, rp * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = T.bezel;
      ctx.fill();
    }
    ctx.restore();

    // 3b. The flow line in the hub, under the pointer: the name, then the format.
    if (!compact && label) {
      const parts = label.split(' · ');
      const lines = [parts[0], parts.slice(1).join(' · ')].filter(Boolean);
      ctx.save();
      ctx.fillStyle = T.label;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((ln, i) => {
        // Keep it inside the ring of second numbers in the hub (rInner - 14k).
        const y = (24 + i * 12) * k;
        const half = Math.sqrt(Math.max(0, (rInner - 22 * k) ** 2 - (y + 5 * k) ** 2));
        ctx.font = `${i === 0 ? 'bold ' : ''}${Math.round(9 * k)}px monospace`;
        ctx.fillText(fitText(ctx, ln, half * 2), cx, cy + y);
      });
      ctx.restore();
    }

    // 4. The buffer write head: an arm with a glowing tip.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = writeCol;
    ctx.lineWidth = compact ? 1.8 : 3.2;
    ctx.shadowColor = writeCol;
    ctx.shadowBlur = (compact ? 4 : 9) * T.glow;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(wA) * (rInner - 6 * k), cy + Math.sin(wA) * (rInner - 6 * k));
    ctx.lineTo(cx + Math.cos(wA) * (rOuter + 6 * k), cy + Math.sin(wA) * (rOuter + 6 * k));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + Math.cos(wA) * (rOuter + 6 * k), cy + Math.sin(wA) * (rOuter + 6 * k), compact ? 2.5 : 5.2, 0, Math.PI * 2);
    ctx.fillStyle = T.tip;
    ctx.fill();
    ctx.restore();
  }

  /** The theme colours, by the body class. */
  private eyeThemeCache: { key: string; t: { [k: string]: any } } | null = null;

  /** Gives the eye colours from the --eye-* CSS tokens of the theme. Why: it reads them again only when the theme class changes. */
  private eyeTheme(el: Element): { [k: string]: any } {
    const key = document.body.className;
    if (this.eyeThemeCache && this.eyeThemeCache.key === key) return this.eyeThemeCache.t;
    const cs = getComputedStyle(el);
    const v = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
    const t = {
      grid: v('--eye-grid', '#0e2338'),
      spoke: v('--eye-spoke', '#112942'),
      zero: v('--eye-zero', '#ef4444'),
      label: v('--eye-label', '#94a3b8'),
      ch1: v('--eye-ch1', 'rgba(34,197,94,0.9)'),
      ch2: v('--eye-ch2', 'rgba(56,189,248,0.9)'),
      write: v('--eye-write', '#f97316'),
      tip: v('--eye-tip', '#ff2810'),
      meter: v('--eye-meter', '#d946ef'),
      glow: parseFloat(v('--eye-glow', '1')),
      // The meter face (empty = no face, a transparent canvas).
      faceHi: v('--eye-face-hi', ''),
      faceMid: v('--eye-face-mid', ''),
      faceLo: v('--eye-face-lo', ''),
      faceLightY: parseFloat(v('--eye-face-light-y', '0.38')),
      bezel: v('--eye-bezel', '#0b0c0e'),
    };
    this.eyeThemeCache = { key, t };
    return t;
  }
}
