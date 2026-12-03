/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The Rack's module ratio (user, 2026-12-03): every module is a 3U panel, 1.6 wide by 3 × 1.75 = 5.25
 * tall, drawn at one size (REF_W × REF_H) and zoomed, so its face keeps its proportions everywhere.
 * The Rack never stretches a module longer: when there is room for another row of modules, another
 * row is made, and the modules cascade into it. If one piece is wider than a row (the router's
 * crosspoint table, one module per output), it scrolls sideways at full height.
 *
 * Each stage of The Rack gets --rack-z (the zoom) and --rack-rows; .rack-cascade when it has rows > 1.
 */

const RATIO = 1.6 / 5.25;
export const REF_W = 175;
export const REF_H = REF_W / RATIO; // 574.2 px: one module's drawn height at zoom 1
const MOD = '.wbs-mod, .dv-m498';
const BAYS = '.wr-grid-card, .wbs-bay, .rc-top-monitoring-deck';

/** How many modules wide a piece is: --rack-units (CSS) or data-rack-units, else one. */
function units(el: Element, cs: CSSStyleDeclaration): number {
  return Math.max(1, Math.round(+(el.getAttribute('data-rack-units') || cs.getPropertyValue('--rack-units') || 1)));
}

/** The pieces a bay flows: modules, or groups that stay together (counted in modules). */
function atoms(bay: Element): number[] {
  const out: number[] = [];
  const walk = (el: Element) => {
    for (const c of Array.from(el.children)) {
      if (c.classList.contains('rack-blank')) continue;
      const cs = getComputedStyle(c);
      if (cs.display === 'none') continue;
      if (cs.display === 'contents') { walk(c); continue; }
      if (c.matches(MOD) || c.hasAttribute('data-rack-units')) { out.push(units(c, cs)); continue; }
      if (c.classList.contains('wr-wire-wrap')) {
        // the crosspoint table: the input module and one module per output column
        const cols = Array.from(c.querySelectorAll('thead tr:last-child > *')).filter((th) => getComputedStyle(th).display !== 'none').length;
        if (cols) out.push(cols);
        continue;
      }
      const n = Array.from(c.querySelectorAll(MOD)).filter((m) => getComputedStyle(m).display !== 'none').reduce((a, m) => a + units(m, getComputedStyle(m)), 0);
      if (n) out.push(n);
    }
  };
  walk(bay);
  return out;
}

function fit(stage: HTMLElement): void {
  const W = stage.clientWidth, H = stage.clientHeight;
  if (!W || !H) return; // hidden: done again when shown
  const bays = Array.from(stage.querySelectorAll(BAYS)).filter((b) => !b.parentElement?.closest(BAYS));
  // as many rows as there is room for at the module's own height (never more: a row the modules leave
  // empty only shrinks them; user, 2026-12-03: "router modules need attention") …
  let rows = Math.max(1, Math.floor(H / REF_H + 0.01));
  // … and, once there are rows to cascade into, more until every module has a place. A piece wider than
  // a row (the router's crosspoint table) keeps the height and scrolls sideways instead.
  const pieces = bays.map(atoms);
  const cap = (n: number) => Math.max(1, Math.floor(W / ((H / n) * RATIO) + 0.01));
  const needs = (n: number) => Math.max(0, ...pieces.map((ps) => { let r = 1, used = 0; for (const u of ps) { if (used && used + u > cap(n)) { r++; used = 0; } used += u; } return r; }));
  if (rows > 1 && needs(rows) > rows) {
    let r = rows + 1;
    while (r <= 12 && needs(r) > r) r++;
    if (r <= 12 && Math.max(...pieces.flat(), 1) <= cap(r)) rows = r;
  }
  const z = H / rows / REF_H;
  stage.style.setProperty('--rack-z', z.toFixed(4));
  stage.style.setProperty('--rack-rows', String(rows));
  stage.classList.toggle('rack-cascade', rows > 1);
  blanks(bays, pieces, Math.max(1, Math.floor(W / (REF_W * z) + 0.01)), rows);
}

/**
 * Blank panels (user, 2026-12-03): what the modules leave of a row is filled with blank modules, the
 * module's own width, face, side trims and screws (one centred top and bottom). One row: as many either
 * side of the modules as fit; rows: after the last module, and whole rows of them below.
 */
const BLANK = '<div class="wbs-mod rack-blank" aria-hidden="true"><div class="wbs-mod-top"><span></span><i class="wbs-screw"></i><span></span></div></div>';
function blanks(bays: Element[], pieces: number[][], cap: number, rows: number): void {
  bays.forEach((bay, i) => {
    bay.querySelectorAll(':scope > .rack-blank').forEach((b) => b.remove());
    let r = 1, used = 0;
    for (const u of pieces[i]) { if (used && used + u > cap) { r++; used = 0; } used += u; }
    if (!pieces[i].length || r > rows || used > cap) return; // overflowing: it scrolls, no room for blanks
    const make = (n: number, side: string) => { const t = document.createElement('template'); t.innerHTML = BLANK.replace('rack-blank', `rack-blank rack-blank-${side}`).repeat(n); return t.content; };
    if (rows === 1) {
      const free = cap - used, left = Math.floor(free / 2);
      if (left) bay.prepend(make(left, 'l'));
      // the right-hand blanks take the rest, and the last of them the part-module left over at the edge
      // (user, 2026-12-03: "a full module instead of 2 cheeks")
      if (free - left) bay.append(make(free - left, 'r'));
      else bay.append(make(1, 'rest')); // the modules fill the row: a blank as wide as what is left over
    } else {
      const n = cap - used + (rows - r) * cap;
      if (n) bay.append(make(n, 'r'));
    }
  });
}

export function initRackRatio(): void {
  const stages = Array.from(document.querySelectorAll<HTMLElement>('.meter-unit.routing-unit'));
  const timers = new Map<HTMLElement, number>();
  const later = (s: HTMLElement) => {
    if (timers.has(s)) return;
    timers.set(s, window.setTimeout(() => { timers.delete(s); fit(s); }, 120));
  };
  const ro = new ResizeObserver((es) => es.forEach((e) => later(e.target as HTMLElement)));
  stages.forEach((s) => {
    ro.observe(s);
    // modules mount late and tabs re-render: fit again when the stage's modules change
    // (the blank panels this file puts in do not count)
    const real = (n: Node) => n instanceof Element && !n.classList.contains('rack-blank');
    new MutationObserver((ms) => { if (ms.some((m) => m.type === 'childList' && Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).some(real))) later(s); })
      .observe(s, { childList: true, subtree: true });
    fit(s);
  });
  // the router drops its TAP-only columns when the TAP is off (a class on #routerStage)
  const rs = document.getElementById('routerStage');
  if (rs) new MutationObserver(() => later(rs.closest<HTMLElement>('.routing-unit')!)).observe(rs, { attributes: true, attributeFilter: ['class'] });
}
