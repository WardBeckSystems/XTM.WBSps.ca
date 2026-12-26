/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MIXER ROUTING sheet of the SCHEMATIC: which rack feeds which, by flow. It also gives the I/O of each rack.
 *
 * Why a separate file: the routing sheet reads the I/O of all racks, which is a job of its own. schematic-view.ts
 * (through schematic-sheets.ts), schematic-racks.ts (position names) and schematic-lists.ts (RackIO) use it.
 */

import { cut, svgText, inkLine, dot, decibelText, type JsonObject } from './schematic-ink';
import { vuFace, apiBus, type Drawn } from './schematic-mixer';
import { escapeMarkup } from '../core/escape-markup';

// ───────────────────────── How the mixer racks are routed ─────────────────────────

/** The flows that a rack takes (inputs) and makes (outputs). Why: the routing sheet and the I/O lists draw them. */
export interface RackIO {
  key: string; name: string; api: string;
  /** dbfs / level_db / on: an input drawn with its own VU (Volume Unit) (the positions of a place: each tower is a VU). */
  inputs: { name: string; flow: string; dbfs?: number; levelDecibels?: number; on?: boolean }[];
  outputs: { name: string; flow: string }[];
  /** Its inputs are positions, each with its VU (user, 2026-12-08: "each vertical tower is actually a tower of VU meter"). */
  meters?: boolean;
}

/** Tells if the user wrote the name of this position (its masking tape / yellow screen). Why: the sheet writes it in red ballpoint. */
export function positionTaped(key: string, positionNumber: number): boolean {
  try { return !!JSON.parse(localStorage.getItem(`xtm.${key}.names`) || '{}')[positionNumber]; } catch { return false; }
}
/** Gives the name of a position of a place: the user's name (the yellow screen), its label, what stands there, or its number. */
export function positionName(key: string, position: JsonObject): string {
  const read = (suffix: string): JsonObject => { try { return JSON.parse(localStorage.getItem(`xtm.${key}.${suffix}`) || '{}'); } catch { return {}; } };
  const what = read('props')[position.n];
  return String(read('names')[position.n] || position.label || (what && what !== 'NONE' ? `${what} ${position.n}` : `POS ${position.n}`)).toUpperCase();
}

/** Gives the flows that a rack takes and makes, from its status. Why: the routing sheet and the I/O lists need them. */
export function rackIO(key: string, name: string, api: string, answer: JsonObject | null, all = false): RackIO {
  const rack: RackIO = { key, name, api, inputs: [], outputs: [] };
  if (!answer) return rack;
  // all: also the unpatched ones (the I/O lists). If not, only what carries a flow (the wires of the routing sheet).
  const input = (inputName: string, flow: unknown) => { if (flow || all) rack.inputs.push({ name: inputName, flow: flow ? String(flow) : '' }); };
  const output = (outputName: string, flow: unknown) => { if (flow || all) rack.outputs.push({ name: outputName, flow: flow ? String(flow) : '' }); };
  if (key === 'faders') {
    (answer.channels ?? []).forEach((channel: JsonObject) => input(`CH ${channel.ch}`, channel.flow));
    output('MASTER', answer.buses?.master?.flow); (answer.outs ?? []).forEach((outputEntry: JsonObject) => output(outputEntry.label ?? outputEntry.flow, outputEntry.flow));
  } else if (key === 'premix') {
    for (const premixer of Object.values(answer.mixers ?? {}) as JsonObject[]) { (premixer.inputs ?? []).forEach((premixInput: JsonObject, inputIndex: number) => input(`${premixer.id} ${inputIndex + 1}`, premixInput.flow)); output(`${premixer.id} A`, premixer.out_a); output(`${premixer.id} B`, premixer.out_b); }
    for (const busLetter of ['a', 'b']) { input(`EXT ${busLetter.toUpperCase()}`, answer.master?.[busLetter]?.ext); output(`MASTER ${busLetter.toUpperCase()}`, answer.master?.[busLetter]?.out_flow); }
  } else if (key === 'pods') {
    for (const pod of Object.values(answer.pods ?? {}) as JsonObject[]) { input(`${pod.id} IN 1`, pod.in1); input(`${pod.id} IN 2`, pod.in2); input(`${pod.id} KEY`, pod.duck_in); output(pod.id, pod.out_flow); }
  } else if (key === 'a566') {
    (answer.channels ?? []).forEach((channel: JsonObject) => input(channel.name, channel.flow)); (answer.buses ?? []).forEach((bus: JsonObject, busIndex: number) => output(`BUS ${busIndex + 1}`, bus.flow));
  } else if (key === 'coms') {
    for (const [slot, receiver] of Object.entries(answer.rx ?? {}) as [string, JsonObject][]) input(slot.toUpperCase(), receiver.flow);
    for (const [routerInput, flowName] of Object.entries(answer.router ?? {})) input(routerInput, flowName);
    for (const [destination, flowName] of Object.entries(answer.flows ?? {})) output(destination, flowName);
    // Each turret: its own mix (in flows, because each panel is its own endpoint), and its microphone alone.
    (answer.stn ?? []).forEach((turret: JsonObject) => { if (!answer.flows?.[`STN${turret.n}`]) output(`STN ${turret.n}`, turret.flow); output(`MIC ${turret.n}`, turret.mic_flow); }); (answer.ifb ?? []).forEach((feed: JsonObject) => output(`IFB ${feed.n}`, feed.flow));
  } else {
    // A place: its patched positions by name (the speaker, the announcer …). Its own sheet draws all of them, with their VUs.
    (answer.positions ?? []).forEach((position: JsonObject) => input(positionName(key, position), position.flow));
    (answer.masters ?? (answer.master ? [answer.master] : [])).forEach((master: JsonObject, masterIndex: number) => output(`MASTER ${master.n ?? masterIndex + 1}`, master.out_flow));
  }
  return rack;
}

/**
 * Draws the MIXER ROUTING sheet: each rack as a block, with wires between the racks that feed each other.
 *
 * Why: the user asked for it (user, 2026-12-08: "there should be a page two that explains all the routing for the
 * mixer racks").
 */
export function routing(racks: RackIO[], sheetWidth = 2560): Drawn {
  const apiTop = 110, railLeft = 90, top = 220;
  // Depth: a rack that a flow of another rack feeds goes to the right of that rack.
  const maker = new Map<string, RackIO>();
  racks.forEach((rack) => rack.outputs.forEach((output) => maker.set(output.flow, rack)));
  const depth = new Map<string, number>();
  const depthOf = (rack: RackIO, seen = new Set<string>()): number => {
    if (depth.has(rack.key)) return depth.get(rack.key)!;
    if (seen.has(rack.key)) return 0;
    seen.add(rack.key);
    const up = rack.inputs.map((input) => maker.get(input.flow)).filter((upstreamRack): upstreamRack is RackIO => !!upstreamRack && upstreamRack.key !== rack.key);
    const rackDepth = up.length ? 1 + Math.max(...up.map((upstreamRack) => depthOf(upstreamRack, seen))) : 0;
    depth.set(rack.key, rackDepth);
    return rackDepth;
  };
  racks.forEach((rack) => depthOf(rack));
  // The columns: each depth in order. A column that is taller than the sheet continues in the next column.
  const columnBottom = 1080;
  const order = [...racks].sort((first, second) => (depth.get(first.key) ?? 0) - (depth.get(second.key) ?? 0));
  const place: { rack: RackIO; column: number; top: number; height: number }[] = [];
  let column = -1, nextTop = top, lastDepth = -1;
  for (const rack of order) {
    const rackHeight = 52 + Math.max(1, rack.inputs.length, rack.outputs.length) * (rack.meters ? 34 : 17);
    const dd = depth.get(rack.key) ?? 0;
    if (dd !== lastDepth || nextTop + rackHeight > columnBottom) { column++; nextTop = top; lastDepth = dd; }
    place.push({ rack: rack, column: column, top: nextTop, height: rackHeight });
    nextTop += rackHeight + 30;
  }
  const columnCount = column + 1;
  const columnWidth = (sheetWidth - 560) / columnCount, boxWidth = Math.min(330, columnWidth - 230);
  const box = new Map<string, { left: number; top: number; height: number; column: number; inputTops: Map<string, number>; outputTops: Map<string, number> }>();
  for (const placed of place) {
    const boxLeft = 330 + placed.column * columnWidth;
    const inputTops = new Map<string, number>(), outputTops = new Map<string, number>();
    placed.rack.inputs.forEach((input, inputIndex) => inputTops.set(input.name, placed.top + 50 + inputIndex * (placed.rack.meters ? 34 : 17)));
    placed.rack.outputs.forEach((output, outputIndex) => outputTops.set(output.flow, placed.top + 50 + outputIndex * 17));
    box.set(placed.rack.key, { left: boxLeft, top: placed.top, height: placed.height, column: placed.column, inputTops: inputTops, outputTops: outputTops });
  }
  const sheetHeight = Math.max(1300, ...place.map((placed) => placed.top + placed.height)) + 300;
  const railRight = sheetWidth - 110;
  let markup = apiBus(railLeft + 60, sheetWidth - 70, apiTop, '/api/<rack>', 'EACH BUCKET ITS OWN URL (DOTTED): GET = ITS STATUS, POST = ITS CONTROLS (SEE ITS SHEET)');
  markup += svgText(railLeft, 74, 'MIXER ROUTING · WHICH BUCKET FEEDS WHICH, BY FLOW', 'sc-head');
  markup += inkLine(railLeft, top - 30, railLeft, sheetHeight - 330, 'sc-ink sc-railline') + svgText(railLeft, top - 40, 'AoIP NETWORK IN', 'sc-sub', 'middle');
  markup += inkLine(railRight, top - 30, railRight, sheetHeight - 330, 'sc-ink sc-railline') + svgText(railRight, top - 40, 'TO AoIP · MXL', 'sc-sub', 'middle');
  // The external control: a dotted drop down each column and a dotted link into each rack.
  for (let columnIndex = 0; columnIndex < columnCount; columnIndex++) {
    const inColumn = place.filter((placed) => placed.column === columnIndex), dropLeft = 330 + columnIndex * columnWidth - 18;
    markup += dot(dropLeft, apiTop + 6, 2) + inkLine(dropLeft, apiTop + 6, dropLeft, inColumn[inColumn.length - 1].top + 10, 'sc-api sc-faint');
    for (const placed of inColumn) markup += inkLine(dropLeft, placed.top + 10, dropLeft + 18, placed.top + 10, 'sc-api') + svgText(dropLeft + 22, placed.top - 4, escapeMarkup(placed.rack.api), 'sc-tiny sc-mono');
  }
  let jog = 0;
  for (const { rack: rack } of place) {
    const rackBox = box.get(rack.key)!;
    markup += `<rect x="${rackBox.left}" y="${rackBox.top}" width="${boxWidth}" height="${rackBox.height}" class="sc-box"/>` + svgText(rackBox.left + boxWidth / 2, rackBox.top + 22, escapeMarkup(rack.name), 'sc-title', 'middle');
    rack.inputs.forEach((input) => {
      const inputTop = rackBox.inputTops.get(input.name)!;
      markup += svgText(rackBox.left + 8, inputTop + 4, escapeMarkup(cut(input.name, 12)), 'sc-tiny');
      if (rack.meters) {
        // The tower of the position: its VU bridged off its line in the block, its level and its reading.
        const meterLeft = rackBox.left + 120;
        markup += inkLine(rackBox.left, inputTop, meterLeft + 60, inputTop, 'sc-ink sc-faint') + dot(meterLeft - 24, inputTop, 1.8) + inkLine(meterLeft - 24, inputTop, meterLeft - 16, inputTop);
        markup += vuFace(meterLeft, inputTop, '');
        markup += svgText(meterLeft + 20, inputTop - 3, escapeMarkup(input.on === false ? 'OFF' : decibelText(input.levelDecibels)), 'sc-micro');
        if (input.dbfs !== undefined && input.dbfs > -100) markup += svgText(meterLeft + 20, inputTop + 8, `${input.dbfs.toFixed(0)} dBFS`, 'sc-micro');
        // Not patched: an open terminal on its lead (NOTE 4).
        if (!input.flow) { markup += `<circle cx="${rackBox.left - 12}" cy="${inputTop}" r="2.4" class="sc-contact"/>` + inkLine(rackBox.left - 10, inputTop, rackBox.left, inputTop, 'sc-ink sc-faint'); return; }
      }
      const from = maker.get(input.flow);
      const fromBox = from && from.key !== rack.key ? box.get(from.key) : undefined;
      if (fromBox) {
        // A wire from the rack that makes it.
        const fromTop = fromBox.outputTops.get(input.flow)!, fromLeft = fromBox.left + boxWidth + 14, jogLeft = rackBox.left - 40 - (jog++ % 10) * 7;
        markup += `<path d="M${fromLeft} ${fromTop} H${jogLeft} V${inputTop} H${rackBox.left}" class="sc-ink sc-wire2" marker-end="url(#sc-arrow)"/>`;
      } else if (rackBox.column === 0) {
        markup += dot(railLeft, inputTop, 2.4) + inkLine(railLeft, inputTop, rackBox.left, inputTop, 'sc-ink sc-faint', ' marker-end="url(#sc-arrow)"') + svgText(rackBox.left - 8, inputTop - 3, escapeMarkup(cut(input.flow, 34)), 'sc-tiny sc-mono', 'end');
      } else {
        // From the network: a short lead, an open terminal and the flow written on it.
        markup += `<circle cx="${rackBox.left - 60}" cy="${inputTop}" r="2.4" class="sc-contact"/>` + inkLine(rackBox.left - 58, inputTop, rackBox.left, inputTop, 'sc-ink sc-faint', ' marker-end="url(#sc-arrow)"') + svgText(rackBox.left - 66, inputTop + 3, escapeMarkup(cut(input.flow, 30)), 'sc-tiny sc-mono', 'end');
      }
    });
    rack.outputs.forEach((output) => {
      const outputTop = rackBox.outputTops.get(output.flow)!;
      markup += inkLine(rackBox.left + boxWidth, outputTop, rackBox.left + boxWidth + 14, outputTop) + svgText(rackBox.left + boxWidth - 8, outputTop + 4, escapeMarkup(cut(output.name, 16)), 'sc-tiny', 'end');
      const used = racks.some((other) => other.key !== rack.key && other.inputs.some((input) => input.flow === output.flow));
      const last = rackBox.column === columnCount - 1;
      if (used) markup += dot(rackBox.left + boxWidth + 14, outputTop, 2);
      if (!used && last) markup += inkLine(rackBox.left + boxWidth + 14, outputTop, railRight, outputTop, 'sc-ink sc-faint') + dot(railRight, outputTop, 2.4);
      else if (!used) markup += inkLine(rackBox.left + boxWidth + 14, outputTop, rackBox.left + boxWidth + 40, outputTop, 'sc-ink', ' marker-end="url(#sc-arrow)"') + `<circle cx="${rackBox.left + boxWidth + 43}" cy="${outputTop}" r="2.4" class="sc-contact"/>`;
      if (!used) markup += svgText(rackBox.left + boxWidth + 50, outputTop - 3, escapeMarkup(cut(output.flow, 28)), 'sc-tiny sc-mono');
      else markup += svgText(rackBox.left + boxWidth + 20, outputTop - 3, escapeMarkup(cut(output.flow, 28)), 'sc-tiny sc-mono');
    });
  }
  return { width: sheetWidth, height: sheetHeight, body: markup, notes: [
    'EACH BLOCK IS A BUCKET; LEFT ITS INPUTS (THE FLOWS IT RECEIVES), RIGHT ITS OUTPUTS (THE FLOWS IT TRANSMITS).',
    'A WIRE BETWEEN TWO BUCKETS: ONE MAKES THE FLOW THE OTHER TAKES. THE REST COME FROM / GO TO THE AoIP NETWORK.',
    'THE SHEETS THAT FOLLOW DRAW EACH BUCKET INSIDE: ITS STRIPS, CONTROLS, BUSES AND MASTERS.',
    'A PLACE\'S INPUTS ARE ITS POSITIONS, EACH WITH ITS VU (ITS TOWER); AN OPEN TERMINAL = NOT PATCHED.',
  ] };
}
