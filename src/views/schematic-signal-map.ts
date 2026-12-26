/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SIGNAL MAP sheet of the SCHEMATIC: every flow of the Tap and what feeds it, from GET /api/graph, drawn in ink.
 *
 * Why: the user asked for it (user, 2026-12-13: "this signal map should be in the documentation AND should be a full
 * page experience like the schematics"). The same sheet is the MOIP (Media over Internet Protocol) → SIGNAL MAP view (graph-view.ts pins the desk to
 * it) and a page of the schematic set and its PDF (Portable Document Format).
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
 * - A turret (M7886 Announcer 1-8) is one box: its name and the operator's label, its microphone path in signal order as
 *   module chips, then its returns.
 * - Hover a box for its id, level, fault and steps (an SVG (Scalable Vector Graphics) title).
 */

import { cut, svgText, inkLine } from './schematic-ink';
import type { Drawn } from './schematic-mixer';
import { depths, place, turretGroups, turretFlows, live, TURRET_CHIPS, type MapNode, type MapReply } from './graph-layout';
import { escapeMarkup } from '../core/escape-markup';

/** The row height of the map, in sheet units. Why: one box with its name, and a gap for the wires between rows. */
const ROW = 44;
/** The height of a box: the rest of a row is the channel the long wires run along (user, 2026-12-14: "this is so
 *  congested it should be setup more spread out. make it a huge canvas if needed"). */
const BOX_HEIGHT = 28;
/** The width of one column: the box and the gutter where the wires turn, each source in its own lane. */
const COLUMN_WIDTH = 640;
/** The width of a box. */
const BOX = 340;
/** Characters of a name in a box. Why: the name stays inside its box; the hover gives it whole. */
const NAME = 38;
/** The left edge and the top of the map. Why: the sheet's head above it, the column heads under the head. */
const MAP_LEFT = 90, MAP_TOP = 170;
/** The height of the sheet. Why: about 50 rows a column; the map grows sideways, not down (the PDF page grows with it). */
const SHEET_HEIGHT = 2600;
/** The column on the right for the ROOT FAULTS, the notes and the title block. */
const SIDE = 700;

/** The yellow labels of the COMS rack (TERRY on Announcer 1), by `STN`<n>. Why: the turret's box carries the name the operator gave. */
function turretNames(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem('xtm.coms.names') ?? '{}') ?? {}; } catch { return {}; }
}

/** Gives the hover text of a node: its name and id, its level, its fault, its steps, and its members' (a turret). */
function hoverOf(node: MapNode): string {
  const level = (levelNode: MapNode) => (levelNode.kind === 'origin' ? 'origin' : levelNode.idle ? `idle${levelNode.idle_by ? ` (by its ${levelNode.idle_by})` : ''}` : `${(levelNode.peak_db ?? -120).toFixed(1)} dBFS`);
  const lines = [node.label && node.label !== node.id ? `${node.label} (${node.id})` : node.id, level(node)];
  if (node.fault) lines.push(`fault: ${node.fault}`);
  if (node.folded_into) lines.push(`silent below the fault of ${node.folded_into}`);
  for (const step of node.steps ?? []) lines.push(`· ${step.what}`);
  for (const member of node.members ?? []) {
    lines.push(`${member.label ?? member.id}: ${level(member)}${member.fault ? `, fault: ${member.fault}` : ''}`);
    for (const step of member.steps ?? []) lines.push(`  · ${step.what}`);
  }
  return `<title>${escapeMarkup(lines.join('\n'))}</title>`;
}

/** Gives a revision delta with its number, its top point at (x, y). Why: a root fault is marked as a drawing marks a change. */
const delta = (left: number, top: number, faultNumber: number) => `<path d="M${left} ${top} l11 19 h-22 z" class="sc-box sc-node"/>` + svgText(left, top + 16.5, String(faultNumber), 'sc-ref sc-bold', 'middle');

/** Gives a box's lamp at (x, y): filled when the flow has level, open when not. */
const lamp = (left: number, top: number, on: boolean, radius = 3.6) => `<circle cx="${left}" cy="${top}" r="${radius}" class="${on ? 'sc-dot' : 'sc-contact'}"/>`;

/** Wraps a text to lines of n characters. */
function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) { if ((line + word).length > width && line) { out.push(line.trimEnd()); line = ''; } line += `${word} `; }
  if (line.trim()) out.push(line.trimEnd());
  return out;
}

/**
 * Draws the SIGNAL MAP sheet from the reply of GET /api/graph.
 *
 * Why: the documentation must show where each signal comes from and where a fault starts (XTM (Ward-Beck XTM console) #25 / #107).
 */
export function signalMap(reply: Partial<MapReply> | null): Drawn {
  const all = reply?.nodes ?? [], faults = reply?.faults ?? [];
  const shown = turretGroups(all, reply?.edges ?? []);
  const rows = Math.floor((SHEET_HEIGHT - 150 - MAP_TOP) / ROW);
  const placed = place(shown.nodes, shown.edges, rows);
  const columnCount = Math.max(1, ...placed.map((placedNode) => placedNode.column + 1));
  const at = new Map(placed.map((placedNode) => [placedNode.node.id, placedNode]));
  // Each gutter (the space left of column g) gives every source that turns in it a lane of its own: a wire to the next
  // column turns in that column's gutter; a longer one drops in the gutter after its box and turns again in the
  // target's. A gutter is as wide as its lanes need (LANE apart), at least `COLUMN_WIDTH` − BOX.
  const gutters = new Map<number, Map<string, number>>();
  const use = (gutter: number, id: string, row: number) => { const lanes = gutters.get(gutter) ?? gutters.set(gutter, new Map()).get(gutter)!; if (!lanes.has(id)) lanes.set(id, row); };
  for (const edge of shown.edges) {
    const fromPlace = at.get(edge.from), toPlace = at.get(edge.to);
    if (!fromPlace || !toPlace || toPlace.column <= fromPlace.column) continue;
    use(fromPlace.column + 1, edge.from, fromPlace.row);
    if (toPlace.column > fromPlace.column + 1) use(toPlace.column, edge.from, fromPlace.row + fromPlace.column * 1000);
  }
  const LANE = 12, GAP0 = COLUMN_WIDTH - BOX;
  const gutterWidth = (gutter: number) => Math.max(GAP0, 100 + (gutters.get(gutter)?.size ?? 0) * LANE);
  const columnLefts: number[] = [MAP_LEFT];
  for (let column = 1; column <= columnCount; column++) columnLefts[column] = columnLefts[column - 1]! + BOX + gutterWidth(column);
  const sheetWidth = Math.max(2560, columnLefts[columnCount - 1]! + BOX + 120 + SIDE);
  const columnLeft = (column: number) => columnLefts[column] ?? MAP_LEFT + column * COLUMN_WIDTH, rowTop = (row: number) => MAP_TOP + row * ROW;
  // The number of each root fault, by the flow it is on (a turret: the numbers of its flows).
  const faultNumber = new Map(faults.map((fault, faultIndex) => [fault.id, faultIndex + 1]));
  const marks = (node: MapNode) => [node.id, ...(node.members ?? []).map((member) => member.id)].map((id) => faultNumber.get(id)).filter((faultNumberOrNone): faultNumberOrNone is number => !!faultNumberOrNone);

  let markup = svgText(MAP_LEFT, 74, `SIGNAL MAP · ${reply?.flows ?? all.length} FLOWS · ${reply?.origins ?? 0} ORIGINS · ${faults.length} ROOT FAULT${faults.length === 1 ? '' : 'S'}`, 'sc-head');
  if (!all.length) markup += svgText(MAP_LEFT, MAP_TOP, 'NO FLOWS ON THE TAP YET', 'sc-sub');

  // The column heads: ORIGINS, each step, OUTPUTS, over the first column of each depth, a faint line between them.
  const depthOf = depths(shown.nodes, shown.edges), first = new Map<number, number>();
  for (const placedNode of placed) { const depth = depthOf.get(placedNode.node.id)!; first.set(depth, Math.min(first.get(depth) ?? Infinity, placedNode.column)); }
  const order = [...first.keys()].sort((earlier, later) => earlier - later);
  order.forEach((depth, depthIndex) => {
    const headLeft = columnLeft(first.get(depth)!), name = depthIndex === 0 ? 'ORIGINS' : depthIndex === order.length - 1 && order.length > 1 ? 'OUTPUTS' : `STEP ${depthIndex}`;
    markup += svgText(headLeft, MAP_TOP - 38, name, 'sc-sub sc-bold sc-under');
    if (depthIndex) markup += inkLine(headLeft - 34, MAP_TOP - 52, headLeft - 34, SHEET_HEIGHT - 150, 'sc-ink sc-bus sc-faint');
  });

  // The wires first (the boxes are opaque over them), each source in its own lane of a gutter, in the order of the
  // sources' rows, so wires side by side never merge. A wire to the next column: out of the box, along to its lane,
  // down, in. A longer one drops in its own gutter to the channel under its row (between the boxes), runs along it to
  // the target's gutter, then down its lane there. A lit wire (its flow has level) is in heavy ink.
  const laneLeft = new Map<string, number>();
  for (const [gutter, lanes] of gutters) {
    const ids = [...lanes.entries()].sort((firstLane, secondLane) => firstLane[1] - secondLane[1]).map(([id]) => id);
    const left = columnLeft(gutter - 1) + BOX + 70, right = columnLeft(gutter) - 26, step = Math.min(LANE + 2, (right - left) / Math.max(1, ids.length));
    // the lanes from the right edge of the gutter leftwards: the top source turns nearest its target
    ids.forEach((id, laneIndex) => laneLeft.set(`${gutter}|${id}`, right - laneIndex * step));
  }
  for (const lit of [false, true]) {
    for (const edge of shown.edges) {
      const fromPlace = at.get(edge.from), toPlace = at.get(edge.to);
      if (!fromPlace || !toPlace || live(fromPlace.node) !== lit) continue;
      const fromLeft = columnLeft(fromPlace.column) + BOX, fromTop = rowTop(fromPlace.row), toLeft = columnLeft(toPlace.column) - 3, toTop = rowTop(toPlace.row);
      let pathData: string;
      if (toPlace.column === fromPlace.column + 1) {
        pathData = `M${fromLeft} ${fromTop} H${laneLeft.get(`${toPlace.column}|${edge.from}`)} V${toTop} H${toLeft}`;
      } else if (toPlace.column > fromPlace.column + 1) {
        const channelTop = fromTop + ROW / 2 + ((fromPlace.column % 3) - 1) * 4;
        pathData = `M${fromLeft} ${fromTop} H${laneLeft.get(`${fromPlace.column + 1}|${edge.from}`)} V${channelTop} H${laneLeft.get(`${toPlace.column}|${edge.from}`)} V${toTop} H${toLeft}`;
      } else {
        // a loop back: under the boxes' row, back to the target's gutter
        const channelTop = fromTop + ROW / 2;
        pathData = `M${fromLeft} ${fromTop} H${fromLeft + 20} V${channelTop} H${columnLeft(toPlace.column) - 30} V${toTop} H${toLeft}`;
      }
      markup += `<path d="${pathData}" class="sc-ink ${lit ? 'sc-live' : 'sc-wire2 sc-faint'}" marker-end="url(#sc-arrow)"/>`;
    }
  }

  // The boxes.
  const names = turretNames();
  for (const placedNode of placed) {
    const node = placedNode.node, boxLeft = columnLeft(placedNode.column), boxTop = rowTop(placedNode.row), boxHeight = BOX_HEIGHT, on = live(node), faultNumbers = marks(node);
    const boxClass = `sc-box sc-node${on ? ' sc-live' : ''}${node.idle ? ' sc-anc' : ''}`;
    let group = '';
    if (node.kind === 'group') {
      const span = node.span ?? 1, label = names[`STN${node.slot}`];
      group += `<rect x="${boxLeft}" y="${boxTop - boxHeight / 2}" width="${BOX}" height="${(span - 1) * ROW + BOX_HEIGHT}" rx="3" class="${boxClass}"/>`
        + lamp(boxLeft + 10, boxTop, on) + svgText(boxLeft + 20, boxTop + 4, escapeMarkup(cut(`${node.label}${label ? ` · ${label.toUpperCase()}` : ''}`, NAME)), 'sc-line sc-bold');
      // The microphone path (in signal order, TURRET_CHIPS to a row) and the returns: a lamp and a short name each.
      const memberById = new Map((node.members ?? []).map((member) => [member.id, member])), flows = turretFlows(node.slot ?? 0).filter((flow) => memberById.has(flow.id));
      const path = flows.filter((flow) => flow.path), back = flows.filter((flow) => !flow.path);
      const lines: { row: typeof path; onPath: boolean }[] = [];
      for (let chipStart = 0; chipStart < path.length; chipStart += TURRET_CHIPS) lines.push({ row: path.slice(chipStart, chipStart + TURRET_CHIPS), onPath: true });
      lines.push({ row: back, onPath: false });
      const chipWidth = (BOX - 20) / TURRET_CHIPS;
      lines.forEach(({ row, onPath }, lineIndex) => {
        const lineTop = boxTop + (lineIndex + 1) * ROW;
        row.forEach((flow, chipIndex) => {
          const member = memberById.get(flow.id)!, chipLeft = boxLeft + 14 + chipIndex * chipWidth;
          group += lamp(chipLeft, lineTop - 3, live(member), 2.8) + svgText(chipLeft + 7, lineTop + 1, flow.short, `sc-ref${member.fault && !member.folded_into ? ' sc-bold sc-under' : ''}`);
          if (onPath && lineIndex * TURRET_CHIPS + chipIndex < path.length - 1) group += svgText(chipLeft + chipWidth - 12, lineTop + 1, '›', 'sc-ref');
        });
      });
    } else {
      group += `<rect x="${boxLeft}" y="${boxTop - boxHeight / 2}" width="${BOX}" height="${boxHeight}" rx="${node.kind === 'origin' ? boxHeight / 2 : 0}" class="${boxClass}"/>`
        + lamp(boxLeft + 10, boxTop, on) + svgText(boxLeft + 20, boxTop + 4, escapeMarkup(cut((node.label || node.id).toUpperCase(), NAME)), `sc-line${faultNumbers.length ? ' sc-bold' : ''}`);
    }
    faultNumbers.forEach((no, faultIndex) => { group += delta(boxLeft + BOX + 16 + faultIndex * 24, boxTop - 10, no); });
    markup += `<g${node.folded_into ? ' class="sc-faint"' : ''}>${hoverOf(node)}${group}</g>`;
  }

  // ROOT FAULTS, on the right: the number, the flow, why, and how many flows are silent below it.
  const faultsLeft = sheetWidth - SIDE + 60;
  let faultsTop = MAP_TOP - 38;
  markup += svgText(faultsLeft, faultsTop, 'ROOT FAULTS', 'sc-sub sc-bold sc-under');
  faultsTop += 30;
  if (!faults.length) markup += svgText(faultsLeft, faultsTop, 'NONE: EVERY FLOW THAT SHOULD CARRY A SIGNAL CARRIES ONE.', 'sc-note-s');
  faults.forEach((fault, faultIndex) => {
    const name = (all.find((node) => node.id === fault.id)?.label || fault.id).toUpperCase();
    markup += delta(faultsLeft + 11, faultsTop - 14, faultIndex + 1) + svgText(faultsLeft + 30, faultsTop, escapeMarkup(cut(name, 46)), 'sc-note-s sc-bold');
    const why = wrap(`${fault.why}${fault.below?.length ? `; ${fault.below.length} silent below it` : ''}`.toUpperCase(), 66);
    why.forEach((line, lineIndex) => { markup += svgText(faultsLeft + 30, faultsTop + 18 + lineIndex * 17, escapeMarkup(line), 'sc-ref'); });
    faultsTop += 30 + why.length * 17;
  });

  // PRELIMINARY across the drawing in big red ink: the map is not finished (user, 2026-12-17: "it should say PRELIMINARY
  // in big red ink on the drawing"); a fixed red, the stamp's colour on paper in every theme
  // as big as the sheet holds: eleven letters of Arial Black, turned, inside the border
  const ps = Math.round(Math.min(sheetWidth, SHEET_HEIGHT) * 0.1);
  markup += `<text x="${sheetWidth / 2}" y="${SHEET_HEIGHT / 2}" text-anchor="middle" dominant-baseline="middle" transform="rotate(-18 ${sheetWidth / 2} ${SHEET_HEIGHT / 2})" `
    + `font-size="${ps}" font-weight="900" letter-spacing="${Math.round(ps * 0.08)}" style="fill:#d0021b;stroke:#d0021b;stroke-width:${Math.round(ps / 40)};fill-opacity:0.32;stroke-opacity:0.8;font-family:Arial Black,Arial,sans-serif" pointer-events="none" class="sc-prelim">PRELIMINARY</text>`;

  return { width: sheetWidth, height: SHEET_HEIGHT, body: markup, notes: [
    'COLUMNS LEFT TO RIGHT: THE ORIGINS, EACH FLOW ONE STEP RIGHT OF ITS DEEPEST INPUT, THE OUTPUTS (THEY FEED NO FLOW) LAST. A TALL STEP GOES ON IN THE NEXT COLUMN.',
    'HEAVY INK, LAMP FILLED = THE FLOW HAS LEVEL, AND SO HAS THE WIRE OUT OF IT. DASHED = IDLE BY DESIGN, NEVER A FAULT. FAINT = SILENT BELOW A ROOT FAULT.',
    'A NUMBERED DELTA MARKS A ROOT FAULT (SEE ROOT FAULTS): A FAULT SHOWS ONE TIME, AT ITS ROOT, NOT ON EACH FLOW BELOW IT.',
    'EACH ANNOUNCER TURRET IS ONE BOX: ITS MIC PATH IN SIGNAL ORDER (M7886 › GATE › EQ › COMPRESSOR › MIC), THEN ITS RETURNS.',
    'DRAWN LIVE FROM GET /api/graph. HOVER A BOX FOR ITS ID, LEVEL AND STEPS.',
  ] };
}
