/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The last sheets of the SCHEMATIC: the INPUT LIST, the OUTPUT LIST and the LOGIC.
 *
 * Why a separate file: these sheets are tables and cards, not signal drawings. schematic-view.ts uses them through
 * schematic-sheets.ts.
 */

import { esc, cut, T, L } from './schematic-ink';
import type { Drawn } from './schematic-mixer';
import type { RackIO } from './schematic-routing';

// ───────────────────────── The last sheets: the I/O lists and the LOGIC ─────────────────────────

/** The router as the I/O lists see it: its inputs, its outputs (the MXL flows that it makes) and what is routed. */
export interface RouterIO { ins: { tag: string; name: string }[]; outs: { tag: string; name: string; flow: string; to: string }[]; matrix: boolean[][] }

/** One row of an I/O list. */
interface IoRow { rack: string; name: string; patched: boolean; flow: string; path: string }

/**
 * Draws a table of rows in bands across the sheet, with as many bands as it needs.
 *
 * Why: the user asked for it (user, 2026-12-11: "all the inputs and outputs and their names and if they are patched
 * what their patch path is … this is a table … last pages of the docs").
 */
function ioTable(title: string, rows: IoRow[], notes: string[]): Drawn {
  const perBand = 110, rh = 16, hh = 22, bandW = 1180, gap = 60, x0 = 90, y0 = 130;
  const bands = Math.max(1, Math.ceil(rows.length / perBand));
  const W = Math.max(2560, x0 * 2 + bands * bandW + (bands - 1) * gap);
  const cols: [string, number, boolean][] = [['BUCKET', 0.13, false], ['NAME', 0.17, false], ['PATCHED', 0.07, false], ['FLOW', 0.25, true], ['PATCH PATH', 0.38, false]];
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

/** Gives the maker of each flow: an output of a rack, or of the router. Why: the patch path starts at the maker. */
function makers(racks: RackIO[], router: RouterIO | null): Map<string, string> {
  const m = new Map<string, string>();
  router?.outs.forEach((o) => { if (o.flow) m.set(o.flow, `ROUTER ${o.tag}`); });
  racks.forEach((r) => r.outs.forEach((o) => { if (o.flow) m.set(o.flow, `${r.name} ${o.name}`); }));
  return m;
}

/** Draws the INPUT LIST: each input of the router and of each rack, patched or not, and the path of its signal. */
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
    'EVERY INPUT OF THE ROUTER AND OF EVERY BUCKET, PATCHED OR NOT, IN BUCKET ORDER.',
    'PATCHED = A FLOW IS RECEIVED THERE (ROUTER: ROUTED TO AN OUTPUT). PATCH PATH = WHERE THE SIGNAL COMES FROM → WHERE IT LANDS.',
    'A FLOW NO BUCKET OR ROUTER MAKES COMES OFF THE AoIP NETWORK. DRAWN LIVE FROM THE TAP.',
  ]);
}

/** Draws the OUTPUT LIST: each output and its destination. */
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
  const x0 = 90, y0 = 140, cardW = 560, gap = 40, maxY = 2150, lh = 15, chars = 92;
  const cols: string[] = [];
  let s = T(x0, 74, `LOGIC · ${user.length} PROGRAMS OF YOURS · ${core.length} OF THE CONSOLE'S OWN`, 'sc-head');
  let col = 0, y = y0, bottom = y0;
  const put = (h: number) => { if (y + h > maxY && y > y0) { col++; y = y0; } const at = { x: x0 + col * (cardW + gap), y }; y += h + gap; bottom = Math.max(bottom, y); return at; };
  const wrap = (t: string, n: number) => { const out: string[] = []; let l = ''; for (const w of t.split(' ')) { if ((l + w).length > n && l) { out.push(l.trimEnd()); l = '  '; } l += `${w} `; } if (l.trim()) out.push(l.trimEnd()); return out; };
  const card = (c: LogicCard) => {
    // A card is not taller than a column. After MAX_BLOCKS, the blocks are counted, not drawn (a MIDI program has hundreds).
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
        // A hat: the Scratch cap. A block: the notch at its top left.
        o += b.hat ? `<path d="M${bx} ${yy + 6} Q${bx + 40} ${yy - 8} ${bx + 80} ${yy + 2} H${bx + bw} V${yy + bh} H${bx} Z" class="sc-box"/>`
          : `<path d="M${bx} ${yy} H${bx + 10} l4 4 h10 l4 -4 H${bx + bw} V${yy + bh} H${bx} Z" class="sc-box"/>`;
        b.rows.forEach((r, k) => { o += T(bx + 8, yy + 12 + k * lh, esc(r), b.hat ? 'sc-tiny sc-bold' : 'sc-tiny'); });
        yy += bh + 4;
      }
      yy += 16;
    }
    return o;
  };
  // Do not draw an empty program (no blocks yet).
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
