/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LED rings of the Ward-Beck.com look: every Elma knob (.wr-pan) gets the ring of the MLC-8 level controller in
 * place of its silk screen. The dots light to show the value (user, 2026-12-19: "this style of led ringed potentiometer
 * should be used in the Ward-beck.com layout so the dotted lights light up instead of the silk screen").
 *
 * The ring, as on the MLC-8 (its manual: "rotary controls equipped with concentric array of LED indicators that show
 * the proportionate value"; the archive simulation SIMULATIONS.RD/rd66-mlc8: 25 LEDs, -135° … +135°, 11.25° apart,
 * the middle one amber, the rest green):
 * - a level knob (aux, sens): lit from the start of its sweep up to the value;
 * - a centred knob (PAN, PUSH, PICK): lit from its centre to the value, either way. PUSH and PICK sweep about 3
 *   o'clock (their silk screens), so their ring is turned with them.
 * The angle comes from the knob's own --rot (every .wr-pan sets it as it turns), so no module knows about the ring.
 *
 * Used by: src/app.ts (initLedRings). Style: css/themes/wbs-com.css (.wbs-led-ring, only in that look).
 */

const N = 25, STEP = 11.25, R = 42;
/** The look that has the rings. */
const LOOK = 'theme-wbs-dark';

/** The ring's centre angle and kind for knob `k`, from its silk screen: 'lvl' from the start, 'mid' from the centre. */
function kindOf(k: HTMLElement): { c: number; mid: boolean } {
  const t = Array.from(k.querySelectorAll('.wr-panlaw text'), (x) => x.textContent).join('');
  if (/L.*R|R.*L/.test(t)) return { c: 0, mid: true }; // PAN: L 0 R
  if (/F.*B|C.*F/.test(t)) return { c: 90, mid: true }; // PUSH F 0 B, PICK C 0 F: about 3 o'clock
  return { c: 0, mid: false };
}

/** Gives the SVG of a ring of N dots about centre angle `c`. */
function ringSvg(c: number): string {
  let s = '';
  for (let i = 0; i < N; i++) {
    const a = ((c - 135 + i * STEP) * Math.PI) / 180;
    s += `<circle cx="${(R * Math.sin(a)).toFixed(2)}" cy="${(-R * Math.cos(a)).toFixed(2)}" r="3.6"${i === (N - 1) / 2 ? ' class="mid"' : ''}/>`;
  }
  return `<svg class="wbs-led-ring" viewBox="-50 -50 100 100" aria-hidden="true">${s}</svg>`;
}

/** Lights the ring of knob `k` from its --rot. */
function paint(k: HTMLElement): void {
  const { c, mid } = kindOf(k);
  let ring = k.querySelector<SVGSVGElement>(':scope > .wbs-led-ring');
  if (!ring || ring.dataset.c !== String(c)) {
    ring?.remove();
    k.insertAdjacentHTML('afterbegin', ringSvg(c));
    ring = k.querySelector<SVGSVGElement>(':scope > .wbs-led-ring')!;
    ring.dataset.c = String(c);
  }
  const rot = parseFloat(k.style.getPropertyValue('--rot')) || 0;
  const at = Math.round((rot - (c - 135)) / STEP); // the dot under the pointer
  // a level knob at its start is dark; a centred one always shows its centre dot
  const lo = mid ? Math.min(at, (N - 1) / 2) : 0, hi = mid ? Math.max(at, (N - 1) / 2) : at > 0 ? at : -1;
  const key = `${lo}:${hi}`;
  if (ring.dataset.lit === key) return;
  ring.dataset.lit = key;
  ring.querySelectorAll('circle').forEach((d, i) => d.classList.toggle('on', i >= lo && i <= hi));
}

let queued = new Set<HTMLElement>(), frame = 0, all = false;
function flush(): void {
  frame = 0;
  if (!document.body.classList.contains(LOOK)) { queued.clear(); all = false; return; }
  const list = all ? document.querySelectorAll<HTMLElement>('.wr-pan') : queued;
  list.forEach((k) => { if (k.isConnected) paint(k); });
  queued = new Set();
  all = false;
}
function later(k?: HTMLElement): void {
  if (k) queued.add(k); else all = true;
  if (!frame) frame = requestAnimationFrame(flush);
}

/** Starts the rings: paints every knob, and again whenever a knob turns, is drawn, or the look changes. */
export function initLedRings(): void {
  new MutationObserver((list) => {
    for (const m of list) {
      const t = m.target as HTMLElement;
      if (m.type === 'attributes') {
        if (t === document.body) later();
        else if (t.classList?.contains('wr-pan')) later(t);
      } else if (m.addedNodes.length) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          const e = n as HTMLElement;
          if (e.classList.contains('wbs-led-ring')) continue;
          if (e.classList.contains('wr-pan')) later(e);
          else if (e.querySelector('.wr-pan')) e.querySelectorAll<HTMLElement>('.wr-pan').forEach((k) => later(k));
        }
      }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] });
  later();
}
