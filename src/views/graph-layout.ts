/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layout of SIGNAL MAP: the reply of GET /api/graph, the column and row of each node, and the text of the fault
 * alarm.
 *
 * Why a separate file: the layout is pure (no DOM, no fetch), so tools/check-graph-layout.mjs tests it in Node. The
 * SIGNAL MAP sheet (schematic-signal-map.ts) draws what it gives; the view (graph-view.ts) shows that sheet and the
 * alarm.
 */

/** Under this level (dBFS) a flow is silent. Why: the same limit as the Tap's fault folding (faults.rs SILENT_DB). */
export const SILENT_DB = -100;
/** The deepest column. Why: a loop in the graph must not push a node out of the view. */
const MAX_DEPTH = 24;

/** One node of /api/graph. */
export interface MapNode {
  id: string;
  label?: string;
  kind?: string;
  peak_db?: number;
  idle?: boolean;
  idle_by?: string;
  fault?: string;
  folded_into?: string;
  steps?: { what: string }[];
  /** A group's flows (turretGroups): in signal order, the mic path first. */
  members?: MapNode[];
  /** Rows the node takes in its column (a group: its name, its mic path, its returns). */
  span?: number;
  /** A turret group's slot, 1-8 (STN1-8). */
  slot?: number;
}
/** One edge of /api/graph: `from` feeds `to`. */
export interface MapEdge { from: string; to: string }
/** One root fault of /api/graph. */
export interface MapFault { id: string; why: string; below?: string[] }
/** The reply of /api/graph. */
export interface MapReply { nodes: MapNode[]; edges: MapEdge[]; faults?: MapFault[]; flows?: number; origins?: number }

/** A node with its place: column and first row (in rows of ROW_H); a group takes `node.span` rows from there. */
export interface Placed { node: MapNode; col: number; row: number }

/**
 * Gives the column (depth) of each node: an origin or a node with no input is 0; a flow is one more than its deepest
 * input; a node that feeds no flow goes to the last column.
 *
 * Why: the origins on the left, the outputs on the right. Pure (the tests call it).
 */
export function depths(nodes: MapNode[], edges: MapEdge[]): Map<string, number> {
  const ids = new Set(nodes.map((n) => n.id));
  const ups = new Map<string, string[]>();
  const feeds = new Set<string>();
  for (const e of edges) {
    if (!ids.has(e.from) || !ids.has(e.to)) continue;
    (ups.get(e.to) ?? ups.set(e.to, []).get(e.to)!).push(e.from);
    feeds.add(e.from);
  }
  const d = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  // Grow the depths until they stop; MAX_DEPTH bounds a loop.
  for (let changed = true, pass = 0; changed && pass < MAX_DEPTH; pass++) {
    changed = false;
    for (const n of nodes) {
      const up = ups.get(n.id);
      if (!up) continue;
      const v = Math.min(MAX_DEPTH, 1 + Math.max(...up.map((u) => d.get(u) ?? 0)));
      if (v > d.get(n.id)!) { d.set(n.id, v); changed = true; }
    }
  }
  const last = Math.max(0, ...d.values());
  for (const n of nodes) if (n.kind !== 'origin' && ups.has(n.id) && !feeds.has(n.id)) d.set(n.id, last);
  return d;
}

/**
 * Places the nodes: each depth in its own columns, `rows` nodes a column at most, the origins first, then in the
 * order of their names.
 *
 * Why: the map fits the height of the view and grows sideways. Pure (the tests call it).
 */
export function place(nodes: MapNode[], edges: MapEdge[], rows: number): Placed[] {
  const d = depths(nodes, edges);
  const byDepth = new Map<number, MapNode[]>();
  for (const n of nodes) (byDepth.get(d.get(n.id)!) ?? byDepth.set(d.get(n.id)!, []).get(d.get(n.id)!)!).push(n);
  const out: Placed[] = [];
  let col = 0;
  const per = Math.max(1, rows);
  for (const depth of [...byDepth.keys()].sort((a, b) => a - b)) {
    // the origins first (top left), then by name
    const list = byDepth.get(depth)!.sort((a, b) => Number(b.kind === 'origin') - Number(a.kind === 'origin') || (a.label ?? a.id).localeCompare(b.label ?? b.id));
    // a node takes `span` rows (a turret group 4); one that would run off the bottom starts the next column
    let row = 0, c = col;
    for (const node of list) {
      const span = Math.min(per, Math.max(1, node.span ?? 1));
      if (row > 0 && row + span > per) { c++; row = 0; }
      out.push({ node, col: c, row });
      row += span;
    }
    col = c + 1;
  }
  return out;
}

/** How many turrets the COMS rack has (M7886 Announcer 1-8). */
const TURRETS = 8;
/** Chips in one row of a turret group. Why: the module names stay whole in one column. */
export const TURRET_CHIPS = 3;
/** Rows of a turret group: its name, its mic path (5 modules, 2 rows of TURRET_CHIPS), its returns. */
export const TURRET_SPAN = 4;

/**
 * The flows of turret `n`, with the short name of each, in the order of the turret's strip in the rack (and of the
 * COMS chain, chain.rs CHAIN): the mic send out of the M7886, its M467 GATE, M462B EQ, M466 COMPRESSOR, the mic into
 * the intercom; then its returns: the receive and the speaker/headset feed. Why: the Tap names a turret's insert
 * slots 41-48 (M467.41 … M466.48).
 */
export function turretFlows(n: number): { id: string; short: string; path: boolean }[] {
  return [
    { id: `wbs-coms-stnin${n}`, short: 'M7886', path: true },
    { id: `wbs-rack-m467-4${n}`, short: 'M467', path: true },
    { id: `wbs-rack-m462b-4${n}`, short: 'M462B', path: true },
    { id: `wbs-rack-m466-4${n}`, short: 'M466', path: true },
    { id: `wbs-coms-mic${n}`, short: 'MIC', path: true },
    { id: `wbs-coms-stn${n}rx`, short: 'RX', path: false },
    { id: `wbs-coms-stn${n}`, short: 'SPKR', path: false },
  ];
}

/**
 * Folds each turret's flows into one group node: `turret:<n>`, its level the loudest of its flows, its fault the
 * first of theirs. An edge between two of its flows is dropped; an edge to or from one of them goes to the group.
 *
 * Why: (user, 2026-12-13) a turret (M7886 + M755 + M467 + M462B + M466 + M466M) is one strip in the rack, so its
 * signal path shows on the map as one bunch, not seven loose flows. Pure (the tests call it).
 */
export function turretGroups(nodes: MapNode[], edges: MapEdge[]): { nodes: MapNode[]; edges: MapEdge[] } {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const owner = new Map<string, string>();
  const groups: MapNode[] = [];
  for (let n = 1; n <= TURRETS; n++) {
    const members = turretFlows(n).map((f) => byId.get(f.id)).filter((m): m is MapNode => !!m);
    if (members.length < 2) continue;
    const id = `turret:${n}`;
    for (const m of members) owner.set(m.id, id);
    const lit = members.filter((m) => !m.idle);
    const root = members.find((m) => m.fault && !m.folded_into);
    groups.push({
      id, label: `ANNOUNCER ${n}`, kind: 'group', slot: n, span: TURRET_SPAN, members,
      peak_db: Math.max(-120, ...lit.map((m) => m.peak_db ?? -120)),
      idle: lit.length === 0,
      ...(root ? { fault: root.fault } : {}),
    });
  }
  if (!groups.length) return { nodes, edges };
  const seen = new Set<string>();
  const out: MapEdge[] = [];
  for (const e of edges) {
    const from = owner.get(e.from) ?? e.from, to = owner.get(e.to) ?? e.to;
    const key = `${from}\n${to}`;
    if (from === to || seen.has(key)) continue;
    seen.add(key);
    out.push({ from, to });
  }
  return { nodes: [...nodes.filter((n) => !owner.has(n.id)), ...groups], edges: out };
}

/**
 * True when the node has level: not idle, not an origin, and over SILENT_DB.
 *
 * Why: its lamp and the wires out of it are lit (the SIGNAL MAP sheet inks them heavier). Pure (the tests call it).
 */
export const live = (n: MapNode): boolean => !n.idle && n.kind !== 'origin' && (n.peak_db ?? -120) > SILENT_DB;

/** Gives the alarm text of the root faults: the first root's name and why, and the count of the others. */
export function alarmText(faults: MapFault[], nodes: MapNode[]): string {
  if (!faults.length) return '';
  const f = faults[0];
  const name = nodes.find((n) => n.id === f.id)?.label || f.id;
  const more = faults.length > 1 ? ` (+${faults.length - 1} MORE)` : '';
  return `FAULT ${name}${more}: ${f.why}${f.below?.length ? `; ${f.below.length} below it` : ''}`;
}

