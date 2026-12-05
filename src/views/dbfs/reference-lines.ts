/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
import type { DbfsView } from '../dbfs-view';
import type { ScopeLayout } from './layout';
import { hintOf, type GridLevel } from './grid-levels';

/* Loudness target zone and the solid reference lines + left-margin labels drawn over the traces. */

/**
 * Orange zone: where the POD-22's VU RANGE is (user, 2026-12-05: "the orange range should be where the vu meter range
 * currently is. so as the DR dynamic range changes, the orange loudness bar moves with the DR"): PR (−42) up to 0 VU,
 * 0 VU in dBFS from what the DR reads (−18 dBFS at +4 dBu; src/audio/engine/reference.ts).
 */
const VU_RANGE_DB = 42;
export function zeroVuDbfs(): number {
  // the DR's own reading (src/views/xtm-view.ts): CARD IN / SYST OUT sensitivity, or the McCurdy attenuator
  const m = (window as any).xtmModel;
  if (!m?.lvlDb) return -18;
  const sens: number = m.mode === 'A' ? m.lvlDb(m.a.lvl) : m.mode === 'D' ? m.lvlDb(m.d.lvl) : m.getMcCurdySensitivityDb();
  // SYST OUT reads in dBFS (0 VU at it), the rest in dBu (+4 dBu = −18 dBFS)
  return m.mode === 'D' ? sens : -18 + (sens - 4);
}
export function drawLoudnessZone(ctx: CanvasRenderingContext2D, L: ScopeLayout, mc: boolean): void {
  const top = zeroVuDbfs();
  const zTop = L.dbToY(top), zBot = L.dbToY(top - VU_RANGE_DB);
  ctx.save();
  ctx.fillStyle = mc ? 'rgba(249, 115, 22, 0.08)' : 'rgba(249, 115, 22, 0.06)';
  ctx.fillRect(L.padL, zTop, L.plotW, zBot - zTop);
  // a solid top and bottom threshold (user, 2026-12-05: "it should be a more solid top threshold and bottom
  // threshold"): 0 VU and PR as firm orange lines across the plot
  ctx.strokeStyle = mc ? 'rgba(249, 115, 22, 0.85)' : 'rgba(249, 115, 22, 0.7)';
  ctx.lineWidth = 1.5 * L.dpr;
  ctx.setLineDash([]);
  ctx.beginPath();
  for (const y of [zTop, zBot]) {
    const yy = Math.round(y) + 0.5;
    ctx.moveTo(L.padL, yy);
    ctx.lineTo(L.padL + L.plotW, yy);
  }
  ctx.stroke();
  ctx.restore();
}

/** Solid Reference Lines OVER the Graph: Subtle, Elegant & Less Intense. */
export function drawReferenceLines(v: DbfsView, ctx: CanvasRenderingContext2D, L: ScopeLayout, grid: GridLevel[], mc: boolean): void {
  const { dpr, padL, plotW, dbToY } = L;
  ctx.save();
  ctx.font = `700 ${L.scaleFont}px ui-monospace, "SF Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.setLineDash([]); // 100% Solid Lines

  // Short graphs (e.g. phone in landscape): thin the grid so labels never overlap.
  // Important (bold) lines win first; ordinary lines are kept only where there is room,
  // and a skipped ordinary line is dropped entirely (line + label).
  const minGap = L.scaleFont * 1.25;
  const keptY: number[] = [];
  const showLabel = new Set<number>();
  const ranked = [...grid].sort((p, q) => Number(q.bold) - Number(p.bold));
  for (const g of ranked) {
    const yy = dbToY(g.db);
    if (keptY.every(k => Math.abs(k - yy) >= minGap)) { keptY.push(yy); showLabel.add(g.db); }
  }

  grid.forEach(g => {
    const y = Math.round(dbToY(g.db));
    const isLimeLine = (g.db === -20);
    if (!showLabel.has(g.db) && !g.bold && !isLimeLine) return; // no room: skip this ordinary line

    ctx.save();
    ctx.setLineDash([]); // Solid lines
    ctx.strokeStyle = isLimeLine && v.isHoveringLime ? '#4ade80' : g.lineCol;
    ctx.lineWidth = isLimeLine ? (v.isHoveringLime ? 2.0 * dpr : 1.2 * dpr) : 1.0 * dpr;

    if (isLimeLine && v.isHoveringLime && !mc) {
      ctx.shadowColor = 'rgba(74, 222, 128, 0.8)';
      ctx.shadowBlur = 6 * dpr;
    }

    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    ctx.restore();

    // Left margin label with crisp shadow for high legibility
    ctx.save();
    // Dark mode: soft shadow for legibility. McCurdy (cream paper): crisp, no shadow.
    if (!mc) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
      ctx.shadowBlur = 3 * dpr;
    }
    ctx.fillStyle = (g.bold || isLimeLine) ? g.labelCol : (mc ? '#4a4740' : '#94a3b8');
    // the number only; what it is (STREAM, BROADCAST …) is its colour
    if (showLabel.has(g.db)) {
      ctx.fillText(`${g.db > 0 ? '+' : ''}${g.db}`, padL - 10 * dpr, y);
      // its industry hint under it, in brackets, where the next number down leaves room
      const hint = hintOf(g);
      const below = y + L.scaleFont * 0.5 + L.hintFont * 0.5;
      if (hint && keptY.every((k) => k <= y + 1 || k - L.scaleFont * 0.4 >= below + L.hintFont * 0.5)) {
        ctx.font = `700 ${L.hintFont}px ui-monospace, "SF Mono", monospace`;
        ctx.fillText(hint, padL - 10 * dpr, below);
      }
    }
    ctx.restore();
  });
  ctx.restore();
  ctx.setLineDash([]);
}
