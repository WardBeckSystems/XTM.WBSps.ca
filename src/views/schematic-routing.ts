/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MIXER ROUTING sheet of the SCHEMATIC: which rack feeds which, by flow. It also gives the I/O of each rack.
 *
 * Why a separate file: the routing sheet reads the I/O of all racks, which is a job of its own. schematic-view.ts
 * (through schematic-sheets.ts), schematic-racks.ts (position names) and schematic-lists.ts (RackIO) use it.
 */

import { esc, cut, T, L, dot, db, type J } from './schematic-ink';
import { vuFace, apiBus, type Drawn } from './schematic-mixer';

// ───────────────────────── How the mixer racks are routed ─────────────────────────

/** The flows that a rack takes (ins) and makes (outs). Why: the routing sheet and the I/O lists draw them. */
export interface RackIO {
  key: string; name: string; api: string;
  /** dbfs / level_db / on: an input drawn with its own VU (the positions of a place: each tower is a VU). */
  ins: { name: string; flow: string; dbfs?: number; level_db?: number; on?: boolean }[];
  outs: { name: string; flow: string }[];
  /** Its inputs are positions, each with its VU (user, 2026-12-08: "each vertical tower is actually a tower of VU meter"). */
  meters?: boolean;
}

/** Tells if the user wrote the name of this position (its masking tape / yellow screen). Why: the sheet writes it in red ballpoint. */
export function posTaped(key: string, n: number): boolean {
  try { return !!JSON.parse(localStorage.getItem(`xtm.${key}.names`) || '{}')[n]; } catch { return false; }
}
/** Gives the name of a position of a place: the user's name (the yellow screen), its label, what stands there, or its number. */
export function posName(key: string, p: J): string {
  const read = (k: string): J => { try { return JSON.parse(localStorage.getItem(`xtm.${key}.${k}`) || '{}'); } catch { return {}; } };
  const what = read('props')[p.n];
  return String(read('names')[p.n] || p.label || (what && what !== 'NONE' ? `${what} ${p.n}` : `POS ${p.n}`)).toUpperCase();
}

/** Gives the flows that a rack takes and makes, from its status. Why: the routing sheet and the I/O lists need them. */
export function rackIO(key: string, name: string, api: string, d: J | null, all = false): RackIO {
  const io: RackIO = { key, name, api, ins: [], outs: [] };
  if (!d) return io;
  // all: also the unpatched ones (the I/O lists). If not, only what carries a flow (the wires of the routing sheet).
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
    // Each turret: its own mix (in flows, because each panel is its own endpoint), and its mic alone.
    (d.stn ?? []).forEach((t: J) => { if (!d.flows?.[`STN${t.n}`]) out(`STN ${t.n}`, t.flow); out(`MIC ${t.n}`, t.mic_flow); }); (d.ifb ?? []).forEach((f: J) => out(`IFB ${f.n}`, f.flow));
  } else {
    // A place: its patched positions by name (the speaker, the announcer …). Its own sheet draws all of them, with their VUs.
    (d.positions ?? []).forEach((p: J) => inn(posName(key, p), p.flow));
    (d.masters ?? (d.master ? [d.master] : [])).forEach((m: J, k: number) => out(`MASTER ${m.n ?? k + 1}`, m.out_flow));
  }
  return io;
}

/**
 * Draws the MIXER ROUTING sheet: each rack as a block, with wires between the racks that feed each other.
 *
 * Why: the user asked for it (user, 2026-12-08: "there should be a page two that explains all the routing for the
 * mixer racks").
 */
export function routing(racks: RackIO[], W = 2560): Drawn {
  const apiY = 110, railL = 90, top = 220;
  // Depth: a rack that a flow of another rack feeds goes to the right of that rack.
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
  // The columns: each depth in order. A column that is taller than the sheet continues in the next column.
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
  let s = apiBus(railL + 60, W - 70, apiY, '/api/<rack>', 'EACH BUCKET ITS OWN URL (DOTTED): GET = ITS STATUS, POST = ITS CONTROLS (SEE ITS SHEET)');
  s += T(railL, 74, 'MIXER ROUTING · WHICH BUCKET FEEDS WHICH, BY FLOW', 'sc-head');
  s += L(railL, top - 30, railL, H - 330, 'sc-ink sc-railline') + T(railL, top - 40, 'AoIP NETWORK IN', 'sc-sub', 'middle');
  s += L(railR, top - 30, railR, H - 330, 'sc-ink sc-railline') + T(railR, top - 40, 'TO AoIP · MXL', 'sc-sub', 'middle');
  // The external control: a dotted drop down each column and a dotted link into each rack.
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
        // The tower of the position: its VU bridged off its line in the block, its level and its reading.
        const vx = b.x + 120;
        s += L(b.x, y, vx + 60, y, 'sc-ink sc-faint') + dot(vx - 24, y, 1.8) + L(vx - 24, y, vx - 16, y);
        s += vuFace(vx, y, '');
        s += T(vx + 20, y - 3, esc(i.on === false ? 'OFF' : db(i.level_db)), 'sc-micro');
        if (i.dbfs !== undefined && i.dbfs > -100) s += T(vx + 20, y + 8, `${i.dbfs.toFixed(0)} dBFS`, 'sc-micro');
        // Not patched: an open terminal on its lead (NOTE 4).
        if (!i.flow) { s += `<circle cx="${b.x - 12}" cy="${y}" r="2.4" class="sc-contact"/>` + L(b.x - 10, y, b.x, y, 'sc-ink sc-faint'); return; }
      }
      const from = maker.get(i.flow);
      const fb = from && from.key !== r.key ? box.get(from.key) : undefined;
      if (fb) {
        // A wire from the rack that makes it.
        const oy = fb.outY.get(i.flow)!, ox = fb.x + bw + 14, mx = b.x - 40 - (jog++ % 10) * 7;
        s += `<path d="M${ox} ${oy} H${mx} V${y} H${b.x}" class="sc-ink sc-wire2" marker-end="url(#sc-arrow)"/>`;
      } else if (b.col === 0) {
        s += dot(railL, y, 2.4) + L(railL, y, b.x, y, 'sc-ink sc-faint', ' marker-end="url(#sc-arrow)"') + T(b.x - 8, y - 3, esc(cut(i.flow, 34)), 'sc-tiny sc-mono', 'end');
      } else {
        // From the network: a short lead, an open terminal and the flow written on it.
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
    'EACH BLOCK IS A BUCKET; LEFT ITS INPUTS (THE FLOWS IT RECEIVES), RIGHT ITS OUTPUTS (THE FLOWS IT TRANSMITS).',
    'A WIRE BETWEEN TWO BUCKETS: ONE MAKES THE FLOW THE OTHER TAKES. THE REST COME FROM / GO TO THE AoIP NETWORK.',
    'THE SHEETS THAT FOLLOW DRAW EACH BUCKET INSIDE: ITS STRIPS, CONTROLS, BUSES AND MASTERS.',
    'A PLACE\'S INPUTS ARE ITS POSITIONS, EACH WITH ITS VU (ITS TOWER); AN OPEN TERMINAL = NOT PATCHED.',
  ] };
}
