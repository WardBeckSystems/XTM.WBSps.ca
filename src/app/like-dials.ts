/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Like.audio's four mini needle meters beside the POD-22 bars: LVU · LPPM on the left, RVU · RPPM on the right (user,
 * 2026-12-19: "IN LIKE.AUDIO MODE i would like two mini VU meters in the top right one for right vu and one for right
 * ppm then on the left the same", "LVU LPPM  RVU RPPM").
 *
 * Why copies: they are the XTM's own four dials (meter-shell.ts, xtm_meter_group_0…3: L VU, L PPM, R VU, R PPM), drawn
 * once in the meter bridge and shown here through <use>. The bridge stays drawn (Like.audio only makes it see-through,
 * apk-layout.css), so its needles move and its gradients paint, and every copy follows the theme, the dial and the
 * meter style picked for the big meters: nothing new to draw or keep in step.
 * Shown only in Like.audio (html.xtm-apk-pod-on, css/components/apk-layout.css .like-dials).
 * Used by: src/app.ts (initLikeDials).
 */
import { MX, MW, MH, MYc } from '../views/xtm/layout/wbs-layout';

const SVG = 'http://www.w3.org/2000/svg';
/** The dials of each side, in the order the user gave: VU then PPM. [meter id, its name]. */
const SIDES: [side: 'l' | 'r', dials: [number, string][]][] = [
  ['l', [[0, 'LVU'], [1, 'LPPM']]],
  ['r', [[2, 'RVU'], [3, 'RPPM']]],
];

/** Gives one mini dial: a window on meter `id` of the bridge, its face and bezel only. */
function dial(id: number, name: string): SVGSVGElement {
  const pad = 6, x = MX[id]! - MW / 2 - pad, y = MYc - MH / 2 - pad;
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', `${x} ${y} ${MW + 2 * pad} ${MH + 2 * pad}`);
  s.setAttribute('class', 'like-dial');
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', name);
  const t = document.createElementNS(SVG, 'title');
  t.textContent = name;
  const u = document.createElementNS(SVG, 'use');
  u.setAttribute('href', `#xtm_meter_group_${id}`);
  s.append(t, u);
  return s;
}

/** Puts the two pairs of mini dials beside the POD-22 bars. Why: called once at start; CSS shows them in Like.audio only. */
export function initLikeDials(): void {
  const pod = document.getElementById('pod22Wrap');
  if (!pod?.parentElement || document.querySelector('.like-dials')) return;
  for (const [side, dials] of SIDES) {
    const box = document.createElement('div');
    box.className = `like-dials like-dials-${side}`;
    box.setAttribute('aria-hidden', 'true');
    box.append(...dials.map(([id, name]) => dial(id, name)));
    pod.parentElement.insertBefore(box, side === 'l' ? pod : pod.nextSibling);
  }
}
