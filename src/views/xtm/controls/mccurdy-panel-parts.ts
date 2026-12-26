/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The parts of the McCurdy Radio rack fronts that the XTM (Ward-Beck XTM console) draws as working modules: the boxed
 * "McCurdy" wordmark, the blue "m" badge, the speaker grilles of round holes, the black pointer knob with its tick
 * scale, the ¼ inch jack with its hexagon nut, and the drag law that turns the knobs.
 *
 * Why: the user's photos of the McCurdy AMP-400 and AMP-100M monitor amplifiers, the OT157 oscillator and the SA141
 * reel tape switcher (2026-12-20, plan sections 7 … 10). Four faces in three racks share these parts, so that they
 * look alike. Why a separate file: the parts are one job; each face is its own file in its own rack.
 *
 * Not exported from controls/index.ts on purpose: only the lazy faces import it, so it stays out of the launch
 * JavaScript (the performance gate).
 *
 * Used by: Monitor.WBSps.ca web/mccurdy-amplifiers.ts (M431 AMP-400, M432 AMP-100M), Generators.WBSps.ca
 * web/views/ot157-panel.ts (M446 OT157), WebRouter src/sa141.ts (M488 SA141).
 */

import { knobDrag, wheelNotches, wheelTurn } from '../../../modules/knob-drag';

/** Escapes text for HTML (HyperText Markup Language) and SVG (Scalable Vector Graphics). Why: flow names from the Tap go into the markup. */
export const escapeMarkup = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The sweep of a McCurdy pointer knob, in degrees (−150° … +150°). Why: every knob and its tick ring use the same travel. */
export const KNOB_SWEEP = 300;

/** Gives the angle of a knob at place `travel` (0 … 1) of its sweep. Why: the pointer and the ticks agree. */
export const knobAngle = (travel: number, sweep = KNOB_SWEEP): number => -sweep / 2 + sweep * Math.max(0, Math.min(1, travel));

/** Gives the point at `angle` degrees (0 = straight up, clockwise) and `radius` from the centre. Why: the ticks and the legends round a knob. */
export const pointAround = (centreLeft: number, centreTop: number, radius: number, angle: number): [number, number] => {
  const radians = (angle * Math.PI) / 180;
  return [centreLeft + radius * Math.sin(radians), centreTop - radius * Math.cos(radians)];
};

/** Gives a number for SVG with at most two decimals. Why: shorter markup. */
const tidy = (value: number): string => String(Math.round(value * 100) / 100);

/**
 * The boxed "McCurdy" wordmark of the 1 RU (rack unit) fronts: a thin black box with the word in it, the model printed
 * under it when `model` is given. `scale` 1 is a box 60 wide.
 *
 * Why: the AMP-400 and AMP-100M carry it at their left end.
 */
export function wordmarkBox(centreLeft: number, top: number, model = '', scale = 1, ink = '#1b1b1b'): string {
  const width = 60 * scale, height = 17 * scale;
  return `<g class="mc-wordmark" aria-hidden="true"><rect x="${tidy(centreLeft - width / 2)}" y="${tidy(top)}" width="${tidy(width)}" height="${tidy(height)}" fill="none" stroke="${ink}" stroke-width="${tidy(1.1 * scale)}"/>`
    + `<text x="${tidy(centreLeft)}" y="${tidy(top + height * 0.74)}" text-anchor="middle" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="${tidy(12 * scale)}" fill="${ink}" letter-spacing="${tidy(-0.2 * scale)}">McCurdy</text>`
    + (model ? `<text x="${tidy(centreLeft)}" y="${tidy(top + height + 13 * scale)}" text-anchor="middle" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="${tidy(10.5 * scale)}" fill="${ink}" letter-spacing="${tidy(0.4 * scale)}">${escapeMarkup(model)}</text>` : '')
    + '</g>';
}

/**
 * The blue McCurdy "m" badge of the data sheets and of the OT157's foot: a trapezoid wide at the top, a white "m" with
 * its tail. `width` is the badge's width.
 */
export function letterBadge(centreLeft: number, centreTop: number, width: number, fill = '#2850a8', ink = '#ffffff'): string {
  const height = width * 0.34, half = width / 2, top = centreTop - height / 2;
  return `<g class="mc-m-badge" aria-hidden="true"><path d="M${tidy(centreLeft - half)} ${tidy(top)}H${tidy(centreLeft + half)}L${tidy(centreLeft + half * 0.78)} ${tidy(top + height)}H${tidy(centreLeft - half * 0.78)}Z" fill="${fill}" stroke="${ink}" stroke-width="${tidy(width * 0.02)}"/>`
    + `<text x="${tidy(centreLeft - width * 0.08)}" y="${tidy(top + height * 0.82)}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${tidy(height * 1.05)}" fill="${ink}">m</text>`
    + `<path d="M${tidy(centreLeft + width * 0.06)} ${tidy(top + height * 0.72)}H${tidy(centreLeft + half * 0.72)}" stroke="${ink}" stroke-width="${tidy(height * 0.1)}"/></g>`;
}

/**
 * A speaker grille: round holes on a square pitch in a `width` × `height` box, as one rectangle filled with a pattern
 * (one element, not hundreds). With `glowId`, a second rectangle with the same holes in warm light lies on top, its
 * opacity set by the face (the grille "lights faintly with the level").
 */
export function holeGrille(patternId: string, left: number, top: number, width: number, height: number, pitch: number, holeRadius: number, glowId = ''): string {
  const pattern = (id: string, fill: string) => `<pattern id="${id}" x="${tidy(left)}" y="${tidy(top)}" width="${tidy(pitch)}" height="${tidy(pitch)}" patternUnits="userSpaceOnUse"><circle cx="${tidy(pitch / 2)}" cy="${tidy(pitch / 2)}" r="${tidy(holeRadius)}" fill="${fill}"/></pattern>`;
  const columns = Math.floor(width / pitch), rows = Math.floor(height / pitch);
  const usedWidth = columns * pitch, usedHeight = rows * pitch;
  return `<defs>${pattern(patternId, '#0c0c0d')}${glowId ? pattern(glowId, '#ffb35c') : ''}</defs>`
    + `<rect x="${tidy(left)}" y="${tidy(top)}" width="${tidy(usedWidth)}" height="${tidy(usedHeight)}" fill="url(#${patternId})"/>`
    + (glowId ? `<rect class="mc-glow" data-mc-glow="${glowId}" x="${tidy(left)}" y="${tidy(top)}" width="${tidy(usedWidth)}" height="${tidy(usedHeight)}" fill="url(#${glowId})" opacity="0"/>` : '');
}

/** Gives `count` tick marks round a knob between `innerRadius` and `outerRadius`, over `sweep` degrees. */
export function tickRing(centreLeft: number, centreTop: number, innerRadius: number, outerRadius: number, count: number, sweep = KNOB_SWEEP, ink = '#1b1b1b', strokeWidth = 1.6): string {
  let path = '';
  for (let tickIndex = 0; tickIndex < count; tickIndex++) {
    const angle = knobAngle(count > 1 ? tickIndex / (count - 1) : 0.5, sweep);
    const [innerLeft, innerTop] = pointAround(centreLeft, centreTop, innerRadius, angle);
    const [outerLeft, outerTop] = pointAround(centreLeft, centreTop, outerRadius, angle);
    path += `M${tidy(innerLeft)} ${tidy(innerTop)}L${tidy(outerLeft)} ${tidy(outerTop)}`;
  }
  return `<path d="${path}" stroke="${ink}" stroke-width="${tidy(strokeWidth)}" stroke-linecap="round" fill="none" aria-hidden="true"/>`;
}

/** The skirts of the McCurdy knobs: black (the AMPs, the OT157's FREQUENCY), white (the OT157's RANGE, LEVEL and TRIM). */
export type KnobCap = 'black' | 'white';

/** Gives the gradients of the knobs, one time in a face's SVG. `prefix` keeps the ids of each face apart. */
export const knobDefinitions = (prefix: string): string => `<defs>
  <radialGradient id="${prefix}-black" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#4a4a4d"/><stop offset="0.55" stop-color="#1a1a1c"/><stop offset="1" stop-color="#050506"/></radialGradient>
  <radialGradient id="${prefix}-white" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#e9e7e0"/><stop offset="1" stop-color="#b9b6ad"/></radialGradient>
  <linearGradient id="${prefix}-nut" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2f3f4"/><stop offset="0.5" stop-color="#8f9398"/><stop offset="1" stop-color="#d8dadc"/></linearGradient>
</defs>`;

/**
 * A pointer knob: a round skirt, a fluted cap, and the pointer line, in a rotor group the face turns with
 * `setKnob`. `key` names it for the drag law (data-mc-knob); `label` is what a screen reader says.
 */
export function pointerKnob(prefix: string, key: string, label: string, centreLeft: number, centreTop: number, radius: number, cap: KnobCap = 'black'): string {
  const pointerInk = cap === 'black' ? '#f4f4f0' : '#111111';
  const edge = cap === 'black' ? '#000000' : '#8d8a82';
  return `<g class="mc-knob" data-mc-knob="${key}" role="slider" tabindex="0" aria-label="${escapeMarkup(label)}" style="cursor:ns-resize">`
    + `<circle cx="${tidy(centreLeft)}" cy="${tidy(centreTop + radius * 0.08)}" r="${tidy(radius * 1.04)}" fill="rgba(0,0,0,0.35)"/>`
    + `<circle cx="${tidy(centreLeft)}" cy="${tidy(centreTop)}" r="${tidy(radius)}" fill="url(#${prefix}-${cap})" stroke="${edge}" stroke-width="${tidy(radius * 0.05)}"/>`
    + `<circle cx="${tidy(centreLeft)}" cy="${tidy(centreTop)}" r="${tidy(radius * 0.72)}" fill="url(#${prefix}-${cap})" stroke="${edge}" stroke-opacity="0.5" stroke-width="${tidy(radius * 0.03)}"/>`
    + `<g class="mc-rotor" transform="rotate(0 ${tidy(centreLeft)} ${tidy(centreTop)})" data-centre="${tidy(centreLeft)} ${tidy(centreTop)}"><path d="M${tidy(centreLeft)} ${tidy(centreTop - radius * 0.94)}V${tidy(centreTop - radius * 0.3)}" stroke="${pointerInk}" stroke-width="${tidy(Math.max(1.2, radius * 0.1))}" stroke-linecap="round"/></g>`
    + '</g>';
}

/** Turns knob `key` in `root` to place `travel` (0 … 1) and sets its reading for screen readers and the tooltip. */
export function setKnob(root: ParentNode, key: string, travel: number, reading: string, sweep = KNOB_SWEEP): void {
  const knob = root.querySelector<SVGGElement>(`[data-mc-knob="${key}"]`);
  const rotor = knob?.querySelector<SVGGElement>('.mc-rotor');
  if (!knob || !rotor) return;
  const transform = `rotate(${tidy(knobAngle(travel, sweep))} ${rotor.dataset.centre})`;
  if (rotor.getAttribute('transform') !== transform) rotor.setAttribute('transform', transform);
  if (knob.getAttribute('aria-valuetext') !== reading) {
    knob.setAttribute('aria-valuetext', reading);
    let title = knob.querySelector<SVGTitleElement>(':scope > title');
    if (!title) { title = document.createElementNS('http://www.w3.org/2000/svg', 'title'); knob.prepend(title); }
    title.textContent = `${knob.getAttribute('aria-label')}: ${reading}`;
  }
}

/**
 * A ¼ inch jack: the hexagon nut, the threaded bush and the dark hole. `plugged` draws a black plug in it. `key` names
 * it for the face's click (data-mc-jack).
 */
export function quarterInchJack(prefix: string, key: string, label: string, centreLeft: number, centreTop: number, radius: number, plugged = false): string {
  const hexagon = Array.from({ length: 6 }, (_, cornerIndex) => pointAround(centreLeft, centreTop, radius, 30 + cornerIndex * 60).map(tidy).join(' ')).join(' ');
  return `<g class="mc-jack${plugged ? ' mc-plugged' : ''}" data-mc-jack="${key}" role="switch" aria-checked="${plugged}" tabindex="0" aria-label="${escapeMarkup(label)}" style="cursor:pointer">`
    + `<polygon points="${hexagon}" fill="url(#${prefix}-nut)" stroke="#55585c" stroke-width="${tidy(radius * 0.06)}"/>`
    + `<circle cx="${tidy(centreLeft)}" cy="${tidy(centreTop)}" r="${tidy(radius * 0.62)}" fill="#c9ccd0" stroke="#6d7175" stroke-width="${tidy(radius * 0.05)}"/>`
    + `<circle cx="${tidy(centreLeft)}" cy="${tidy(centreTop)}" r="${tidy(radius * 0.38)}" fill="#0b0b0c"/>`
    + `<g class="mc-plug"${plugged ? '' : ' display="none"'}><circle cx="${tidy(centreLeft)}" cy="${tidy(centreTop)}" r="${tidy(radius * 0.58)}" fill="#141416" stroke="#3b3c40" stroke-width="${tidy(radius * 0.06)}"/><circle cx="${tidy(centreLeft - radius * 0.16)}" cy="${tidy(centreTop - radius * 0.16)}" r="${tidy(radius * 0.18)}" fill="#4a4b50"/></g>`
    + '</g>';
}

/** Shows or hides the plug in jack `key`. Why: a click on the jack plugs the headphones in or out. */
export function setJack(root: ParentNode, key: string, plugged: boolean): void {
  const jack = root.querySelector<SVGGElement>(`[data-mc-jack="${key}"]`);
  if (!jack) return;
  jack.setAttribute('aria-checked', String(plugged));
  const plug = jack.querySelector('.mc-plug');
  if (plugged) plug?.removeAttribute('display'); else plug?.setAttribute('display', 'none');
}

/** What the drag law needs of one knob of a face: where it is (0 … 1 or a step), how to turn it, and its steps. */
export interface McCurdyKnobControl {
  /** The positions of a stepped switch (2 or more); left out: a smooth knob, its place 0 … 1. */
  steps?: number;
  /** Where it is now: the place 0 … 1 (smooth) or the step index (stepped). */
  now(): number;
  /** Turns it to a place 0 … 1 (smooth) or a step index (stepped). */
  turn(value: number): void;
}

/**
 * Connects the knobs of a face (elements with data-mc-knob) to the drag law of the XTM (src/modules/knob-drag.ts):
 * up / down to turn, the wheel, the arrow keys. `controlOf(key)` gives each knob's control.
 *
 * Why: every rack's knobs turn the same way, by mouse, finger and keyboard.
 */
export function bindKnobs(root: HTMLElement, controlOf: (key: string) => McCurdyKnobControl | undefined): void {
  const knobAt = (domEvent: Event): [Element, McCurdyKnobControl] | null => {
    const knob = (domEvent.target as Element | null)?.closest?.('[data-mc-knob]');
    const control = knob && root.contains(knob) ? controlOf(knob.getAttribute('data-mc-knob')!) : undefined;
    return knob && control ? [knob, control] : null;
  };
  root.addEventListener('pointerdown', (pointerEvent) => {
    const found = knobAt(pointerEvent);
    if (!found || pointerEvent.button > 0) return;
    const [knob, control] = found;
    knobDrag(pointerEvent, knob, { steps: control.steps, from: control.now(), to: (value) => control.turn(value) });
  });
  root.addEventListener('wheel', (wheelEvent) => {
    const found = knobAt(wheelEvent);
    if (!found) return;
    wheelEvent.preventDefault();
    const [, control] = found;
    if (control.steps) { const notches = wheelNotches(wheelEvent); if (notches) control.turn(Math.max(0, Math.min(control.steps - 1, control.now() + notches))); return; }
    control.turn(Math.max(0, Math.min(1, control.now() + wheelTurn(wheelEvent))));
  }, { passive: false });
  root.addEventListener('keydown', (keyEvent) => {
    const found = knobAt(keyEvent), step = ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 } as Record<string, number>)[keyEvent.key];
    if (!found || !step) return;
    keyEvent.preventDefault();
    keyEvent.stopPropagation(); // the knob's key only: the shortcuts of the console do not see it (#318)
    const [, control] = found;
    if (control.steps) control.turn(Math.max(0, Math.min(control.steps - 1, control.now() + step)));
    else control.turn(Math.max(0, Math.min(1, control.now() + step * 0.02)));
  });
}
