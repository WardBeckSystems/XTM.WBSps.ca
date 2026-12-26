/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The last sheets of the SCHEMATIC: the INPUT LIST, the OUTPUT LIST and the LOGIC.
 *
 * Why a separate file: these sheets are tables and cards, not signal drawings. schematic-view.ts uses them through
 * schematic-sheets.ts.
 */

import { cut, svgText, inkLine } from './schematic-ink';
import type { Drawn } from './schematic-mixer';
import type { RackIO } from './schematic-routing';
import { escapeMarkup } from '../core/escape-markup';

// ───────────────────────── The last sheets: the I/O lists and the LOGIC ─────────────────────────

/** The router as the I/O lists see it: its inputs, its outputs (the MXL (Media eXchange Layer) flows that it makes) and what is routed. */
export interface RouterIO { inputs: { tag: string; name: string }[]; outputs: { tag: string; name: string; flow: string; to: string }[]; matrix: boolean[][] }

/** One row of an I/O list. */
interface IoRow { rack: string; name: string; patched: boolean; flow: string; path: string }

/**
 * Draws a table of rows in bands across the sheet, with as many bands as it needs.
 *
 * Why: the user asked for it (user, 2026-12-11: "all the inputs and outputs and their names and if they are patched
 * what their patch path is … this is a table … last pages of the `docs`").
 */
function ioTable(title: string, rows: IoRow[], notes: string[]): Drawn {
  const perBand = 110, rowHeight = 16, headHeight = 22, bandWidth = 1180, gap = 60, sheetLeft = 90, sheetTop = 130;
  const bands = Math.max(1, Math.ceil(rows.length / perBand));
  const sheetWidth = Math.max(2560, sheetLeft * 2 + bands * bandWidth + (bands - 1) * gap);
  const columns: [string, number, boolean][] = [['BUCKET', 0.13, false], ['NAME', 0.17, false], ['PATCHED', 0.07, false], ['FLOW', 0.25, true], ['PATCH PATH', 0.38, false]];
  let markup = svgText(sheetLeft, 74, `${title} · ${rows.length} · ${rows.filter((row) => row.patched).length} PATCHED`, 'sc-head');
  for (let bandIndex = 0; bandIndex < bands; bandIndex++) {
    const part = rows.slice(bandIndex * perBand, (bandIndex + 1) * perBand), bandLeft = sheetLeft + bandIndex * (bandWidth + gap), bandHeight = headHeight + part.length * rowHeight;
    markup += `<rect x="${bandLeft}" y="${sheetTop}" width="${bandWidth}" height="${bandHeight}" class="sc-box"/>` + inkLine(bandLeft, sheetTop + headHeight, bandLeft + bandWidth, sheetTop + headHeight);
    let columnLeft = bandLeft;
    const columnLefts = columns.map(([, share]) => { const start = columnLeft; columnLeft += share * bandWidth; return start; });
    columns.forEach(([columnName], columnIndex) => { if (columnIndex) markup += inkLine(columnLefts[columnIndex], sheetTop, columnLefts[columnIndex], sheetTop + bandHeight, 'sc-ink sc-wire2'); markup += svgText(columnLefts[columnIndex] + 4, sheetTop + 15, columnName, 'sc-tiny sc-bold'); });
    const fit = (text: string, columnIndex: number) => escapeMarkup(cut(text, Math.floor((columns[columnIndex][1] * bandWidth - 8) / (columns[columnIndex][2] ? 5.2 : 5.9))));
    part.forEach((row, rowIndex) => {
      const textTop = sheetTop + headHeight + rowIndex * rowHeight + 12;
      if (rowIndex) markup += inkLine(bandLeft, sheetTop + headHeight + rowIndex * rowHeight, bandLeft + bandWidth, sheetTop + headHeight + rowIndex * rowHeight, `sc-ink sc-faint sc-wire2${row.rack !== part[rowIndex - 1].rack ? '' : ' sc-faint'}`);
      markup += svgText(columnLefts[0] + 4, textTop, fit(row.rack, 0), 'sc-tiny sc-bold') + svgText(columnLefts[1] + 4, textTop, fit(row.name.toUpperCase(), 1), 'sc-tiny')
        + svgText(columnLefts[2] + 4, textTop, row.patched ? 'YES' : '—', row.patched ? 'sc-tiny sc-bold' : 'sc-tiny') + svgText(columnLefts[3] + 4, textTop, fit(row.flow || '—', 3), 'sc-tiny sc-mono')
        + svgText(columnLefts[4] + 4, textTop, fit(row.path.toUpperCase(), 4), 'sc-tiny');
    });
  }
  return { width: sheetWidth, height: Math.max(1400, sheetTop + headHeight + Math.min(rows.length, perBand) * rowHeight + 380), body: markup, notes };
}

/** Gives the maker of each flow: an output of a rack, or of the router. Why: the patch path starts at the maker. */
function makers(racks: RackIO[], router: RouterIO | null): Map<string, string> {
  const makerOfFlow = new Map<string, string>();
  router?.outputs.forEach((output) => { if (output.flow) makerOfFlow.set(output.flow, `ROUTER ${output.tag}`); });
  racks.forEach((rack) => rack.outputs.forEach((output) => { if (output.flow) makerOfFlow.set(output.flow, `${rack.name} ${output.name}`); }));
  return makerOfFlow;
}

/** Draws the INPUT LIST: each input of the router and of each rack, patched or not, and the path of its signal. */
export function inputList(racks: RackIO[], router: RouterIO | null): Drawn {
  const makerOfFlow = makers(racks, router), rows: IoRow[] = [];
  router?.inputs.forEach((input, inputIndex) => {
    const to = router.outputs.filter((_, outputIndex) => router.matrix[inputIndex]?.[outputIndex]).map((output) => output.tag);
    rows.push({ rack: 'ROUTER', name: `${input.tag} ${input.name}`, patched: to.length > 0, flow: '', path: to.length ? `${input.tag} → ${to.join(', ')}` : '' });
  });
  for (const rack of racks) for (const input of rack.inputs) {
    rows.push({ rack: rack.name, name: input.name, patched: !!input.flow, flow: input.flow,
      path: input.flow ? `${makerOfFlow.get(input.flow) ?? 'AoIP NETWORK'} → ${rack.name} ${input.name}` : '' });
  }
  return ioTable('INPUT LIST', rows, [
    'EVERY INPUT OF THE ROUTER AND OF EVERY BUCKET, PATCHED OR NOT, IN BUCKET ORDER.',
    'PATCHED = A FLOW IS RECEIVED THERE (ROUTER: ROUTED TO AN OUTPUT). PATCH PATH = WHERE THE SIGNAL COMES FROM → WHERE IT LANDS.',
    'A FLOW NO BUCKET OR ROUTER MAKES COMES OFF THE AoIP NETWORK. DRAWN LIVE FROM THE TAP.',
  ]);
}

/** Draws the OUTPUT LIST: each output and its destination. */
export function outputList(racks: RackIO[], router: RouterIO | null): Drawn {
  const rows: IoRow[] = [];
  const takers = (flow: string) => racks.flatMap((rack) => rack.inputs.filter((input) => flow && input.flow === flow).map((input) => `${rack.name} ${input.name}`));
  router?.outputs.forEach((output, outputIndex) => {
    const from = router.inputs.filter((_, inputIndex) => router.matrix[inputIndex]?.[outputIndex]).map((input) => input.tag), to = takers(output.flow);
    rows.push({ rack: 'ROUTER', name: `${output.tag} ${output.name}`, patched: from.length > 0, flow: output.flow,
      path: from.length ? `${from.join(' + ')} → ${output.tag} → ${[output.to, ...to].join(', ')}` : '' });
  });
  for (const rack of racks) for (const output of rack.outputs) {
    const to = takers(output.flow);
    rows.push({ rack: rack.name, name: output.name, patched: to.length > 0, flow: output.flow,
      path: output.flow ? `${rack.name} ${output.name} → ${to.length ? to.join(', ') : 'AoIP NETWORK'}` : '' });
  }
  return ioTable('OUTPUT LIST', rows, [
    'EVERY OUTPUT OF THE ROUTER AND OF EVERY BUCKET, IN BUCKET ORDER.',
    'PATCHED = SOMETHING HERE TAKES IT (ROUTER: AN INPUT ROUTED TO IT). PATCH PATH = WHERE IT COMES FROM → WHERE IT GOES.',
    'EVERY FLOW IS ALSO ON THE AoIP NETWORK FOR ANY RECEIVER. DRAWN LIVE FROM THE TAP.',
  ]);
}

/** A program as the LOGIC sheet draws it: its name, what it is, and its stacks in words. */
export interface LogicCard { name: string; sub: string; stacks: { depth: number; text: string; hat: boolean }[][] }

/**
 * Draws the LOGIC sheet: the user's programs, then the programs of the console (core.ts). Each is a card of Scratch
 * stacks, drawn in ink.
 *
 * Why: the user asked for it (user, 2026-12-10: "I would like any logic also documented", "that scratch logic of the
 * core functionality should be there as well").
 */
export function logicSheet(user: LogicCard[], core: LogicCard[]): Drawn {
  const sheetLeft = 90, sheetTop = 140, cardWidth = 560, gap = 40, columnBottom = 2150, lineHeight = 15, charactersPerLine = 92;
  const unusedColumns: string[] = [];
  let markup = svgText(sheetLeft, 74, `LOGIC · ${user.length} PROGRAMS OF YOURS · ${core.length} OF THE CONSOLE'S OWN`, 'sc-head');
  let column = 0, cardTop = sheetTop, bottom = sheetTop;
  const put = (cardHeight: number) => { if (cardTop + cardHeight > columnBottom && cardTop > sheetTop) { column++; cardTop = sheetTop; } const at = { x: sheetLeft + column * (cardWidth + gap), y: cardTop }; cardTop += cardHeight + gap; bottom = Math.max(bottom, cardTop); return at; };
  const wrap = (text: string, width: number) => { const out: string[] = []; let line = ''; for (const word of text.split(' ')) { if ((line + word).length > width && line) { out.push(line.trimEnd()); line = '  '; } line += `${word} `; } if (line.trim()) out.push(line.trimEnd()); return out; };
  const card = (logicCard: LogicCard) => {
    // A card is not taller than a column. After MAX_BLOCKS, the blocks are counted, not drawn (a MIDI (Musical Instrument Digital Interface) program has hundreds).
    const MOST_BLOCKS = 60;
    let left = MOST_BLOCKS, more = 0;
    const kept = logicCard.stacks.map((st) => st.filter(() => (left-- > 0 ? true : (more++, false)))).filter((st) => st.length);
    if (more) kept.push([{ depth: 0, text: `… AND ${more} MORE BLOCKS LIKE THESE (SEE THE LOGIC TAB)`, hat: false }]);
    const lines = kept.map((stack) => stack.map((block) => ({ ...block, rows: wrap(block.text, charactersPerLine - block.depth * 4) })));
    const cardHeight = 52 + lines.reduce((total, stack) => total + 16 + stack.reduce((stackTotal, block) => stackTotal + block.rows.length * lineHeight + 8, 0), 0);
    const at = put(cardHeight);
    let cardMarkup = `<rect x="${at.x}" y="${at.y}" width="${cardWidth}" height="${cardHeight}" class="sc-box"/>` + svgText(at.x + 10, at.y + 20, escapeMarkup(logicCard.name), 'sc-title') + svgText(at.x + 10, at.y + 36, escapeMarkup(cut(logicCard.sub, 90)), 'sc-micro sc-mono');
    let blockTop = at.y + 52;
    for (const stack of lines) {
      for (const block of stack) {
        const blockLeft = at.x + 14 + block.depth * 22, blockWidth = cardWidth - 28 - block.depth * 22, blockHeight = block.rows.length * lineHeight + 4;
        // A hat: the Scratch cap. A block: the notch at its top left.
        cardMarkup += block.hat ? `<path d="M${blockLeft} ${blockTop + 6} Q${blockLeft + 40} ${blockTop - 8} ${blockLeft + 80} ${blockTop + 2} H${blockLeft + blockWidth} V${blockTop + blockHeight} H${blockLeft} Z" class="sc-box"/>`
          : `<path d="M${blockLeft} ${blockTop} H${blockLeft + 10} l4 4 h10 l4 -4 H${blockLeft + blockWidth} V${blockTop + blockHeight} H${blockLeft} Z" class="sc-box"/>`;
        block.rows.forEach((row, rowIndex) => { cardMarkup += svgText(blockLeft + 8, blockTop + 12 + rowIndex * lineHeight, escapeMarkup(row), block.hat ? 'sc-tiny sc-bold' : 'sc-tiny'); });
        blockTop += blockHeight + 4;
      }
      blockTop += 16;
    }
    return cardMarkup;
  };
  // Do not draw an empty program (no blocks yet).
  user = user.filter((logicCard) => logicCard.stacks.some((stack) => stack.length));
  if (user.length) { markup += svgText(sheetLeft, sheetTop - 18, 'YOUR PROGRAMS (LOGIC TAB)', 'sc-sub'); user.forEach((logicCard) => { markup += card(logicCard); }); column++; cardTop = sheetTop; }
  markup += svgText(sheetLeft + column * (cardWidth + gap), sheetTop - 18, "THE CONSOLE'S OWN LOGIC (WHAT ITS KEYS DO)", 'sc-sub');
  core.forEach((logicCard) => { markup += card(logicCard); });
  void unusedColumns;
  const sheetWidth = Math.max(2560, sheetLeft * 2 + (column + 1) * (cardWidth + gap));
  return { width: sheetWidth, height: Math.max(1400, bottom + 330), body: markup, notes: [
    'EACH CARD A PROGRAM, EACH STACK A SCRIPT: ITS HAT (WHEN …) FIRST, THE BLOCKS IT RUNS UNDER IT, INSIDE AN IF / REPEAT INDENTED.',
    'YOUR PROGRAMS: THE LOGIC TAB\'S, WITH THEIR MODE (OFF / SIMULATE / ARMED). THE CONSOLE\'S OWN: WHAT ITS KEYS DO, WRITTEN IN THE SAME BLOCKS (NOT RUN BY LOGIC).',
    'A * IN A TALLY PATH = ANY ONE PART; IN A POST BODY = THE SAME MODULE\'S NUMBER. A TALLY IS AN IS-07 SOURCE (GET /api/is07).',
  ] };
}
