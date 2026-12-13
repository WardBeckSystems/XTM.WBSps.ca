/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layout of SIGNAL MAP (graph-view.ts): the reply of GET /api/graph, the column and row of each node, and the
 * text of the fault alarm.
 *
 * Why a separate file: the layout is pure (no DOM, no fetch), so tools/check-graph-layout.mjs tests it in Node. The
 * view draws what it gives.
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
}
/** One edge of /api/graph: `from` feeds `to`. */
export interface MapEdge { from: string; to: string }
/** One root fault of /api/graph. */
export interface MapFault { id: string; why: string; below?: string[] }
/** The reply of /api/graph. */
export interface MapReply { nodes: MapNode[]; edges: MapEdge[]; faults?: MapFault[]; flows?: number; origins?: number }

/** A node with its place: column and row (in rows of ROW_H). */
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
    list.forEach((node, i) => out.push({ node, col: col + Math.floor(i / per), row: i % per }));
    col += Math.ceil(list.length / per);
  }
  return out;
}

/** Gives the alarm text of the root faults: the first root's name and why, and the count of the others. */
export function alarmText(faults: MapFault[], nodes: MapNode[]): string {
  if (!faults.length) return '';
  const f = faults[0];
  const name = nodes.find((n) => n.id === f.id)?.label || f.id;
  const more = faults.length > 1 ? ` (+${faults.length - 1} MORE)` : '';
  return `FAULT ${name}${more}: ${f.why}${f.below?.length ? `; ${f.below.length} below it` : ''}`;
}

