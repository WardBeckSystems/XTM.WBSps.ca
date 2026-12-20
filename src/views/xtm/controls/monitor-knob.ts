/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MONITOR level knob: a small knurled rotary pot beside the INPUT SELECTOR. The HP knob uses the same code.
 * - The knob sets the system volume through the TAP, as the volume keys of the keyboard do. It also follows them.
 * - The knob shows on the panel only while the Ward-Beck Audio Tap (localhost:8467) is online.
 * - Drag up or down, or scroll, to turn it. Double-click for the default. Use the arrow keys when it has the focus.
 * - The colours come from the --mk-* tokens in css/components/monitor-knob.css (one set for each theme).
 *   That file also sets the position of the knob for each theme.
 *
 * Why: the operator must set the monitor level from the panel. The drawing, the input and the API (Application Programming Interface) card of
 * the knob are one control, so they are in one file.
 * Used by: app.ts, views/xtm/shell/center-console.ts, views/xtm/controls/index.ts, styleguide/controls.ts.
 */

import { servedByTap } from '../../../core/tap-base';
import { registerApiHover, type ApiTarget } from '../../../app/api-hover';
import { knobDrag, wheelTurn } from '../../../modules/knob-drag';

/** The sweep of the pointer: 0 at -135°, full at +135° (7 o'clock to 5 o'clock). */
const SWEEP = 135;
/** The radius of the level arc around the knob. */
const ARC_RADIUS = 22;

/** Gives the angle of the pointer for a level 0..1. Why: the drawing and the input use the same scale. */
const angleOf = (level: number): number => -SWEEP + 2 * SWEEP * Math.max(0, Math.min(1, level));

/** Gives left, top at `radius` and angle `degrees` (clockwise from 12 o'clock). Why: the arc and the ticks need points. */
const polar = (radius: number, degrees: number): [number, number] => {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [radius * Math.cos(radians), radius * Math.sin(radians)];
};

/** Gives the arc path at radius r from angle a0 to a1 (degrees, clockwise from 12 o'clock). Why: the track and the level arc. */
function arcPath(radius: number, startDegrees: number, endDegrees: number): string {
  if (endDegrees - startDegrees < 0.5) return '';
  const [startLeft, startTop] = polar(radius, startDegrees);
  const [endLeft, endTop] = polar(radius, endDegrees);
  const large = endDegrees - startDegrees > 180 ? 1 : 0;
  return `M ${startLeft.toFixed(2)} ${startTop.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${endLeft.toFixed(2)} ${endTop.toFixed(2)}`;
}

/** Gives the outline of a knurled barrel with `count` ribs. Why: the knob body is knurled. */
function knurlPath(radius: number, depth: number, count: number): string {
  const segmentCount = count * 12;
  let path = '';
  for (let segmentIndex = 0; segmentIndex <= segmentCount; segmentIndex++) {
    const angle = (segmentIndex / segmentCount) * Math.PI * 2;
    const rr = radius - depth * (0.5 - 0.5 * Math.cos(count * angle));
    path += `${segmentIndex ? 'L' : 'M'} ${(rr * Math.sin(angle)).toFixed(2)} ${(-rr * Math.cos(angle)).toFixed(2)} `;
  }
  return path + 'Z';
}

/**
 * The API of a knob on the Audio Tap. Why: the API card shows it when the pointer rests on the knob
 * (src/app/api-hover.ts).
 */
export interface KnobApi {
  module: string;
  does: string;
  path: string;
  /** Gives the exact JSON (JavaScript Object Notation) that sets the knob to `level` (0..1). */
  body(level: number): Record<string, unknown>;
  /** Gives the value as the knob shows it. */
  value(level: number): string;
  range: string;
  read: string;
}

/** The identity of a knob: the MONITOR knob, or the HP knob opposite it (headphones on Cue/HP). Why: one code draws both. */
export interface KnobId { id: string; label: string; cls?: string; api?: KnobApi }
/** The MONITOR knob: the system volume (POST /api/system_volume). Why: the default knob of the panel. */
export const MONITOR_KNOB: KnobId = {
  id: 'xtm_monitor_knob', label: 'MONITOR', api: {
    module: 'XTM-4 MONITOR',
    does: 'The system volume, as the keyboard\'s volume keys move it: the default output\'s level (above 0 also unmutes)',
    path: '/api/system_volume', body: (level) => ({ percent: Math.round(level * 100) }), value: (level) => `${Math.round(level * 100)} %`,
    range: 'percent: 0 … 100; double-click: 70', read: '/api/system_volume → percent (and muted)',
  },
};
/** The HP knob: the level of the M475A headphone feed of the TAP (POST /api/headphones). Why: headphones on Cue/HP. */
export const HP_KNOB: KnobId = {
  id: 'xtm_hp_knob', label: 'HP', cls: 'xtm-hp-knob', api: {
    module: 'XTM-4 HP',
    does: 'The headphones on Cue/HP: the level of the TAP\'s M475A headphone feed (it fades them in, follows them and limits at the ceiling)',
    path: '/api/headphones', body: (level) => ({ level: level }), value: (level) => `${Math.round(level * 100)} %`,
    range: 'level: 0 … 1; double-click: 0.5', read: '/api/headphones → level',
  },
};

/** Each bound knob. Why: one API card resolver serves all knobs. */
const hovered: { k: KnobId; host: MonitorKnobHost; container: HTMLElement }[] = [];
/** Adds a knob to the API card. Why: the first knob registers the one resolver; the next knobs only join the list. */
function hoverKnob(knob: KnobId, host: MonitorKnobHost, container: HTMLElement): void {
  if (!knob.api) return;
  if (!hovered.length) {
    registerApiHover((element): ApiTarget | null => {
      for (const { k: hoveredKnob, host, container } of hovered) {
        if (!element.matches(`#${hoveredKnob.id}`) || !container.contains(element)) continue;
        const api = hoveredKnob.api!, level = snap(host.level());
        return { module: api.module, does: api.does, control: `${hoveredKnob.label} level`, value: api.value(level), range: api.range,
          method: 'POST', path: api.path, body: api.body(level), read: api.read };
      }
      return null;
    });
  }
  hovered.push({ k: knob, host, container });
}

/** Gives the SVG (Scalable Vector Graphics) of the knob. Why: the shell draws it; CSS (Cascading Style Sheets) hides it until the TAP is online (class is-online). */
export function renderMonitorKnob(knob: KnobId = MONITOR_KNOB): string {
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
    const angle = angleOf(fraction);
    const [innerLeft, innerTop] = polar(ARC_RADIUS + 3, angle);
    const [outerLeft, outerTop] = polar(ARC_RADIUS + 6, angle);
    return `<line x1="${innerLeft.toFixed(2)}" y1="${innerTop.toFixed(2)}" x2="${outerLeft.toFixed(2)}" y2="${outerTop.toFixed(2)}"/>`;
  }).join('');
  return `
    <g id="${knob.id}" class="xtm-monitor-knob${knob.cls ? ` ${knob.cls}` : ''}" role="slider" tabindex="0"
       aria-label="${knob.label} level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="70"
       font-family="'Helvetica Neue', Helvetica, Arial, sans-serif">
      <title>${knob.label} level (drag or scroll, double-click for default)</title>
      <defs>
        <radialGradient id="${knob.id}_skirt_grad" cx="40%" cy="32%" r="75%">
          <stop offset="0%" class="mk-skirt-hi"/><stop offset="100%" class="mk-skirt-lo"/>
        </radialGradient>
        <linearGradient id="${knob.id}_body_grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="mk-body-hi"/><stop offset="100%" class="mk-body-lo"/>
        </linearGradient>
        <radialGradient id="${knob.id}_cap_grad" cx="38%" cy="30%" r="80%">
          <stop offset="0%" class="mk-cap-hi"/><stop offset="100%" class="mk-cap-lo"/>
        </radialGradient>
      </defs>
      <circle class="mk-hit" r="30"/>
      <path class="mk-track" d="${arcPath(ARC_RADIUS, -SWEEP, SWEEP)}"/>
      <path class="mk-arc" id="${knob.id}_arc" d=""/>
      <g class="mk-ticks">${ticks}</g>
      <circle class="mk-skirt" r="17" fill="url(#${knob.id}_skirt_grad)"/>
      <g class="mk-rotor" id="${knob.id}_rotor">
        <path class="mk-body" fill="url(#${knob.id}_body_grad)" d="${knurlPath(14, 1.6, 20)}"/>
        <circle class="mk-cap" r="10.5" fill="url(#${knob.id}_cap_grad)"/>
        <path class="mk-glint" d="M -7 -5 A 9 9 0 0 1 4 -9"/>
        <line class="mk-pointer" x1="0" y1="-4" x2="0" y2="-15.5"/>
      </g>
      <text class="mk-label" x="0" y="34" text-anchor="middle">${knob.label}</text>
    </g>`;
}

/** The owner of the level that a knob turns. Why: the knob code does not know the API; the caller gives the level. */
export interface MonitorKnobHost {
  /** Gives the current speaker level, 0..1. */
  level(): number;
  /** Sets the speaker level, 0..1. */
  setLevel(level: number): void;
  /** Tells if the Ward-Beck Audio Tap is reachable. */
  online(): boolean;
  /** The level for a double-click, Enter or Space. */
  defaultLevel: number;
  /** Calls `callback` when the level or the TAP state changes. */
  subscribe?(callback: () => void): void;
}

/** Limits v to 0..1. */
const clamp01 = (level: number): number => Math.max(0, Math.min(1, level));
/** Limits v to 0..1 and rounds it to 0.01. Why: the TAP takes whole percents, and equal values skip a repaint. */
const snap = (level: number): number => Math.round(clamp01(level) * 100) / 100;

/** When the TAP was last seen online (milliseconds), for the 5 seconds grace. */
let lastOnline = 0;
/** Sets html.xtm-knobs-on: on at once while the TAP is online, off only after 5 s without it. */
function knobsOnline(online: boolean): void {
  const now = Date.now();
  if (online) lastOnline = now;
  // a page the TAP served is the TAP's own (localhost:8467): its knobs always show (user, 2026-12-19: "it's local....")
  const on = online || servedByTap() || now - lastOnline < 5000;
  if (document.documentElement.classList.contains('xtm-knobs-on') !== on) document.documentElement.classList.toggle('xtm-knobs-on', on);
}

/**
 * Connects the knob in the XTM (Ward-Beck XTM console) stage to its host: drag, wheel, double-click, keys and the API card.
 *
 * Why: the view builds its SVG again at each change. The events go to the container, so the knob continues to
 * work after a rebuild. sync() paints the copy of the knob that is live now.
 */
export function bindMonitorKnob(container: HTMLElement, host: MonitorKnobHost, knob: KnobId = MONITOR_KNOB): { sync(): void } {
  let shownLevel = -1;
  let shownOnline: boolean | null = null;
  let shownElement: Element | null = null;
  let drag: { y: number; v: number; id: number } | null = null;

  const knobOf = (target: EventTarget | null): Element | null =>
    (target instanceof Element ? target.closest(`#${knob.id}`) : null);

  const paint = (element: Element, level: number): void => {
    const radians = angleOf(level);
    element.querySelector(`#${knob.id}_rotor`)?.setAttribute('transform', `rotate(${radians.toFixed(1)})`);
    element.querySelector(`#${knob.id}_arc`)?.setAttribute('d', arcPath(ARC_RADIUS, -SWEEP, radians));
    const percent = Math.round(level * 100);
    element.setAttribute('aria-valuenow', String(percent));
    element.setAttribute('aria-valuetext', `${percent}%`);
    const title = element.querySelector('title');
    if (title) title.textContent = `${knob.label} level ${percent}% (drag or scroll, double-click for default)`;
  };

  const sync = (): void => {
    // The knobs show by html.xtm-knobs-on, not only by their own class: the view builds its SVG again at each change,
    // and a new copy waited up to 1 s for this poll, so the knobs came and went (user, 2026-12-19: "the monitor and hp
    // show up and disapear"). A short drop of the TAP keeps them: they go after 5 s offline.
    knobsOnline(host.online());
    const element = container.querySelector(`#${knob.id}`);
    if (!element) return;
    const online = host.online();
    const level = drag ? shownLevel : snap(host.level());
    if (element !== shownElement) { shownElement = element; shownOnline = null; shownLevel = -1; }
    if (online !== shownOnline) {
      shownOnline = online;
      element.classList.toggle('is-online', online);
      if (!online && document.activeElement === element) (element as SVGElement).blur();
    }
    if (level !== shownLevel) { shownLevel = level; paint(element, level); }
  };

  const turnTo = (level: number): void => {
    const snappedLevel = snap(level);
    if (snappedLevel === snap(host.level()) && snappedLevel === shownLevel) return;
    host.setLevel(snappedLevel);
    const element = container.querySelector(`#${knob.id}`);
    if (element) { shownLevel = snappedLevel; paint(element, snappedLevel); }
  };

  // The drag law (src/modules/knob-drag.ts): up / down, 200 pixels for the sweep, Shift / Control / a second finger 4× finer.
  container.addEventListener('pointerdown', (pointerEvent: PointerEvent) => {
    const element = knobOf(pointerEvent.target);
    if (!element || pointerEvent.button !== 0) return;
    pointerEvent.stopPropagation();
    // Ctrl-click (⌘ on macOS) sets 0 (see docs/CTRL-CLICK.md).
    if (pointerEvent.ctrlKey || pointerEvent.metaKey) { pointerEvent.preventDefault(); turnTo(0); sync(); return; }
    (element as SVGElement).focus({ preventScroll: true });
    drag = { y: pointerEvent.clientY, v: snap(host.level()), id: pointerEvent.pointerId };
    element.classList.add('is-turning');
    knobDrag(pointerEvent, element, {
      from: drag.v,
      to: (turn) => turnTo(turn),
      end: () => { drag = null; container.querySelector(`#${knob.id}`)?.classList.remove('is-turning'); sync(); },
    });
  });

  container.addEventListener('wheel', (wheelEvent: WheelEvent) => {
    if (!knobOf(wheelEvent.target)) return;
    wheelEvent.preventDefault();
    wheelEvent.stopPropagation();
    const turn = wheelTurn(wheelEvent);
    if (turn) turnTo(host.level() + turn);
  }, { passive: false });

  container.addEventListener('dblclick', (mouseEvent: MouseEvent) => {
    if (!knobOf(mouseEvent.target)) return;
    mouseEvent.preventDefault();
    mouseEvent.stopPropagation();
    turnTo(host.defaultLevel);
  });

  container.addEventListener('keydown', (pointerEvent: KeyboardEvent) => {
    if (!knobOf(pointerEvent.target)) return;
    const level = host.level();
    const step = pointerEvent.shiftKey ? 0.01 : 0.02;
    let next: number | null = null;
    if (pointerEvent.key === 'ArrowUp' || pointerEvent.key === 'ArrowRight') next = level + step;
    else if (pointerEvent.key === 'ArrowDown' || pointerEvent.key === 'ArrowLeft') next = level - step;
    else if (pointerEvent.key === 'PageUp') next = level + 0.1;
    else if (pointerEvent.key === 'PageDown') next = level - 0.1;
    else if (pointerEvent.key === 'Home') next = 0;
    else if (pointerEvent.key === 'End') next = 1;
    else if (pointerEvent.key === 'Enter' || pointerEvent.key === ' ') next = host.defaultLevel;
    if (next === null) return;
    // Stop the global ▲/▼ shortcuts of the panel while the knob has the focus.
    pointerEvent.preventDefault();
    pointerEvent.stopPropagation();
    turnTo(next);
  });

  hoverKnob(knob, host, container);
  host.subscribe?.(sync);
  // The router has no event for each change of the TAP, and the view can build its SVG again. A poll each 1 s finds both.
  setInterval(sync, 1000);
  sync();
  return { sync };
}
