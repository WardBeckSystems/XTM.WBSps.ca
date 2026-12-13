/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The console drawing of a mixer rack: the types of a sheet, the Ward-Beck symbols and the mixer() function, with the
 * plan, isometric view, talent and patch table of a placement.
 *
 * Why a separate file: each rack sheet uses the same console drawing. The rack files give the data, and this file
 * draws it. Users: schematic-racks.ts, schematic-intercom.ts, schematic-routing.ts, schematic-lists.ts (types), and
 * schematic-view.ts through schematic-sheets.ts.
 */

import { esc, cut, T, L, dot, DAEMON_URL } from './schematic-ink';

/** A control on the drawing: its kind, its JSON key and its setting. Why: the rack files describe each control with it. */
export interface Ctl {
  /** meter: a VU bridged off the line (value = its dBFS). */
  kind: 'pot' | 'sw' | 'sel' | 'val' | 'meter';
  /**
   * A second input: the flow (value) drops from the AoIP rail into the strip at this control (user, 2026-12-08:
   * "there should be a second input from the MXL").
   */
  feed?: boolean;
  key: string;
  value: string;
  /** A key: closed. */
  on?: boolean;
  /** A knob: the position of its wiper, 0 … 1. */
  frac?: number;
}
/** The crossing of a strip and a bus: its assign switch (closed = on) and what it sends there. */
export interface Assign {
  on: boolean; text?: string;
  /**
   * A send with a PRE / POST selector (an aux): true = taken before the level pot (user, 2026-12-08: "the auxiliary
   * has a pre and post selector").
   */
  pre?: boolean;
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
  src?: string;
  ctls: Ctl[];
  /** One for each bus: its assign switch, or null when it never reaches that bus. */
  assign?: (Assign | null)[];
  /** Its own output (a strip that is its own mix: the AUTOFADER, a station). */
  out?: string;
  /**
   * The pan splits the strip into a pair (user, 2026-12-08: "there is a pan missing"; the PAN of the M470A feeds
   * M1 / M2, S1 / S2 …). Its first `pan` buses are in pairs: the left leg on the strip, the right leg beside it.
   */
  pan?: number;
  /** A return that comes back beside its output (for an IFB: the talkback of the talent; user, 2026-12-08: "Each IFB needs a return"). */
  ret?: string;
  dbfs?: number;
  /**
   * The strip is one unit of several modules (a turret: M7886 + M755 + M467 + M462B + M466 + M466M): a dashed box
   * around the whole strip, with this name at its foot (user, 2026-12-13: "the turret signal path to appear on the
   * screen as one group").
   */
  group?: string;
}
/** A summing bus across the foot, and its master. */
export interface Bus { name: string; flow?: string; also?: string; body?: string; ctls: Ctl[]; dbfs?: number }
/**
 * The plan of a place: its positions where they stand (x −1 left … 1 right, y in its range front … back).
 * - `half`: the half size of the field in metres (a picked sport or place). It gives the time from each position to
 *   the centre.
 * - `pos[].tape`: the user's own name (red ballpoint).
 * - `pos[].ms`: the delay at the centre point (the delay_ms of the TAP).
 */
export interface PlanMap { name: string; yr: [number, number]; half?: [number, number]; pos: { n: number; x: number; y: number; on: boolean; name: string; tape?: boolean; patched: boolean; dbfs?: number; level_db?: number; ms?: number }[] }
/** The patch of a placement after its positions (Placements.WBSps.ca): talkers through their M7886 turret, and athletes. */
export interface TalkRow { ch: number; name: string; mic: string; at?: string; role?: string; box?: string }
/** A row of the patch table beside the plan (user, 2026-12-10: "a table of all the channels and their patch point"). */
export interface PatchCell { ch: number; name: string; tape?: boolean; mic: string; source: string; point: string }
/** A rack as a console: its URL, strips, buses, head text, foot note and placement parts. Why: mixer() draws it. */
export interface Mixer { api: string; strips: Strip[]; buses: Bus[]; head: string; foot?: string; map?: PlanMap; talk?: TalkRow[]; patch?: PatchCell[] }
/** A drawn sheet: its size, its SVG body and its notes. Why: schematic-view.ts puts it on the paper. */
export interface Drawn { W: number; H: number; body: string; notes: string[] }

// ───────────────────────── The symbols ─────────────────────────

/**
 * Gives a control in a vertical signal line at (x, y), with its dotted external control link from the control line of
 * the strip at cx (to its right). It takes 44 units of height.
 *
 * Why: each control has its own Ward-Beck symbol and its API link.
 */
function ctlV(c: Ctl, x: number, y: number, cx: number): string {
  let s = '';
  let ax = x + 14, ay = y; // The actuator: where the dotted link ends.
  const ins = c.kind === 'sw' && /^(filt|comp|gate|eq)\b/.test(c.key);
  const insKind = /^(\w+)/.exec(c.key)?.[1] ?? '';
  const INS: Record<string, string> = { filt: 'FILTER', comp: 'COMP', gate: 'GATE', eq: 'EQ' };
  if (c.kind === 'pot' && c.key === 'level_db') {
    // The fader as Ward-Beck drew it (user, 2026-12-08, the CHAN FADER symbol): a box, FADER across its head, the
    // slant of the attenuator through it, and its arrow at its setting.
    s += L(x, y - 18, x, y - 16) + `<rect x="${x - 19}" y="${y - 16}" width="38" height="32" class="sc-box"/>` + L(x, y + 16, x, y + 18);
    s += T(x, y - 7, 'FADER', 'sc-micro sc-bold', 'middle');
    const f = c.frac ?? 0.5;
    s += L(x, y - 4, x, y + 16) + L(x - 9, y + 13, x + 9, y + 1 - f * 4, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    ax = x + 19; ay = y;
  } else if (ins) {
    // An ancillary (user, 2026-12-08, the ANCILLARIES drawing): the insert module in a dashed box, the line out to it
    // and back. When bypassed (FALSE), the line goes straight past it.
    const name = c.key.replace(/^(filt|comp|gate|eq)\s*/, '') || INS[insKind]!;
    s += `<rect x="${x + 4}" y="${y - 13}" width="40" height="26" class="sc-box sc-anc"/>` + T(x + 24, y - 2, esc(cut(name.toUpperCase(), 8)), 'sc-tiny sc-bold', 'middle')
      + T(x + 24, y + 8, INS[insKind]!, 'sc-tiny', 'middle');
    if (c.on) s += L(x, y - 18, x, y - 7) + L(x, y - 7, x + 4, y - 7, 'sc-ink', ' marker-end="url(#sc-arrow)"') + L(x + 4, y + 7, x, y + 7) + L(x, y + 7, x, y + 18);
    else s += L(x, y - 18, x, y + 18) + `<circle cx="${x}" cy="${y - 7}" r="1.8" class="sc-contact"/><circle cx="${x}" cy="${y + 7}" r="1.8" class="sc-contact"/>`;
    ax = x + 44; ay = y;
  } else if (c.kind === 'meter') {
    // A VU bridged off the line (the position of a place: its tower; user, 2026-12-08: "the arena VU meters should be on the levels").
    s += L(x, y - 18, x, y + 18) + dot(x, y, 2) + L(x, y, x + 9, y) + vuFace(x + 23, y, '');
    ax = x + 37;
  } else if (c.kind === 'pot') {
    // A pot in the line: the resistor, with the wiper arrow from the right at its setting.
    s += L(x, y - 18, x, y - 12) + `<path d="M${x} ${y - 12} l6 3 l-12 4 l12 4 l-12 4 l12 4 l-6 3" class="sc-ink"/>` + L(x, y + 12, x, y + 18);
    const wy = y + 10 - (c.frac ?? 0.5) * 20;
    s += L(x + 18, wy, x + 7, wy, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    ax = x + 18; ay = wy;
  } else if (c.kind === 'sw') {
    // A key: two contacts, with the blade closed across them or lifted open.
    s += L(x, y - 18, x, y - 10) + L(x, y + 10, x, y + 18);
    s += `<circle cx="${x}" cy="${y - 10}" r="2.2" class="sc-contact"/><circle cx="${x}" cy="${y + 10}" r="2.2" class="sc-contact sc-on"/>`;
    s += c.on ? L(x, y + 10, x + 2, y - 9, 'sc-ink sc-wiper') : L(x, y + 10, x + 11, y - 6, 'sc-ink sc-wiper');
    ax = x + (c.on ? 1 : 6); ay = y + (c.on ? 0 : 2);
  } else if (c.kind === 'sel') {
    // A selector: its setting in a box in the line.
    s += L(x, y - 18, x, y - 9) + L(x, y + 9, x, y + 18);
    s += `<rect x="${x - 22}" y="${y - 9}" width="44" height="18" class="sc-box sc-selbox"/>` + T(x, y + 4, esc(cut(c.value.toUpperCase(), 7)), 'sc-ref', 'middle');
    ax = x + 22;
  } else {
    // A value read back: the line passes, with the value written beside it.
    s += L(x, y - 18, x, y + 18) + `<circle cx="${x}" cy="${y}" r="2" class="sc-dot"/>`;
    ax = x + 2;
  }
  // The dotted external control link, the key and its value.
  s += L(cx, ay, ax + 2, ay, 'sc-api') + dot(cx, ay, 1.8);
  // Keys and values on the left of the line, clear of the symbol (a selector box is 44 wide); the right side is the
  // dotted control's.
  const lx = c.kind === 'pot' && c.key === 'level_db' ? x - 23 : c.kind === 'sel' ? x - 25 : x - 10;
  if (c.kind === 'meter') { s += T(lx, y + 4, esc(c.value), 'sc-micro', 'end'); return s; }
  // An ancillary's module is in its box: beside it only its kind (gate, eq, comp, filt), not the module again.
  s += T(lx, y - 3, esc(ins ? insKind : c.key), 'sc-key', 'end');
  if (c.kind !== 'sel' || c.value.length > 7) s += T(lx, y + 9, esc(cut(c.value, 14)), 'sc-val', 'end');
  return s;
}

/**
 * Gives the meter as Ward-Beck drew it (user, 2026-12-08, the M1 VI symbol), with its middle at (x, cy).
 *
 * Why: each VU on the sheets uses this symbol: a square case, a window with the arc of the scale and the needle, the
 * dark band at the foot of the scale, and its name above it.
 */
export function vuFace(x: number, cy: number, name = 'VU'): string {
  return `<rect x="${x - 14}" y="${cy - 12}" width="28" height="24" class="sc-box sc-vucase"/>`
    + `<path d="M${x - 10} ${cy - 2}Q${x} ${cy - 10} ${x + 10} ${cy - 2}" class="sc-ink" style="stroke-width:1"/>`
    + L(x - 7, cy - 8, x + 1, cy + 4) + `<rect x="${x - 14}" y="${cy + 5}" width="28" height="7" class="sc-dot"/>`
    + (name ? T(x + 17, cy - 5, esc(name), 'sc-tiny sc-bold') : '');
}

/** Gives a VU meter bridged off a line at (x, y), with the meter below and the dBFS beside it. */
export function vu(x: number, y: number, dbfs?: number, down = true): string {
  const k = down ? 1 : -1;
  let s = dot(x, y, 2.2) + L(x, y, x, y + 14 * k);
  const cy = y + 28 * k;
  s += vuFace(x, cy);
  if (dbfs !== undefined && dbfs > -100) s += T(x + 17, cy + 4, `${dbfs.toFixed(0)} dBFS`, 'sc-ref');
  return s;
}

/** Gives the EXTERNAL CONTROL bus across the top: the URL, GET and POST, drawn dotted. Why: the API is an external control. */
export function apiBus(x0: number, x1: number, y: number, api: string, note = ''): string {
  return L(x0, y, x1, y, 'sc-api sc-apibus') + L(x0, y + 6, x1, y + 6, 'sc-api sc-apibus')
    + `<rect x="${x0 - 46}" y="${y - 13}" width="40" height="32" class="sc-box"/>` + T(x0 - 26, y + 8, 'API', 'sc-ref', 'middle')
    + T(x0, y - 10, `EXTERNAL CONTROL  ·  ${esc(DAEMON_URL + api)}`, 'sc-url')
    + T(x1, y - 10, esc(note || `GET ${api} = STATUS  ·  POST ${api} {…} = SET`), 'sc-url', 'end');
}

// ───────────────────────── A mixer rack as a console ─────────────────────────

/**
 * Draws a rack as a console: the strips, their controls, the buses and masters, and the placement parts.
 *
 * Why: each rack sheet is a console drawing. The rack files give a Mixer, and this function draws it.
 */
export function mixer(m: Mixer, W = 2560): Drawn {
  const apiY = 110, railY = 178, topY = 214;
  const n = m.strips.length;
  const busCtl = m.buses.reduce((k, b) => Math.max(k, b.ctls.length), 0);
  const masterW = m.buses.length ? 320 + busCtl * 96 : 0;
  const x0 = m.buses.length ? 160 : 90, x1 = W - 70 - masterW;
  const sw = Math.min(190, (x1 - x0) / Math.max(1, n));
  const most = Math.max(0, ...m.strips.map((s) => s.ctls.length));
  const ctlY = topY + 84, pitch = 46;
  const bus0 = ctlY + most * pitch + 26, busP = m.buses.length > 8 ? 26 : 34;
  const footY = bus0 + Math.max(0, m.buses.length - 1) * busP;
  // The URL across the top (a sheet with its own URL bus leaves it out), and the AoIP network that the inputs drop from.
  let s = m.api ? apiBus(x0, W - 70, apiY, m.api) : '';
  if (m.strips.some((st) => st.flow !== undefined || st.ctls.some((c) => c.feed))) s += L(x0 - 30, railY, x1, railY, 'sc-ink sc-railline') + T(x0 - 30, railY - 10, 'AoIP NETWORK · MXL', 'sc-sub');
  if (m.head) s += T(x0 - 30, 74, esc(m.head), 'sc-head');
  m.strips.forEach((st, i) => {
    const x = x0 + sw * i + sw * 0.55, cx = x + sw * 0.36;
    // The input from the network, and the name of the strip.
    const yIn = topY + 60;
    // Its name, its tape and its source in a square box (user, 2026-12-10: "this gets cluttered … put the text in a
    // square box", "and the source there as well"). The input wire stops at its top. The signal line leaves its foot.
    const bw = Math.min(150, sw * 0.66), bTop = topY - 7, bBot = topY + 39;
    if (st.flow !== undefined) s += dot(x, railY, 3) + L(x, railY, x, bTop - 1, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    // A bus of this rack, wired directly in (under the network rail, not from it).
    if (st.src) s += `<rect x="${x - 30}" y="${railY + 6}" width="60" height="16" class="sc-box"/>` + T(x, railY + 18, esc(st.src), 'sc-tiny sc-bold', 'middle') + L(x, railY + 22, x, bTop - 1, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    s += `<rect x="${(x - bw / 2).toFixed(1)}" y="${bTop}" width="${bw.toFixed(1)}" height="${bBot - bTop}" class="sc-box sc-chbox"/>` + L(x, bBot, x, yIn);
    s += T(x, topY + 6, esc(cut(st.title, Math.round(bw / 7))), 'sc-pin sc-bold', 'middle');
    if (st.label) s += T(x, topY + 20, esc(cut(st.label.toUpperCase(), Math.round(bw / (st.tape ? 6.8 : 6.2)))), st.tape ? 'sc-pinsub sc-pen' : 'sc-pinsub', 'middle');
    s += T(x, topY + 33, esc(st.flow ? cut(st.flow, Math.round(bw / 5.9)) : st.src ? 'DIRECT' : st.flow === undefined ? '' : 'NO SOURCE'), 'sc-pinsub sc-mono', 'middle');
    // Its dotted external control drop from the URL, with the POST body on it.
    const last = st.assign?.length ? bus0 + (st.assign.length - 1) * busP : ctlY + (st.ctls.length - 1) * pitch;
    s += dot(cx, apiY + 6, 2) + L(cx, apiY + 6, cx, last + 4, 'sc-api');
    s += T(cx + 4, apiY + 26, esc(sw < 130 ? st.body.replace(/ /g, '') : st.body), sw < 110 ? 'sc-tiny sc-mono sc-bold' : 'sc-url', 'start');
    // The signal line down through each control.
    s += L(x, yIn, x, ctlY - 18);
    st.ctls.forEach((c, k) => {
      const y = ctlY + k * pitch;
      s += ctlV(c, x, y, cx);
      if (c.feed) {
        // A second input from the AoIP rail, into this control from the left (between the key and its value).
        const xf = x - sw * 0.44;
        s += dot(xf, railY, 3) + L(xf, railY, xf, y) + L(xf, y, x - 4, y, 'sc-ink', ' marker-end="url(#sc-arrow)"') + dot(x, y, 2);
      }
      if (k < st.ctls.length - 1) s += L(x, y + 18, x, y + pitch - 18);
    });
    const yEnd = ctlY + (st.ctls.length - 1) * pitch + 18;
    if (st.assign?.length) {
      s += L(x, yEnd, x, bus0 + (st.assign.length - 1) * busP - 10);
      // The PRE line: tapped from the strip above its level pot, down beside it to the sends that have a selector.
      const lv = st.ctls.findIndex((c) => c.key === 'level_db');
      const preRows = st.assign.map((a, b) => (a && a.pre !== undefined ? b : -1)).filter((b) => b >= 0);
      const px = x + 24;
      if (lv >= 0 && preRows.length) {
        const ty = ctlY + lv * pitch - 20, ey = bus0 + Math.max(...preRows) * busP - 10;
        s += dot(x, ty, 2.2) + L(x, ty, px, ty) + L(px, ty, px, ey) + T(px + 3, ty + 10, 'PRE', 'sc-tiny');
      }
      // The right leg of the pan: from below the pan pot, down beside the strip to the last pair that it feeds.
      const pk = st.ctls.findIndex((c) => c.key === 'pan'), rx = x + 9;
      const panned = st.pan && pk >= 0 ? st.pan : 0;
      if (panned) {
        const py = ctlY + pk * pitch + 22, ey = bus0 + (panned - 1) * busP - 10;
        s += dot(x, py, 2) + L(x, py, rx, py) + L(rx, py, rx, ey) + T(x - 3, py + 9, 'L', 'sc-micro', 'end') + T(rx + 3, py + 9, 'R', 'sc-micro');
      }
      st.assign.forEach((a, b) => {
        if (!a) return;
        const by = bus0 + b * busP;
        if (panned && b < panned && b % 2) {
          // The right bus of a pair: its switch is on the right leg of the pan.
          const t2 = rx + 10;
          s += dot(rx, by - 10, 2) + `<circle cx="${t2}" cy="${by}" r="2.2" class="sc-contact${a.on ? ' sc-on' : ''}"/>`;
          s += a.on ? L(rx, by - 10, t2 - 1, by - 1, 'sc-ink sc-wiper') : L(rx, by - 10, t2 + 3, by - 15, 'sc-ink sc-wiper');
          s += L(cx, by - 9, rx + 6, by - 9, 'sc-api');
          return;
        }
        const tx = x + 12;
        if (a.pre !== undefined && lv >= 0 && preRows.length) {
          // The PRE / POST selector: a contact on the PRE line and one on the strip (after the fader). The blade goes
          // from the contact of the send on the bus up to the chosen contact. When the send is off, the blade is lifted.
          const fx = a.pre ? px : x, ox = a.pre ? x : px;
          s += dot(fx, by - 10, 2) + `<circle cx="${ox}" cy="${by - 10}" r="2" class="sc-contact"/>` + `<circle cx="${tx}" cy="${by}" r="2.2" class="sc-contact${a.on ? ' sc-on' : ''}"/>`;
          s += a.on ? L(tx, by - 1, fx, by - 9, 'sc-ink sc-wiper') : L(tx, by - 1, tx + (fx - tx) * 0.55, by - 13, 'sc-ink sc-wiper');
          s += L(cx, by - 9, px + 4, by - 9, 'sc-api');
          s += T(px + 6, by - 2, esc(`${a.pre ? 'PRE' : 'PST'}${a.text ? ` ${a.text}` : ''}`), 'sc-ref');
          return;
        }
        // The assign switch from the strip down onto the bus.
        s += dot(x, by - 10, 2) + `<circle cx="${tx}" cy="${by}" r="2.2" class="sc-contact${a.on ? ' sc-on' : ''}"/>`;
        s += a.on ? L(x, by - 10, tx - 1, by - 1, 'sc-ink sc-wiper') : L(x, by - 10, tx + 3, by - 15, 'sc-ink sc-wiper');
        s += L(cx, by - 9, x + 6, by - 9, 'sc-api');
        if (a.text) s += T(tx + 5, by - 4, esc(a.text), 'sc-ref');
      });
    } else if (st.out) {
      s += vu(x, yEnd + 6, st.dbfs);
      s += L(x, yEnd, x, yEnd + 70) + L(x, yEnd + 70, x, yEnd + 96, 'sc-ink', ' marker-end="url(#sc-arrow)"');
      s += T(x, yEnd + 112, esc(cut(st.out, Math.round(sw / 5.8))), 'sc-pinsub sc-mono', 'middle') + T(x, yEnd + 126, 'AES67 / MXL', 'sc-dest', 'middle');
      if (st.ret) {
        // The return: up from its open terminal beside the output, into the strip.
        const rx = x + 30;
        s += `<circle cx="${rx}" cy="${yEnd + 98}" r="2.4" class="sc-contact"/>` + L(rx, yEnd + 96, rx, yEnd + 4, 'sc-ink', ' marker-end="url(#sc-arrow)"') + dot(rx, yEnd, 2) + L(x, yEnd, rx, yEnd);
        s += T(rx + 4, yEnd + 140, 'RETURN', 'sc-tiny sc-bold') + T(rx + 4, yEnd + 151, esc(st.ret), 'sc-micro');
      }
    }
    if (st.group) {
      // The unit around the whole strip: from above its name box down past its output (turret: one bunch).
      const gx = x - sw * 0.47, gw = sw * 0.94, gy = topY - 20, gb = (st.out && !st.assign?.length ? yEnd + 134 : yEnd + 30);
      s += `<rect x="${gx.toFixed(1)}" y="${gy}" width="${gw.toFixed(1)}" height="${(gb - gy).toFixed(1)}" rx="6" class="sc-group"/>`;
      s += T(x, gb + 14, esc(cut(st.group.toUpperCase(), Math.round(gw / 6.2))), 'sc-pinsub sc-bold', 'middle');
    }
  });
  // The buses across the foot, each to its master.
  const mx = x1 + 40;
  m.buses.forEach((b, i) => {
    const y = bus0 + i * busP;
    s += L(x0 - 30, y, mx, y, 'sc-ink sc-busline') + T(x0 - 34, y + 4, esc(b.name), 'sc-pin', 'end');
    let x = mx;
    for (const c of b.ctls) {
      // Each control in its own horizontal slot: a pot with its wiper from above, a key, or a selector box. Its key
      // and value are above it. Its dotted external control goes up to the URL.
      const slot = 96, cx = x + slot / 2;
      s += L(x, y, cx - 20, y) + L(cx + 20, y, x + slot, y);
      if (c.kind === 'pot') {
        s += `<path d="M${cx - 20} ${y} l3 -5 l6 10 l6 -10 l6 10 l6 -10 l6 10 l4 -5" class="sc-ink"/>`;
        const wx = cx - 17 + (c.frac ?? 0.5) * 34;
        s += L(wx, y - 16, wx, y - 6, 'sc-ink', ' marker-end="url(#sc-arrow)"') + L(wx, apiY + 6, wx, y - 16, 'sc-api sc-faint');
      } else if (c.kind === 'sw') {
        s += `<circle cx="${cx - 12}" cy="${y}" r="2" class="sc-contact sc-on"/><circle cx="${cx + 12}" cy="${y}" r="2" class="sc-contact"/>` + L(cx - 20, y, cx - 14, y) + L(cx + 14, y, cx + 20, y);
        s += c.on ? L(cx - 12, y, cx + 11, y - 2, 'sc-ink sc-wiper') : L(cx - 12, y, cx + 8, y - 10, 'sc-ink sc-wiper');
        s += L(cx, apiY + 6, cx, y - 6, 'sc-api sc-faint');
      } else {
        s += `<rect x="${cx - 20}" y="${y - 8}" width="40" height="16" class="sc-box sc-selbox"/>` + T(cx, y + 4, esc(cut(c.value.toUpperCase(), 6)), 'sc-ref', 'middle');
        s += L(cx, apiY + 6, cx, y - 8, 'sc-api sc-faint');
      }
      s += T(cx + 8, y - 11, esc(`${c.key}${c.kind === 'sel' ? '' : ` ${c.value}`}`), 'sc-key');
      x += slot;
    }
    const vx = x + 18;
    s += L(x, y, vx + 50, y) + dot(vx, y, 2) + L(vx, y, vx + 13, y) + `<g transform="translate(${vx + 24} ${y}) scale(0.8) translate(${-(vx + 24)} ${-y})">${vuFace(vx + 24, y, '')}</g>`;
    s += L(vx + 50, y, vx + 78, y, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    s += T(vx + 84, y - 2, esc(b.flow ?? ''), 'sc-pinsub sc-mono') + (b.also ? T(vx + 84, y + 10, esc(b.also), 'sc-tiny sc-mono') : '');
    if (b.body) s += T(mx, y + 13, esc(b.body), 'sc-url');
    if (b.dbfs !== undefined && b.dbfs > -100) s += T(vx + 24, y - 12, `${b.dbfs.toFixed(0)}`, 'sc-tiny', 'middle');
  });
  if (m.buses.length) s += T(mx, bus0 - 40, 'MASTERS · BUS OUTPUTS', 'sc-head');
  // The notes get their own space under the buses, above the title block (user, 2026-12-10: "this table of notes needs
  // its own space above it"). notes() in schematic-view.ts writes them up from H − 250.
  let H = Math.max(footY + 640, 1300);
  let below = footY + 90;
  if (m.map) { s += planSvg(m.map, x0, below) + isoSvg(m.map, x0 + 960, below); H = Math.max(H, below + 560); }
  if (m.patch?.length) { const t = patchTable(m.patch, x0 + 1870, below, W - 70 - (x0 + 1870)); s += t.s; H = Math.max(H, below + t.h + 440); }
  if (m.map) below += 560;
  if (m.talk?.length) { const top = below + 60; const t = talkSvg(m.talk, x0, top, Math.min(1500, W - 70 - x0)); s += t.s; H = Math.max(H, top + t.h + 320); }
  return { W, H, body: s, notes: [
    'DOTTED LINES = EXTERNAL CONTROL (HTTP API). THE TOP BUS IS THE URL; EACH STRIP\'S DROP CARRIES ITS POST BODY.',
    'EACH CONTROL\'S JSON KEY AND PRESENT VALUE WRITTEN BESIDE IT; WIPERS AND BLADES WHERE THE TAP SAYS THEY ARE.',
    'POTS: SET BY ITS KEY IN dB (−60 = OFF). KEYS: TRUE = CLOSED. SELECTORS: THE VALUE IN THE BOX.',
    ...(m.foot ? [m.foot] : []),
  ] };
}

/**
 * Draws the talent and the athletes. The mic of each talker goes to its M7886 announcer turret, then to the console,
 * grouped by location. The radio mics of the athletes go direct to the console, one channel each.
 *
 * Why: the user asked for it (user, 2026-12-09: "all the sports need a host and commentator … those should always go
 * to announcer boxes THEN to the console", "courtside reporters and field reporters also get announce boxes", "Booth",
 * "Field level", "spotter for the winter sports", "each athlete needs a channel", "any talent that talks gets an
 * announce turret").
 */
function talkSvg(rows: TalkRow[], x: number, y: number, w: number): { s: string; h: number } {
  let s = T(x, y - 14, 'TALENT · ANNOUNCER TURRETS · CONSOLE', 'sc-head');
  const talk = rows.filter((r) => r.box), ath = rows.filter((r) => !r.box && r.at === 'FIELD OF PLAY');
  const conX = x + w - 150, rowH = 34;
  let yy = y + 30;
  const groups = [...new Set(talk.map((r) => r.at ?? 'AT THE VENUE'))];
  const top = yy;
  if (talk.length) s += T(x + 505, yy - 12, 'M7886 ANNOUNCER TURRET', 'sc-micro sc-bold', 'middle');
  for (const g of groups) {
    s += T(x, yy, esc(g), 'sc-sub'); yy += 20;
    for (const r of talk.filter((t) => (t.at ?? 'AT THE VENUE') === g)) {
      const cy = yy + 8;
      s += `<circle cx="${x + 14}" cy="${cy}" r="9" class="sc-contact"/>` + L(x + 8, cy + 9, x + 20, cy + 9);
      s += T(x + 32, cy - 2, `CH ${r.ch} · ${esc(r.name)}`, 'sc-tiny sc-bold') + T(x + 32, cy + 10, esc(`${r.role ?? ''} · ${r.mic}`.toUpperCase()), 'sc-micro');
      const bx = x + 420;
      s += L(x + 23, cy, bx, cy, 'sc-ink', ' marker-end="url(#sc-arrow)"');
      s += `<rect x="${bx}" y="${cy - 13}" width="170" height="26" class="sc-box"/>` + T(bx + 85, cy + 4, esc(r.box!), 'sc-tiny sc-bold', 'middle');
      s += L(bx + 170, cy, conX, cy, 'sc-ink', ' marker-end="url(#sc-arrow)"');
      yy += rowH;
    }
    yy += 10;
  }
  if (talk.length) s += `<rect x="${conX}" y="${top - 10}" width="140" height="${yy - top}" class="sc-box"/>` + T(conX + 70, top + (yy - top) / 2, 'CONSOLE', 'sc-title', 'middle');
  if (ath.length) {
    yy += 20;
    s += T(x, yy, `FIELD OF PLAY · ${ath.length === 1 ? 'THE ATHLETE' : `${ath.length} ATHLETES, A CHANNEL EACH`} (RADIO LAVALIER) → CONSOLE`, 'sc-sub'); yy += 16;
    const per = Math.max(1, Math.floor((w - 160) / 150)), y0 = yy;
    ath.forEach((r, i) => {
      const ax = x + (i % per) * 150, ay = y0 + Math.floor(i / per) * 26 + 10;
      s += `<circle cx="${ax + 8}" cy="${ay}" r="6" class="sc-contact"/>` + T(ax + 20, ay + 4, `${r.ch} ${esc(r.name)}`, 'sc-micro');
    });
    yy = y0 + Math.ceil(ath.length / per) * 26 + 10;
    s += L(x + per * 150 - 10, (y0 + yy) / 2, conX, (y0 + yy) / 2, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    s += `<rect x="${conX}" y="${y0 - 4}" width="140" height="${yy - y0}" class="sc-box"/>` + T(conX + 70, (y0 + yy) / 2 + 4, 'CONSOLE', 'sc-title', 'middle');
  }
  return { s, h: yy - y };
}

/**
 * Draws the patch table: each channel of the placement in a ruled box: CH · NAME · MIC · SOURCE · PATCH POINT.
 *
 * Why: the user asked for it (user, 2026-12-10: "on the right in the white space I want a table of all the channels
 * and their patch point").
 */
function patchTable(rows: PatchCell[], x: number, y: number, w: number): { s: string; h: number } {
  const cols: [string, number][] = [['CH', 0.06], ['NAME', 0.17], ['MIC', 0.24], ['SOURCE', 0.24], ['PATCH POINT', 0.29]];
  const rh = 15, hh = 20, h = hh + rows.length * rh;
  let s = T(x, y - 14, 'PATCH LIST', 'sc-head');
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="sc-box"/>` + L(x, y + hh, x + w, y + hh);
  let cx = x;
  const xs = cols.map(([, f]) => { const a = cx; cx += f * w; return a; });
  cols.forEach(([n], i) => { if (i) s += L(xs[i], y, xs[i], y + h, 'sc-ink sc-wire2'); s += T(xs[i] + 4, y + 14, n, 'sc-tiny sc-bold'); });
  const fit = (t: string, i: number) => esc(cut(t.toUpperCase(), Math.floor((cols[i][1] * w - 8) / (i === 3 ? 5.4 : 6.1))));
  rows.forEach((r, k) => {
    const ty = y + hh + k * rh + 11;
    if (k) s += L(x, y + hh + k * rh, x + w, y + hh + k * rh, 'sc-ink sc-faint sc-wire2');
    s += T(xs[0] + 4, ty, String(r.ch), 'sc-tiny sc-bold') + T(xs[1] + 4, ty, fit(r.name, 1), r.tape ? 'sc-tiny sc-pen' : 'sc-tiny')
      + T(xs[2] + 4, ty, fit(r.mic, 2), 'sc-tiny') + T(xs[3] + 4, ty, fit(r.source, 3), 'sc-tiny sc-mono') + T(xs[4] + 4, ty, fit(r.point, 4), 'sc-tiny');
  });
  return { s, h: h + 10 };
}

/**
 * Gives the time from a position to the centre point, in ms: the delay of the TAP when it delays. If not, the flight
 * time of the sound from the position (343 m/s).
 *
 * Why: the user asked for the time (user, 2026-12-09: "i think there is a time associated with them").
 */
const flight = (m: PlanMap, p: PlanMap['pos'][number]): number | undefined =>
  (p.ms ? p.ms : m.half ? (Math.hypot(p.x * m.half[0], p.y * m.half[1]) / 343) * 1000 : p.ms);

/**
 * Draws the plan of a place: the floor as a box (the front at the foot, at the listener). Each position is a numbered
 * circle at its location, filled when it is on and patched, with its name beside it and its lead to the listener.
 *
 * Why: the user asked for it (user, 2026-12-08: "the places and the sports should have the map of the positions on the
 * schematics").
 */
function planSvg(m: PlanMap, x: number, y: number): string {
  const w = 900, h = 440, cx = x + w / 2;
  const [y0, y1] = m.yr[0] === m.yr[1] ? [0, 1] : m.yr;
  const px = (v: number) => cx + Math.max(-1, Math.min(1, v)) * (w / 2 - 40);
  const py = (v: number) => y + h - 30 - Math.max(0, Math.min(1, (v - y0) / (y1 - y0))) * (h - 60);
  let s = T(x, y - 14, `PLAN · ${esc(m.name)} · POSITIONS WHERE THEY STAND`, 'sc-head');
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="sc-box sc-anc"/>`;
  s += L(cx, y, cx, y + h, 'sc-api') + T(x + 6, y + 14, 'BACK', 'sc-micro') + T(x + 6, y + h - 6, 'FRONT', 'sc-micro')
    + T(x + 6, y + h / 2, 'L', 'sc-tiny sc-bold') + T(x + w - 6, y + h / 2, 'R', 'sc-tiny sc-bold', 'end');
  // The centre point (user, 2026-12-09: "the schematic should put the time relative to the center point"). The
  // listener is in the middle of a place that surrounds it. If not, at the front. The time of each position is beside it.
  const mid = y0 < 0 && y1 > 0, lx = cx, ly = mid ? py(0) : y + h + 18;
  s += mid
    ? `<circle cx="${lx}" cy="${ly}" r="7" class="sc-box"/>` + L(lx - 12, ly, lx + 12, ly) + L(lx, ly - 12, lx, ly + 12) + T(lx + 10, ly + 20, 'CENTRE · 0 ms', 'sc-micro')
    : `<polygon points="${lx - 9},${ly + 8} ${lx + 9},${ly + 8} ${lx},${ly - 8}" class="sc-box"/>` + T(lx, ly + 22, 'LISTENER · MASTER · 0 ms', 'sc-micro', 'middle');
  m.pos.forEach((p) => {
    const a = px(p.x), b = py(p.y);
    s += L(a, b, lx, mid ? ly : ly - 8, 'sc-api');
    const ms = flight(m, p);
    if (ms !== undefined) s += T(a, b + 24, `${ms.toFixed(1)} ms`, 'sc-micro sc-bold', 'middle');
    s += `<circle cx="${a}" cy="${b}" r="11" class="sc-contact${p.on && p.patched ? ' sc-on' : ''}"/>` + T(a, b + 4, String(p.n), 'sc-tiny sc-bold', 'middle');
    if (p.name && p.name !== `POS ${p.n}`) s += T(a + 15, b - 6, esc(cut(p.name, 16)), p.tape ? 'sc-micro sc-pen' : 'sc-micro');
    if (p.dbfs !== undefined && p.dbfs > -100) s += T(a + 15, b + 8, `${p.dbfs.toFixed(0)} dBFS`, 'sc-micro');
  });
  return s;
}

/**
 * Draws the same place in 3D, isometric. The floor is a rhombus (the front at the foot, with the listener mark). Each
 * position is a column at its location, as tall as its level (−60 dB, flat … +10 dB), with its number on top. A column
 * is filled when it is on and patched. The columns are drawn from back to front.
 *
 * Why: the user asked for it (user, 2026-12-09: "this should include a 3d isometric view").
 */
function isoSvg(m: PlanMap, x: number, y: number): string {
  const w = 900, cx = x + w / 2, cy = y + 300;
  const [y0, y1] = m.yr[0] === m.yr[1] ? [0, 1] : m.yr;
  // The floor (u across, v back) −1 … 1 → the sheet: 30° isometric.
  const ax = 300, ay = 150;
  // Across (u) goes to the right and up. Back (v) goes to the left and up. The front-left corner is nearest, at the foot.
  const P = (u: number, v: number, z = 0) => [cx + (u - v) * ax * 0.5, cy - (u + v) * ay * 0.5 - z] as [number, number];
  const vOf = (yy: number) => -1 + 2 * Math.max(0, Math.min(1, (yy - y0) / (y1 - y0)));
  const pts = (q: [number, number][]) => q.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
  let s = T(x, y - 14, `ISOMETRIC · ${esc(m.name)} · WHERE THEY STAND, HOW TALL THEY STAND`, 'sc-head');
  s += `<polygon points="${pts([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)])}" class="sc-box sc-anc"/>`;
  for (let k = -0.5; k <= 0.51; k += 0.5) s += L(...P(k, -1), ...P(k, 1), 'sc-api') + L(...P(-1, k), ...P(1, k), 'sc-api');
  const [fx, fy] = P(0, -1), [bx, by] = P(0, 1), [lx, ly] = P(-1, 0), [rx, ry] = P(1, 0);
  s += T(fx, fy + 18, 'FRONT', 'sc-micro', 'middle') + T(bx, by - 8, 'BACK', 'sc-micro', 'middle') + T(lx - 8, ly + 4, 'L', 'sc-tiny sc-bold', 'end') + T(rx + 8, ry + 4, 'R', 'sc-tiny sc-bold');
  // The centre point: the listener in the middle of a place around it. If not, at the front. The leads go to it on the floor.
  const mid = y0 < 0 && y1 > 0, [mx, my] = mid ? P(0, vOf(0)) : P(0, -1.12);
  s += mid
    ? `<ellipse cx="${mx}" cy="${my}" rx="10" ry="5" class="sc-box"/>` + L(mx - 16, my, mx + 16, my) + L(mx, my - 8, mx, my + 8) + T(mx + 14, my + 16, 'CENTRE · 0 ms', 'sc-micro')
    : `<polygon points="${mx - 9},${my + 8} ${mx + 9},${my + 8} ${mx},${my - 8}" class="sc-box"/>`;
  for (const p of m.pos) { const [a, b] = P(Math.max(-1, Math.min(1, p.x)), vOf(p.y)); s += L(a, b, mx, my, 'sc-api'); }
  const H = 120, rw = 9;
  const tall = (db?: number) => (db === undefined ? 0.5 : Math.max(0, Math.min(1, (db + 60) / 70)));
  // Back to front: a larger y on the sheet is nearer.
  const cols = m.pos.map((p) => ({ p, u: Math.max(-1, Math.min(1, p.x)), v: vOf(p.y) })).sort((a, b) => P(a.u, a.v)[1] - P(b.u, b.v)[1]);
  for (const { p, u, v } of cols) {
    const [a, b] = P(u, v), z = tall(p.level_db) * H, on = p.on && p.patched;
    s += `<ellipse cx="${a}" cy="${b}" rx="${rw}" ry="${rw / 2}" class="sc-box"/>`;
    s += `<path d="M${a - rw},${b} L${a - rw},${b - z} A${rw},${rw / 2} 0 0 1 ${a + rw},${b - z} L${a + rw},${b} A${rw},${rw / 2} 0 0 1 ${a - rw},${b} Z" class="sc-contact${on ? ' sc-on' : ''}"/>`;
    s += `<ellipse cx="${a}" cy="${b - z}" rx="${rw}" ry="${rw / 2}" class="sc-contact"/>`;
    s += T(a, b - z - 8, String(p.n), 'sc-tiny sc-bold', 'middle');
    const ms = flight(m, p);
    if (ms !== undefined) s += T(a, b + 16, `${ms.toFixed(1)} ms`, 'sc-micro', 'middle');
    if (p.name && p.name !== `POS ${p.n}`) s += T(a + rw + 4, b - z + 2, esc(cut(p.name, 12)), p.tape ? 'sc-micro sc-pen' : 'sc-micro');
  }
  return s;
}
