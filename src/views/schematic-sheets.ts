/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SCHEMATIC's sheets after the signal flow (user, 2026-12-08: "there should be a page two that explains all the
 * routing for the mixer racks", "each rack should get a … page", "the intercome needs a page as well", "think big
 * architectural", "all buttons all API calls should be drawn as dotted url lines … like an external control", "all
 * level values should be drawn as an api external control … knobs, values etc").
 *
 *   SHEET 2   MIXER ROUTING: every mixer rack a block, the flows it takes in on its left, the flows it makes on its
 *             right; a flow one rack makes and another takes is drawn as a wire between them, the rest come from and
 *             go to the AoIP NETWORK rails. Each block hangs off the EXTERNAL CONTROL bus by its URL.
 *   SHEET 3 … one rack a sheet, drawn as a console: every channel a strip, its input dropped from the AoIP NETWORK rail,
 *             every control on it (knob = a pot with its wiper where it is set, key = a switch open or closed,
 *             selector = its value in a box) in the signal line, the summing buses across the foot with an assign
 *             switch at each crossing, the masters to the right, each to its VU and its output flow.
 *             EXTERNAL CONTROL: the API, drawn as an external control would be on a Ward-Beck drawing: a dotted
 *             line. The bus across the top is the URL (GET for the status, POST to set); each strip's dotted drop
 *             carries its POST body ({ch: 3}), and a dotted link runs to the actuator of every control on it, its
 *             JSON key and its value written beside it. What is drawn is what the TAP said, live.
 *   INTERCOM  the crosspoint matrix: sources across, destinations down, a switch at every crosspoint (closed where
 *             routed, its level written), the receivers into the rows, the destinations out to their flows; the
 *             stations and the IFBs as strips; every one of them a dotted external control.
 */

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const T = (x: number, y: number, s: string, cls = '', anchor = 'start') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="sc-t ${cls}" text-anchor="${anchor}">${s}</text>`;
const L = (x1: number, y1: number, x2: number, y2: number, cls = 'sc-ink', extra = '') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${cls}"${extra}/>`;
const dot = (x: number, y: number, r = 2.6) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" class="sc-dot"/>`;
const db = (v: unknown) => (typeof v === 'number' ? (v <= -60 ? 'OFF' : `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`) : '—');
const peak = (v: unknown): number => (Array.isArray(v) ? (v.length ? Math.max(...v.map(Number)) : -120) : typeof v === 'number' ? v : -120);
const frac = (v: number, lo: number, hi: number) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
export const DAEMON_URL = 'http://localhost:8467';

/** A control on the drawing: what it is, its JSON key, what it is set to. */
export interface Ctl {
  /** meter: a VU bridged off the line (value = its dBFS) */
  kind: 'pot' | 'sw' | 'sel' | 'val' | 'meter';
  /** a second input: the flow (value) drops from the AoIP rail into the strip at this control (user, 2026-12-08:
   *  "there should be a second input from the MXL") */
  feed?: boolean;
  key: string;
  value: string;
  /** a key: closed */
  on?: boolean;
  /** a knob: where its wiper is, 0 … 1 */
  frac?: number;
}
/** where a strip meets a bus: its assign switch (closed = on), and what it sends there */
export interface Assign {
  on: boolean; text?: string;
  /** a send with a PRE / POST selector (an aux): true = taken before the level pot (user, 2026-12-08: "the auxiliary has
   *  a pre and post selector") */
  pre?: boolean;
}
/** a channel strip (or a panel: no input) */
export interface Strip {
  title: string;
  label?: string;
  /** the label is the user's own (their masking tape): written on the sheet in red ballpoint (user, 2026-12-10) */
  tape?: boolean;
  flow?: string;
  /** what selects it in the POST */
  body: string;
  /** fed straight from a bus of the same rack (a wire, never the network): its name (the M473s' SUB n) */
  src?: string;
  ctls: Ctl[];
  /** one per bus: its assign switch, null where it never reaches that bus */
  assign?: (Assign | null)[];
  /** its own output (a strip that is its own mix: the AUTOFADER, a station) */
  out?: string;
  /** the pan splits the strip into a pair (user, 2026-12-08: "there is a pan missing"; the M470A's PAN feeds M1 / M2,
   *  S1 / S2 …): its first `pan` buses taken in pairs, the left leg on the strip, the right beside it */
  pan?: number;
  /** a return beside its output, coming back (an IFB's: the talent's talkback; user, 2026-12-08: "Each IFB needs a return") */
  ret?: string;
  dbfs?: number;
}
/** a summing bus across the foot and its master */
export interface Bus { name: string; flow?: string; also?: string; body?: string; ctls: Ctl[]; dbfs?: number }
/** a place's plan: its positions where they stand (x −1 left … 1 right, y its range front … back) */
/** `half`: the field's half size in metres (a picked sport or place): each position's time to the centre from where it stands */
export interface PlanMap { name: string; yr: [number, number]; half?: [number, number]; pos: { n: number; x: number; y: number; on: boolean; name: string; /** the user's own name (red ballpoint) */ tape?: boolean; patched: boolean; dbfs?: number; level_db?: number; /** heard this late at the centre point (the TAP's delay_ms) */ ms?: number }[] }
/** a placement's patch past its positions (Placements.WBSps.ca): talkers through their M7886 turret, athletes */
export interface TalkRow { ch: number; name: string; mic: string; at?: string; role?: string; box?: string }
/** a row of the patch table beside the plan (user, 2026-12-10: "a table of all the channels and their patch point") */
export interface PatchCell { ch: number; name: string; tape?: boolean; mic: string; source: string; point: string }
export interface Mixer { api: string; strips: Strip[]; buses: Bus[]; head: string; foot?: string; map?: PlanMap; talk?: TalkRow[]; patch?: PatchCell[] }
export interface Drawn { W: number; H: number; body: string; notes: string[] }

// ───────────────────────── the symbols ─────────────────────────

/**
 * A control in a vertical signal line at (x, y), its dotted external control link from the strip's control line at
 * cx (to its right). Returns the svg; it takes 44 units of height.
 */
function ctlV(c: Ctl, x: number, y: number, cx: number): string {
  let s = '';
  let ax = x + 14, ay = y; // the actuator: where the dotted link lands
  const ins = c.kind === 'sw' && /^(filt|comp)\b/.test(c.key);
  if (c.kind === 'pot' && c.key === 'level_db') {
    // the fader as Ward-Beck drew it (user, 2026-12-08, the CHAN FADER symbol): a box, FADER across its head, the
    // attenuator's slant through it, its arrow where it is set
    s += L(x, y - 18, x, y - 16) + `<rect x="${x - 19}" y="${y - 16}" width="38" height="32" class="sc-box"/>` + L(x, y + 16, x, y + 18);
    s += T(x, y - 7, 'FADER', 'sc-micro sc-bold', 'middle');
    const f = c.frac ?? 0.5;
    s += L(x, y - 4, x, y + 16) + L(x - 9, y + 13, x + 9, y + 1 - f * 4, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    ax = x + 19; ay = y;
  } else if (ins) {
    // an ancillary (user, 2026-12-08, the ANCILLARIES drawing): the insert module in a dashed box, the line out to it
    // and back; bypassed (FALSE) the line runs straight past it
    const name = c.key.replace(/^(filt|comp)\s*/, '') || (c.key.startsWith('filt') ? 'FILTER' : 'COMP');
    s += `<rect x="${x + 4}" y="${y - 13}" width="40" height="26" class="sc-box sc-anc"/>` + T(x + 24, y - 2, esc(cut(name.toUpperCase(), 8)), 'sc-tiny sc-bold', 'middle')
      + T(x + 24, y + 8, c.key.startsWith('filt') ? 'FILTER' : 'COMP', 'sc-tiny', 'middle');
    if (c.on) s += L(x, y - 18, x, y - 7) + L(x, y - 7, x + 4, y - 7, 'sc-ink', ' marker-end="url(#sc-arrow)"') + L(x + 4, y + 7, x, y + 7) + L(x, y + 7, x, y + 18);
    else s += L(x, y - 18, x, y + 18) + `<circle cx="${x}" cy="${y - 7}" r="1.8" class="sc-contact"/><circle cx="${x}" cy="${y + 7}" r="1.8" class="sc-contact"/>`;
    ax = x + 44; ay = y;
  } else if (c.kind === 'meter') {
    // a VU bridged off the line (a place's position: its tower; user, 2026-12-08: "the arena VU meters should be on the levels")
    s += L(x, y - 18, x, y + 18) + dot(x, y, 2) + L(x, y, x + 9, y) + vuFace(x + 23, y, '');
    ax = x + 37;
  } else if (c.kind === 'pot') {
    // a pot in the line: the resistor, the wiper arrow from the right set where it is
    s += L(x, y - 18, x, y - 12) + `<path d="M${x} ${y - 12} l6 3 l-12 4 l12 4 l-12 4 l12 4 l-6 3" class="sc-ink"/>` + L(x, y + 12, x, y + 18);
    const wy = y + 10 - (c.frac ?? 0.5) * 20;
    s += L(x + 18, wy, x + 7, wy, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    ax = x + 18; ay = wy;
  } else if (c.kind === 'sw') {
    // a key: two contacts, the blade closed across them or lifted open
    s += L(x, y - 18, x, y - 10) + L(x, y + 10, x, y + 18);
    s += `<circle cx="${x}" cy="${y - 10}" r="2.2" class="sc-contact"/><circle cx="${x}" cy="${y + 10}" r="2.2" class="sc-contact sc-on"/>`;
    s += c.on ? L(x, y + 10, x + 2, y - 9, 'sc-ink sc-wiper') : L(x, y + 10, x + 11, y - 6, 'sc-ink sc-wiper');
    ax = x + (c.on ? 1 : 6); ay = y + (c.on ? 0 : 2);
  } else if (c.kind === 'sel') {
    // a selector: its setting in a box in the line
    s += L(x, y - 18, x, y - 9) + L(x, y + 9, x, y + 18);
    s += `<rect x="${x - 22}" y="${y - 9}" width="44" height="18" class="sc-box sc-selbox"/>` + T(x, y + 4, esc(cut(c.value.toUpperCase(), 7)), 'sc-ref', 'middle');
    ax = x + 22;
  } else {
    // a value read back: the line passes, the value written off it
    s += L(x, y - 18, x, y + 18) + `<circle cx="${x}" cy="${y}" r="2" class="sc-dot"/>`;
    ax = x + 2;
  }
  // the dotted external control link, the key and its value
  s += L(cx, ay, ax + 2, ay, 'sc-api') + dot(cx, ay, 1.8);
  const lx = c.kind === 'pot' && c.key === 'level_db' ? x - 23 : x - 10;
  if (c.kind === 'meter') { s += T(x + 40, y + 4, esc(c.value), 'sc-micro'); return s; }
  s += T(lx, y - 3, esc(c.key), 'sc-key', 'end');
  if (c.kind !== 'sel' || c.value.length > 7) s += T(lx, y + 9, esc(cut(c.value, 14)), 'sc-val', 'end');
  return s;
}

/** The meter as Ward-Beck drew it (user, 2026-12-08, the M1 VI symbol): a square case, its window with the scale's arc
 *  and the needle, the dark band of the scale's foot, its name over it; (x, cy) its middle. */
export function vuFace(x: number, cy: number, name = 'VU'): string {
  return `<rect x="${x - 14}" y="${cy - 12}" width="28" height="24" class="sc-box sc-vucase"/>`
    + `<path d="M${x - 10} ${cy - 2}Q${x} ${cy - 10} ${x + 10} ${cy - 2}" class="sc-ink" style="stroke-width:1"/>`
    + L(x - 7, cy - 8, x + 1, cy + 4) + `<rect x="${x - 14}" y="${cy + 5}" width="28" height="7" class="sc-dot"/>`
    + (name ? T(x + 17, cy - 5, esc(name), 'sc-tiny sc-bold') : '');
}

/** A VU meter bridged off a line at (x, y), the meter below; lit dBFS written beside. */
function vu(x: number, y: number, dbfs?: number, down = true): string {
  const k = down ? 1 : -1;
  let s = dot(x, y, 2.2) + L(x, y, x, y + 14 * k);
  const cy = y + 28 * k;
  s += vuFace(x, cy);
  if (dbfs !== undefined && dbfs > -100) s += T(x + 17, cy + 4, `${dbfs.toFixed(0)} dBFS`, 'sc-ref');
  return s;
}

/** The EXTERNAL CONTROL bus across the top: the URL, GET and POST, drawn dotted. */
function apiBus(x0: number, x1: number, y: number, api: string, note = ''): string {
  return L(x0, y, x1, y, 'sc-api sc-apibus') + L(x0, y + 6, x1, y + 6, 'sc-api sc-apibus')
    + `<rect x="${x0 - 46}" y="${y - 13}" width="40" height="32" class="sc-box"/>` + T(x0 - 26, y + 8, 'API', 'sc-ref', 'middle')
    + T(x0, y - 10, `EXTERNAL CONTROL  ·  ${esc(DAEMON_URL + api)}`, 'sc-url')
    + T(x1, y - 10, esc(note || `GET ${api} = STATUS  ·  POST ${api} {…} = SET`), 'sc-url', 'end');
}

// ───────────────────────── a mixer rack as a console ─────────────────────────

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
  // the URL across the top (a sheet that has its own leaves it out), the AoIP network the inputs drop from
  let s = m.api ? apiBus(x0, W - 70, apiY, m.api) : '';
  if (m.strips.some((st) => st.flow !== undefined || st.ctls.some((c) => c.feed))) s += L(x0 - 30, railY, x1, railY, 'sc-ink sc-railline') + T(x0 - 30, railY - 10, 'AoIP NETWORK · MXL', 'sc-sub');
  if (m.head) s += T(x0 - 30, 74, esc(m.head), 'sc-head');
  m.strips.forEach((st, i) => {
    const x = x0 + sw * i + sw * 0.55, cx = x + sw * 0.36;
    // the input from the network, the strip's name
    const yIn = topY + 60;
    // its name, its tape and its source in a square box (user, 2026-12-10: "this gets cluttered … put the text in a
    // square box", "and the source there as well"): the wire in stops at its top, the signal line leaves its foot
    const bw = Math.min(150, sw * 0.66), bTop = topY - 7, bBot = topY + 39;
    if (st.flow !== undefined) s += dot(x, railY, 3) + L(x, railY, x, bTop - 1, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    // a bus of this rack wired straight in (under the network rail, not off it)
    if (st.src) s += `<rect x="${x - 30}" y="${railY + 6}" width="60" height="16" class="sc-box"/>` + T(x, railY + 18, esc(st.src), 'sc-tiny sc-bold', 'middle') + L(x, railY + 22, x, bTop - 1, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    s += `<rect x="${(x - bw / 2).toFixed(1)}" y="${bTop}" width="${bw.toFixed(1)}" height="${bBot - bTop}" class="sc-box sc-chbox"/>` + L(x, bBot, x, yIn);
    s += T(x, topY + 6, esc(cut(st.title, Math.round(bw / 7))), 'sc-pin sc-bold', 'middle');
    if (st.label) s += T(x, topY + 20, esc(cut(st.label.toUpperCase(), Math.round(bw / (st.tape ? 6.8 : 6.2)))), st.tape ? 'sc-pinsub sc-pen' : 'sc-pinsub', 'middle');
    s += T(x, topY + 33, esc(st.flow ? cut(st.flow, Math.round(bw / 5.9)) : st.src ? 'DIRECT' : st.flow === undefined ? '' : 'NO SOURCE'), 'sc-pinsub sc-mono', 'middle');
    // its dotted external control drop from the URL, the POST body written on it
    const last = st.assign?.length ? bus0 + (st.assign.length - 1) * busP : ctlY + (st.ctls.length - 1) * pitch;
    s += dot(cx, apiY + 6, 2) + L(cx, apiY + 6, cx, last + 4, 'sc-api');
    s += T(cx + 4, apiY + 26, esc(sw < 130 ? st.body.replace(/ /g, '') : st.body), sw < 110 ? 'sc-tiny sc-mono sc-bold' : 'sc-url', 'start');
    // the signal line down through every control
    s += L(x, yIn, x, ctlY - 18);
    st.ctls.forEach((c, k) => {
      const y = ctlY + k * pitch;
      s += ctlV(c, x, y, cx);
      if (c.feed) {
        // a second input off the AoIP rail, in at this control from the left (between the key and its value)
        const xf = x - sw * 0.44;
        s += dot(xf, railY, 3) + L(xf, railY, xf, y) + L(xf, y, x - 4, y, 'sc-ink', ' marker-end="url(#sc-arrow)"') + dot(x, y, 2);
      }
      if (k < st.ctls.length - 1) s += L(x, y + 18, x, y + pitch - 18);
    });
    const yEnd = ctlY + (st.ctls.length - 1) * pitch + 18;
    if (st.assign?.length) {
      s += L(x, yEnd, x, bus0 + (st.assign.length - 1) * busP - 10);
      // the PRE line: tapped off the strip above its level pot, down beside it to the sends that have a selector
      const lv = st.ctls.findIndex((c) => c.key === 'level_db');
      const preRows = st.assign.map((a, b) => (a && a.pre !== undefined ? b : -1)).filter((b) => b >= 0);
      const px = x + 24;
      if (lv >= 0 && preRows.length) {
        const ty = ctlY + lv * pitch - 20, ey = bus0 + Math.max(...preRows) * busP - 10;
        s += dot(x, ty, 2.2) + L(x, ty, px, ty) + L(px, ty, px, ey) + T(px + 3, ty + 10, 'PRE', 'sc-tiny');
      }
      // the pan's right leg: off below the pan pot, down beside the strip to the last pair it feeds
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
          // a right-hand bus of a pair: its switch off the pan's right leg
          const t2 = rx + 10;
          s += dot(rx, by - 10, 2) + `<circle cx="${t2}" cy="${by}" r="2.2" class="sc-contact${a.on ? ' sc-on' : ''}"/>`;
          s += a.on ? L(rx, by - 10, t2 - 1, by - 1, 'sc-ink sc-wiper') : L(rx, by - 10, t2 + 3, by - 15, 'sc-ink sc-wiper');
          s += L(cx, by - 9, rx + 6, by - 9, 'sc-api');
          return;
        }
        const tx = x + 12;
        if (a.pre !== undefined && lv >= 0 && preRows.length) {
          // the PRE / POST selector: a contact on the PRE line, one on the strip (after the fader), the blade from the
          // send's contact on the bus up to the one chosen; lifted short of it when the send is off
          const fx = a.pre ? px : x, ox = a.pre ? x : px;
          s += dot(fx, by - 10, 2) + `<circle cx="${ox}" cy="${by - 10}" r="2" class="sc-contact"/>` + `<circle cx="${tx}" cy="${by}" r="2.2" class="sc-contact${a.on ? ' sc-on' : ''}"/>`;
          s += a.on ? L(tx, by - 1, fx, by - 9, 'sc-ink sc-wiper') : L(tx, by - 1, tx + (fx - tx) * 0.55, by - 13, 'sc-ink sc-wiper');
          s += L(cx, by - 9, px + 4, by - 9, 'sc-api');
          s += T(px + 6, by - 2, esc(`${a.pre ? 'PRE' : 'PST'}${a.text ? ` ${a.text}` : ''}`), 'sc-ref');
          return;
        }
        // the assign switch from the strip down onto the bus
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
        // the return: up from its open terminal beside the output, into the strip
        const rx = x + 30;
        s += `<circle cx="${rx}" cy="${yEnd + 98}" r="2.4" class="sc-contact"/>` + L(rx, yEnd + 96, rx, yEnd + 4, 'sc-ink', ' marker-end="url(#sc-arrow)"') + dot(rx, yEnd, 2) + L(x, yEnd, rx, yEnd);
        s += T(rx + 4, yEnd + 140, 'RETURN', 'sc-tiny sc-bold') + T(rx + 4, yEnd + 151, esc(st.ret), 'sc-micro');
      }
    }
  });
  // the buses across the foot, each to its master
  const mx = x1 + 40;
  m.buses.forEach((b, i) => {
    const y = bus0 + i * busP;
    s += L(x0 - 30, y, mx, y, 'sc-ink sc-busline') + T(x0 - 34, y + 4, esc(b.name), 'sc-pin', 'end');
    let x = mx;
    for (const c of b.ctls) {
      // each in its own slot (horizontal): a pot with its wiper from above, a key, a selector box; its key and value
      // written above it, its dotted external control up to the URL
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
  // the notes their own space under the buses, above the title block (user, 2026-12-10: "this table of notes needs its
  // own space above it"): schematic-view notes() writes them up from H − 250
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

/** The talent and the athletes (user, 2026-12-09: "all the sports need a host and commentator … those should always go
 *  to announcer boxes THEN to the console", "courtside reporters and field reporters also get announce boxes", "Booth",
 *  "Field level", "spotter for the winter sports", "each athlete needs a channel", "any talent that talks gets an
 *  announce turret"): each talker's mic → its M7886 announcer turret → the console, grouped by where they are; the
 *  athletes' radio mics, a channel each, straight to the console. */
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

/** The patch table (user, 2026-12-10: "on the right in the white space I want a table of all the channels and their
 *  patch point"): every channel of the placement in a square box, ruled: CH · NAME · MIC · SOURCE · PATCH POINT. */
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

/** A place's plan (user, 2026-12-08: "the places and the sports should have the map of the positions on the
 *  schematics"): the floor as a box (front at the foot, where the listener is), each position a numbered circle where
 *  it stands, filled when it is on and patched, its name beside it, its lead to the listener's mark. */
/** a position's time to the centre point (user, 2026-12-09: "i think there is a time associated with them"): the
 *  TAP's delay when it delays, else the sound's own flight from where it stands (343 m/s) */
const flight = (m: PlanMap, p: PlanMap['pos'][number]): number | undefined =>
  (p.ms ? p.ms : m.half ? (Math.hypot(p.x * m.half[0], p.y * m.half[1]) / 343) * 1000 : p.ms);

function planSvg(m: PlanMap, x: number, y: number): string {
  const w = 900, h = 440, cx = x + w / 2;
  const [y0, y1] = m.yr[0] === m.yr[1] ? [0, 1] : m.yr;
  const px = (v: number) => cx + Math.max(-1, Math.min(1, v)) * (w / 2 - 40);
  const py = (v: number) => y + h - 30 - Math.max(0, Math.min(1, (v - y0) / (y1 - y0))) * (h - 60);
  let s = T(x, y - 14, `PLAN · ${esc(m.name)} · POSITIONS WHERE THEY STAND`, 'sc-head');
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="sc-box sc-anc"/>`;
  s += L(cx, y, cx, y + h, 'sc-api') + T(x + 6, y + 14, 'BACK', 'sc-micro') + T(x + 6, y + h - 6, 'FRONT', 'sc-micro')
    + T(x + 6, y + h / 2, 'L', 'sc-tiny sc-bold') + T(x + w - 6, y + h / 2, 'R', 'sc-tiny sc-bold', 'end');
  // the centre point (user, 2026-12-09: "the schematic should put the time relative to the center point"): the
  // listener in the middle of a place that surrounds it, else at the front; each position's time to it beside it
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

/** The same place in 3D, isometric (user, 2026-12-09: "this should include a 3d isometric view"): the floor a
 *  rhombus (front at the foot, the listener's mark there), each position a column standing where it stands, as tall
 *  as its level (−60 dB, flat … +10 dB), its number on top; filled when it is on and patched. Drawn back to front. */
function isoSvg(m: PlanMap, x: number, y: number): string {
  const w = 900, cx = x + w / 2, cy = y + 300;
  const [y0, y1] = m.yr[0] === m.yr[1] ? [0, 1] : m.yr;
  // the floor's (u across, v back) −1 … 1 → the sheet: 30° isometric
  const ax = 300, ay = 150;
  // across (u) to the right and up, back (v) to the left and up: the front-left corner nearest, at the foot
  const P = (u: number, v: number, z = 0) => [cx + (u - v) * ax * 0.5, cy - (u + v) * ay * 0.5 - z] as [number, number];
  const vOf = (yy: number) => -1 + 2 * Math.max(0, Math.min(1, (yy - y0) / (y1 - y0)));
  const pts = (q: [number, number][]) => q.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
  let s = T(x, y - 14, `ISOMETRIC · ${esc(m.name)} · WHERE THEY STAND, HOW TALL THEY STAND`, 'sc-head');
  s += `<polygon points="${pts([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)])}" class="sc-box sc-anc"/>`;
  for (let k = -0.5; k <= 0.51; k += 0.5) s += L(...P(k, -1), ...P(k, 1), 'sc-api') + L(...P(-1, k), ...P(1, k), 'sc-api');
  const [fx, fy] = P(0, -1), [bx, by] = P(0, 1), [lx, ly] = P(-1, 0), [rx, ry] = P(1, 0);
  s += T(fx, fy + 18, 'FRONT', 'sc-micro', 'middle') + T(bx, by - 8, 'BACK', 'sc-micro', 'middle') + T(lx - 8, ly + 4, 'L', 'sc-tiny sc-bold', 'end') + T(rx + 8, ry + 4, 'R', 'sc-tiny sc-bold');
  // the centre point: the listener in the middle of a place round it, else at the front; leads to it on the floor
  const mid = y0 < 0 && y1 > 0, [mx, my] = mid ? P(0, vOf(0)) : P(0, -1.12);
  s += mid
    ? `<ellipse cx="${mx}" cy="${my}" rx="10" ry="5" class="sc-box"/>` + L(mx - 16, my, mx + 16, my) + L(mx, my - 8, mx, my + 8) + T(mx + 14, my + 16, 'CENTRE · 0 ms', 'sc-micro')
    : `<polygon points="${mx - 9},${my + 8} ${mx + 9},${my + 8} ${mx},${my - 8}" class="sc-box"/>`;
  for (const p of m.pos) { const [a, b] = P(Math.max(-1, Math.min(1, p.x)), vOf(p.y)); s += L(a, b, mx, my, 'sc-api'); }
  const H = 120, rw = 9;
  const tall = (db?: number) => (db === undefined ? 0.5 : Math.max(0, Math.min(1, (db + 60) / 70)));
  // back to front: the larger the sheet's y, the nearer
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

// ───────────────────────── each rack, from its status ─────────────────────────

type J = Record<string, any>;
/** a strip's masking tape (the rack's tape store, masking-tape.ts `<prefix>.tapes`): what the user wrote on it wins the
 *  label, and is written in red ballpoint (user, 2026-12-10: "the MASKING TAPE name should show up in red ink", "BIC pen") */
const taped = (prefix: string, id: string, label?: string): { label?: string; tape?: boolean } => {
  let t = '';
  try { t = String(JSON.parse(localStorage.getItem(`${prefix}.tapes`) || '{}')[id] ?? '').trim(); } catch { /* private window */ }
  return t ? { label: t, tape: true } : { label };
};
const pot = (key: string, v: number, lo = -60, hi = 10, unit = 'dB'): Ctl => ({ kind: 'pot', key, value: unit === 'dB' ? db(v) : `${typeof v === 'number' ? +v.toFixed(2) : v}${unit ? ` ${unit}` : ''}`, frac: frac(typeof v === 'number' ? v : lo, lo, hi) });
const sw = (key: string, on: unknown): Ctl => ({ kind: 'sw', key, value: on ? 'TRUE' : 'FALSE', on: !!on });
const sel = (key: string, v: unknown): Ctl => ({ kind: 'sel', key, value: String(v ?? '—') });
const val = (key: string, v: string): Ctl => ({ kind: 'val', key, value: v });

export function fadersMixer(d: J): Mixer {
  const ch: J[] = d.channels ?? [];
  const buses = rackBuses(d, true);
  return {
    api: '/api/faders', head: 'FADERS · TEN M470F (1-8 MONO, 9-10 STEREO) · M477 MASTER · SUB 1-8 (TO THE SUMMING M473s) · M479 AUX 1-4', buses,
    strips: ch.map((c) => ({
      title: `CH ${c.ch}${c.stereo ? ' ST' : ''}`, label: c.label, flow: c.flow ?? '', body: `{ch: ${c.ch}}`, pan: 10,
      ctls: [pot('sens_db', c.sens_db, -15, 15), sw(`filt ${c.filt_module ?? ''}`.trim(), c.filt), sw(`comp ${c.comp_module ?? ''}`.trim(), c.comp), pot('level_db', c.level_db), pot('pan', c.pan, -1, 1, ''), sw('on', c.on), sw('solo', c.solo)],
      assign: [{ on: !!c.m1 }, { on: !!c.m2 }, ...(c.subs ?? []).map((v: boolean) => ({ on: !!v })),
        ...(c.aux ?? []).map((a: J) => ({ on: !!a.on && a.level_db > -60, text: db(a.level_db), pre: !!a.pre }))],
      dbfs: peak(c.dbfs),
    })),
    foot: 'AUX SENDS: POST {ch, aux: 1…4, level_db?, pre?, on?}; EACH A PRE / POST SELECTOR (PRE TAPPED ABOVE THE LEVEL POT), THE LEVEL WRITTEN AT THE CROSSING.',
  };
}

/** the faders' outputs (user, 2026-12-09: "master bus outputs are M477 and M479 now"): the M477 master (its two
 *  pairs), the SUB buses (`subs`: the M470Fs' only) to the SUMMING tab's M473s, the four AUX buses through the M479 (each
 *  its LEVEL and ON, after the sum) */
function rackBuses(d: J, subs: boolean): Bus[] {
  const outs: J[] = d.outs ?? [];
  const outOf = (bus: string, n: number) => outs.find((o) => o.bus === bus && o.n === n)?.flow;
  const am: J[] = d.aux_masters ?? [];
  return [
    { name: 'M477 MASTER 1', flow: d.buses?.master?.flow, ctls: [], dbfs: peak(d.buses?.master?.dbfs) },
    { name: 'M477 MASTER 2', flow: d.buses?.master?.flow, also: '(THE SAME MASTER, ITS 2ND PAIR)', ctls: [] },
    ...(subs ? Array.from({ length: 8 }, (_, k) => ({ name: `SUB ${k + 1}`, flow: outOf('sub', k + 1) ?? `${d.buses?.sub?.flow ?? 'wbs-faders-sub'} CH ${k + 1}`, also: '→ SUMMING M473', ctls: [] as Ctl[], dbfs: peak(d.buses?.sub?.dbfs?.[k]) })) : []),
    ...Array.from({ length: 4 }, (_, k) => ({ name: `M479 AUX ${k + 1}`, flow: outOf('aux', k + 1) ?? `${d.buses?.aux?.flow ?? 'wbs-faders-aux'} CH ${k + 1}`, body: `{aux_master: ${k + 1}}`,
      ctls: [pot('level_db', am[k]?.level_db ?? 0), sw('on', am[k]?.on ?? true)], dbfs: peak(d.buses?.aux?.dbfs?.[k]) })),
  ];
}

/** the SUMMING tab: eight M473 sub groups, M473 n wired straight from the console's SUB n (user, 2026-12-09: "as
 *  direct as possible", never out to the network and back), a flow summed in beside it at its FLOW input, onto the M477
 *  masters and the M479 auxes */
export function summingMixer(d: J): Mixer {
  const g: J[] = d.groups ?? [];
  return {
    api: '/api/faders', head: 'SUMMING · EIGHT M473 SUB GROUPS · ONTO THE M477 MASTER AND THE M479 AUX 1-4', buses: rackBuses(d, false),
    strips: g.map((x) => ({
      title: `M473 ${x.group}`, label: x.flow ? x.label : '', src: `SUB ${x.group}`, body: `{group: ${x.group}}`,
      ctls: [{ ...val('+ flow', cut(x.flow || '—', 18)), feed: !!x.flow }, pot('level_db', x.level_db), sw('on', x.on)],
      assign: [{ on: !!x.m1 }, { on: !!x.m2 }, ...(x.aux ?? []).map((a: J) => ({ on: !!a.on && a.level_db > -60, text: db(a.level_db), pre: !!a.pre }))],
      dbfs: peak(x.dbfs),
    })),
    foot: 'M473 n IS WIRED STRAIGHT FROM SUB n (NEVER OVER THE NETWORK); + FLOW SUMS IN ANY FLOW OF ANY WIDTH BESIDE IT (THE PLACEMENT\'S MIX, A PRE-MIX BUS); M1 · M2 FOLD IT TO STEREO (ITU) ONTO THE MASTERS; ITS AUX SENDS OFF ITS MONO SUM.',
  };
}

export function premixMixer(d: J): Mixer {
  const mixers: J[] = Object.values(d.mixers ?? {});
  const strips: Strip[] = [];
  for (const mx of mixers) {
    (mx.inputs ?? []).forEach((i: J, k: number) => strips.push({
      title: `${mx.id} IN ${k + 1}`, ...taped('xtm.premix', `${mx.id}.${k + 1}`, i.label), flow: i.flow ?? '', body: `{id: "${mx.id}", input: ${k + 1}}`,
      ctls: [pot('sens_db', i.sens_db, -15, 15), pot('level_db', i.level_db)], assign: [{ on: !!i.a }, { on: !!i.b }], dbfs: peak(i.dbfs),
    }));
  }
  const m = d.master ?? {};
  const bus = (k: 'a' | 'b'): Bus => ({
    name: `BUS ${k.toUpperCase()}`, flow: m[k]?.out_flow, also: mixers.map((mx) => mx[`out_${k}`]).join(' · '), body: `{id: "M457A", ch: "${k}"}`,
    ctls: [sel('source', m[k]?.source === 'ext' ? `EXT` : 'MIX'), pot('level_db', m[k]?.level_db ?? 0)], dbfs: peak(m[k]?.dbfs),
  });
  return { api: '/api/premix', head: 'PRE-MIX · TWO M457 4×2 PRE-MIXERS · M457A MASTER A · B', strips, buses: [bus('a'), bus('b')],
    foot: 'EACH M457 ALSO OFFERS ITS OWN A · B (THE SECOND LINE AT EACH MASTER). M457A SOURCE EXT: POST {id:"M457A", ch, ext: flow}.' };
}

export function podsMixer(d: J): Mixer {
  const pods: J[] = Object.values(d.pods ?? {});
  return {
    api: '/api/pods', head: 'AUTOFADER · POD16 STEREO AUDIO FADERS (P160): IN 1 ⇄ IN 2, DUCKED BY A KEY', buses: [],
    strips: pods.map((p) => ({
      title: p.id, ...taped('xtm.p160', p.id, p.in1_label), flow: p.in1 ?? '', body: `{id: "${p.id}"}`, out: p.out_flow, dbfs: peak(p.out_dbfs),
      ctls: [{ ...val('in2', cut(p.in2 || '—', 18)), feed: !!p.in2 }, sel('mode', p.mode), sw('manual', p.manual), sel('select', p.select),
        { kind: 'pot', key: 'fader', value: p.fader === null || p.fader === undefined ? 'AUTO' : String(+(+p.fader).toFixed(2)), frac: p.fader ?? 0.5 },
        pot('time_s', p.time_s, 0, 5, 's'), sw('duck', p.duck), { ...val('duck_in', cut(p.duck_in || '—', 18)), feed: !!p.duck_in }],
    })),
    foot: 'IN 2 AND THE DUCK KEY ARE FLOWS TOO: POST {id, in2: flow} · {id, duck_in: flow}. FADER NULL = THE AUTOMATIC FADE.',
  };
}

export function a566Mixer(d: J): Mixer {
  const ch: J[] = d.channels ?? [];
  return {
    api: '/api/a566', head: `A566 AUTOMATIC MIXER · gᵢ = wᵢLᵢ / ΣwL · GROUPS A B C · HOLD ${d.hold ? 'ON' : 'OFF'} (POST {hold})`,
    strips: ch.map((c) => ({
      title: `${c.ch} ${c.name}`, ...taped('xtm.a566', String(c.ch), c.label), flow: c.flow ?? '', body: `{ch: ${c.ch}}`,
      ctls: [pot('sens_db', c.sens_db, -15, 15), pot('weight_db', c.weight_db, -15, 15), pot('focus', c.focus, 0, 1, ''), sw('mute', c.mute), sw('auto', c.auto), sel('group', c.group), pot('duck_db', c.duck_db, -40, 0), val('gain', db(c.gain_db))],
      assign: (c.buses ?? []).map((v: boolean) => ({ on: !!v })), dbfs: c.dbfs,
    })),
    buses: (d.buses ?? []).map((b: J, k: number) => ({ name: `BUS ${k + 1}`, flow: b.flow, body: `{bus: ${k + 1}}`, ctls: [pot('out_db', b.out_db, -60, 10)], dbfs: b.dbfs })),
  };
}

/** an insert rack's sheet (user, 2026-12-09: "there are no pages in the schematic of the dynamics and filters and
 *  reverb"): one strip a module inserted, its source in, its settings as the controls, its out flow; a module of the
 *  category not inserted yet is drawn as a strip waiting for a source (never an empty page) */
export function insertsMixer(cat: string, title: string, d: J | null): Mixer {
  const mods: J[] = (d?.modules ?? []).filter((m: J) => m.category === cat);
  const ids = new Set(mods.map((m) => m.id));
  const racks: J[] = Object.values(d?.racks ?? {}).filter((r: any) => ids.has(r.module)) as J[];
  const ctl = (k: string, v: unknown): Ctl => (typeof v === 'boolean' ? sw(k, v) : typeof v === 'number' ? val(k, `${+v.toFixed(2)}`) : sel(k, v));
  const strips: Strip[] = racks.map((r) => ({
    title: r.id, label: r.source_label || mods.find((m) => m.id === r.module)?.name, flow: r.source ?? '', body: `{id: "${r.id}"}`,
    out: r.out_flow, dbfs: peak(r.out_dbfs),
    ctls: [sw('on', r.on), ...Object.entries(r.settings ?? {}).slice(0, 12).map(([k, v]) => ctl(k, v)), ...(r.keyed ? [{ ...val('key', cut(r.key_label || r.key || '—', 18)), feed: true }] : [])],
  }));
  const waiting = mods.filter((m) => !racks.some((r) => r.module === m.id)).map((m) => ({
    title: m.id, label: `${m.name} (${m.year})`, flow: '', body: `{id: "${m.id}"}`, ctls: [val('source', 'NONE YET')],
  }));
  return { api: '/api/racks', head: `${title} · INSERTS ON THE ROUTER'S INPUTS (POST /api/racks {id, source, settings})`, buses: [], strips: [...strips, ...waiting],
    foot: 'EACH INSERT READS ITS SOURCE FLOW AND WRITES ITS OWN OUT FLOW (THE SOURCE\'S NAME .PROCESSED); ITS DSP IS PLUGIN-CORE (wbs-insert-dsp), THE SAME IN THE TAP, THE PLUGINS AND THE PAGE.' };
}

/** the RECORDER (SPROCKETS / MAG WRITER): a track an M411, its input, gain, scratch, ARM, into the files */
export function recorderMixer(d: J | null): Mixer {
  const t: J[] = d?.tracks ?? Array.from({ length: 8 }, (_, k) => ({ n: k + 1 }));
  return {
    api: '/api/sprockets', head: `RECORDER · ${t.length} M411 TRACKS → ${d?.flow ?? 'THE FILES'} · ARMED TRACKS WRITE THE FILES WHILE RECORDING`, buses: [],
    strips: t.map((x) => ({
      title: `M411 TRK ${x.n}`, ...taped('xtm.sprockets', `TRK${x.n}`, x.label || ''), flow: x.flow ?? '', body: `{track: ${x.n}}`, dbfs: peak(x.dbfs),
      ctls: [sel('ch', x.ch ? `CH ${x.ch}` : 'SUM'), pot('gain_db', x.gain_db ?? 0, -20, 20), sw('scratch', x.scratch), sw('arm', x.arm)],
    })),
    foot: 'POST /api/sprockets {track, flow?, ch?, gain_db?, arm?, scratch?}. THE RECORD HEAD WRITES WAV FILES INTO THE BIN, A FOLDER A DAY.',
  };
}

/** the STAGE and every place and sport: sixteen positions, where each stands (x, y) its pan, its level, its masters */
export function placeMixer(name: string, api: string, d: J | null): Mixer {
  // no answer from the TAP (a TAP built before this place): drawn from its defaults, never a blank sheet (user,
  // 2026-12-08: "empty pages mean nothing to me") — sixteen positions on a ring, one stereo master
  const none = !d?.positions?.length;
  if (none) d = { positions: Array.from({ length: 16 }, (_, i) => ({ n: i + 1, flow: '', x: +Math.sin((i / 16) * 2 * Math.PI).toFixed(2), y: +Math.cos((i / 16) * 2 * Math.PI).toFixed(2), level_db: 0, on: true })),
    master: { n: 1, out_flow: `wbs-${api.replace('/api/', '')}-mix`, channels: 2, format: '2.0', master_db: 0 } };
  d = d!;
  const pos: J[] = d.positions ?? [];
  const masters: J[] = d.masters ?? (d.master ? [d.master] : []);
  const late = pos.some((p) => (p.delay_ms ?? 0) > 0);
  return {
    api, head: `${name} · SIXTEEN POSITIONS: WHERE IT STANDS = PAN, HOW TALL = LEVEL · ${masters.length > 1 ? `${masters.length} M477 MASTERS` : 'M477 MASTER'}`,
    strips: pos.map((p) => ({
      title: `POS ${p.n}`, label: ((n) => (n === `POS ${p.n}` ? '' : n))(posName(api.replace('/api/', ''), p)), tape: posTaped(api.replace('/api/', ''), p.n), flow: p.flow ?? '', body: `{n: ${p.n}}`, dbfs: peak(p.dbfs),
      ctls: [pot('x', p.x, -1, 1, ''), pot('y', p.y, d.y_range?.[0] ?? 0, d.y_range?.[1] ?? 1, ''), pot('level_db', p.level_db),
        { kind: 'meter', key: 'dbfs', value: peak(p.dbfs) > -100 ? `${peak(p.dbfs).toFixed(0)} dBFS` : '' }, sw('on', p.on), ...(late ? [val('delay', `${p.delay_ms} ms`)] : [])],
      assign: masters.map(() => ({ on: !!p.on && p.level_db > -60 })),
    })),
    buses: masters.map((m, k) => ({ name: `MASTER ${m.n ?? k + 1}`, flow: m.out_flow, also: `${m.channels} CH`, body: `{master: ${m.n ?? 1}}`, ctls: [sel('format', m.format), pot('master_db', m.master_db)], dbfs: peak(m.out_dbfs) })),
    map: { name, yr: none ? [-1, 1] : [d.y_range?.[0] ?? 0, d.y_range?.[1] ?? 1], pos: pos.map((p) => ({ n: p.n, x: +p.x || 0, y: +p.y || 0, on: !!p.on, patched: !!p.flow, name: posName(api.replace('/api/', ''), p), tape: posTaped(api.replace('/api/', ''), p.n), dbfs: p.dbfs === undefined ? undefined : peak(p.dbfs), level_db: typeof p.level_db === 'number' ? p.level_db : undefined, ms: typeof p.delay_ms === 'number' ? p.delay_ms : undefined })) },
    foot: `EVERY POSITION IS SUMMED TO MONO, PANNED BY WHERE IT STANDS INTO THE MASTER'S FORMAT (2.0 / 4.0 / 5.1).${none ? ' NO REPLY FROM THE TAP AT ' + api + ': DRAWN FROM ITS DEFAULTS (REBUILD THE TAP).' : ''}`,
  };
}

// ───────────────────────── the intercom ─────────────────────────

export function intercom(d: J, W = 2560): Drawn {
  const src: string[] = d.sources ?? [], dst: string[] = d.dests ?? [];
  const xp: J = d.xp ?? {};
  // every panel its own row and column (user, 2026-12-09: "the intercom matrix should be much larger"): 32 × 41; the
  // sheet as wide as the columns need to keep their names legible (52 at the least), the notes clear to their right
  const apiY = 110, x0 = 360, y0 = 300, rh = 30;
  const cw = Math.max(52, Math.min(74, Math.floor((1860 - x0) / Math.max(1, dst.length))));
  W = Math.max(W, x0 + dst.length * cw + 700);
  const rxOf = (s: string): string => {
    const k = s.toLowerCase();
    if (d.rx?.[k]) return d.rx[k].flow || 'NO SOURCE';
    if (s === 'TALK') return 'OPERATOR MIC (hw)';
    if (/^MXL67/.test(s)) return d.router?.[s] ?? '';
    return d.rx?.[k === 'program' ? 'program' : k]?.flow ?? '';
  };
  let s = apiBus(x0 - 200, W - 70, apiY, '/api/coms', 'POST /api/coms {xp: {src, dst, on?, db?}} · {stn: {n, …}} · {ifb: {n, …}} · {rx: {slot: flow}}');
  s += T(90, 74, 'INTERCOM · COMS · THE CROSSPOINT MATRIX', 'sc-head');
  // the network rail the receivers come off
  s += L(70, y0 - 40, 70, y0 + src.length * rh + 10, 'sc-ink sc-railline') + T(76, y0 - 48, 'AoIP NETWORK · MXL', 'sc-sub');
  const xr = x0 + dst.length * cw;
  src.forEach((name, i) => {
    const y = y0 + i * rh;
    s += dot(70, y, 3) + L(70, y, x0 - 110, y, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    s += T(x0 - 104, y + 4, esc(name), 'sc-pin sc-bold') + T(76, y - 4, esc(cut(rxOf(name), 30)), 'sc-tiny sc-mono');
    // the first row of each kind of panel says which module it is
    const kind = /^(LINE|PNL|STN)1$/.exec(name)?.[1];
    if (kind) s += T(x0 - 104, y - 14, { LINE: 'M7887 LINES', PNL: 'M7880 PANELS', STN: 'M7886 TURRETS (MIC GATED)' }[kind]!, 'sc-micro sc-bold');
    s += L(x0 - 40, y, xr, y, 'sc-ink sc-busline');
    const lvl = d.src_dbfs?.[name];
    if (typeof lvl === 'number' && lvl > -100) s += T(x0 - 44, y - 4, `${lvl.toFixed(0)}`, 'sc-tiny', 'end');
  });
  dst.forEach((name, j) => {
    const x = x0 + j * cw + cw / 2, yb = y0 + src.length * rh;
    s += L(x, y0 - 30, x, yb + 10, 'sc-ink sc-busline') + T(x, y0 - 36, esc(name), 'sc-pin sc-bold', 'middle');
    // the dotted control down each destination column
    s += dot(x + 10, apiY + 6, 2) + L(x + 10, apiY + 6, x + 10, yb - 8, 'sc-api sc-faint');
    src.forEach((sn, i) => {
      const y = y0 + i * rh, c = xp[`${sn}>${name}`];
      if (!c) return;
      // the crosspoint: a switch from the row down onto the column
      s += `<circle cx="${x}" cy="${y + 8}" r="2" class="sc-contact${c.on ? ' sc-on' : ''}"/>` + dot(x - 8, y, 1.6);
      s += c.on ? L(x - 8, y, x - 1, y + 7, 'sc-ink sc-wiper') + T(x + 4, y + 16, esc(db(c.db)), 'sc-tiny') : L(x - 8, y, x + 2, y + 1, 'sc-ink sc-faint');
      if (c.on) s += L(x + 10, y + 3, x - 3, y + 3, 'sc-api');
    });
    // out to its flow, with its meter
    s += vu(x, yb + 10, d.dst_dbfs?.[name]);
    s += L(x, yb + 52, x, yb + 80, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    s += `<text class="sc-t sc-tiny sc-mono" transform="translate(${x + 4} ${yb + 90}) rotate(90)">${esc(d.flows?.[name] ?? '')}</text>`;
    // what is at the far end (user, 2026-12-08: "each announcer turret and each module in the rack and each turret should
    // be on this"): each panel its own column (2026-12-09): LINE n its M494, PNL n its M7880, STN n its M7886 announcer
    // turret; a talk bus and PARTY are the M451's
    const pk = /^(LINE|PNL|STN)(\d)$/.exec(name);
    const ifb = /^IFB(\d)$/.exec(name)?.[1], aux = /^AUX(\d)$/.exec(name)?.[1];
    const far = pk ? [`${{ LINE: 'M7887', PNL: 'M7880', STN: 'M7886' }[pk[1]!]} ${pk[2]}`] : /^TB\d|PARTY/.test(name) ? ['M451'] : ifb ? [`IFB ${ifb}`] : aux ? [`M479 ${aux}`] : [];
    far.forEach((f, k) => {
      const by = yb + 250 + k * 34;
      s += L(x, yb + 236 + k * 34, x, by - 2, 'sc-ink', ' marker-end="url(#sc-arrow)"') + `<rect x="${x - (cw - 8) / 2}" y="${by}" width="${cw - 8}" height="22" class="sc-box"/>` + T(x, by + 15, f, 'sc-micro sc-bold', 'middle');
    });
  });
  // the rack's modules round the matrix: the M494 a line's, the M451 the talk buses', the MATRIX itself (dashed)
  {
    const yb = y0 + src.length * rh;
    s += `<rect x="${x0 - 50}" y="${y0 - 64}" width="${xr - x0 + 60}" height="${yb - y0 + 84}" class="sc-box sc-anc"/>` + T(x0 - 44, y0 - 70, 'MATRIX', 'sc-tiny sc-bold');
    // the destination groups over the columns
    let j0 = 0;
    for (const [g, re] of [['TALK BUSES', /^TB/], ['LINES · M7887', /^LINE/], ['PANELS · M7880', /^PNL/], ['TURRETS · M7886', /^STN/], ['PARTY', /^PARTY/], ['IFB', /^IFB/], ['AUX', /^AUX/]] as [string, RegExp][]) {
      const k = dst.filter((n) => re.test(n)).length;
      if (!k) continue;
      const xa = x0 + j0 * cw + 4, xb = x0 + (j0 + k) * cw - 4;
      s += L(xa, y0 - 56, xb, y0 - 56, 'sc-ink') + T((xa + xb) / 2, y0 - 60, g, 'sc-micro sc-bold', 'middle');
      j0 += k;
    }
    s += T(x0 - 104, y0 - 14, 'M451 OPERATOR', 'sc-micro');
    s += T(x0 + 2, yb + 252, 'AT THE FAR END', 'sc-tiny sc-bold', 'end');
  }
  return { W, H: Math.max(y0 + src.length * rh + 420, 1400), body: s, notes: [
    'ROWS = SOURCES (THE RECEIVERS), COLUMNS = DESTINATIONS. A CLOSED CROSSPOINT ROUTES THE ROW TO THE COLUMN AT ITS LEVEL.',
    'EVERY CROSSPOINT IS AN EXTERNAL CONTROL: POST /api/coms {xp: {src, dst, on, db}} (DOTTED).',
    'MXL67-1 … 6 ARE THE ROUTER\'S FLOWS INTO THE MATRIX; TB 1-4, LINE 1-8, PNL 1-8, PARTY AND AUX 1-4 GO OUT AS AES67.',
    'EVERY PANEL IS ITS OWN ENDPOINT: LINE n = M7887, PNL n = M7880, STN n = M7886 TURRET (3 CH: SPEAKER, HEADSET L, R); TB 1-4 AND PARTY ARE THE M451\'S BUSES.',
    'A TURRET\'S ROW IS ITS MIC, OPEN WHILE MIC ON OR TALKBACK; EVERY LINE, PANEL AND TURRET ON PARTY HEARS IT LESS ITS OWN VOICE.',
    'IFB n TALKS STRAIGHT INTO THAT IFB (ITS PROGRAM DUCKS); AUX n SUMS INTO THE FADERS\' AUX n BEFORE ITS M479.',
    'THE STATIONS, IFBs AND TALKBACK KEYS ARE ON THE NEXT SHEET.',
  ] };
}

/** The intercom's stations, IFBs and the M451's keys: a sheet of their own (user, 2026-12-09: "this is crammed up …
 *  add to a new page"), strips hanging off the same URL bus. */
export function intercomStations(d: J, W = 2560): Drawn {
  const strips: Strip[] = [
    ...(d.stn ?? []).map((t: J) => ({ title: `M7886 ${t.n}`, label: `TURRET · STN ${t.n}`, flow: t.rx ?? '', body: `{stn: {n: ${t.n}}}`, out: t.flow, dbfs: t.dbfs,
      ctls: [sw('mic', t.mic), sw('talkback', t.talkback), pot('spk_db', t.spk_db), pot('hs_l_db', t.hs_l_db), pot('hs_r_db', t.hs_r_db)] })),
    ...(d.ifb ?? []).map((f: J) => ({ title: `IFB ${f.n}`, label: `ON ${f.bus}`, body: `{ifb: {n: ${f.n}}}`, out: f.flow, dbfs: f.dbfs, ret: f.ret || `TALENT ${f.n} TALKBACK`,
      ctls: [sel('order', (f.order ?? []).filter(Boolean)[0] ?? '—'), pot('depth_db', f.depth_db, -40, 0), val('live', String(f.live ?? '—')), sw('keyed', f.keyed)] })),
    { title: 'M451', label: 'TALKBACK KEYS', body: '{op_talk…}', ctls: [sw('op_talk', d.op_talk), sw('prod_talk', d.prod_talk), sw('slate', d.slate), pot('threshold_db', d.threshold_db, -40, 0), pot('level_db', d.level_db, -20, 10), val('gr', db(d.gr_db))] },
  ];
  const m = mixer({ api: '/api/coms', head: 'INTERCOM · STATIONS · IFB · TALKBACK KEYS', strips, buses: [] }, W);
  return { ...m, notes: [
    'M7886 n IS ANNOUNCER TURRET STN n, ITS OWN ROW AND COLUMN ON THE MATRIX: MIC ON / TALKBACK OPEN ITS MIC (ALSO OUT ALONE ON wbs-coms-mic n); SPEAKER AND HEADSET SIDES OF ITS OWN MIX AT THEIR LEVELS.',
    'EACH IFB: THE FIRST OPEN INPUT OF ITS ORDER IS HEARD OVER THE PROGRAM, WHICH DROPS BY depth_db WHILE IT TALKS.',
    'EACH IFB HAS A RETURN: THE TALENT\'S TALKBACK, BACK UP BESIDE ITS OUTPUT (RECEIVER RET 1 … 8).',
    'EVERY CONTROL IS EXTERNAL: POST /api/coms {stn: {n, …}} · {ifb: {n, …}} · {op_talk, prod_talk, slate, …} (DOTTED).',
  ] };
}

// ───────────────────────── sheet 2: how the mixer racks are routed ─────────────────────────

export interface RackIO {
  key: string; name: string; api: string;
  /** dbfs / level_db / on: an input drawn with its own VU (a place's positions: each tower is a VU) */
  ins: { name: string; flow: string; dbfs?: number; level_db?: number; on?: boolean }[];
  outs: { name: string; flow: string }[];
  /** its inputs are positions, each with its VU (user, 2026-12-08: "each vertical tower is actually a tower of VU meter") */
  meters?: boolean;
}

/** the user wrote this position's name themselves (its masking tape / yellow screen) */
export function posTaped(key: string, n: number): boolean {
  try { return !!JSON.parse(localStorage.getItem(`xtm.${key}.names`) || '{}')[n]; } catch { return false; }
}
/** A place's position by what the user calls it: its name (the yellow screen), its label, what stands there, its number. */
function posName(key: string, p: J): string {
  const read = (k: string): J => { try { return JSON.parse(localStorage.getItem(`xtm.${key}.${k}`) || '{}'); } catch { return {}; } };
  const what = read('props')[p.n];
  return String(read('names')[p.n] || p.label || (what && what !== 'NONE' ? `${what} ${p.n}` : `POS ${p.n}`)).toUpperCase();
}

/** what flows each rack takes and makes, from its status */
export function rackIO(key: string, name: string, api: string, d: J | null, all = false): RackIO {
  const io: RackIO = { key, name, api, ins: [], outs: [] };
  if (!d) return io;
  // all: the unpatched ones too (the I/O lists), else only what carries a flow (the routing sheet's wires)
  const inn = (n: string, f: unknown) => { if (f || all) io.ins.push({ name: n, flow: f ? String(f) : '' }); };
  const out = (n: string, f: unknown) => { if (f || all) io.outs.push({ name: n, flow: f ? String(f) : '' }); };
  if (key === 'faders') {
    (d.channels ?? []).forEach((c: J) => inn(`CH ${c.ch}`, c.flow));
    out('MASTER', d.buses?.master?.flow); (d.outs ?? []).forEach((o: J) => out(o.label ?? o.flow, o.flow));
  } else if (key === 'premix') {
    for (const mx of Object.values(d.mixers ?? {}) as J[]) { (mx.inputs ?? []).forEach((i: J, k: number) => inn(`${mx.id} ${k + 1}`, i.flow)); out(`${mx.id} A`, mx.out_a); out(`${mx.id} B`, mx.out_b); }
    for (const k of ['a', 'b']) { inn(`EXT ${k.toUpperCase()}`, d.master?.[k]?.ext); out(`MASTER ${k.toUpperCase()}`, d.master?.[k]?.out_flow); }
  } else if (key === 'pods') {
    for (const p of Object.values(d.pods ?? {}) as J[]) { inn(`${p.id} IN 1`, p.in1); inn(`${p.id} IN 2`, p.in2); inn(`${p.id} KEY`, p.duck_in); out(p.id, p.out_flow); }
  } else if (key === 'a566') {
    (d.channels ?? []).forEach((c: J) => inn(c.name, c.flow)); (d.buses ?? []).forEach((b: J, k: number) => out(`BUS ${k + 1}`, b.flow));
  } else if (key === 'coms') {
    for (const [k, v] of Object.entries(d.rx ?? {}) as [string, J][]) inn(k.toUpperCase(), v.flow);
    for (const [k, v] of Object.entries(d.router ?? {})) inn(k, v);
    for (const [k, v] of Object.entries(d.flows ?? {})) out(k, v);
    // each turret: its own mix (in flows since every panel is its own endpoint), its mic alone
    (d.stn ?? []).forEach((t: J) => { if (!d.flows?.[`STN${t.n}`]) out(`STN ${t.n}`, t.flow); out(`MIC ${t.n}`, t.mic_flow); }); (d.ifb ?? []).forEach((f: J) => out(`IFB ${f.n}`, f.flow));
  } else {
    // a place: its patched positions by name (the speaker, the announcer …); each its own sheet draws them all, with their VUs
    (d.positions ?? []).forEach((p: J) => inn(posName(key, p), p.flow));
    (d.masters ?? (d.master ? [d.master] : [])).forEach((m: J, k: number) => out(`MASTER ${m.n ?? k + 1}`, m.out_flow));
  }
  return io;
}

export function routing(racks: RackIO[], W = 2560): Drawn {
  const apiY = 110, railL = 90, top = 220;
  // depth: a rack fed by another rack's flow sits to the right of it
  const maker = new Map<string, RackIO>();
  racks.forEach((r) => r.outs.forEach((o) => maker.set(o.flow, r)));
  const depth = new Map<string, number>();
  const dep = (r: RackIO, seen = new Set<string>()): number => {
    if (depth.has(r.key)) return depth.get(r.key)!;
    if (seen.has(r.key)) return 0;
    seen.add(r.key);
    const up = r.ins.map((i) => maker.get(i.flow)).filter((m): m is RackIO => !!m && m.key !== r.key);
    const v = up.length ? 1 + Math.max(...up.map((m) => dep(m, seen))) : 0;
    depth.set(r.key, v);
    return v;
  };
  racks.forEach((r) => dep(r));
  // physical columns: each depth in order, a column that grows past the sheet's height spills into the next
  const maxY = 1080;
  const order = [...racks].sort((a, b) => (depth.get(a.key) ?? 0) - (depth.get(b.key) ?? 0));
  const place: { r: RackIO; col: number; y: number; h: number }[] = [];
  let col = -1, y = top, lastDepth = -1;
  for (const r of order) {
    const h = 52 + Math.max(1, r.ins.length, r.outs.length) * (r.meters ? 34 : 17);
    const dd = depth.get(r.key) ?? 0;
    if (dd !== lastDepth || y + h > maxY) { col++; y = top; lastDepth = dd; }
    place.push({ r, col, y, h });
    y += h + 30;
  }
  const cols = col + 1;
  const colW = (W - 560) / cols, bw = Math.min(330, colW - 230);
  const box = new Map<string, { x: number; y: number; h: number; col: number; inY: Map<string, number>; outY: Map<string, number> }>();
  for (const p of place) {
    const x = 330 + p.col * colW;
    const inY = new Map<string, number>(), outY = new Map<string, number>();
    p.r.ins.forEach((i, k) => inY.set(i.name, p.y + 50 + k * (p.r.meters ? 34 : 17)));
    p.r.outs.forEach((o, k) => outY.set(o.flow, p.y + 50 + k * 17));
    box.set(p.r.key, { x, y: p.y, h: p.h, col: p.col, inY, outY });
  }
  const H = Math.max(1300, ...place.map((p) => p.y + p.h)) + 300;
  const railR = W - 110;
  let s = apiBus(railL + 60, W - 70, apiY, '/api/<rack>', 'EACH RACK ITS OWN URL (DOTTED): GET = ITS STATUS, POST = ITS CONTROLS (SEE ITS SHEET)');
  s += T(railL, 74, 'MIXER ROUTING · WHICH RACK FEEDS WHICH, BY FLOW', 'sc-head');
  s += L(railL, top - 30, railL, H - 330, 'sc-ink sc-railline') + T(railL, top - 40, 'AoIP NETWORK IN', 'sc-sub', 'middle');
  s += L(railR, top - 30, railR, H - 330, 'sc-ink sc-railline') + T(railR, top - 40, 'TO AoIP · MXL', 'sc-sub', 'middle');
  // the external control: a dotted drop down each column, a dotted link into each rack
  for (let c = 0; c < cols; c++) {
    const inCol = place.filter((p) => p.col === c), x = 330 + c * colW - 18;
    s += dot(x, apiY + 6, 2) + L(x, apiY + 6, x, inCol[inCol.length - 1].y + 10, 'sc-api sc-faint');
    for (const p of inCol) s += L(x, p.y + 10, x + 18, p.y + 10, 'sc-api') + T(x + 22, p.y - 4, esc(p.r.api), 'sc-tiny sc-mono');
  }
  let jog = 0;
  for (const { r } of place) {
    const b = box.get(r.key)!;
    s += `<rect x="${b.x}" y="${b.y}" width="${bw}" height="${b.h}" class="sc-box"/>` + T(b.x + bw / 2, b.y + 22, esc(r.name), 'sc-title', 'middle');
    r.ins.forEach((i) => {
      const y = b.inY.get(i.name)!;
      s += T(b.x + 8, y + 4, esc(cut(i.name, 12)), 'sc-tiny');
      if (r.meters) {
        // the position's tower: its VU, bridged off its line inside the block, its level and what it reads
        const vx = b.x + 120;
        s += L(b.x, y, vx + 60, y, 'sc-ink sc-faint') + dot(vx - 24, y, 1.8) + L(vx - 24, y, vx - 16, y);
        s += vuFace(vx, y, '');
        s += T(vx + 20, y - 3, esc(i.on === false ? 'OFF' : db(i.level_db)), 'sc-micro');
        if (i.dbfs !== undefined && i.dbfs > -100) s += T(vx + 20, y + 8, `${i.dbfs.toFixed(0)} dBFS`, 'sc-micro');
        // not patched: an open terminal on its lead (NOTE 4)
        if (!i.flow) { s += `<circle cx="${b.x - 12}" cy="${y}" r="2.4" class="sc-contact"/>` + L(b.x - 10, y, b.x, y, 'sc-ink sc-faint'); return; }
      }
      const from = maker.get(i.flow);
      const fb = from && from.key !== r.key ? box.get(from.key) : undefined;
      if (fb) {
        // a wire from the rack that makes it
        const oy = fb.outY.get(i.flow)!, ox = fb.x + bw + 14, mx = b.x - 40 - (jog++ % 10) * 7;
        s += `<path d="M${ox} ${oy} H${mx} V${y} H${b.x}" class="sc-ink sc-wire2" marker-end="url(#sc-arrow)"/>`;
      } else if (b.col === 0) {
        s += dot(railL, y, 2.4) + L(railL, y, b.x, y, 'sc-ink sc-faint', ' marker-end="url(#sc-arrow)"') + T(b.x - 8, y - 3, esc(cut(i.flow, 34)), 'sc-tiny sc-mono', 'end');
      } else {
        // off the network: a short lead, an open terminal, the flow written on it
        s += `<circle cx="${b.x - 60}" cy="${y}" r="2.4" class="sc-contact"/>` + L(b.x - 58, y, b.x, y, 'sc-ink sc-faint', ' marker-end="url(#sc-arrow)"') + T(b.x - 66, y + 3, esc(cut(i.flow, 30)), 'sc-tiny sc-mono', 'end');
      }
    });
    r.outs.forEach((o) => {
      const y = b.outY.get(o.flow)!;
      s += L(b.x + bw, y, b.x + bw + 14, y) + T(b.x + bw - 8, y + 4, esc(cut(o.name, 16)), 'sc-tiny', 'end');
      const used = racks.some((q) => q.key !== r.key && q.ins.some((i) => i.flow === o.flow));
      const last = b.col === cols - 1;
      if (used) s += dot(b.x + bw + 14, y, 2);
      if (!used && last) s += L(b.x + bw + 14, y, railR, y, 'sc-ink sc-faint') + dot(railR, y, 2.4);
      else if (!used) s += L(b.x + bw + 14, y, b.x + bw + 40, y, 'sc-ink', ' marker-end="url(#sc-arrow)"') + `<circle cx="${b.x + bw + 43}" cy="${y}" r="2.4" class="sc-contact"/>`;
      if (!used) s += T(b.x + bw + 50, y - 3, esc(cut(o.flow, 28)), 'sc-tiny sc-mono');
      else s += T(b.x + bw + 20, y - 3, esc(cut(o.flow, 28)), 'sc-tiny sc-mono');
    });
  }
  return { W, H, body: s, notes: [
    'EACH BLOCK IS A RACK; LEFT ITS INPUTS (THE FLOWS IT RECEIVES), RIGHT ITS OUTPUTS (THE FLOWS IT TRANSMITS).',
    'A WIRE BETWEEN TWO RACKS: ONE MAKES THE FLOW THE OTHER TAKES. THE REST COME FROM / GO TO THE AoIP NETWORK.',
    'THE SHEETS THAT FOLLOW DRAW EACH RACK INSIDE: ITS STRIPS, CONTROLS, BUSES AND MASTERS.',
    'A PLACE\'S INPUTS ARE ITS POSITIONS, EACH WITH ITS VU (ITS TOWER); AN OPEN TERMINAL = NOT PATCHED.',
  ] };
}

// ───────────────────────── the last sheets: the I/O lists and the LOGIC ─────────────────────────

/** the router as the I/O lists see it: its inputs, its outputs (the MXL flows it makes) and what is routed */
export interface RouterIO { ins: { tag: string; name: string }[]; outs: { tag: string; name: string; flow: string; to: string }[]; matrix: boolean[][] }

interface IoRow { rack: string; name: string; patched: boolean; flow: string; path: string }

/** A table of rows in bands across the sheet, as many bands as it needs (user, 2026-12-11: "all the inputs and outputs
 *  and their names and if they are patched what their patch path is … this is a table … last pages of the docs"). */
function ioTable(title: string, rows: IoRow[], notes: string[]): Drawn {
  const perBand = 110, rh = 16, hh = 22, bandW = 1180, gap = 60, x0 = 90, y0 = 130;
  const bands = Math.max(1, Math.ceil(rows.length / perBand));
  const W = Math.max(2560, x0 * 2 + bands * bandW + (bands - 1) * gap);
  const cols: [string, number, boolean][] = [['RACK', 0.13, false], ['NAME', 0.17, false], ['PATCHED', 0.07, false], ['FLOW', 0.25, true], ['PATCH PATH', 0.38, false]];
  let s = T(x0, 74, `${title} · ${rows.length} · ${rows.filter((r) => r.patched).length} PATCHED`, 'sc-head');
  for (let b = 0; b < bands; b++) {
    const part = rows.slice(b * perBand, (b + 1) * perBand), x = x0 + b * (bandW + gap), h = hh + part.length * rh;
    s += `<rect x="${x}" y="${y0}" width="${bandW}" height="${h}" class="sc-box"/>` + L(x, y0 + hh, x + bandW, y0 + hh);
    let cx = x;
    const xs = cols.map(([, f]) => { const a = cx; cx += f * bandW; return a; });
    cols.forEach(([n], i) => { if (i) s += L(xs[i], y0, xs[i], y0 + h, 'sc-ink sc-wire2'); s += T(xs[i] + 4, y0 + 15, n, 'sc-tiny sc-bold'); });
    const fit = (t: string, i: number) => esc(cut(t, Math.floor((cols[i][1] * bandW - 8) / (cols[i][2] ? 5.2 : 5.9))));
    part.forEach((r, k) => {
      const ty = y0 + hh + k * rh + 12;
      if (k) s += L(x, y0 + hh + k * rh, x + bandW, y0 + hh + k * rh, `sc-ink sc-faint sc-wire2${r.rack !== part[k - 1].rack ? '' : ' sc-faint'}`);
      s += T(xs[0] + 4, ty, fit(r.rack, 0), 'sc-tiny sc-bold') + T(xs[1] + 4, ty, fit(r.name.toUpperCase(), 1), 'sc-tiny')
        + T(xs[2] + 4, ty, r.patched ? 'YES' : '—', r.patched ? 'sc-tiny sc-bold' : 'sc-tiny') + T(xs[3] + 4, ty, fit(r.flow || '—', 3), 'sc-tiny sc-mono')
        + T(xs[4] + 4, ty, fit(r.path.toUpperCase(), 4), 'sc-tiny');
    });
  }
  return { W, H: Math.max(1400, y0 + hh + Math.min(rows.length, perBand) * rh + 380), body: s, notes };
}

/** who makes each flow: a rack's output, or the router's */
function makers(racks: RackIO[], router: RouterIO | null): Map<string, string> {
  const m = new Map<string, string>();
  router?.outs.forEach((o) => { if (o.flow) m.set(o.flow, `ROUTER ${o.tag}`); });
  racks.forEach((r) => r.outs.forEach((o) => { if (o.flow) m.set(o.flow, `${r.name} ${o.name}`); }));
  return m;
}

/** INPUT LIST: every input of the router and every rack, patched or not, and the path its signal takes to it */
export function inputList(racks: RackIO[], router: RouterIO | null): Drawn {
  const mk = makers(racks, router), rows: IoRow[] = [];
  router?.ins.forEach((i, r) => {
    const to = router.outs.filter((_, c) => router.matrix[r]?.[c]).map((o) => o.tag);
    rows.push({ rack: 'ROUTER', name: `${i.tag} ${i.name}`, patched: to.length > 0, flow: '', path: to.length ? `${i.tag} → ${to.join(', ')}` : '' });
  });
  for (const r of racks) for (const i of r.ins) {
    rows.push({ rack: r.name, name: i.name, patched: !!i.flow, flow: i.flow,
      path: i.flow ? `${mk.get(i.flow) ?? 'AoIP NETWORK'} → ${r.name} ${i.name}` : '' });
  }
  return ioTable('INPUT LIST', rows, [
    'EVERY INPUT OF THE ROUTER AND OF EVERY RACK, PATCHED OR NOT, IN RACK ORDER.',
    'PATCHED = A FLOW IS RECEIVED THERE (ROUTER: ROUTED TO AN OUTPUT). PATCH PATH = WHERE THE SIGNAL COMES FROM → WHERE IT LANDS.',
    'A FLOW NO RACK OR ROUTER MAKES COMES OFF THE AoIP NETWORK. DRAWN LIVE FROM THE TAP.',
  ]);
}

/** OUTPUT LIST: every output and where it goes */
export function outputList(racks: RackIO[], router: RouterIO | null): Drawn {
  const rows: IoRow[] = [];
  const takers = (flow: string) => racks.flatMap((r) => r.ins.filter((i) => flow && i.flow === flow).map((i) => `${r.name} ${i.name}`));
  router?.outs.forEach((o, c) => {
    const from = router.ins.filter((_, r) => router.matrix[r]?.[c]).map((i) => i.tag), to = takers(o.flow);
    rows.push({ rack: 'ROUTER', name: `${o.tag} ${o.name}`, patched: from.length > 0, flow: o.flow,
      path: from.length ? `${from.join(' + ')} → ${o.tag} → ${[o.to, ...to].join(', ')}` : '' });
  });
  for (const r of racks) for (const o of r.outs) {
    const to = takers(o.flow);
    rows.push({ rack: r.name, name: o.name, patched: to.length > 0, flow: o.flow,
      path: o.flow ? `${r.name} ${o.name} → ${to.length ? to.join(', ') : 'AoIP NETWORK'}` : '' });
  }
  return ioTable('OUTPUT LIST', rows, [
    'EVERY OUTPUT OF THE ROUTER AND OF EVERY RACK, IN RACK ORDER.',
    'PATCHED = SOMETHING HERE TAKES IT (ROUTER: AN INPUT ROUTED TO IT). PATCH PATH = WHERE IT COMES FROM → WHERE IT GOES.',
    'EVERY FLOW IS ALSO ON THE AoIP NETWORK FOR ANY RECEIVER. DRAWN LIVE FROM THE TAP.',
  ]);
}

/** a program as the LOGIC sheet draws it: its name, what it is, its stacks in words */
export interface LogicCard { name: string; sub: string; stacks: { depth: number; text: string; hat: boolean }[][] }

/** LOGIC: the user's programs, then the console's own (core.ts), each a card of Scratch stacks drawn in ink (user,
 *  2026-12-10: "I would like any logic also documented", "that scratch logic of the core functionality should be
 *  there as well"). */
export function logicSheet(user: LogicCard[], core: LogicCard[]): Drawn {
  const x0 = 90, y0 = 140, cardW = 560, gap = 40, maxY = 2150, lh = 15, chars = 92;
  const cols: string[] = [];
  let s = T(x0, 74, `LOGIC · ${user.length} PROGRAMS OF YOURS · ${core.length} OF THE CONSOLE'S OWN`, 'sc-head');
  let col = 0, y = y0, bottom = y0;
  const put = (h: number) => { if (y + h > maxY && y > y0) { col++; y = y0; } const at = { x: x0 + col * (cardW + gap), y }; y += h + gap; bottom = Math.max(bottom, y); return at; };
  const wrap = (t: string, n: number) => { const out: string[] = []; let l = ''; for (const w of t.split(' ')) { if ((l + w).length > n && l) { out.push(l.trimEnd()); l = '  '; } l += `${w} `; } if (l.trim()) out.push(l.trimEnd()); return out; };
  const card = (c: LogicCard) => {
    // a card no taller than a column: past MAX_BLOCKS the rest are counted, not drawn (a MIDI program has hundreds)
    const MAX_BLOCKS = 60;
    let left = MAX_BLOCKS, more = 0;
    const kept = c.stacks.map((st) => st.filter(() => (left-- > 0 ? true : (more++, false)))).filter((st) => st.length);
    if (more) kept.push([{ depth: 0, text: `… AND ${more} MORE BLOCKS LIKE THESE (SEE THE LOGIC TAB)`, hat: false }]);
    const lines = kept.map((st) => st.map((b) => ({ ...b, rows: wrap(b.text, chars - b.depth * 4) })));
    const h = 52 + lines.reduce((k, st) => k + 16 + st.reduce((a, b) => a + b.rows.length * lh + 8, 0), 0);
    const at = put(h);
    let o = `<rect x="${at.x}" y="${at.y}" width="${cardW}" height="${h}" class="sc-box"/>` + T(at.x + 10, at.y + 20, esc(c.name), 'sc-title') + T(at.x + 10, at.y + 36, esc(cut(c.sub, 90)), 'sc-micro sc-mono');
    let yy = at.y + 52;
    for (const st of lines) {
      for (const b of st) {
        const bx = at.x + 14 + b.depth * 22, bw = cardW - 28 - b.depth * 22, bh = b.rows.length * lh + 4;
        // a hat: the Scratch cap; a block: the notch at its top left
        o += b.hat ? `<path d="M${bx} ${yy + 6} Q${bx + 40} ${yy - 8} ${bx + 80} ${yy + 2} H${bx + bw} V${yy + bh} H${bx} Z" class="sc-box"/>`
          : `<path d="M${bx} ${yy} H${bx + 10} l4 4 h10 l4 -4 H${bx + bw} V${yy + bh} H${bx} Z" class="sc-box"/>`;
        b.rows.forEach((r, k) => { o += T(bx + 8, yy + 12 + k * lh, esc(r), b.hat ? 'sc-tiny sc-bold' : 'sc-tiny'); });
        yy += bh + 4;
      }
      yy += 16;
    }
    return o;
  };
  // an empty program (no blocks yet) is not drawn
  user = user.filter((c) => c.stacks.some((st) => st.length));
  if (user.length) { s += T(x0, y0 - 18, 'YOUR PROGRAMS (LOGIC TAB)', 'sc-sub'); user.forEach((c) => { s += card(c); }); col++; y = y0; }
  s += T(x0 + col * (cardW + gap), y0 - 18, "THE CONSOLE'S OWN LOGIC (WHAT ITS KEYS DO)", 'sc-sub');
  core.forEach((c) => { s += card(c); });
  void cols;
  const W = Math.max(2560, x0 * 2 + (col + 1) * (cardW + gap));
  return { W, H: Math.max(1400, bottom + 330), body: s, notes: [
    'EACH CARD A PROGRAM, EACH STACK A SCRIPT: ITS HAT (WHEN …) FIRST, THE BLOCKS IT RUNS UNDER IT, INSIDE AN IF / REPEAT INDENTED.',
    'YOUR PROGRAMS: THE LOGIC TAB\'S, WITH THEIR MODE (OFF / SIMULATE / ARMED). THE CONSOLE\'S OWN: WHAT ITS KEYS DO, WRITTEN IN THE SAME BLOCKS (NOT RUN BY LOGIC).',
    'A * IN A TALLY PATH = ANY ONE PART; IN A POST BODY = THE SAME MODULE\'S NUMBER. A TALLY IS AN IS-07 SOURCE (GET /api/is07).',
  ] };
}
