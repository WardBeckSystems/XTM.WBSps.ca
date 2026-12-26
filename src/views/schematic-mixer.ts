/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The console drawing of a mixer rack: the types of a sheet, the Ward-Beck symbols and the mixer() function, with the
 * plan, isometric view, talent and patch table of a placement.
 *
 * Why a separate file: each rack sheet uses the same console drawing. The rack files give the data, and this file
 * draws it. Users: schematic-racks.ts, schematic-intercom.ts, schematic-routing.ts, schematic-lists.ts (types), and
 * schematic-view.ts through schematic-sheets.ts.
 */

import { cut, svgText, inkLine, dot, DAEMON_URL } from './schematic-ink';
import { escapeMarkup } from '../core/escape-markup';

/** A control on the drawing: its kind, its JSON (JavaScript Object Notation) key and its setting. Why: the rack files describe each control with it. */
export interface Control {
  /** meter: a VU (Volume Unit) bridged off the line (value = its dBFS). */
  kind: 'pot' | 'sw' | 'sel' | 'val' | 'meter';
  /**
   * A second input: the flow (value) drops from the AoIP rail into the strip at this control (user, 2026-12-08:
   * "there should be a second input from the MXL (Media eXchange Layer)").
   */
  feed?: boolean;
  key: string;
  value: string;
  /** A key: closed. */
  on?: boolean;
  /** A knob: the position of its wiper, 0 … 1. */
  fraction?: number;
}
/** The crossing of a strip and a bus: its assign switch (closed = on) and what it sends there. */
export interface Assign {
  on: boolean; text?: string;
  /**
   * A send with a PRE / POST selector (an auxiliary): true = taken before the level pot (user, 2026-12-08: "the auxiliary
   * has a pre and post selector").
   */
  takenBeforeFader?: boolean;
}
/** A channel strip (or a panel, with no input). */
export interface Strip {
  title: string;
  label?: string;
  /** The label is the user's own (their masking tape). The sheet writes it in red ballpoint (user, 2026-12-10). */
  tape?: boolean;
  flow?: string;
  /** The POST body that selects it. */
  body: string;
  /** The name of a bus of the same rack that feeds it directly by a wire, never by the network (the SUB n of the M473s). */
  source?: string;
  controls: Control[];
  /** One for each bus: its assign switch, or null when it never reaches that bus. */
  assign?: (Assign | null)[];
  /** Its own output (a strip that is its own mix: the AUTOFADER, a station). */
  out?: string;
  /**
   * The pan splits the strip into a pair (user, 2026-12-08: "there is a pan missing"; the PAN of the M470A feeds
   * M1 / M2, S1 / S2 …). Its first `pan` buses are in pairs: the left leg on the strip, the right leg beside it.
   */
  pan?: number;
  /** A return that comes back beside its output (for an IFB (Interruptible Foldback): the talkback of the talent; user, 2026-12-08: "Each IFB needs a return"). */
  returnFeed?: string;
  dbfs?: number;
  /**
   * The strip is one unit of several modules (a turret: M7886 + M755 + M467 + M462B + M466 + M466M): a dashed box
   * around the whole strip, with this name at its foot (user, 2026-12-13: "the turret signal path to appear on the
   * screen as one group").
   */
  group?: string;
}
/** A summing bus across the foot, and its master. */
export interface Bus { name: string; flow?: string; also?: string; body?: string; controls: Control[]; dbfs?: number }
/**
 * The plan of a place: its positions where they stand (x −1 left … 1 right, y in its range front … back).
 * - `half`: the half size of the field in metres (a picked sport or place). It gives the time from each position to
 *   the centre.
 * - `pos[].tape`: the user's own name (red ballpoint).
 * - `pos[].ms`: the delay at the centre point (the delay_ms of the TAP).
 */
export interface PlanMap { name: string; depthRange: [number, number]; half?: [number, number]; positions: { positionNumber: number; across: number; depth: number; on: boolean; name: string; tape?: boolean; patched: boolean; dbfs?: number; levelDecibels?: number; delayMilliseconds?: number }[] }
/** The patch of a placement after its positions (Placements.WBSps.ca): talkers through their M7886 turret, and athletes. */
export interface TalkRow { channel: number; name: string; microphone: string; at?: string; role?: string; box?: string }
/** A row of the patch table beside the plan (user, 2026-12-10: "a table of all the channels and their patch point"). */
export interface PatchCell { channel: number; name: string; tape?: boolean; microphone: string; source: string; point: string }
/** A rack as a console: its URL (Uniform Resource Locator), strips, buses, head text, foot note and placement parts. Why: mixer() draws it. */
export interface Mixer { api: string; strips: Strip[]; buses: Bus[]; head: string; foot?: string; map?: PlanMap; talk?: TalkRow[]; patch?: PatchCell[] }
/** A drawn sheet: its size, its SVG (Scalable Vector Graphics) body and its notes. Why: schematic-view.ts puts it on the paper. */
export interface Drawn { width: number; height: number; body: string; notes: string[] }

// ───────────────────────── The symbols ─────────────────────────

/**
 * Gives a control in a vertical signal line at (x, y), with its dotted external control link from the control line of
 * the strip at controlLineLeft (to its right). It takes 44 units of height.
 *
 * Why: each control has its own Ward-Beck symbol and its API (Application Programming Interface) link.
 */
function controlSymbol(control: Control, left: number, top: number, controlLineLeft: number): string {
  let markup = '';
  let actuatorLeft = left + 14, actuatorTop = top; // The actuator: where the dotted link ends.
  const isInsert = control.kind === 'sw' && /^(filt|comp|gate|eq)\b/.test(control.key);
  const insertKind = /^(\w+)/.exec(control.key)?.[1] ?? '';
  const INSERT_NAMES: Record<string, string> = { filt: 'FILTER', comp: 'COMP', gate: 'GATE', eq: 'EQ' };
  if (control.kind === 'pot' && control.key === 'level_db') {
    // The fader as Ward-Beck drew it (user, 2026-12-08, the `CHAN` FADER symbol): a box, FADER across its head, the
    // slant of the attenuator through it, and its arrow at its setting.
    markup += inkLine(left, top - 18, left, top - 16) + `<rect x="${left - 19}" y="${top - 16}" width="38" height="32" class="sc-box"/>` + inkLine(left, top + 16, left, top + 18);
    markup += svgText(left, top - 7, 'FADER', 'sc-micro sc-bold', 'middle');
    const fraction = control.fraction ?? 0.5;
    markup += inkLine(left, top - 4, left, top + 16) + inkLine(left - 9, top + 13, left + 9, top + 1 - fraction * 4, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    actuatorLeft = left + 19; actuatorTop = top;
  } else if (isInsert) {
    // An ancillary (user, 2026-12-08, the ANCILLARIES drawing): the insert module in a dashed box, the line out to it
    // and back. When bypassed (FALSE), the line goes straight past it.
    const name = control.key.replace(/^(filt|comp|gate|eq)\s*/, '') || INSERT_NAMES[insertKind]!;
    markup += `<rect x="${left + 4}" y="${top - 13}" width="40" height="26" class="sc-box sc-anc"/>` + svgText(left + 24, top - 2, escapeMarkup(cut(name.toUpperCase(), 8)), 'sc-tiny sc-bold', 'middle')
      + svgText(left + 24, top + 8, INSERT_NAMES[insertKind]!, 'sc-tiny', 'middle');
    if (control.on) markup += inkLine(left, top - 18, left, top - 7) + inkLine(left, top - 7, left + 4, top - 7, 'sc-ink', ' marker-end="url(#sc-arrow)"') + inkLine(left + 4, top + 7, left, top + 7) + inkLine(left, top + 7, left, top + 18);
    else markup += inkLine(left, top - 18, left, top + 18) + `<circle cx="${left}" cy="${top - 7}" r="1.8" class="sc-contact"/><circle cx="${left}" cy="${top + 7}" r="1.8" class="sc-contact"/>`;
    actuatorLeft = left + 44; actuatorTop = top;
  } else if (control.kind === 'meter') {
    // A VU bridged off the line (the position of a place: its tower; user, 2026-12-08: "the arena VU meters should be on the levels").
    markup += inkLine(left, top - 18, left, top + 18) + dot(left, top, 2) + inkLine(left, top, left + 9, top) + vuFace(left + 23, top, '');
    actuatorLeft = left + 37;
  } else if (control.kind === 'pot') {
    // A pot in the line: the resistor, with the wiper arrow from the right at its setting.
    markup += inkLine(left, top - 18, left, top - 12) + `<path d="M${left} ${top - 12} l6 3 l-12 4 l12 4 l-12 4 l12 4 l-6 3" class="sc-ink"/>` + inkLine(left, top + 12, left, top + 18);
    const wy = top + 10 - (control.fraction ?? 0.5) * 20;
    markup += inkLine(left + 18, wy, left + 7, wy, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    actuatorLeft = left + 18; actuatorTop = wy;
  } else if (control.kind === 'sw') {
    // A key: two contacts, with the blade closed across them or lifted open.
    markup += inkLine(left, top - 18, left, top - 10) + inkLine(left, top + 10, left, top + 18);
    markup += `<circle cx="${left}" cy="${top - 10}" r="2.2" class="sc-contact"/><circle cx="${left}" cy="${top + 10}" r="2.2" class="sc-contact sc-on"/>`;
    markup += control.on ? inkLine(left, top + 10, left + 2, top - 9, 'sc-ink sc-wiper') : inkLine(left, top + 10, left + 11, top - 6, 'sc-ink sc-wiper');
    actuatorLeft = left + (control.on ? 1 : 6); actuatorTop = top + (control.on ? 0 : 2);
  } else if (control.kind === 'sel') {
    // A selector: its setting in a box in the line.
    markup += inkLine(left, top - 18, left, top - 9) + inkLine(left, top + 9, left, top + 18);
    markup += `<rect x="${left - 22}" y="${top - 9}" width="44" height="18" class="sc-box sc-selbox"/>` + svgText(left, top + 4, escapeMarkup(cut(control.value.toUpperCase(), 7)), 'sc-ref', 'middle');
    actuatorLeft = left + 22;
  } else {
    // A value read back: the line passes, with the value written beside it.
    markup += inkLine(left, top - 18, left, top + 18) + `<circle cx="${left}" cy="${top}" r="2" class="sc-dot"/>`;
    actuatorLeft = left + 2;
  }
  // The dotted external control link, the key and its value.
  markup += inkLine(controlLineLeft, actuatorTop, actuatorLeft + 2, actuatorTop, 'sc-api') + dot(controlLineLeft, actuatorTop, 1.8);
  // Keys and values on the left of the line, clear of the symbol (a selector box is 44 wide); the right side is the
  // dotted control's.
  const labelLeft = control.kind === 'pot' && control.key === 'level_db' ? left - 23 : control.kind === 'sel' ? left - 25 : left - 10;
  if (control.kind === 'meter') { markup += svgText(labelLeft, top + 4, escapeMarkup(control.value), 'sc-micro', 'end'); return markup; }
  // An ancillary's module is in its box: beside it only its kind (gate, `eq`, `comp`, `filt`), not the module again.
  markup += svgText(labelLeft, top - 3, escapeMarkup(isInsert ? insertKind : control.key), 'sc-key', 'end');
  if (control.kind !== 'sel' || control.value.length > 7) markup += svgText(labelLeft, top + 9, escapeMarkup(cut(control.value, 14)), 'sc-val', 'end');
  return markup;
}

/**
 * Gives the meter as Ward-Beck drew it (user, 2026-12-08, the M1 VI symbol), with its middle at (x, centreTop).
 *
 * Why: each VU on the sheets uses this symbol: a square case, a window with the arc of the scale and the needle, the
 * dark band at the foot of the scale, and its name above it.
 */
export function vuFace(left: number, centreTop: number, name = 'VU'): string {
  return `<rect x="${left - 14}" y="${centreTop - 12}" width="28" height="24" class="sc-box sc-vucase"/>`
    + `<path d="M${left - 10} ${centreTop - 2}Q${left} ${centreTop - 10} ${left + 10} ${centreTop - 2}" class="sc-ink" style="stroke-width:1"/>`
    + inkLine(left - 7, centreTop - 8, left + 1, centreTop + 4) + `<rect x="${left - 14}" y="${centreTop + 5}" width="28" height="7" class="sc-dot"/>`
    + (name ? svgText(left + 17, centreTop - 5, escapeMarkup(name), 'sc-tiny sc-bold') : '');
}

/** Gives a VU meter bridged off a line at (x, y), with the meter below and the dBFS beside it. */
export function vu(left: number, top: number, dbfs?: number, down = true): string {
  const direction = down ? 1 : -1;
  let markup = dot(left, top, 2.2) + inkLine(left, top, left, top + 14 * direction);
  const meterTop = top + 28 * direction;
  markup += vuFace(left, meterTop);
  if (dbfs !== undefined && dbfs > -100) markup += svgText(left + 17, meterTop + 4, `${dbfs.toFixed(0)} dBFS`, 'sc-ref');
  return markup;
}

/** Gives the EXTERNAL CONTROL bus across the top: the URL, GET and POST, drawn dotted. Why: the API is an external control. */
export function apiBus(busStart: number, busEnd: number, top: number, api: string, note = ''): string {
  return inkLine(busStart, top, busEnd, top, 'sc-api sc-apibus') + inkLine(busStart, top + 6, busEnd, top + 6, 'sc-api sc-apibus')
    + `<rect x="${busStart - 46}" y="${top - 13}" width="40" height="32" class="sc-box"/>` + svgText(busStart - 26, top + 8, 'API', 'sc-ref', 'middle')
    + svgText(busStart, top - 10, `EXTERNAL CONTROL  ·  ${escapeMarkup(DAEMON_URL + api)}`, 'sc-url')
    + svgText(busEnd, top - 10, escapeMarkup(note || `GET ${api} = STATUS  ·  POST ${api} {…} = SET`), 'sc-url', 'end');
}

// ───────────────────────── A mixer rack as a console ─────────────────────────

/**
 * Draws a rack as a console: the strips, their controls, the buses and masters, and the placement parts.
 *
 * Why: each rack sheet is a console drawing. The rack files give a Mixer, and this function draws it.
 */
export function mixer(mixerSpecification: Mixer, sheetWidth = 2560): Drawn {
  const apiTop = 110, railTop = 178, stripTop = 214;
  const stripCount = mixerSpecification.strips.length;
  const busControlCount = mixerSpecification.buses.reduce((widest, bus) => Math.max(widest, bus.controls.length), 0);
  const masterWidth = mixerSpecification.buses.length ? 320 + busControlCount * 96 : 0;
  const stripsLeft = mixerSpecification.buses.length ? 160 : 90, stripsRight = sheetWidth - 70 - masterWidth;
  const stripWidth = Math.min(190, (stripsRight - stripsLeft) / Math.max(1, stripCount));
  const most = Math.max(0, ...mixerSpecification.strips.map((strip) => strip.controls.length));
  const controlsTop = stripTop + 84, pitch = 46;
  const bus0 = controlsTop + most * pitch + 26, busPitch = mixerSpecification.buses.length > 8 ? 26 : 34;
  const footTop = bus0 + Math.max(0, mixerSpecification.buses.length - 1) * busPitch;
  // The URL across the top (a sheet with its own URL bus leaves it out), and the AoIP network that the inputs drop from.
  let markup = mixerSpecification.api ? apiBus(stripsLeft, sheetWidth - 70, apiTop, mixerSpecification.api) : '';
  if (mixerSpecification.strips.some((strip) => strip.flow !== undefined || strip.controls.some((control) => control.feed))) markup += inkLine(stripsLeft - 30, railTop, stripsRight, railTop, 'sc-ink sc-railline') + svgText(stripsLeft - 30, railTop - 10, 'AoIP NETWORK · MXL', 'sc-sub');
  if (mixerSpecification.head) markup += svgText(stripsLeft - 30, 74, escapeMarkup(mixerSpecification.head), 'sc-head');
  mixerSpecification.strips.forEach((strip, stripIndex) => {
    const stripLeft = stripsLeft + stripWidth * stripIndex + stripWidth * 0.55, controlLineLeft = stripLeft + stripWidth * 0.36;
    // The input from the network, and the name of the strip.
    const inputTop = stripTop + 60;
    // Its name, its tape and its source in a square box (user, 2026-12-10: "this gets cluttered … put the text in a
    // square box", "and the source there as well"). The input wire stops at its top. The signal line leaves its foot.
    const boxWidth = Math.min(150, stripWidth * 0.66), boxTop = stripTop - 7, boxBottom = stripTop + 39;
    if (strip.flow !== undefined) markup += dot(stripLeft, railTop, 3) + inkLine(stripLeft, railTop, stripLeft, boxTop - 1, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    // A bus of this rack, wired directly in (under the network rail, not from it).
    if (strip.source) markup += `<rect x="${stripLeft - 30}" y="${railTop + 6}" width="60" height="16" class="sc-box"/>` + svgText(stripLeft, railTop + 18, escapeMarkup(strip.source), 'sc-tiny sc-bold', 'middle') + inkLine(stripLeft, railTop + 22, stripLeft, boxTop - 1, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    markup += `<rect x="${(stripLeft - boxWidth / 2).toFixed(1)}" y="${boxTop}" width="${boxWidth.toFixed(1)}" height="${boxBottom - boxTop}" class="sc-box sc-chbox"/>` + inkLine(stripLeft, boxBottom, stripLeft, inputTop);
    markup += svgText(stripLeft, stripTop + 6, escapeMarkup(cut(strip.title, Math.round(boxWidth / 7))), 'sc-pin sc-bold', 'middle');
    if (strip.label) markup += svgText(stripLeft, stripTop + 20, escapeMarkup(cut(strip.label.toUpperCase(), Math.round(boxWidth / (strip.tape ? 6.8 : 6.2)))), strip.tape ? 'sc-pinsub sc-pen' : 'sc-pinsub', 'middle');
    markup += svgText(stripLeft, stripTop + 33, escapeMarkup(strip.flow ? cut(strip.flow, Math.round(boxWidth / 5.9)) : strip.source ? 'DIRECT' : strip.flow === undefined ? '' : 'NO SOURCE'), 'sc-pinsub sc-mono', 'middle');
    // Its dotted external control drop from the URL, with the POST body on it.
    const last = strip.assign?.length ? bus0 + (strip.assign.length - 1) * busPitch : controlsTop + (strip.controls.length - 1) * pitch;
    markup += dot(controlLineLeft, apiTop + 6, 2) + inkLine(controlLineLeft, apiTop + 6, controlLineLeft, last + 4, 'sc-api');
    markup += svgText(controlLineLeft + 4, apiTop + 26, escapeMarkup(stripWidth < 130 ? strip.body.replace(/ /g, '') : strip.body), stripWidth < 110 ? 'sc-tiny sc-mono sc-bold' : 'sc-url', 'start');
    // The signal line down through each control.
    markup += inkLine(stripLeft, inputTop, stripLeft, controlsTop - 18);
    strip.controls.forEach((control, controlIndex) => {
      const controlTop = controlsTop + controlIndex * pitch;
      markup += controlSymbol(control, stripLeft, controlTop, controlLineLeft);
      if (control.feed) {
        // A second input from the AoIP rail, into this control from the left (between the key and its value).
        const feedLeft = stripLeft - stripWidth * 0.44;
        markup += dot(feedLeft, railTop, 3) + inkLine(feedLeft, railTop, feedLeft, controlTop) + inkLine(feedLeft, controlTop, stripLeft - 4, controlTop, 'sc-ink', ' marker-end="url(#sc-arrow)"') + dot(stripLeft, controlTop, 2);
      }
      if (controlIndex < strip.controls.length - 1) markup += inkLine(stripLeft, controlTop + 18, stripLeft, controlTop + pitch - 18);
    });
    const signalEnd = controlsTop + (strip.controls.length - 1) * pitch + 18;
    if (strip.assign?.length) {
      markup += inkLine(stripLeft, signalEnd, stripLeft, bus0 + (strip.assign.length - 1) * busPitch - 10);
      // The PRE line: tapped from the strip above its level pot, down beside it to the sends that have a selector.
      const levelIndex = strip.controls.findIndex((control) => control.key === 'level_db');
      const beforeFaderRows = strip.assign.map((assignment, busIndex) => (assignment && assignment.takenBeforeFader !== undefined ? busIndex : -1)).filter((busIndex) => busIndex >= 0);
      const beforeFaderLineLeft = stripLeft + 24;
      if (levelIndex >= 0 && beforeFaderRows.length) {
        const beforeFaderTapTop = controlsTop + levelIndex * pitch - 20, beforeFaderLineEnd = bus0 + Math.max(...beforeFaderRows) * busPitch - 10;
        markup += dot(stripLeft, beforeFaderTapTop, 2.2) + inkLine(stripLeft, beforeFaderTapTop, beforeFaderLineLeft, beforeFaderTapTop) + inkLine(beforeFaderLineLeft, beforeFaderTapTop, beforeFaderLineLeft, beforeFaderLineEnd) + svgText(beforeFaderLineLeft + 3, beforeFaderTapTop + 10, 'PRE', 'sc-tiny');
      }
      // The right leg of the pan: from below the pan pot, down beside the strip to the last pair that it feeds.
      const panIndex = strip.controls.findIndex((control) => control.key === 'pan'), rightLegLeft = stripLeft + 9;
      const panned = strip.pan && panIndex >= 0 ? strip.pan : 0;
      if (panned) {
        const panTapTop = controlsTop + panIndex * pitch + 22, rightLegEnd = bus0 + (panned - 1) * busPitch - 10;
        markup += dot(stripLeft, panTapTop, 2) + inkLine(stripLeft, panTapTop, rightLegLeft, panTapTop) + inkLine(rightLegLeft, panTapTop, rightLegLeft, rightLegEnd) + svgText(stripLeft - 3, panTapTop + 9, 'L', 'sc-micro', 'end') + svgText(rightLegLeft + 3, panTapTop + 9, 'R', 'sc-micro');
      }
      strip.assign.forEach((assignment, busIndex) => {
        if (!assignment) return;
        const busTop = bus0 + busIndex * busPitch;
        if (panned && busIndex < panned && busIndex % 2) {
          // The right bus of a pair: its switch is on the right leg of the pan.
          const rightContactLeft = rightLegLeft + 10;
          markup += dot(rightLegLeft, busTop - 10, 2) + `<circle cx="${rightContactLeft}" cy="${busTop}" r="2.2" class="sc-contact${assignment.on ? ' sc-on' : ''}"/>`;
          markup += assignment.on ? inkLine(rightLegLeft, busTop - 10, rightContactLeft - 1, busTop - 1, 'sc-ink sc-wiper') : inkLine(rightLegLeft, busTop - 10, rightContactLeft + 3, busTop - 15, 'sc-ink sc-wiper');
          markup += inkLine(controlLineLeft, busTop - 9, rightLegLeft + 6, busTop - 9, 'sc-api');
          return;
        }
        const contactLeft = stripLeft + 12;
        if (assignment.takenBeforeFader !== undefined && levelIndex >= 0 && beforeFaderRows.length) {
          // The PRE / POST selector: a contact on the PRE line and one on the strip (after the fader). The blade goes
          // from the contact of the send on the bus up to the chosen contact. When the send is off, the blade is lifted.
          const chosenLeft = assignment.takenBeforeFader ? beforeFaderLineLeft : stripLeft, otherLeft = assignment.takenBeforeFader ? stripLeft : beforeFaderLineLeft;
          markup += dot(chosenLeft, busTop - 10, 2) + `<circle cx="${otherLeft}" cy="${busTop - 10}" r="2" class="sc-contact"/>` + `<circle cx="${contactLeft}" cy="${busTop}" r="2.2" class="sc-contact${assignment.on ? ' sc-on' : ''}"/>`;
          markup += assignment.on ? inkLine(contactLeft, busTop - 1, chosenLeft, busTop - 9, 'sc-ink sc-wiper') : inkLine(contactLeft, busTop - 1, contactLeft + (chosenLeft - contactLeft) * 0.55, busTop - 13, 'sc-ink sc-wiper');
          markup += inkLine(controlLineLeft, busTop - 9, beforeFaderLineLeft + 4, busTop - 9, 'sc-api');
          markup += svgText(beforeFaderLineLeft + 6, busTop - 2, escapeMarkup(`${assignment.takenBeforeFader ? 'PRE' : 'PST'}${assignment.text ? ` ${assignment.text}` : ''}`), 'sc-ref');
          return;
        }
        // The assign switch from the strip down onto the bus.
        markup += dot(stripLeft, busTop - 10, 2) + `<circle cx="${contactLeft}" cy="${busTop}" r="2.2" class="sc-contact${assignment.on ? ' sc-on' : ''}"/>`;
        markup += assignment.on ? inkLine(stripLeft, busTop - 10, contactLeft - 1, busTop - 1, 'sc-ink sc-wiper') : inkLine(stripLeft, busTop - 10, contactLeft + 3, busTop - 15, 'sc-ink sc-wiper');
        markup += inkLine(controlLineLeft, busTop - 9, stripLeft + 6, busTop - 9, 'sc-api');
        if (assignment.text) markup += svgText(contactLeft + 5, busTop - 4, escapeMarkup(assignment.text), 'sc-ref');
      });
    } else if (strip.out) {
      markup += vu(stripLeft, signalEnd + 6, strip.dbfs);
      markup += inkLine(stripLeft, signalEnd, stripLeft, signalEnd + 70) + inkLine(stripLeft, signalEnd + 70, stripLeft, signalEnd + 96, 'sc-ink', ' marker-end="url(#sc-arrow)"');
      markup += svgText(stripLeft, signalEnd + 112, escapeMarkup(cut(strip.out, Math.round(stripWidth / 5.8))), 'sc-pinsub sc-mono', 'middle') + svgText(stripLeft, signalEnd + 126, 'AES67 / MXL', 'sc-dest', 'middle');
      if (strip.returnFeed) {
        // The return: up from its open terminal beside the output, into the strip.
        const returnLeft = stripLeft + 30;
        markup += `<circle cx="${returnLeft}" cy="${signalEnd + 98}" r="2.4" class="sc-contact"/>` + inkLine(returnLeft, signalEnd + 96, returnLeft, signalEnd + 4, 'sc-ink', ' marker-end="url(#sc-arrow)"') + dot(returnLeft, signalEnd, 2) + inkLine(stripLeft, signalEnd, returnLeft, signalEnd);
        markup += svgText(returnLeft + 4, signalEnd + 140, 'RETURN', 'sc-tiny sc-bold') + svgText(returnLeft + 4, signalEnd + 151, escapeMarkup(strip.returnFeed), 'sc-micro');
      }
    }
    if (strip.group) {
      // The unit around the whole strip: from above its name box down past its output (turret: one bunch).
      const groupLeft = stripLeft - stripWidth * 0.47, groupWidth = stripWidth * 0.94, groupTop = stripTop - 20, groupBottom = (strip.out && !strip.assign?.length ? signalEnd + 134 : signalEnd + 30);
      markup += `<rect x="${groupLeft.toFixed(1)}" y="${groupTop}" width="${groupWidth.toFixed(1)}" height="${(groupBottom - groupTop).toFixed(1)}" rx="6" class="sc-group"/>`;
      markup += svgText(stripLeft, groupBottom + 14, escapeMarkup(cut(strip.group.toUpperCase(), Math.round(groupWidth / 6.2))), 'sc-pinsub sc-bold', 'middle');
    }
  });
  // The buses across the foot, each to its master.
  const mastersLeft = stripsRight + 40;
  mixerSpecification.buses.forEach((bus, busIndex) => {
    const busTop = bus0 + busIndex * busPitch;
    markup += inkLine(stripsLeft - 30, busTop, mastersLeft, busTop, 'sc-ink sc-busline') + svgText(stripsLeft - 34, busTop + 4, escapeMarkup(bus.name), 'sc-pin', 'end');
    let slotLeft = mastersLeft;
    for (const control of bus.controls) {
      // Each control in its own horizontal slot: a pot with its wiper from above, a key, or a selector box. Its key
      // and value are above it. Its dotted external control goes up to the URL.
      const slot = 96, slotCentre = slotLeft + slot / 2;
      markup += inkLine(slotLeft, busTop, slotCentre - 20, busTop) + inkLine(slotCentre + 20, busTop, slotLeft + slot, busTop);
      if (control.kind === 'pot') {
        markup += `<path d="M${slotCentre - 20} ${busTop} l3 -5 l6 10 l6 -10 l6 10 l6 -10 l6 10 l4 -5" class="sc-ink"/>`;
        const wiperLeft = slotCentre - 17 + (control.fraction ?? 0.5) * 34;
        markup += inkLine(wiperLeft, busTop - 16, wiperLeft, busTop - 6, 'sc-ink', ' marker-end="url(#sc-arrow)"') + inkLine(wiperLeft, apiTop + 6, wiperLeft, busTop - 16, 'sc-api sc-faint');
      } else if (control.kind === 'sw') {
        markup += `<circle cx="${slotCentre - 12}" cy="${busTop}" r="2" class="sc-contact sc-on"/><circle cx="${slotCentre + 12}" cy="${busTop}" r="2" class="sc-contact"/>` + inkLine(slotCentre - 20, busTop, slotCentre - 14, busTop) + inkLine(slotCentre + 14, busTop, slotCentre + 20, busTop);
        markup += control.on ? inkLine(slotCentre - 12, busTop, slotCentre + 11, busTop - 2, 'sc-ink sc-wiper') : inkLine(slotCentre - 12, busTop, slotCentre + 8, busTop - 10, 'sc-ink sc-wiper');
        markup += inkLine(slotCentre, apiTop + 6, slotCentre, busTop - 6, 'sc-api sc-faint');
      } else {
        markup += `<rect x="${slotCentre - 20}" y="${busTop - 8}" width="40" height="16" class="sc-box sc-selbox"/>` + svgText(slotCentre, busTop + 4, escapeMarkup(cut(control.value.toUpperCase(), 6)), 'sc-ref', 'middle');
        markup += inkLine(slotCentre, apiTop + 6, slotCentre, busTop - 8, 'sc-api sc-faint');
      }
      markup += svgText(slotCentre + 8, busTop - 11, escapeMarkup(`${control.key}${control.kind === 'sel' ? '' : ` ${control.value}`}`), 'sc-key');
      slotLeft += slot;
    }
    const meterLeft = slotLeft + 18;
    markup += inkLine(slotLeft, busTop, meterLeft + 50, busTop) + dot(meterLeft, busTop, 2) + inkLine(meterLeft, busTop, meterLeft + 13, busTop) + `<g transform="translate(${meterLeft + 24} ${busTop}) scale(0.8) translate(${-(meterLeft + 24)} ${-busTop})">${vuFace(meterLeft + 24, busTop, '')}</g>`;
    markup += inkLine(meterLeft + 50, busTop, meterLeft + 78, busTop, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    markup += svgText(meterLeft + 84, busTop - 2, escapeMarkup(bus.flow ?? ''), 'sc-pinsub sc-mono') + (bus.also ? svgText(meterLeft + 84, busTop + 10, escapeMarkup(bus.also), 'sc-tiny sc-mono') : '');
    if (bus.body) markup += svgText(mastersLeft, busTop + 13, escapeMarkup(bus.body), 'sc-url');
    if (bus.dbfs !== undefined && bus.dbfs > -100) markup += svgText(meterLeft + 24, busTop - 12, `${bus.dbfs.toFixed(0)}`, 'sc-tiny', 'middle');
  });
  if (mixerSpecification.buses.length) markup += svgText(mastersLeft, bus0 - 40, 'MASTERS · BUS OUTPUTS', 'sc-head');
  // The notes get their own space under the buses, above the title block (user, 2026-12-10: "this table of notes needs
  // its own space above it"). notes() in schematic-view.ts writes them up from H − 250.
  let sheetHeight = Math.max(footTop + 640, 1300);
  let below = footTop + 90;
  if (mixerSpecification.map) { markup += planSvg(mixerSpecification.map, stripsLeft, below) + isoSvg(mixerSpecification.map, stripsLeft + 960, below); sheetHeight = Math.max(sheetHeight, below + 560); }
  if (mixerSpecification.patch?.length) { const patchDrawing = patchTable(mixerSpecification.patch, stripsLeft + 1870, below, sheetWidth - 70 - (stripsLeft + 1870)); markup += patchDrawing.markup; sheetHeight = Math.max(sheetHeight, below + patchDrawing.height + 440); }
  if (mixerSpecification.map) below += 560;
  if (mixerSpecification.talk?.length) { const top = below + 60; const talkDrawing = talkSvg(mixerSpecification.talk, stripsLeft, top, Math.min(1500, sheetWidth - 70 - stripsLeft)); markup += talkDrawing.markup; sheetHeight = Math.max(sheetHeight, top + talkDrawing.height + 320); }
  return { width: sheetWidth, height: sheetHeight, body: markup, notes: [
    'DOTTED LINES = EXTERNAL CONTROL (HTTP API). THE TOP BUS IS THE URL; EACH STRIP\'S DROP CARRIES ITS POST BODY.',
    'EACH CONTROL\'S JSON KEY AND PRESENT VALUE WRITTEN BESIDE IT; WIPERS AND BLADES WHERE THE TAP SAYS THEY ARE.',
    'POTS: SET BY ITS KEY IN dB (−60 = OFF). KEYS: TRUE = CLOSED. SELECTORS: THE VALUE IN THE BOX.',
    ...(mixerSpecification.foot ? [mixerSpecification.foot] : []),
  ] };
}

/**
 * Draws the talent and the athletes. The microphone of each talker goes to its M7886 announcer turret, then to the console,
 * grouped by location. The radio microphones of the athletes go direct to the console, one channel each.
 *
 * Why: the user asked for it (user, 2026-12-09: "all the sports need a host and commentator … those should always go
 * to announcer boxes THEN to the console", "courtside reporters and field reporters also get announce boxes", "Booth",
 * "Field level", "spotter for the winter sports", "each athlete needs a channel", "any talent that talks gets an
 * announce turret").
 */
function talkSvg(rows: TalkRow[], left: number, sectionTop: number, width: number): { markup: string; height: number } {
  let markup = svgText(left, sectionTop - 14, 'TALENT · ANNOUNCER TURRETS · CONSOLE', 'sc-head');
  const talk = rows.filter((row) => row.box), athletes = rows.filter((row) => !row.box && row.at === 'FIELD OF PLAY');
  const consoleLeft = left + width - 150, rowHeight = 34;
  let rowTop = sectionTop + 30;
  const groups = [...new Set(talk.map((row) => row.at ?? 'AT THE VENUE'))];
  const top = rowTop;
  if (talk.length) markup += svgText(left + 505, rowTop - 12, 'M7886 ANNOUNCER TURRET', 'sc-micro sc-bold', 'middle');
  for (const location of groups) {
    markup += svgText(left, rowTop, escapeMarkup(location), 'sc-sub'); rowTop += 20;
    for (const talker of talk.filter((row) => (row.at ?? 'AT THE VENUE') === location)) {
      const rowCentre = rowTop + 8;
      markup += `<circle cx="${left + 14}" cy="${rowCentre}" r="9" class="sc-contact"/>` + inkLine(left + 8, rowCentre + 9, left + 20, rowCentre + 9);
      markup += svgText(left + 32, rowCentre - 2, `CH ${talker.channel} · ${escapeMarkup(talker.name)}`, 'sc-tiny sc-bold') + svgText(left + 32, rowCentre + 10, escapeMarkup(`${talker.role ?? ''} · ${talker.microphone}`.toUpperCase()), 'sc-micro');
      const turretLeft = left + 420;
      markup += inkLine(left + 23, rowCentre, turretLeft, rowCentre, 'sc-ink', ' marker-end="url(#sc-arrow)"');
      markup += `<rect x="${turretLeft}" y="${rowCentre - 13}" width="170" height="26" class="sc-box"/>` + svgText(turretLeft + 85, rowCentre + 4, escapeMarkup(talker.box!), 'sc-tiny sc-bold', 'middle');
      markup += inkLine(turretLeft + 170, rowCentre, consoleLeft, rowCentre, 'sc-ink', ' marker-end="url(#sc-arrow)"');
      rowTop += rowHeight;
    }
    rowTop += 10;
  }
  if (talk.length) markup += `<rect x="${consoleLeft}" y="${top - 10}" width="140" height="${rowTop - top}" class="sc-box"/>` + svgText(consoleLeft + 70, top + (rowTop - top) / 2, 'CONSOLE', 'sc-title', 'middle');
  if (athletes.length) {
    rowTop += 20;
    markup += svgText(left, rowTop, `FIELD OF PLAY · ${athletes.length === 1 ? 'THE ATHLETE' : `${athletes.length} ATHLETES, A CHANNEL EACH`} (RADIO LAVALIER) → CONSOLE`, 'sc-sub'); rowTop += 16;
    const perRow = Math.max(1, Math.floor((width - 160) / 150)), athletesTop = rowTop;
    athletes.forEach((athlete, athleteIndex) => {
      const athleteLeft = left + (athleteIndex % perRow) * 150, athleteTop = athletesTop + Math.floor(athleteIndex / perRow) * 26 + 10;
      markup += `<circle cx="${athleteLeft + 8}" cy="${athleteTop}" r="6" class="sc-contact"/>` + svgText(athleteLeft + 20, athleteTop + 4, `${athlete.channel} ${escapeMarkup(athlete.name)}`, 'sc-micro');
    });
    rowTop = athletesTop + Math.ceil(athletes.length / perRow) * 26 + 10;
    markup += inkLine(left + perRow * 150 - 10, (athletesTop + rowTop) / 2, consoleLeft, (athletesTop + rowTop) / 2, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    markup += `<rect x="${consoleLeft}" y="${athletesTop - 4}" width="140" height="${rowTop - athletesTop}" class="sc-box"/>` + svgText(consoleLeft + 70, (athletesTop + rowTop) / 2 + 4, 'CONSOLE', 'sc-title', 'middle');
  }
  return { markup: markup, height: rowTop - sectionTop };
}

/**
 * Draws the patch table: each channel of the placement in a ruled box: `CH` · NAME · `MIC` · SOURCE · PATCH POINT.
 *
 * Why: the user asked for it (user, 2026-12-10: "on the right in the white space I want a table of all the channels
 * and their patch point").
 */
function patchTable(rows: PatchCell[], left: number, top: number, width: number): { markup: string; height: number } {
  const columns: [string, number][] = [['CH', 0.06], ['NAME', 0.17], ['MIC', 0.24], ['SOURCE', 0.24], ['PATCH POINT', 0.29]];
  const rowHeight = 15, headHeight = 20, tableHeight = headHeight + rows.length * rowHeight;
  let markup = svgText(left, top - 14, 'PATCH LIST', 'sc-head');
  markup += `<rect x="${left}" y="${top}" width="${width}" height="${tableHeight}" class="sc-box"/>` + inkLine(left, top + headHeight, left + width, top + headHeight);
  let columnLeft = left;
  const columnLefts = columns.map(([, share]) => { const start = columnLeft; columnLeft += share * width; return start; });
  columns.forEach(([columnName], columnIndex) => { if (columnIndex) markup += inkLine(columnLefts[columnIndex], top, columnLefts[columnIndex], top + tableHeight, 'sc-ink sc-wire2'); markup += svgText(columnLefts[columnIndex] + 4, top + 14, columnName, 'sc-tiny sc-bold'); });
  const fit = (text: string, columnIndex: number) => escapeMarkup(cut(text.toUpperCase(), Math.floor((columns[columnIndex][1] * width - 8) / (columnIndex === 3 ? 5.4 : 6.1))));
  rows.forEach((row, rowIndex) => {
    const textTop = top + headHeight + rowIndex * rowHeight + 11;
    if (rowIndex) markup += inkLine(left, top + headHeight + rowIndex * rowHeight, left + width, top + headHeight + rowIndex * rowHeight, 'sc-ink sc-faint sc-wire2');
    markup += svgText(columnLefts[0] + 4, textTop, String(row.channel), 'sc-tiny sc-bold') + svgText(columnLefts[1] + 4, textTop, fit(row.name, 1), row.tape ? 'sc-tiny sc-pen' : 'sc-tiny')
      + svgText(columnLefts[2] + 4, textTop, fit(row.microphone, 2), 'sc-tiny') + svgText(columnLefts[3] + 4, textTop, fit(row.source, 3), 'sc-tiny sc-mono') + svgText(columnLefts[4] + 4, textTop, fit(row.point, 4), 'sc-tiny');
  });
  return { markup: markup, height: tableHeight + 10 };
}

/**
 * Gives the time from a position to the centre point, in milliseconds: the delay of the TAP when it delays. If not, the flight
 * time of the sound from the position (343 m/s).
 *
 * Why: the user asked for the time (user, 2026-12-09: "i think there is a time associated with them").
 */
const flight = (planMap: PlanMap, position: PlanMap['positions'][number]): number | undefined =>
  (position.delayMilliseconds ? position.delayMilliseconds : planMap.half ? (Math.hypot(position.across * planMap.half[0], position.depth * planMap.half[1]) / 343) * 1000 : position.delayMilliseconds);

/**
 * Draws the plan of a place: the floor as a box (the front at the foot, at the listener). Each position is a numbered
 * circle at its location, filled when it is on and patched, with its name beside it and its lead to the listener.
 *
 * Why: the user asked for it (user, 2026-12-08: "the places and the sports should have the map of the positions on the
 * schematics").
 */
function planSvg(planMap: PlanMap, left: number, top: number): string {
  const width = 900, height = 440, centreLeft = left + width / 2;
  const [rangeFront, rangeBack] = planMap.depthRange[0] === planMap.depthRange[1] ? [0, 1] : planMap.depthRange;
  const positionLeft = (across: number) => centreLeft + Math.max(-1, Math.min(1, across)) * (width / 2 - 40);
  const positionTop = (depth: number) => top + height - 30 - Math.max(0, Math.min(1, (depth - rangeFront) / (rangeBack - rangeFront))) * (height - 60);
  let markup = svgText(left, top - 14, `PLAN · ${escapeMarkup(planMap.name)} · POSITIONS WHERE THEY STAND`, 'sc-head');
  markup += `<rect x="${left}" y="${top}" width="${width}" height="${height}" class="sc-box sc-anc"/>`;
  markup += inkLine(centreLeft, top, centreLeft, top + height, 'sc-api') + svgText(left + 6, top + 14, 'BACK', 'sc-micro') + svgText(left + 6, top + height - 6, 'FRONT', 'sc-micro')
    + svgText(left + 6, top + height / 2, 'L', 'sc-tiny sc-bold') + svgText(left + width - 6, top + height / 2, 'R', 'sc-tiny sc-bold', 'end');
  // The centre point (user, 2026-12-09: "the schematic should put the time relative to the center point"). The
  // listener is in the middle of a place that surrounds it. If not, at the front. The time of each position is beside it.
  const mid = rangeFront < 0 && rangeBack > 0, listenerLeft = centreLeft, listenerTop = mid ? positionTop(0) : top + height + 18;
  markup += mid
    ? `<circle cx="${listenerLeft}" cy="${listenerTop}" r="7" class="sc-box"/>` + inkLine(listenerLeft - 12, listenerTop, listenerLeft + 12, listenerTop) + inkLine(listenerLeft, listenerTop - 12, listenerLeft, listenerTop + 12) + svgText(listenerLeft + 10, listenerTop + 20, 'CENTRE · 0 ms', 'sc-micro')
    : `<polygon points="${listenerLeft - 9},${listenerTop + 8} ${listenerLeft + 9},${listenerTop + 8} ${listenerLeft},${listenerTop - 8}" class="sc-box"/>` + svgText(listenerLeft, listenerTop + 22, 'LISTENER · MASTER · 0 ms', 'sc-micro', 'middle');
  planMap.positions.forEach((position) => {
    const circleLeft = positionLeft(position.across), circleTop = positionTop(position.depth);
    markup += inkLine(circleLeft, circleTop, listenerLeft, mid ? listenerTop : listenerTop - 8, 'sc-api');
    const delayMilliseconds = flight(planMap, position);
    if (delayMilliseconds !== undefined) markup += svgText(circleLeft, circleTop + 24, `${delayMilliseconds.toFixed(1)} ms`, 'sc-micro sc-bold', 'middle');
    markup += `<circle cx="${circleLeft}" cy="${circleTop}" r="11" class="sc-contact${position.on && position.patched ? ' sc-on' : ''}"/>` + svgText(circleLeft, circleTop + 4, String(position.positionNumber), 'sc-tiny sc-bold', 'middle');
    if (position.name && position.name !== `POS ${position.positionNumber}`) markup += svgText(circleLeft + 15, circleTop - 6, escapeMarkup(cut(position.name, 16)), position.tape ? 'sc-micro sc-pen' : 'sc-micro');
    if (position.dbfs !== undefined && position.dbfs > -100) markup += svgText(circleLeft + 15, circleTop + 8, `${position.dbfs.toFixed(0)} dBFS`, 'sc-micro');
  });
  return markup;
}

/**
 * Draws the same place in 3D, isometric. The floor is a rhombus (the front at the foot, with the listener mark). Each
 * position is a column at its location, as tall as its level (−60 decibels, flat … +10 decibels), with its number on top. A column
 * is filled when it is on and patched. The columns are drawn from back to front.
 *
 * Why: the user asked for it (user, 2026-12-09: "this should include a 3d isometric view").
 */
function isoSvg(planMap: PlanMap, left: number, top: number): string {
  const width = 900, centreLeft = left + width / 2, centreTop = top + 300;
  const [rangeFront, rangeBack] = planMap.depthRange[0] === planMap.depthRange[1] ? [0, 1] : planMap.depthRange;
  // The floor (u across, v back) −1 … 1 → the sheet: 30° isometric.
  const isometricWidth = 300, isometricHeight = 150;
  // Across (u) goes to the right and up. Back (v) goes to the left and up. The front-left corner is nearest, at the foot.
  const project = (across: number, back: number, lift = 0) => [centreLeft + (across - back) * isometricWidth * 0.5, centreTop - (across + back) * isometricHeight * 0.5 - lift] as [number, number];
  const backOf = (depth: number) => -1 + 2 * Math.max(0, Math.min(1, (depth - rangeFront) / (rangeBack - rangeFront)));
  const pointList = (corners: [number, number][]) => corners.map(([pointLeft, pointTop]) => `${pointLeft.toFixed(1)},${pointTop.toFixed(1)}`).join(' ');
  let markup = svgText(left, top - 14, `ISOMETRIC · ${escapeMarkup(planMap.name)} · WHERE THEY STAND, HOW TALL THEY STAND`, 'sc-head');
  markup += `<polygon points="${pointList([project(-1, -1), project(1, -1), project(1, 1), project(-1, 1)])}" class="sc-box sc-anc"/>`;
  for (let gridStep = -0.5; gridStep <= 0.51; gridStep += 0.5) markup += inkLine(...project(gridStep, -1), ...project(gridStep, 1), 'sc-api') + inkLine(...project(-1, gridStep), ...project(1, gridStep), 'sc-api');
  const [frontLeft, frontTop] = project(0, -1), [backLeft, backTop] = project(0, 1), [leftEdgeLeft, leftEdgeTop] = project(-1, 0), [rightEdgeLeft, rightEdgeTop] = project(1, 0);
  markup += svgText(frontLeft, frontTop + 18, 'FRONT', 'sc-micro', 'middle') + svgText(backLeft, backTop - 8, 'BACK', 'sc-micro', 'middle') + svgText(leftEdgeLeft - 8, leftEdgeTop + 4, 'L', 'sc-tiny sc-bold', 'end') + svgText(rightEdgeLeft + 8, rightEdgeTop + 4, 'R', 'sc-tiny sc-bold');
  // The centre point: the listener in the middle of a place around it. If not, at the front. The leads go to it on the floor.
  const mid = rangeFront < 0 && rangeBack > 0, [listenerLeft, listenerTop] = mid ? project(0, backOf(0)) : project(0, -1.12);
  markup += mid
    ? `<ellipse cx="${listenerLeft}" cy="${listenerTop}" rx="10" ry="5" class="sc-box"/>` + inkLine(listenerLeft - 16, listenerTop, listenerLeft + 16, listenerTop) + inkLine(listenerLeft, listenerTop - 8, listenerLeft, listenerTop + 8) + svgText(listenerLeft + 14, listenerTop + 16, 'CENTRE · 0 ms', 'sc-micro')
    : `<polygon points="${listenerLeft - 9},${listenerTop + 8} ${listenerLeft + 9},${listenerTop + 8} ${listenerLeft},${listenerTop - 8}" class="sc-box"/>`;
  for (const position of planMap.positions) { const [footLeft, footTop] = project(Math.max(-1, Math.min(1, position.across)), backOf(position.depth)); markup += inkLine(footLeft, footTop, listenerLeft, listenerTop, 'sc-api'); }
  const columnHeight = 120, columnRadius = 9;
  const tall = (decibels?: number) => (decibels === undefined ? 0.5 : Math.max(0, Math.min(1, (decibels + 60) / 70)));
  // Back to front: a larger y on the sheet is nearer.
  const columns = planMap.positions.map((position) => ({ position, across: Math.max(-1, Math.min(1, position.across)), back: backOf(position.depth) })).sort((first, second) => project(first.across, first.back)[1] - project(second.across, second.back)[1]);
  for (const { position, across, back } of columns) {
    const [footLeft, footTop] = project(across, back), lift = tall(position.levelDecibels) * columnHeight, on = position.on && position.patched;
    markup += `<ellipse cx="${footLeft}" cy="${footTop}" rx="${columnRadius}" ry="${columnRadius / 2}" class="sc-box"/>`;
    markup += `<path d="M${footLeft - columnRadius},${footTop} L${footLeft - columnRadius},${footTop - lift} A${columnRadius},${columnRadius / 2} 0 0 1 ${footLeft + columnRadius},${footTop - lift} L${footLeft + columnRadius},${footTop} A${columnRadius},${columnRadius / 2} 0 0 1 ${footLeft - columnRadius},${footTop} Z" class="sc-contact${on ? ' sc-on' : ''}"/>`;
    markup += `<ellipse cx="${footLeft}" cy="${footTop - lift}" rx="${columnRadius}" ry="${columnRadius / 2}" class="sc-contact"/>`;
    markup += svgText(footLeft, footTop - lift - 8, String(position.positionNumber), 'sc-tiny sc-bold', 'middle');
    const delayMilliseconds = flight(planMap, position);
    if (delayMilliseconds !== undefined) markup += svgText(footLeft, footTop + 16, `${delayMilliseconds.toFixed(1)} ms`, 'sc-micro', 'middle');
    if (position.name && position.name !== `POS ${position.positionNumber}`) markup += svgText(footLeft + columnRadius + 4, footTop - lift + 2, escapeMarkup(cut(position.name, 12)), position.tape ? 'sc-micro sc-pen' : 'sc-micro');
  }
  return markup;
}
