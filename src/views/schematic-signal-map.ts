/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SIGNAL MAP sheet of the SCHEMATIC: every flow of the Tap and what feeds it, from GET /api/graph, drawn in ink.
 *
 * Why: the user asked for it (user, 2026-12-13: "this signal map should be in the documentation AND should be a full
 * page experience like the schematics"). The same sheet is the MOIP → SIGNAL MAP view (graph-view.ts pins the desk to
 * it) and a page of the schematic set and its PDF.
 * Why a separate file: the sheet files hold one drawing each. graph-layout.ts gives the columns, the turret groups and
 * the liveness (pure, tested by tools/check-graph-layout.mjs); this file only inks them.
 *
 * The drawing:
 * - Columns left to right: the ORIGINS, then each step of the signal, then the OUTPUTS (a flow that feeds no flow).
 *   A step taller than the sheet goes on in the next column, so the sheet grows sideways (the user loves ultra-wide
 *   sheets, user, 2026-12-10: "i love the ultra wide pages").
 * - A flow is a box with its lamp and its name. An origin is a rounded box. A flow with level is in heavy ink with its
 *   lamp filled, and so are the wires out of it. An idle flow (nothing to carry, by design) is dashed: idle is never a
 *   fault. A flow silent because of a fault above it is faint.
 * - A root fault is marked with a numbered delta, as a Ward-Beck drawing marks a change; the ROOT FAULTS list on the
 *   right says why, and how many flows are silent below it.
 * - A turret (M7886 Announcer 1-8) is one box: its name and the operator's label, its mic path in signal order as
 *   module chips, then its returns.
 * - Hover a box for its id, level, fault and steps (an SVG title).
 */

import { esc, cut, T, L } from './schematic-ink';
import type { Drawn } from './schematic-mixer';
import { depths, place, turretGroups, turretFlows, live, TURRET_CHIPS, type MapNode, type MapReply } from './graph-layout';

/** The row height of the map, in sheet units. Why: one box with its name, and a gap for the wires between rows. */
const ROW = 44;
/** The height of a box: the rest of a row is the channel the long wires run along (user, 2026-12-14: "this is so
 *  congested it should be setup more spread out. make it a huge canvas if needed"). */
const BOX_H = 28;
/** The width of one column: the box and the gutter where the wires turn, each source in its own lane. */
const COL = 640;
/** The width of a box. */
const BOX = 340;
/** Characters of a name in a box. Why: the name stays inside its box; the hover gives it whole. */
const NAME = 38;
/** The left edge and the top of the map. Why: the sheet's head above it, the column heads under the head. */
const X0 = 90, Y0 = 170;
/** The height of the sheet. Why: about 50 rows a column; the map grows sideways, not down (the PDF page grows with it). */
const H = 2600;
/** The column on the right for the ROOT FAULTS, the notes and the title block. */
const SIDE = 700;

/** The yellow labels of the COMS rack (TERRY on Announcer 1), by STN<n>. Why: the turret's box carries the name the operator gave. */
function turretNames(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem('xtm.coms.names') ?? '{}') ?? {}; } catch { return {}; }
}

/** Gives the hover text of a node: its name and id, its level, its fault, its steps, and its members' (a turret). */
function hoverOf(n: MapNode): string {
  const level = (m: MapNode) => (m.kind === 'origin' ? 'origin' : m.idle ? `idle${m.idle_by ? ` (by its ${m.idle_by})` : ''}` : `${(m.peak_db ?? -120).toFixed(1)} dBFS`);
  const lines = [n.label && n.label !== n.id ? `${n.label} (${n.id})` : n.id, level(n)];
  if (n.fault) lines.push(`fault: ${n.fault}`);
  if (n.folded_into) lines.push(`silent below the fault of ${n.folded_into}`);
  for (const s of n.steps ?? []) lines.push(`· ${s.what}`);
  for (const m of n.members ?? []) {
    lines.push(`${m.label ?? m.id}: ${level(m)}${m.fault ? `, fault: ${m.fault}` : ''}`);
    for (const s of m.steps ?? []) lines.push(`  · ${s.what}`);
  }
  return `<title>${esc(lines.join('\n'))}</title>`;
}

/** Gives a revision delta with its number, its top point at (x, y). Why: a root fault is marked as a drawing marks a change. */
const delta = (x: number, y: number, k: number) => `<path d="M${x} ${y} l11 19 h-22 z" class="sc-box sc-node"/>` + T(x, y + 16.5, String(k), 'sc-ref sc-bold', 'middle');

/** Gives a box's lamp at (x, y): filled when the flow has level, open when not. */
const lamp = (x: number, y: number, on: boolean, r = 3.6) => `<circle cx="${x}" cy="${y}" r="${r}" class="${on ? 'sc-dot' : 'sc-contact'}"/>`;

/** Wraps a text to lines of n characters. */
function wrap(t: string, n: number): string[] {
  const out: string[] = [];
  let l = '';
  for (const w of t.split(' ')) { if ((l + w).length > n && l) { out.push(l.trimEnd()); l = ''; } l += `${w} `; }
  if (l.trim()) out.push(l.trimEnd());
  return out;
}

/**
 * Draws the SIGNAL MAP sheet from the reply of GET /api/graph.
 *
 * Why: the documentation must show where each signal comes from and where a fault starts (XTM #25 / #107).
 */
export function signalMap(d: Partial<MapReply> | null): Drawn {
  const all = d?.nodes ?? [], faults = d?.faults ?? [];
  const shown = turretGroups(all, d?.edges ?? []);
  const rows = Math.floor((H - 150 - Y0) / ROW);
  const placed = place(shown.nodes, shown.edges, rows);
  const cols = Math.max(1, ...placed.map((p) => p.col + 1));
  const at = new Map(placed.map((p) => [p.node.id, p]));
  // Each gutter (the space left of column g) gives every source that turns in it a lane of its own: a wire to the next
  // column turns in that column's gutter; a longer one drops in the gutter after its box and turns again in the
  // target's. A gutter is as wide as its lanes need (LANE apart), at least COL − BOX.
  const gutters = new Map<number, Map<string, number>>();
  const use = (g: number, id: string, row: number) => { const m = gutters.get(g) ?? gutters.set(g, new Map()).get(g)!; if (!m.has(id)) m.set(id, row); };
  for (const e of shown.edges) {
    const a = at.get(e.from), b = at.get(e.to);
    if (!a || !b || b.col <= a.col) continue;
    use(a.col + 1, e.from, a.row);
    if (b.col > a.col + 1) use(b.col, e.from, a.row + a.col * 1000);
  }
  const LANE = 12, GAP0 = COL - BOX;
  const gutterW = (g: number) => Math.max(GAP0, 100 + (gutters.get(g)?.size ?? 0) * LANE);
  const colX: number[] = [X0];
  for (let c = 1; c <= cols; c++) colX[c] = colX[c - 1]! + BOX + gutterW(c);
  const W = Math.max(2560, colX[cols - 1]! + BOX + 120 + SIDE);
  const cx = (col: number) => colX[col] ?? X0 + col * COL, cy = (row: number) => Y0 + row * ROW;
  // The number of each root fault, by the flow it is on (a turret: the numbers of its flows).
  const faultNo = new Map(faults.map((f, i) => [f.id, i + 1]));
  const marks = (n: MapNode) => [n.id, ...(n.members ?? []).map((m) => m.id)].map((id) => faultNo.get(id)).filter((k): k is number => !!k);

  let s = T(X0, 74, `SIGNAL MAP · ${d?.flows ?? all.length} FLOWS · ${d?.origins ?? 0} ORIGINS · ${faults.length} ROOT FAULT${faults.length === 1 ? '' : 'S'}`, 'sc-head');
  if (!all.length) s += T(X0, Y0, 'NO FLOWS ON THE TAP YET', 'sc-sub');

  // The column heads: ORIGINS, each step, OUTPUTS, over the first column of each depth, a faint line between them.
  const d0 = depths(shown.nodes, shown.edges), first = new Map<number, number>();
  for (const p of placed) { const k = d0.get(p.node.id)!; first.set(k, Math.min(first.get(k) ?? Infinity, p.col)); }
  const order = [...first.keys()].sort((a, b) => a - b);
  order.forEach((k, i) => {
    const x = cx(first.get(k)!), name = i === 0 ? 'ORIGINS' : i === order.length - 1 && order.length > 1 ? 'OUTPUTS' : `STEP ${i}`;
    s += T(x, Y0 - 38, name, 'sc-sub sc-bold sc-under');
    if (i) s += L(x - 34, Y0 - 52, x - 34, H - 150, 'sc-ink sc-bus sc-faint');
  });

  // The wires first (the boxes are opaque over them), each source in its own lane of a gutter, in the order of the
  // sources' rows, so wires side by side never merge. A wire to the next column: out of the box, along to its lane,
  // down, in. A longer one drops in its own gutter to the channel under its row (between the boxes), runs along it to
  // the target's gutter, then down its lane there. A lit wire (its flow has level) is in heavy ink.
  const laneX = new Map<string, number>();
  for (const [g, m] of gutters) {
    const ids = [...m.entries()].sort((p, q) => p[1] - q[1]).map(([id]) => id);
    const left = cx(g - 1) + BOX + 70, right = cx(g) - 26, step = Math.min(LANE + 2, (right - left) / Math.max(1, ids.length));
    // the lanes from the right edge of the gutter leftwards: the top source turns nearest its target
    ids.forEach((id, i) => laneX.set(`${g}|${id}`, right - i * step));
  }
  for (const lit of [false, true]) {
    for (const e of shown.edges) {
      const a = at.get(e.from), b = at.get(e.to);
      if (!a || !b || live(a.node) !== lit) continue;
      const ax = cx(a.col) + BOX, ay = cy(a.row), bx = cx(b.col) - 3, by = cy(b.row);
      let d: string;
      if (b.col === a.col + 1) {
        d = `M${ax} ${ay} H${laneX.get(`${b.col}|${e.from}`)} V${by} H${bx}`;
      } else if (b.col > a.col + 1) {
        const ch = ay + ROW / 2 + ((a.col % 3) - 1) * 4;
        d = `M${ax} ${ay} H${laneX.get(`${a.col + 1}|${e.from}`)} V${ch} H${laneX.get(`${b.col}|${e.from}`)} V${by} H${bx}`;
      } else {
        // a loop back: under the boxes' row, back to the target's gutter
        const ch = ay + ROW / 2;
        d = `M${ax} ${ay} H${ax + 20} V${ch} H${cx(b.col) - 30} V${by} H${bx}`;
      }
      s += `<path d="${d}" class="sc-ink ${lit ? 'sc-live' : 'sc-wire2 sc-faint'}" marker-end="url(#sc-arrow)"/>`;
    }
  }

  // The boxes.
  const names = turretNames();
  for (const p of placed) {
    const n = p.node, x = cx(p.col), y = cy(p.row), bh = BOX_H, on = live(n), k = marks(n);
    const cls = `sc-box sc-node${on ? ' sc-live' : ''}${n.idle ? ' sc-anc' : ''}`;
    let g = '';
    if (n.kind === 'group') {
      const span = n.span ?? 1, label = names[`STN${n.slot}`];
      g += `<rect x="${x}" y="${y - bh / 2}" width="${BOX}" height="${(span - 1) * ROW + BOX_H}" rx="3" class="${cls}"/>`
        + lamp(x + 10, y, on) + T(x + 20, y + 4, esc(cut(`${n.label}${label ? ` · ${label.toUpperCase()}` : ''}`, NAME)), 'sc-line sc-bold');
      // The mic path (in signal order, TURRET_CHIPS to a row) and the returns: a lamp and a short name each.
      const by = new Map((n.members ?? []).map((m) => [m.id, m])), flows = turretFlows(n.slot ?? 0).filter((f) => by.has(f.id));
      const path = flows.filter((f) => f.path), back = flows.filter((f) => !f.path);
      const lines: { row: typeof path; onPath: boolean }[] = [];
      for (let i = 0; i < path.length; i += TURRET_CHIPS) lines.push({ row: path.slice(i, i + TURRET_CHIPS), onPath: true });
      lines.push({ row: back, onPath: false });
      const cw = (BOX - 20) / TURRET_CHIPS;
      lines.forEach(({ row, onPath }, r) => {
        const ry = y + (r + 1) * ROW;
        row.forEach((f, i) => {
          const m = by.get(f.id)!, fx = x + 14 + i * cw;
          g += lamp(fx, ry - 3, live(m), 2.8) + T(fx + 7, ry + 1, f.short, `sc-ref${m.fault && !m.folded_into ? ' sc-bold sc-under' : ''}`);
          if (onPath && r * TURRET_CHIPS + i < path.length - 1) g += T(fx + cw - 12, ry + 1, '›', 'sc-ref');
        });
      });
    } else {
      g += `<rect x="${x}" y="${y - bh / 2}" width="${BOX}" height="${bh}" rx="${n.kind === 'origin' ? bh / 2 : 0}" class="${cls}"/>`
        + lamp(x + 10, y, on) + T(x + 20, y + 4, esc(cut((n.label || n.id).toUpperCase(), NAME)), `sc-line${k.length ? ' sc-bold' : ''}`);
    }
    k.forEach((no, i) => { g += delta(x + BOX + 16 + i * 24, y - 10, no); });
    s += `<g${n.folded_into ? ' class="sc-faint"' : ''}>${hoverOf(n)}${g}</g>`;
  }

  // ROOT FAULTS, on the right: the number, the flow, why, and how many flows are silent below it.
  const fx = W - SIDE + 60;
  let fy = Y0 - 38;
  s += T(fx, fy, 'ROOT FAULTS', 'sc-sub sc-bold sc-under');
  fy += 30;
  if (!faults.length) s += T(fx, fy, 'NONE: EVERY FLOW THAT SHOULD CARRY A SIGNAL CARRIES ONE.', 'sc-note-s');
  faults.forEach((f, i) => {
    const name = (all.find((n) => n.id === f.id)?.label || f.id).toUpperCase();
    s += delta(fx + 11, fy - 14, i + 1) + T(fx + 30, fy, esc(cut(name, 46)), 'sc-note-s sc-bold');
    const why = wrap(`${f.why}${f.below?.length ? `; ${f.below.length} silent below it` : ''}`.toUpperCase(), 66);
    why.forEach((l, j) => { s += T(fx + 30, fy + 18 + j * 17, esc(l), 'sc-ref'); });
    fy += 30 + why.length * 17;
  });

  // PRELIMINARY across the drawing in big red ink: the map is not finished (user, 2026-12-17: "it should say PRELIMINARY
  // in big red ink on the drawing"); a fixed red, the stamp's colour on paper in every theme
  // as big as the sheet holds: eleven letters of Arial Black, turned, inside the border
  const ps = Math.round(Math.min(W, H) * 0.1);
  s += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" dominant-baseline="middle" transform="rotate(-18 ${W / 2} ${H / 2})" `
    + `font-size="${ps}" font-weight="900" letter-spacing="${Math.round(ps * 0.08)}" style="fill:#d0021b;stroke:#d0021b;stroke-width:${Math.round(ps / 40)};fill-opacity:0.32;stroke-opacity:0.8;font-family:Arial Black,Arial,sans-serif" pointer-events="none" class="sc-prelim">PRELIMINARY</text>`;

  return { W, H, body: s, notes: [
    'COLUMNS LEFT TO RIGHT: THE ORIGINS, EACH FLOW ONE STEP RIGHT OF ITS DEEPEST INPUT, THE OUTPUTS (THEY FEED NO FLOW) LAST. A TALL STEP GOES ON IN THE NEXT COLUMN.',
    'HEAVY INK, LAMP FILLED = THE FLOW HAS LEVEL, AND SO HAS THE WIRE OUT OF IT. DASHED = IDLE BY DESIGN, NEVER A FAULT. FAINT = SILENT BELOW A ROOT FAULT.',
    'A NUMBERED DELTA MARKS A ROOT FAULT (SEE ROOT FAULTS): A FAULT SHOWS ONE TIME, AT ITS ROOT, NOT ON EACH FLOW BELOW IT.',
    'EACH ANNOUNCER TURRET IS ONE BOX: ITS MIC PATH IN SIGNAL ORDER (M7886 › GATE › EQ › COMPRESSOR › MIC), THEN ITS RETURNS.',
    'DRAWN LIVE FROM GET /api/graph. HOVER A BOX FOR ITS ID, LEVEL AND STEPS.',
  ] };
}
