/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Scanalyzer Audio Eye: the radial drawing of an MXL ring buffer on a canvas.
 *
 * Why a separate file: the eye drawing is a job of its own, with its own state (the PTP turn of each eye and the
 * theme colours). data-stream-view.ts uses it for the big eye, the receiver eyes and the input rings.
 */

/** The age in s after which the ring audio is gone. The audio fades out with age after the write head passes. */
const FADE_S = 8;
/** The number of fade steps between new audio and gone. */
const FADE_STEPS = 16;

/**
 * Draws ring eyes and keeps their state.
 *
 * Why: each eye turns onto PTP time with an eased turn. The eye must keep that turn between frames.
 */
export class ScanalyzerEye {
  /** Keeps the default ring length in frames. Why: a flow without buffer_length uses it. */
  constructor(private readonly ringCapacity: number) {}

  /** The turn of each eye onto PTP time (see draw), by canvas and flow. */
  private ptpTurns = new Map<string, number>();

  /**
   * Gives the turn that puts the write head of a ring at PTP now. PTP is TAI, 37 s ahead of UTC (the clock of this
   * machine, NTP-disciplined). The period of the ring is its own length. The turn eases toward the target, the shorter
   * way round.
   */
  private ptpTurn(key: string, writeHead: number, len: number, sr: number): number {
    const TAU = Math.PI * 2;
    const period = len / sr;
    const ptp = Date.now() / 1000 + 37;
    const target = ((ptp % period) / period) * TAU - (writeHead / len) * TAU;
    const prev = this.ptpTurns.get(key);
    if (prev === undefined) { this.ptpTurns.set(key, target); return target; }
    const d = Math.atan2(Math.sin(target - prev), Math.cos(target - prev));
    // A big step (a new flow on this canvas, a restarted ring) snaps. Small steps ease slowly. The write head moves in
    // bursts (a block, a poll) while PTP moves each frame, so the target saw-tooths by the time of a block. At 15 % a
    // frame, the full ring shook (user, 2026-12-07: "as this grows it is jiggling"). After approx. 1 s, only the
    // steady offset of the two clocks stays.
    const next = Math.abs(d) > 0.5 ? target : prev + d * 0.02;
    this.ptpTurns.set(key, next);
    return next;
  }

  /**
   * Draws the radial view of a real MXL ring buffer. The dial does not turn: buffer position 0 is at 3 o'clock,
   * clockwise. Only the data and the heads move. Each channel is a concentric band (stacked, thinner with more
   * channels), drawn from the min/max bins of the flow. There are two heads: the buffer write head and the meter read
   * head.
   *
   * Why: the Scanalyzer eye shows where the audio is in the ring and where the meters read it.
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
    // Small dials (ring buffer cards) keep space for the fixed-size scale labels.
    // Whole-second rings put their numbers in the hub, so the bands go out to the bezel.
    const hubLabels = !(flow?.packet_frames && flow.buffer_length / flow.packet_frames <= 64);
    const rOuter = hubLabels
      ? Math.min(w, h) / 2 - (T.faceMid ? 18 : 15) * k
      : Math.min((T.faceMid && !compact ? 184 : 198) * k, w / 2 - 32);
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

    // A fixed dial: buffer position 0 at 3 o'clock, clockwise. Only the data and the heads move.
    const len = flow?.buffer_length || this.ringCapacity;
    const rot = 0;

    const nCh = flow ? Math.max(1, flow.channel_count || flow.channels?.length || 1) : 2;
    const bandH = (rOuter - rInner) / nCh;

    // 1. The band outlines and the 1 s spokes of buffer position (small eyes: none, only tracks and heads).
    const sr = flow?.sample_rate || 48000;
    ctx.save();
    if (!compact) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = gridCol;
    for (let c = 0; c <= nCh; c++) {
      ctx.beginPath();
      ctx.arc(cx, cy, rInner + c * bandH, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Spokes: one for each second, or one for each packet for a test-point ring (10 x packet time).
    // Packet spokes only when the ring is a few packets (10 x packet). A long ring
    // (AoIP test points: 10 s of 1 ms packets) keeps one spoke for each second.
    const pkt = flow?.packet_frames && flow.buffer_length / flow.packet_frames <= 64 ? flow.packet_frames : 0;
    const dur = flow ? (flow.buffer_length / sr) : 10;
    // A hard limit: do not draw more spokes and labels than a person can read around the ring.
    const secs = Math.min(64, pkt ? Math.max(1, Math.round(flow.buffer_length / pkt)) : Math.max(1, Math.round(dur)));
    const spokeLabel = (s: number) => {
      if (!pkt) return `${s}`;
      const ms = (s * pkt * 1000) / sr;
      return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${+ms.toFixed(ms < 10 ? 2 : 1)}ms`;
    };
    for (let s = 0; s < secs; s++) {
      const a = (s / secs) * Math.PI * 2 + rot;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (rInner - 4 * k), cy + Math.sin(a) * (rInner - 4 * k));
      ctx.lineTo(cx + Math.cos(a) * (rOuter + 6 * k), cy + Math.sin(a) * (rOuter + 6 * k));
      ctx.strokeStyle = s === 0 ? T.zero : T.spoke;
      ctx.lineWidth = s === 0 ? 2 : 1;
      ctx.stroke();
      if (!compact) {
        // Whole seconds are in the hub, as on a clock face. Packet times stay outside the ring.
        const lr = pkt ? Math.min(rOuter + 17 * k, w / 2 - 17) : rInner - 14 * k;
        ctx.font = s === 0 ? 'bold 11px monospace' : '9px monospace';
        ctx.fillStyle = s === 0 ? T.zero : T.label;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spokeLabel(s), cx + Math.cos(a) * lr, cy + Math.sin(a) * lr);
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

    // Each eye is on PTP time (user, 2026-12-03: "all of the eyes synchronized with PTP … at the 10 second mark
    // all the play heads align"). The dial stays fixed. 0 at 3 o'clock is each whole PTP period of the ring
    // (10 s rings: each PTP second that ends in 0). The data and heads of the flow turn so that its write head is
    // at PTP now. The turn is the own offset of the flow, eased, so that the data does not jump between polls.
    const dRot = this.ptpTurn(`${canvas.id}|${flow.flow_id ?? ''}`, flow.write_head, len, sr);

    // 2. The real min/max bins of each channel, stacked from outer (ch1) to inner (chN).
    ctx.save();
    ctx.lineWidth = compact ? 1 : 1.3;
    for (let c = 0; c < nCh; c++) {
      const ch = flow.channels?.[c];
      if (!ch || !ch.max) continue;
      const bins = ch.max.length;
      const base = rOuter - (c + 0.5) * bandH;
      const reach = bandH * 0.5;
      ctx.strokeStyle = chCols[c % chCols.length];
      // Solid (user, 2026-12-13: "the eye should be solid"): each bin's tick is as wide as its share of the circle,
      // so the ticks touch and the band reads as one filled envelope, not a ring of dots.
      ctx.lineCap = 'butt';
      ctx.lineWidth = Math.max(compact ? 1 : 1.3, ((Math.PI * 2 * base) / bins) * 1.15);
      // The audio fades with age behind the write head and is gone FADE_S after it was written,
      // so the ring is empty when the write head comes back around.
      const paths: Path2D[] = Array.from({ length: FADE_STEPS }, () => new Path2D());
      for (let b = 0; b < bins; b++) {
        const mx = Math.max(-1, Math.min(1, ch.max[b] || 0));
        const mn = Math.max(-1, Math.min(1, ch.min[b] || 0));
        if (mx === 0 && mn === 0) continue;
        const pos = ((b + 0.5) / bins) * len;
        const age = (((flow.write_head - pos) % len) + len) % len / sr;
        const step = Math.floor((age / FADE_S) * FADE_STEPS);
        if (step >= FADE_STEPS) continue;
        const a = ((b + 0.5) / bins) * Math.PI * 2 + dRot;
        const r0 = base + mn * reach;
        const r1 = base + Math.max(mx * reach, mn * reach + 0.6);
        paths[step].moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        paths[step].lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      }
      paths.forEach((path, i) => {
        ctx.globalAlpha = 1 - i / FADE_STEPS;
        ctx.stroke(path);
      });
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    const wA = (flow.write_head / len) * Math.PI * 2 + dRot;
    const mA = (flow.meter_head / len) * Math.PI * 2 + dRot;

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
        let t = ln;
        while (t.length > 3 && ctx.measureText(t).width > half * 2) t = t.slice(0, -2) + '…';
        ctx.fillText(t, cx, cy + y);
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
