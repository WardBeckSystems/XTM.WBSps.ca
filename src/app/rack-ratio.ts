/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The Rack's module ratio (user, 2026-12-03): every module is a 3U panel, 1.6 wide by 3 × 1.75 = 5.25
 * tall, drawn at one size (REF_W × REF_H) and zoomed, so its face keeps its proportions everywhere.
 * The Rack never stretches a module longer: when there is room for another row of modules, another
 * row is made, and the modules cascade into it. If one piece is wider than a row (the router's
 * crosspoint table, one module per output), the rows get smaller until it fits across.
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
  const widest = Math.max(1, ...bays.flatMap(atoms));
  // as many rows as there is room for at the module's own height …
  let rows = Math.max(1, Math.floor(H / REF_H + 0.01));
  // … and more if the widest piece would not fit across a row
  rows = Math.max(rows, Math.ceil((H * RATIO * widest) / W - 0.01));
  // … and, once there are rows to cascade into, more until every module has a place
  const pieces = bays.map(atoms);
  const needs = (n: number) => {
    const cap = Math.max(1, Math.floor(W / ((H / n) * RATIO) + 0.01));
    return Math.max(0, ...pieces.map((ps) => { let r = 1, used = 0; for (const u of ps) { if (used && used + u > cap) { r++; used = 0; } used += u; } return r; }));
  };
  if (rows > 1) while (needs(rows) > rows && rows < 12) rows++;
  const z = H / rows / REF_H;
  stage.style.setProperty('--rack-z', z.toFixed(4));
  stage.style.setProperty('--rack-rows', String(rows));
  stage.classList.toggle('rack-cascade', rows > 1);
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
    new MutationObserver((ms) => { if (ms.some((m) => m.type === 'childList' && Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).some((n) => n instanceof Element))) later(s); })
      .observe(s, { childList: true, subtree: true });
    fit(s);
  });
  // the router drops its TAP-only columns when the TAP is off (a class on #routerStage)
  const rs = document.getElementById('routerStage');
  if (rs) new MutationObserver(() => later(rs.closest<HTMLElement>('.routing-unit')!)).observe(rs, { attributes: true, attributeFilter: ['class'] });
}
