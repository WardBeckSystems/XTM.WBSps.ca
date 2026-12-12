/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The intercom in the place (user, 2026-12-12: "i would like to see the intercom panels and turrets in the
 * visualizer"): the eight M7886 announcer turrets (STN n) and the eight M7880 line panels (PNL n) of the INTERCOM tab
 * (COMS.WBSps.ca), drawn on the floor as small desk boxes.
 *
 *   a turret   on its talent's mark when the placement gives one (Placements.WBSps.ca, a patch row's box "M7886 n"),
 *              else at the production desk. Its lamp is its M755 tally: green while its mic is on, yellow while it
 *              talks back, white while off; the box glows while its mix carries sound.
 *   a panel    at the production desk, beside the turrets left over; its lamp green while its own voice (PNL n on
 *              the matrix) is there.
 *
 * The production desk is a row across the near edge of the place (the camera's side). Polls /api/coms only while the
 * set is on screen (coms.watch).
 */

import type { Draw, Place, V3 } from './set';
import { box } from './props';
import { patchOf } from './pick';
import { coms, LINES } from '../../../COMS.WBSps.ca/web/coms';

const LIVE_DB = -50;
const TALLY = { mic: '#22c55e', talkback: '#facc15', off: '#f5f5f0' };

interface Gear { kind: 'STN' | 'PNL'; n: number; X: number; Z: number; name: string }

/** the turrets on their talent's marks in this place: n → [pan x, pan y, the talent] */
function marks(place: Place): Map<number, [number, number, string]> {
  const [rack, key] = place.store ? place.store.split('.') : ['venue', place.key];
  const out = new Map<number, [number, number, string]>();
  for (const r of patchOf(rack!, key!)) {
    const n = Number(/^M7886\s+(\d+)/.exec(r.box ?? '')?.[1]);
    if (n >= 1 && n <= 8 && !out.has(n)) out.set(n, [r.x, r.y, r.name]);
  }
  return out;
}

const cache = new WeakMap<Place, Gear[]>();
/** where each turret and panel stands in the place (metres) */
function gearOf(place: Place): Gear[] {
  const was = cache.get(place);
  if (was) return was;
  const m = marks(place), gear: Gear[] = [];
  for (const [n, [x, y, name]] of m) { const [X, Z] = place.toWorld(x, y); gear.push({ kind: 'STN', n, X, Z, name }); }
  // the desk: the rest in one row across the near edge of what shows
  const desk: Gear[] = [
    ...LINES.filter((n) => !m.has(n)).map((n) => ({ kind: 'STN' as const, n, X: 0, Z: 0, name: `STN ${n}` })),
    ...LINES.map((n) => ({ kind: 'PNL' as const, n, X: 0, Z: 0, name: `PNL ${n}` })),
  ];
  const xs = place.fit.map((p) => p[0]), zs = place.fit.map((p) => p[2]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const span = (x1 - x0) * 0.7, step = span / Math.max(1, desk.length - 1);
  desk.forEach((g, i) => { g.X = (x0 + x1) / 2 - span / 2 + i * step; g.Z = z0 + (z1 - z0) * 0.04; });
  gear.push(...desk);
  cache.set(place, gear);
  return gear;
}

/** Paint the turrets and panels; `depth` is a point's distance from the camera (far ones first). */
export function drawComsGear(d: Draw, place: Place, depth: (v: V3) => number): void {
  const s = coms.s, on = coms.online, { g, dpr, c } = d;
  const gear = gearOf(place).map((o) => ({ o, z: depth([o.X, 0, o.Z]) })).sort((a, b) => b.z - a.z);
  // a unit as big as the place's own columns, so a stadium's still shows
  const w = place.r * 1.5, dz = w * 0.7;
  for (const { o } of gear) {
    const y0 = place.ground?.(o.X, o.Z) ?? 0;
    let lamp: string, glow = 0;
    if (o.kind === 'STN') {
      const t = s.stn[o.n - 1];
      lamp = !on || !t ? c.off : t.talkback ? TALLY.talkback : t.mic ? TALLY.mic : TALLY.off;
      glow = on && t && t.dbfs > LIVE_DB ? Math.min(1, (t.dbfs - LIVE_DB) / 50) : 0;
    } else {
      const lv = s.src_dbfs[`PNL${o.n}`] ?? -120;
      lamp = on && lv > LIVE_DB ? TALLY.mic : c.off;
      glow = on && lv > LIVE_DB ? Math.min(1, (lv - LIVE_DB) / 50) : 0;
    }
    // the turret sloped toward its talent (a low box, a taller back), the panel upright
    const h = o.kind === 'STN' ? w * 0.35 : w * 0.8;
    g.shadowColor = c.live; g.shadowBlur = glow * 16 * dpr;
    box(d, o.X, o.Z, w, dz, y0, h, '#24272b', c.spk, glow > 0 ? c.live : c.off);
    g.shadowBlur = 0;
    // the lamp on its front, the name above
    const [lx, ly] = d.P([o.X, y0 + h * 0.6, o.Z - dz / 2]), m = d.ppm([o.X, y0 + h, o.Z]);
    g.beginPath(); g.arc(lx, ly, Math.max(2 * dpr, w * m * 0.12), 0, Math.PI * 2);
    g.fillStyle = lamp; g.fill(); g.strokeStyle = '#000'; g.lineWidth = dpr * 0.6; g.stroke();
    const [tx, ty] = d.P([o.X, y0 + h, o.Z]);
    g.fillStyle = c.ink; g.font = d.font(Math.min(13 * dpr, w * m * 0.45)); g.textAlign = 'center'; g.textBaseline = 'bottom';
    g.fillText(o.kind === 'STN' ? `M7886 ${o.n}` : `M7880 ${o.n}`, tx, ty - 2 * dpr);
    if (o.kind === 'STN' && o.name !== `STN ${o.n}`) { g.textBaseline = 'top'; g.fillText(o.name, lx, ly + w * m * 0.2); }
  }
}

/** poll the intercom while the canvas shows */
export function watchComsGear(el: Element): void { coms.watch(el); }
