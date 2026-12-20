/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layout of SIGNAL MAP: the reply of GET /api/graph, the column and row of each node, and the text of the fault
 * alarm.
 *
 * Why a separate file: the layout is pure (no DOM (Document Object Model), no fetch), so tools/check-graph-layout.mjs tests it in Node. The
 * SIGNAL MAP sheet (schematic-signal-map.ts) draws what it gives; the view (graph-view.ts) shows that sheet and the
 * alarm.
 */

/** Under this level (dBFS) a flow is silent. Why: the same limit as the Tap's fault folding (faults.rs SILENT_DB). */
export const SILENT_DECIBELS = -100;
/** The deepest column. Why: a loop in the graph must not push a node out of the view. */
const DEEPEST = 24;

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
  /** A group's flows (turretGroups): in signal order, the microphone path first. */
  members?: MapNode[];
  /** Rows the node takes in its column (a group: its name, its microphone path, its returns). */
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
export interface Placed { node: MapNode; column: number; row: number }

/**
 * Gives the column (depth) of each node: an origin or a node with no input is 0; a flow is one more than its deepest
 * input; a node that feeds no flow goes to the last column.
 *
 * Why: the origins on the left, the outputs on the right. Pure (the tests call it).
 */
export function depths(nodes: MapNode[], edges: MapEdge[]): Map<string, number> {
  const ids = new Set(nodes.map((node) => node.id));
  const ups = new Map<string, string[]>();
  const feeds = new Set<string>();
  for (const edge of edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) continue;
    (ups.get(edge.to) ?? ups.set(edge.to, []).get(edge.to)!).push(edge.from);
    feeds.add(edge.from);
  }
  const depthOf = new Map<string, number>(nodes.map((node) => [node.id, 0]));
  // Grow the depths until they stop; MAX_DEPTH bounds a loop.
  for (let changed = true, pass = 0; changed && pass < DEEPEST; pass++) {
    changed = false;
    for (const node of nodes) {
      const up = ups.get(node.id);
      if (!up) continue;
      const depth = Math.min(DEEPEST, 1 + Math.max(...up.map((upstream) => depthOf.get(upstream) ?? 0)));
      if (depth > depthOf.get(node.id)!) { depthOf.set(node.id, depth); changed = true; }
    }
  }
  const last = Math.max(0, ...depthOf.values());
  for (const node of nodes) if (node.kind !== 'origin' && ups.has(node.id) && !feeds.has(node.id)) depthOf.set(node.id, last);
  return depthOf;
}

/**
 * Places the nodes: each depth in its own columns, `rows` nodes a column at most, the origins first, then in the
 * order of their names.
 *
 * Why: the map fits the height of the view and grows sideways. Pure (the tests call it).
 */
export function place(nodes: MapNode[], edges: MapEdge[], rows: number): Placed[] {
  const depthOf = depths(nodes, edges);
  const byDepth = new Map<number, MapNode[]>();
  for (const node of nodes) (byDepth.get(depthOf.get(node.id)!) ?? byDepth.set(depthOf.get(node.id)!, []).get(depthOf.get(node.id)!)!).push(node);
  const out: Placed[] = [];
  let column = 0;
  const per = Math.max(1, rows);
  for (const depth of [...byDepth.keys()].sort((first, second) => first - second)) {
    // the origins first (top left), then by name
    const list = byDepth.get(depth)!.sort((first, second) => Number(second.kind === 'origin') - Number(first.kind === 'origin') || (first.label ?? first.id).localeCompare(second.label ?? second.id));
    // a node takes `span` rows (a turret group 4); one that would run off the bottom starts the next column
    let row = 0, placeColumn = column;
    for (const node of list) {
      const span = Math.min(per, Math.max(1, node.span ?? 1));
      if (row > 0 && row + span > per) { placeColumn++; row = 0; }
      out.push({ node, column: placeColumn, row });
      row += span;
    }
    column = placeColumn + 1;
  }
  return out;
}

/** How many turrets the COMS rack has (M7886 Announcer 1-8). */
const TURRETS = 8;
/** Chips in one row of a turret group. Why: the module names stay whole in one column. */
export const TURRET_CHIPS = 3;
/** Rows of a turret group: its name, its microphone path (5 modules, 2 rows of TURRET_CHIPS), its returns. */
export const TURRET_SPAN = 4;

/**
 * The flows of turret `n`, with the short name of each, in the order of the turret's strip in the rack (and of the
 * COMS chain, chain.rs CHAIN): the microphone send out of the M7886, its M467 GATE, M462B `EQ`, M466 COMPRESSOR, the microphone into
 * the intercom; then its returns: the receive and the speaker/headset feed. Why: the Tap names a turret's insert
 * slots 41-48 (M467.41 … M466.48).
 */
export function turretFlows(turretNumber: number): { id: string; short: string; path: boolean }[] {
  return [
    { id: `wbs-coms-stnin${turretNumber}`, short: 'M7886', path: true },
    { id: `wbs-rack-m467-4${turretNumber}`, short: 'M467', path: true },
    { id: `wbs-rack-m462b-4${turretNumber}`, short: 'M462B', path: true },
    { id: `wbs-rack-m466-4${turretNumber}`, short: 'M466', path: true },
    { id: `wbs-coms-mic${turretNumber}`, short: 'MIC', path: true },
    { id: `wbs-coms-stn${turretNumber}rx`, short: 'RX', path: false },
    { id: `wbs-coms-stn${turretNumber}`, short: 'SPKR', path: false },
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
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const owner = new Map<string, string>();
  const groups: MapNode[] = [];
  for (let turretNumber = 1; turretNumber <= TURRETS; turretNumber++) {
    const members = turretFlows(turretNumber).map((flow) => byId.get(flow.id)).filter((member): member is MapNode => !!member);
    if (members.length < 2) continue;
    const id = `turret:${turretNumber}`;
    for (const member of members) owner.set(member.id, id);
    const lit = members.filter((member) => !member.idle);
    const root = members.find((member) => member.fault && !member.folded_into);
    groups.push({
      id, label: `ANNOUNCER ${turretNumber}`, kind: 'group', slot: turretNumber, span: TURRET_SPAN, members,
      peak_db: Math.max(-120, ...lit.map((member) => member.peak_db ?? -120)),
      idle: lit.length === 0,
      ...(root ? { fault: root.fault } : {}),
    });
  }
  if (!groups.length) return { nodes, edges };
  const seen = new Set<string>();
  const out: MapEdge[] = [];
  for (const edge of edges) {
    const from = owner.get(edge.from) ?? edge.from, to = owner.get(edge.to) ?? edge.to;
    const key = `${from}\n${to}`;
    if (from === to || seen.has(key)) continue;
    seen.add(key);
    out.push({ from, to });
  }
  return { nodes: [...nodes.filter((node) => !owner.has(node.id)), ...groups], edges: out };
}

/**
 * True when the node has level: not idle, not an origin, and over SILENT_DB.
 *
 * Why: its lamp and the wires out of it are lit (the SIGNAL MAP sheet inks them heavier). Pure (the tests call it).
 */
export const live = (node: MapNode): boolean => !node.idle && node.kind !== 'origin' && (node.peak_db ?? -120) > SILENT_DECIBELS;

/** Gives the alarm text of the root faults: the first root's name and why, and the count of the others. */
export function alarmText(faults: MapFault[], nodes: MapNode[]): string {
  if (!faults.length) return '';
  const fault = faults[0];
  const name = nodes.find((node) => node.id === fault.id)?.label || fault.id;
  const more = faults.length > 1 ? ` (+${faults.length - 1} MORE)` : '';
  return `FAULT ${name}${more}: ${fault.why}${fault.below?.length ? `; ${fault.below.length} below it` : ''}`;
}

