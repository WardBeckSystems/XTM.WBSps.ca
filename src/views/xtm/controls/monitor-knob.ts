/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MONITOR level knob: a small knurled rotary pot beside the INPUT SELECTOR. The HP knob uses the same code.
 * - The knob sets the system volume through the TAP, as the volume keys of the keyboard do. It also follows them.
 * - The knob shows on the panel only while the Ward-Beck Audio Tap (localhost:8467) is online.
 * - Drag up or down, or scroll, to turn it. Double-click for the default. Use the arrow keys when it has the focus.
 * - The colours come from the --mk-* tokens in css/components/monitor-knob.css (one set for each theme).
 *   That file also sets the position of the knob for each theme.
 *
 * Why: the operator must set the monitor level from the panel. The drawing, the input and the API card of
 * the knob are one control, so they are in one file.
 * Used by: app.ts, views/xtm/shell/center-console.ts, views/xtm/controls/index.ts, styleguide/controls.ts.
 */

import { servedByTap } from '../../../core/tap-base';
import { registerApiHover, type ApiTarget } from '../../../app/api-hover';
import { knobDrag, wheelTurn } from '../../../modules/knob-drag';

/** The sweep of the pointer: 0 at -135°, full at +135° (7 o'clock to 5 o'clock). */
const SWEEP = 135;
/** The radius of the level arc around the knob. */
const ARC_R = 22;

/** Gives the angle of the pointer for a level 0..1. Why: the drawing and the input use the same scale. */
const angleOf = (level: number): number => -SWEEP + 2 * SWEEP * Math.max(0, Math.min(1, level));

/** Gives x, y at radius r and angle deg (clockwise from 12 o'clock). Why: the arc and the ticks need points. */
const polar = (r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
};

/** Gives the arc path at radius r from angle a0 to a1 (degrees, clockwise from 12 o'clock). Why: the track and the level arc. */
function arcPath(r: number, a0: number, a1: number): string {
  if (a1 - a0 < 0.5) return '';
  const [x0, y0] = polar(r, a0);
  const [x1, y1] = polar(r, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Gives the outline of a knurled barrel with `count` ribs. Why: the knob body is knurled. */
function knurlPath(r: number, depth: number, count: number): string {
  const n = count * 12;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const rr = r - depth * (0.5 - 0.5 * Math.cos(count * t));
    d += `${i ? 'L' : 'M'} ${(rr * Math.sin(t)).toFixed(2)} ${(-rr * Math.cos(t)).toFixed(2)} `;
  }
  return d + 'Z';
}

/**
 * The API of a knob on the Audio Tap. Why: the API card shows it when the pointer rests on the knob
 * (src/app/api-hover.ts).
 */
export interface KnobApi {
  module: string;
  does: string;
  path: string;
  /** Gives the exact JSON that sets the knob to `level` (0..1). */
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
    path: '/api/system_volume', body: (v) => ({ percent: Math.round(v * 100) }), value: (v) => `${Math.round(v * 100)} %`,
    range: 'percent: 0 … 100; double-click: 70', read: '/api/system_volume → percent (and muted)',
  },
};
/** The HP knob: the level of the M475A headphone feed of the TAP (POST /api/headphones). Why: headphones on Cue/HP. */
export const HP_KNOB: KnobId = {
  id: 'xtm_hp_knob', label: 'HP', cls: 'xtm-hp-knob', api: {
    module: 'XTM-4 HP',
    does: 'The headphones on Cue/HP: the level of the TAP\'s M475A headphone feed (it fades them in, follows them and limits at the ceiling)',
    path: '/api/headphones', body: (v) => ({ level: v }), value: (v) => `${Math.round(v * 100)} %`,
    range: 'level: 0 … 1; double-click: 0.5', read: '/api/headphones → level',
  },
};

/** Each bound knob. Why: one API card resolver serves all knobs. */
const hovered: { k: KnobId; host: MonitorKnobHost; container: HTMLElement }[] = [];
/** Adds a knob to the API card. Why: the first knob registers the one resolver; the next knobs only join the list. */
function hoverKnob(k: KnobId, host: MonitorKnobHost, container: HTMLElement): void {
  if (!k.api) return;
  if (!hovered.length) {
    registerApiHover((el): ApiTarget | null => {
      for (const { k, host, container } of hovered) {
        if (!el.matches(`#${k.id}`) || !container.contains(el)) continue;
        const a = k.api!, v = snap(host.level());
        return { module: a.module, does: a.does, control: `${k.label} level`, value: a.value(v), range: a.range,
          method: 'POST', path: a.path, body: a.body(v), read: a.read };
      }
      return null;
    });
  }
  hovered.push({ k, host, container });
}

/** Gives the SVG of the knob. Why: the shell draws it; CSS hides it until the TAP is online (class is-online). */
export function renderMonitorKnob(k: KnobId = MONITOR_KNOB): string {
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => {
    const a = angleOf(p);
    const [x0, y0] = polar(ARC_R + 3, a);
    const [x1, y1] = polar(ARC_R + 6, a);
    return `<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}"/>`;
  }).join('');
  return `
    <g id="${k.id}" class="xtm-monitor-knob${k.cls ? ` ${k.cls}` : ''}" role="slider" tabindex="0"
       aria-label="${k.label} level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="70"
       font-family="'Helvetica Neue', Helvetica, Arial, sans-serif">
      <title>${k.label} level (drag or scroll, double-click for default)</title>
      <defs>
        <radialGradient id="${k.id}_skirt_grad" cx="40%" cy="32%" r="75%">
          <stop offset="0%" class="mk-skirt-hi"/><stop offset="100%" class="mk-skirt-lo"/>
        </radialGradient>
        <linearGradient id="${k.id}_body_grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="mk-body-hi"/><stop offset="100%" class="mk-body-lo"/>
        </linearGradient>
        <radialGradient id="${k.id}_cap_grad" cx="38%" cy="30%" r="80%">
          <stop offset="0%" class="mk-cap-hi"/><stop offset="100%" class="mk-cap-lo"/>
        </radialGradient>
      </defs>
      <circle class="mk-hit" r="30"/>
      <path class="mk-track" d="${arcPath(ARC_R, -SWEEP, SWEEP)}"/>
      <path class="mk-arc" id="${k.id}_arc" d=""/>
      <g class="mk-ticks">${ticks}</g>
      <circle class="mk-skirt" r="17" fill="url(#${k.id}_skirt_grad)"/>
      <g class="mk-rotor" id="${k.id}_rotor">
        <path class="mk-body" fill="url(#${k.id}_body_grad)" d="${knurlPath(14, 1.6, 20)}"/>
        <circle class="mk-cap" r="10.5" fill="url(#${k.id}_cap_grad)"/>
        <path class="mk-glint" d="M -7 -5 A 9 9 0 0 1 4 -9"/>
        <line class="mk-pointer" x1="0" y1="-4" x2="0" y2="-15.5"/>
      </g>
      <text class="mk-label" x="0" y="34" text-anchor="middle">${k.label}</text>
    </g>`;
}

/** The owner of the level that a knob turns. Why: the knob code does not know the API; the caller gives the level. */
export interface MonitorKnobHost {
  /** Gives the current speaker level, 0..1. */
  level(): number;
  /** Sets the speaker level, 0..1. */
  setLevel(v: number): void;
  /** Tells if the Ward-Beck Audio Tap is reachable. */
  online(): boolean;
  /** The level for a double-click, Enter or Space. */
  defaultLevel: number;
  /** Calls cb when the level or the TAP state changes. */
  subscribe?(cb: () => void): void;
}

/** Limits v to 0..1. */
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
/** Limits v to 0..1 and rounds it to 0.01. Why: the TAP takes whole percents, and equal values skip a repaint. */
const snap = (v: number): number => Math.round(clamp01(v) * 100) / 100;

/** When the TAP was last seen online (ms), for the 5 s grace. */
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
 * Connects the knob in the XTM stage to its host: drag, wheel, double-click, keys and the API card.
 *
 * Why: the view builds its SVG again at each change. The events go to the container, so the knob continues to
 * work after a rebuild. sync() paints the copy of the knob that is live now.
 */
export function bindMonitorKnob(container: HTMLElement, host: MonitorKnobHost, k: KnobId = MONITOR_KNOB): { sync(): void } {
  let shownLevel = -1;
  let shownOnline: boolean | null = null;
  let shownEl: Element | null = null;
  let drag: { y: number; v: number; id: number } | null = null;

  const knobOf = (t: EventTarget | null): Element | null =>
    (t instanceof Element ? t.closest(`#${k.id}`) : null);

  const paint = (el: Element, level: number): void => {
    const a = angleOf(level);
    el.querySelector(`#${k.id}_rotor`)?.setAttribute('transform', `rotate(${a.toFixed(1)})`);
    el.querySelector(`#${k.id}_arc`)?.setAttribute('d', arcPath(ARC_R, -SWEEP, a));
    const pct = Math.round(level * 100);
    el.setAttribute('aria-valuenow', String(pct));
    el.setAttribute('aria-valuetext', `${pct}%`);
    const title = el.querySelector('title');
    if (title) title.textContent = `${k.label} level ${pct}% (drag or scroll, double-click for default)`;
  };

  const sync = (): void => {
    // The knobs show by html.xtm-knobs-on, not only by their own class: the view builds its SVG again at each change,
    // and a new copy waited up to 1 s for this poll, so the knobs came and went (user, 2026-12-19: "the monitor and hp
    // show up and disapear"). A short drop of the TAP keeps them: they go after 5 s offline.
    knobsOnline(host.online());
    const el = container.querySelector(`#${k.id}`);
    if (!el) return;
    const online = host.online();
    const level = drag ? shownLevel : snap(host.level());
    if (el !== shownEl) { shownEl = el; shownOnline = null; shownLevel = -1; }
    if (online !== shownOnline) {
      shownOnline = online;
      el.classList.toggle('is-online', online);
      if (!online && document.activeElement === el) (el as SVGElement).blur();
    }
    if (level !== shownLevel) { shownLevel = level; paint(el, level); }
  };

  const turnTo = (v: number): void => {
    const lvl = snap(v);
    if (lvl === snap(host.level()) && lvl === shownLevel) return;
    host.setLevel(lvl);
    const el = container.querySelector(`#${k.id}`);
    if (el) { shownLevel = lvl; paint(el, lvl); }
  };

  // The drag law (src/modules/knob-drag.ts): up / down, 200 px for the sweep, Shift / Ctrl / a second finger 4× finer.
  container.addEventListener('pointerdown', (e: PointerEvent) => {
    const el = knobOf(e.target);
    if (!el || e.button !== 0) return;
    e.stopPropagation();
    // Ctrl-click (⌘ on macOS) sets 0 (see docs/CTRL-CLICK.md).
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); turnTo(0); sync(); return; }
    (el as SVGElement).focus({ preventScroll: true });
    drag = { y: e.clientY, v: snap(host.level()), id: e.pointerId };
    el.classList.add('is-turning');
    knobDrag(e, el, {
      from: drag.v,
      to: (t) => turnTo(t),
      end: () => { drag = null; container.querySelector(`#${k.id}`)?.classList.remove('is-turning'); sync(); },
    });
  });

  container.addEventListener('wheel', (e: WheelEvent) => {
    if (!knobOf(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    const d = wheelTurn(e);
    if (d) turnTo(host.level() + d);
  }, { passive: false });

  container.addEventListener('dblclick', (e: MouseEvent) => {
    if (!knobOf(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    turnTo(host.defaultLevel);
  });

  container.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!knobOf(e.target)) return;
    const v = host.level();
    const step = e.shiftKey ? 0.01 : 0.02;
    let next: number | null = null;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') next = v + step;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') next = v - step;
    else if (e.key === 'PageUp') next = v + 0.1;
    else if (e.key === 'PageDown') next = v - 0.1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = 1;
    else if (e.key === 'Enter' || e.key === ' ') next = host.defaultLevel;
    if (next === null) return;
    // Stop the global ▲/▼ shortcuts of the panel while the knob has the focus.
    e.preventDefault();
    e.stopPropagation();
    turnTo(next);
  });

  hoverKnob(k, host, container);
  host.subscribe?.(sync);
  // The router has no event for each change of the TAP, and the view can build its SVG again. A poll each 1 s finds both.
  setInterval(sync, 1000);
  sync();
  return { sync };
}
