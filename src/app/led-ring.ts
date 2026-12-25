/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LED rings of the Ward-Beck.com look: every Elma knob (.wr-pan) gets the ring of the MLC-8 level controller in
 * place of its silk screen. The dots light to show the value (user, 2026-12-19: "this style of led ringed potentiometer
 * should be used in the Ward-beck.com layout so the dotted lights light up instead of the silk screen").
 *
 * The ring, as on the MLC-8 (its manual: "rotary controls equipped with concentric array of LED indicators that show
 * the proportionate value"; the archive simulation SIMULATIONS.RD/rd66-mlc8: 25 LEDs, -135° … +135°, 11.25° apart,
 * the middle one amber, the rest green):
 * - a level knob (`aux`, `sens`): lit from the start of its sweep up to the value;
 * - a centred knob (PAN, PUSH, PICK): lit from its centre to the value, either way. PUSH and PICK sweep about 3
 *   o'clock (their silk screens), so their ring is turned with them.
 * Another look takes the rings off again: its stylesheet does not draw them.
 * The angle comes from the knob's own --rot (every .wr-pan sets it as it turns), so no module knows about the ring.
 *
 * Used by: src/app.ts (initLedRings). Style: css/themes/wbs-com.css (.wbs-led-ring, only in that look).
 */

const DOTS = 25, STEP = 11.25, RING_RADIUS = 42;
/** The look that has the rings. */
const LOOK = 'theme-wbs-dark';

/** The ring's centre angle and kind for knob `k`, from its silk screen: `'lvl'` from the start, 'mid' from the centre. */
function kindOf(knob: HTMLElement): { centreAngle: number; mid: boolean } {
  const text = Array.from(knob.querySelectorAll('.wr-panlaw text'), (label) => label.textContent).join('');
  if (/L.*R|R.*L/.test(text)) return { centreAngle: 0, mid: true }; // PAN: L 0 R
  if (/F.*B|C.*F/.test(text)) return { centreAngle: 90, mid: true }; // PUSH F 0 B, PICK C 0 F: about 3 o'clock
  return { centreAngle: 0, mid: false };
}

/** Gives the SVG (Scalable Vector Graphics) of a ring of N dots about centre angle `c`. */
function ringSvg(centreAngle: number): string {
  let markup = '';
  for (let dotIndex = 0; dotIndex < DOTS; dotIndex++) {
    const angle = ((centreAngle - 135 + dotIndex * STEP) * Math.PI) / 180;
    markup += `<circle cx="${(RING_RADIUS * Math.sin(angle)).toFixed(2)}" cy="${(-RING_RADIUS * Math.cos(angle)).toFixed(2)}" r="3.6"${dotIndex === (DOTS - 1) / 2 ? ' class="mid"' : ''}/>`;
  }
  return `<svg class="wbs-led-ring" viewBox="-50 -50 100 100" aria-hidden="true">${markup}</svg>`;
}

/** Lights the ring of knob `k` from its --rot. */
function paint(knob: HTMLElement): void {
  const { centreAngle: centreAngle, mid } = kindOf(knob);
  let ring = knob.querySelector<SVGSVGElement>(':scope > .wbs-led-ring');
  if (!ring || ring.dataset.c !== String(centreAngle)) {
    ring?.remove();
    knob.insertAdjacentHTML('afterbegin', ringSvg(centreAngle));
    ring = knob.querySelector<SVGSVGElement>(':scope > .wbs-led-ring')!;
    ring.dataset.c = String(centreAngle);
  }
  const rot = parseFloat(knob.style.getPropertyValue('--rot')) || 0;
  const at = Math.round((rot - (centreAngle - 135)) / STEP); // the dot under the pointer
  // a level knob at its start is dark; a centred one always shows its centre dot
  const low = mid ? Math.min(at, (DOTS - 1) / 2) : 0, high = mid ? Math.max(at, (DOTS - 1) / 2) : at > 0 ? at : -1;
  const key = `${low}:${high}`;
  if (ring.dataset.lit === key) return;
  ring.dataset.lit = key;
  ring.querySelectorAll('circle').forEach((dot, dotIndex) => dot.classList.toggle('on', dotIndex >= low && dotIndex <= high));
}

let queued = new Set<HTMLElement>(), frame = 0, all = false;
function flush(): void {
  frame = 0;
  if (!document.body.classList.contains(LOOK)) {
    // the look changed: the rings go, or they would stand unstyled over the silk screens of the other looks
    if (all) document.querySelectorAll('.wbs-led-ring').forEach((ring) => ring.remove());
    queued.clear();
    all = false;
    return;
  }
  const list = all ? document.querySelectorAll<HTMLElement>('.wr-pan') : queued;
  list.forEach((knob) => { if (knob.isConnected) paint(knob); });
  queued = new Set();
  all = false;
}
function later(knob?: HTMLElement): void {
  if (knob) queued.add(knob); else all = true;
  if (!frame) frame = requestAnimationFrame(flush);
}

/** Starts the rings: paints every knob, and again whenever a knob turns, is drawn, or the look changes. */
export function initialiseLedRings(): void {
  new MutationObserver((list) => {
    for (const mutation of list) {
      const target = mutation.target as HTMLElement;
      if (mutation.type === 'attributes') {
        if (target === document.body) later();
        else if (target.classList?.contains('wr-pan')) later(target);
      } else if (mutation.addedNodes.length) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== 1) continue;
          const element = node as HTMLElement;
          if (element.classList.contains('wbs-led-ring')) continue;
          if (element.classList.contains('wr-pan')) later(element);
          else if (element.querySelector('.wr-pan')) element.querySelectorAll<HTMLElement>('.wr-pan').forEach((knob) => later(knob));
        }
      }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] });
  later();
}
