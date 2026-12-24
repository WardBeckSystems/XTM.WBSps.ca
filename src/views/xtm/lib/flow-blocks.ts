/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The flow of the pools as a block diagram: left to right, layers of groups, high level (user, 2026-12-24: "a work flow
 * from left to right. explain all the recievers, the busses, the module type then a second document explain the intercom
 * like this as a flow chart", "BLOCK DIAGRAM of the components. I dont want crazy detail. layers of groups. The POOL
 * manager shall be the place where all this lives. this is the flow of the pools how they shall be arranged and
 * grouped").
 *
 * The one model of that arrangement. Used by: schematic-blocks.ts (DOCUMENTATION pages 1 and 2) and pool-manager.ts
 * (its FLOW view, which puts the flows of the moment in the receiver pools).
 */

/** One block of a layer: its name, what it holds, and the kinds of flow (pool-manager.ts KINDS) that stand in it. */
export interface Block { name: string; lines: string[]; kinds?: string[] }
/** One layer, a column of the diagram, left to right. */
export interface Layer { name: string; colour: string; blocks: Block[] }
/** One diagram: its title, the control strip over it and its layers. */
export interface BlockDiagram { title: string; control: Block[]; layers: Layer[] }

export const SYSTEM_BLOCKS: BlockDiagram = {
  title: 'THE SYSTEM · RECEIVERS → CHANNELS → INSERTS → BUSSES → OUTPUTS',
  control: [
    { name: 'CONSOLE FACES', lines: ['the footer groups and views'] },
    { name: 'SURFACES', lines: ['MIDI · Stream Deck · touch panel'] },
    { name: 'TAP API', lines: ['API (Application Programming Interface) calls'] },
    { name: 'LOGIC + TALLY', lines: ['rules, lamps, TSL (Television Systems Ltd) out'] },
    { name: 'SYNCHRONIZATION', lines: ['PTP (Precision Time Protocol) · LTC (Linear Time Code)'] },
  ],
  layers: [
    { name: 'RECEIVERS', colour: '#1f6f9f', blocks: [
      { name: 'MICROPHONES', lines: ['announcers, browser microphone'], kinds: ['MICROPHONES'] },
      { name: 'SOUND CARDS', lines: ['hardware inputs, virtual cards'], kinds: ['SOUND CARDS'] },
      { name: 'COMPUTER', lines: ['browser tab, system sound, OBS'], kinds: ['COMPUTER'] },
      { name: 'NETWORK', lines: ['AES67 (audio over IP) receivers'], kinds: ['NETWORK + INPUTS', 'ROUTER'] },
      { name: 'PLUGINS + MXL', lines: ['MXL (Media eXchange Layer) programs'], kinds: ['PLUGINS + MXL (Media eXchange Layer)'] },
      { name: 'PLAYBACK + TONES', lines: ['carts, tape, loops, generators'], kinds: ['PLAYBACK', 'GENERATORS'] },
      { name: 'VIDEO', lines: ['cameras and video sources'], kinds: ['CAMERAS', 'VIDEO SOURCES', 'CLOSED CAPTIONS'] },
      { name: 'PLACES', lines: ['venue and sport microphones'], kinds: ['PLACES'] },
      { name: 'INTERCOM', lines: ['see page 2'], kinds: ['INTERCOM'] },
    ] },
    { name: 'CHANNELS', colour: '#2f7d46', blocks: [
      { name: 'FADER CHANNELS', lines: ['M470F: source, trim, pan, fader, sends'], kinds: ['CONSOLE'] },
      { name: 'PRE-MIX', lines: ['sums sources ahead of one fader'] },
      { name: 'AUTOFADER', lines: ['P160: takes and timed glides'], kinds: ['AUTOFADER'] },
      { name: 'AUTOMIXER', lines: ['A566: gain shared by priority'], kinds: ['AUTOMIXER'] },
    ] },
    { name: 'INSERT MODULES', colour: '#8a5a12', blocks: [
      { name: 'FILTERS', lines: ['equalisers'], kinds: ['FILTERS + COMPRESSORS'] },
      { name: 'DYNAMICS', lines: ['compressors, gates, gain reduction'] },
      { name: 'ECHO', lines: ['echo, crosstalk'] },
      { name: 'REVERB + DELAY', lines: ['reverbs, long delays, defects'], kinds: ['EFFECTS'] },
    ] },
    { name: 'BUSSES', colour: '#6b3fa0', blocks: [
      { name: 'MASTER M1 · M2', lines: ['the programme busses'] },
      { name: 'SUB 1 – 8', lines: ['sub groups, to the masters'] },
      { name: 'AUX A1 – A8', lines: ['sends, before or after the fader'] },
      { name: 'CUE + MONITOR', lines: ['listen without going on air'] },
    ] },
    { name: 'OUTPUTS', colour: '#0f766e', blocks: [
      { name: 'TRANSMITTERS', lines: ['AES67, each signalled by', 'SDP (Session Description Protocol)'] },
      { name: 'SOUND CARDS', lines: ['the console output cards'] },
      { name: 'MONITORING', lines: ['speakers, headphones, meters, loudness'] },
      { name: 'DISTRIBUTION', lines: ['one signal to many'] },
      { name: 'RECORDING', lines: ['recorder, replay'] },
    ] },
  ],
};

export const INTERCOM_BLOCKS: BlockDiagram = {
  title: 'THE INTERCOM · TALKERS → MATRIX → LISTENERS',
  control: [
    { name: 'KEYS', lines: ['TALK and LISTEN on panels and turrets'] },
    { name: 'CROSSPOINTS', lines: ['on, off and level: POST /api/coms'] },
    { name: 'IFB ORDER', lines: ['who may interrupt, and how far the programme dips'] },
    { name: 'TALLY', lines: ['red: microphone open; yellow: talkback'] },
  ],
  layers: [
    { name: 'TALKERS', colour: '#1f6f9f', blocks: [
      { name: 'TURRETS', lines: ['M7886: announcer microphone, gate, EQ, compressor'] },
      { name: 'PANELS', lines: ['M7880 line panels'] },
      { name: 'INTERCOM LINES', lines: ['M7887 lines from outside'] },
      { name: 'NETWORK', lines: ['AES67 and MXL receivers'] },
      { name: 'PROGRAMME', lines: ['the console feeds the IFB'] },
    ] },
    { name: 'MATRIX', colour: '#6b3fa0', blocks: [
      { name: 'CROSSPOINT MATRIX', lines: ['every talker against every listener', 'a switch and a level at each crossing'] },
      { name: 'PARTY LINES + ZONES', lines: ['many talk, many hear'] },
      { name: 'IFB (Interruptible Fold Back)', lines: ['programme in the ear, talkback over it'] },
    ] },
    { name: 'LISTENERS', colour: '#0f766e', blocks: [
      { name: 'TURRETS', lines: ['speaker and headset'] },
      { name: 'PANELS', lines: ['panel speakers'] },
      { name: 'INTERCOM LINES', lines: ['back to the far end'] },
      { name: 'TALENT EARPIECES', lines: ['M7889 IFB feeds'] },
      { name: 'PAGING', lines: ['zones and speakers'] },
    ] },
  ],
};

/** One flow to write inside a receiver block: its value (for a pick) and its name. */
export interface BlockFlow { value: string; name: string }

export const DIAGRAM_WIDTH = 2560;
/** The most names a block writes: the rest are counted. */
const NAMES_SHOWN = 8;
const escapeText = (text: string): string => text.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
const words = (left: number, baseline: number, text: string, size: number, fill: string, weight = 600, more = ''): string =>
  `<text x="${left}" y="${baseline}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}"${more}>${escapeText(text)}</text>`;

/**
 * Draws `diagram` as SVG (Scalable Vector Graphics) markup, DIAGRAM_WIDTH wide. `flows` puts names in the blocks that
 * take kinds of flow. `ink` and `paper` are the colours of the writing and of the blocks.
 */
export function blockDiagramSvg(diagram: BlockDiagram, flows: (kinds: string[]) => BlockFlow[] = () => [], ink = '#2b2118', paper = '#fbf6e9', opened = ''): { body: string; height: number } {
  const left = 60, gap = 90, width = DIAGRAM_WIDTH - 2 * left;
  const controlWidth = (width - 20 * (diagram.control.length + 1)) / diagram.control.length;
  let body = `<rect x="${left}" y="70" width="${width}" height="150" rx="14" fill="none" stroke="#b45309" stroke-width="3"/>`
    + words(left + 20, 102, 'CONTROL', 24, '#b45309', 800) + words(left, 60, diagram.title, 32, ink, 800);
  diagram.control.forEach((block, index) => {
    const across = left + 20 + index * (controlWidth + 20);
    body += `<rect x="${across}" y="118" width="${controlWidth}" height="84" rx="8" fill="${paper}" stroke="#b45309" stroke-width="2"/>`
      + words(across + 14, 150, block.name, 21, ink, 800) + words(across + 14, 182, block.lines[0] ?? '', 17, ink, 500);
  });
  const columnWidth = (width - gap * (diagram.layers.length - 1)) / diagram.layers.length, top = 290;
  // the block that is open writes every name
  const shownOf = (block: Block, count: number): number => (block.name === opened ? count : Math.min(count, NAMES_SHOWN));
  const heightOf = (block: Block): number => {
    const named = flows(block.kinds ?? []);
    return 52 + block.lines.length * 24 + (named.length ? shownOf(block, named.length) * 22 + (named.length > shownOf(block, named.length) ? 22 : 0) + 8 : 0);
  };
  const columnHeights = diagram.layers.map((layer) => layer.blocks.reduce((total, block) => total + heightOf(block) + 18, 70));
  const height = Math.max(900, ...columnHeights);
  diagram.layers.forEach((layer, column) => {
    const across = left + column * (columnWidth + gap);
    body += `<rect x="${across}" y="${top}" width="${columnWidth}" height="${height}" rx="14" fill="${layer.colour}" fill-opacity="0.07" stroke="${layer.colour}" stroke-width="3"/>`
      + words(across + columnWidth / 2, top + 40, layer.name, 27, layer.colour, 800, ' text-anchor="middle"')
      + `<path d="M${across + columnWidth / 2} 222 V${top - 4}" stroke="#b45309" stroke-width="2.5" stroke-dasharray="6 8" fill="none"/>`;
    if (column) body += `<path d="M${across - gap + 8} ${top + height / 2} H${across - 24}" stroke="${ink}" stroke-width="7" fill="none"/><path d="M${across - 26} ${top + height / 2 - 16} L${across - 2} ${top + height / 2} L${across - 26} ${top + height / 2 + 16} Z" fill="${ink}"/>`;
    // the blocks spread over the height of their column
    const spare = (height - columnHeights[column]!) / (layer.blocks.length + 1);
    let down = top + 64 + spare;
    for (const block of layer.blocks) {
      const boxHeight = heightOf(block), named = flows(block.kinds ?? []);
      body += `<rect x="${across + 16}" y="${down}" width="${columnWidth - 32}" height="${boxHeight}" rx="8" fill="${paper}" stroke="${layer.colour}" stroke-width="2.5"/>`
        + words(across + 30, down + 31, `${block.name}${named.length ? ` (${named.length})` : ''}`, 21, ink, 800);
      block.lines.forEach((line, row) => { body += words(across + 30, down + 58 + row * 24, line, 16, ink, 500); });
      const namesTop = down + 58 + block.lines.length * 24;
      const shown = shownOf(block, named.length);
      named.slice(0, shown).forEach((flow, row) => { body += `<g data-flow="${escapeText(flow.value)}" style="cursor:pointer">${words(across + 40, namesTop + row * 22, flow.name.slice(0, 34), 16, layer.colour, 700)}</g>`; });
      if (named.length > shown) body += `<g data-block="${escapeText(block.name)}" style="cursor:pointer">${words(across + 40, namesTop + shown * 22, `+ ${named.length - shown} more`, 15, ink, 500)}</g>`;
      down += boxHeight + 18 + spare;
    }
  });
  return { body, height: top + height + 60 };
}

/** The room a schematic sheet keeps under the diagram for its title block and sheet strip. */
export const TITLE_BLOCK_ROOM = 320;
