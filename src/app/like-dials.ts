/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Like.audio's four mini needle meters beside the POD-22 bars: LVU · LPPM on the left, RVU · RPPM on the right (user,
 * 2026-12-19: "IN LIKE.AUDIO MODE i would like two mini VU (Volume Unit) meters in the top right one for right vu and one for right
 * ppm then on the left the same", "LVU LPPM  RVU RPPM").
 *
 * Why copies: they are the XTM (Ward-Beck XTM console)'s own four dials (meter-shell.ts, xtm_meter_group_0…3: L VU, L PPM (Peak Programme Meter), R VU, R PPM), drawn
 * once in the meter bridge and shown here through <use>. The bridge stays drawn (Like.audio only makes it see-through,
 * apk-layout.css), so its needles move and its gradients paint, and every copy follows the theme, the dial and the
 * meter style picked for the big meters: nothing new to draw or keep in step.
 * Between the VU and the PPM of each side stands that side's POD-22 bar: L on the left, R on the right (user,
 * 2026-12-19: "in like.audio I would like the L pod 22 vertical meter and the R one between the VU and PPM"). They are
 * the 5.1 strip's L / R pair, moved: the strip hides its pair in Like.audio (apk-layout.css), and renderLikeBars draws
 * the same levels each frame.
 * Shown only in Like.audio (html.xtm-apk-pod-on, css/components/apk-layout.css .like-dials).
 * Used by: src/app.ts (initLikeDials), src/views/xtm-view.ts (renderLikeBars).
 */
import { MX, MW, MH, MYc } from '../views/xtm/layout/wbs-layout';
import { Pod22Micro, pairFrame, type ChannelLevels } from '../../POD22.WBSps.ca/web/pod22-micro';
import type { XtmModel } from '../models/xtm-model';

const SVG = 'http://www.w3.org/2000/svg';
/** The dials of each side, in the order the user gave: VU then PPM. [meter id, its name]. */
const SIDES: [side: 'l' | 'r', dials: [number, string][], channel: number, label: string][] = [
  ['l', [[0, 'LVU'], [1, 'LPPM']], 0, 'L'],
  ['r', [[2, 'RVU'], [3, 'RPPM']], 1, 'R'],
];
/** The width of a bar, in the units of the micro POD-22: the 5.1 strip's wide bar. */
const BAR_WIDTH = 26;
/** The bar of each side and the channel it shows (0 = L, 1 = R). Empty before initLikeDials. */
const bars: { meter: Pod22Micro; channel: number; box: HTMLElement }[] = [];

/** Gives one mini dial: a window on meter `id` of the bridge, its face and bezel only. */
function dial(id: number, name: string): SVGSVGElement {
  const pad = 6, left = MX[id]! - MW / 2 - pad, top = MYc - MH / 2 - pad;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `${left} ${top} ${MW + 2 * pad} ${MH + 2 * pad}`);
  svg.setAttribute('class', 'like-dial');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', name);
  const title = document.createElementNS(SVG, 'title');
  title.textContent = name;
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', `#xtm_meter_group_${id}`);
  svg.append(title, use);
  return svg;
}

/** Puts the two pairs of mini dials beside the POD-22 bars. Why: called once at start; CSS (Cascading Style Sheets) shows them in Like.audio only. */
export function initialiseLikeDials(): void {
  const pod = document.getElementById('pod22Wrap');
  if (!pod?.parentElement || document.querySelector('.like-dials')) return;
  for (const [side, dials, channel, label] of SIDES) {
    const box = document.createElement('div');
    box.className = `like-dials like-dials-${side}`;
    box.setAttribute('aria-hidden', 'true');
    const [vu, ppm] = dials.map(([id, name]) => dial(id, name));
    const slot = document.createElement('div');
    slot.className = 'like-bar';
    slot.title = `POD-22 ${label}`;
    bars.push({ meter: new Pod22Micro(slot, [label], BAR_WIDTH), channel, box });
    box.append(vu!, slot, ppm!);
    pod.parentElement.insertBefore(box, side === 'l' ? pod : pod.nextSibling);
  }
}

/**
 * Draws the L and R bars with the levels of the 5.1 strip (dBFS, L first). on = false: no signal.
 * Why: the view's frame loop calls it beside Surround51.render; it does nothing while Like.audio is not shown.
 */
export function renderLikeBars(model: XtmModel, levelsDecibels: number[], on: boolean): void {
  if (!bars.length || !document.documentElement.classList.contains('xtm-apk-pod-on')) return;
  const levels: ChannelLevels | null = on ? { peak: levelsDecibels, rms: levelsDecibels } : null;
  for (const bar of bars) if (bar.box.isConnected) bar.meter.render(model, pairFrame(levels, bar.channel, bar.channel));
}
