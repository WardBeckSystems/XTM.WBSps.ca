/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The hand controls of the PTZ bucket: the Elma knobs (by the one drag law), the spring-return stick, rocker and
 * faders, and the send throttle they share.
 *
 * Why a separate file: the controls are one job; index.ts lays the modules out and says what each control sends.
 * Taken from SPOG camera-control (controls.ts: the velocity joystick that springs back, the RATE slider; mqtt-axes.ts:
 * zoom / iris) as elements of control only: no picture, no canvas.
 *
 * - A knob is an Elma (insert-panel.ts elmaKnobSvg) turned by knobDrag / wheelTurn (src/modules/knob-drag.ts): drag up
 *   = clockwise, 200 px a sweep, Shift fine, the arrows a step, double-click its default. Orange caps for time (FLY)
 *   and the speed multiplier (RATE).
 * - A spring control (stick, rocker, fader) sends a speed while held: deflection = speed, let go = 0 at once. It sends
 *   again every HOLD_MS while held, so the TAP's deadman (1 s) never stops a held move.
 */

import { knobDrag, wheelTurn } from '../../../src/modules/knob-drag';
import { elmaKnobSvg } from '../../../src/modules/insert-panel';
import type { Cap } from '../../../src/modules/insert-face';

/** The sweep of a knob, degrees each side of the top. */
const SWEEP = 135;
/** A held spring control sends again this often (ms). Why: the TAP's deadman stops a move not refreshed in 1 s. */
const HOLD_MS = 250;
/** The quickest a control sends (ms). Why: a drag gives 60 events a second; the TAP keeps only the latest anyway. */
const SEND_MS = 60;
/** How long a knob ignores the read-back after the hand lets go (ms). Why: the head takes a moment to arrive. */
const SETTLE_MS = 1200;

/** Escapes text for HTML. */
export const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** A throttled sender, with `cancel` to drop what still waits. */
export type Throttled<T> = ((v: T) => void) & { cancel(): void };

/**
 * Calls `f` at most every SEND_MS, always with the newest value, and once more after the last call. `cancel` drops the
 * one waiting. Why: a spring let go must not be followed by a late speed that starts the head again.
 */
export function throttle<T>(f: (v: T) => void): Throttled<T> {
  let last = 0, timer = 0, pending: { v: T } | null = null;
  const t = ((v: T) => {
    const now = performance.now();
    if (now - last >= SEND_MS) { last = now; pending = null; f(v); return; }
    pending = { v };
    if (!timer) timer = window.setTimeout(() => { timer = 0; last = performance.now(); if (pending) f(pending.v); pending = null; }, SEND_MS - (now - last));
  }) as Throttled<T>;
  t.cancel = () => { pending = null; window.clearTimeout(timer); timer = 0; };
  return t;
}

/** What a knob turns: its range, default, step, and where a value goes. */
export interface KnobSpec {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  def: number;
  cap: Cap;
  /** the value as the dot screen beside it says it */
  say: (v: number) => string;
  /** a new value from the hand (sent through a throttle by the caller) */
  set: (v: number) => void;
}

/** Gives the HTML of a knob. Its value is painted by `paintKnob`. */
export function knobHtml(k: KnobSpec): string {
  return `<span class="ptz-knob ir-knob" data-ptz-knob="${k.id}" role="slider" tabindex="0" aria-label="${esc(k.label)}" aria-valuemin="${k.min}" aria-valuemax="${k.max}" title="${esc(`${k.label}: drag up or down, the wheel or the arrows; double-click: ${k.say(k.def)}`)}" style="--rot:${-SWEEP}deg">${elmaKnobSvg(k.cap)}</span>`;
}

/** The knobs a hand holds now (and until SETTLE_MS after): the read-back leaves them alone. */
const held = new Map<string, number>();
/** True when the read-back may move knob `id`. */
export const knobFree = (id: string): boolean => (held.get(id) ?? 0) < performance.now();

/** Shows value `v` on knob `el` (turn and ARIA). */
export function paintKnob(el: HTMLElement, k: KnobSpec, v: number): void {
  const t = (Math.min(k.max, Math.max(k.min, v)) - k.min) / (k.max - k.min);
  const rot = `${(-SWEEP + t * 2 * SWEEP).toFixed(1)}deg`;
  if (el.style.getPropertyValue('--rot') !== rot) el.style.setProperty('--rot', rot);
  el.dataset.v = String(v);
  el.setAttribute('aria-valuenow', String(v));
  el.setAttribute('aria-valuetext', k.say(v));
}

/**
 * Makes the knobs under `root` turn: drag, wheel, arrows, double-click. `specs` gives each by id; `shown` repaints
 * its screen. Why: one listener set for every knob of the bucket.
 */
export function bindKnobs(root: HTMLElement, specs: Map<string, KnobSpec>, shown: (id: string, v: number) => void): void {
  const of = (t: EventTarget | null) => (t as Element | null)?.closest?.<HTMLElement>('[data-ptz-knob]') ?? null;
  const apply = (el: HTMLElement, k: KnobSpec, v: number) => {
    const q = Math.round(Math.min(k.max, Math.max(k.min, v)) / k.step) * k.step;
    const val = +q.toFixed(4);
    if (+(el.dataset.v ?? NaN) === val) return;
    held.set(k.id, performance.now() + SETTLE_MS);
    paintKnob(el, k, val);
    shown(k.id, val);
    k.set(val);
  };
  root.addEventListener('pointerdown', (e) => {
    const el = of(e.target);
    const k = el && specs.get(el.dataset.ptzKnob!);
    if (!el || !k || e.button > 0 || el.closest('.ptz-off')) return;
    const from = (+(el.dataset.v ?? k.def) - k.min) / (k.max - k.min);
    held.set(k.id, Infinity);
    knobDrag(e, el, {
      from: Math.min(1, Math.max(0, from)),
      to: (t) => apply(el, k, k.min + t * (k.max - k.min)),
      end: () => held.set(k.id, performance.now() + SETTLE_MS),
    });
  });
  root.addEventListener('wheel', (e) => {
    const el = of(e.target);
    const k = el && specs.get(el.dataset.ptzKnob!);
    if (!el || !k || el.closest('.ptz-off')) return;
    e.preventDefault();
    const d = wheelTurn(e, k.step / (k.max - k.min));
    if (d) apply(el, k, +(el.dataset.v ?? k.def) + d * (k.max - k.min));
  }, { passive: false });
  root.addEventListener('keydown', (e) => {
    const el = of(e.target);
    const k = el && specs.get(el.dataset.ptzKnob!);
    if (!el || !k) return;
    const dir = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    apply(el, k, +(el.dataset.v ?? k.def) + dir * k.step * (e.shiftKey ? 1 : 5));
  });
  root.addEventListener('dblclick', (e) => {
    const el = of(e.target);
    const k = el && specs.get(el.dataset.ptzKnob!);
    if (el && k) apply(el, k, k.def);
  });
}

/** A spring control: which axes it drives and what it sends. */
export interface SpringSpec {
  /** 'xy' the stick; 'x' the rocker; 'y' a fader */
  axes: 'xy' | 'x' | 'y';
  /** sends the speeds −1 … 1 (x right / in, y up) */
  send: (x: number, y: number) => void;
}

/**
 * Makes element `el` a spring control: drag from its centre for speed, let go and it springs back (and sends 0 at
 * once). The puck (`.ptz-puck` inside) shows the deflection through --x / --y. The arrows drive it while it has focus.
 * Why: the SPOG velocity joystick (#190), the ZOOM rocker (#191), the PED / DOLLY faders (#192).
 */
export function bindSpring(el: HTMLElement, s: SpringSpec): void {
  let x = 0, y = 0, pid = -1, hold = 0;
  /** the arrow keys held now */
  const keys = new Set<string>();
  const sendNow = throttle<[number, number]>(([a, b]) => s.send(a, b));
  const show = () => { el.style.setProperty('--x', x.toFixed(3)); el.style.setProperty('--y', y.toFixed(3)); el.classList.toggle('ptz-held', x !== 0 || y !== 0); };
  const set = (nx: number, ny: number) => {
    x = s.axes === 'y' ? 0 : Math.max(-1, Math.min(1, nx));
    y = s.axes === 'x' ? 0 : Math.max(-1, Math.min(1, ny));
    show();
    sendNow([x, y]);
    window.clearInterval(hold);
    // a held deflection is sent again, so the TAP's deadman does not stop it
    if (x || y) hold = window.setInterval(() => s.send(x, y), HOLD_MS);
  };
  const release = () => {
    window.clearInterval(hold);
    hold = 0;
    if (x === 0 && y === 0) return;
    x = 0; y = 0;
    show();
    sendNow.cancel();
    s.send(0, 0); // at once, not through the throttle: let go is stop (#190: within 100 ms)
  };
  const fromPointer = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    // a small dead zone at the centre, so a resting finger sends nothing
    const dz = (v: number) => (Math.abs(v) < 0.06 ? 0 : (v - Math.sign(v) * 0.06) / 0.94);
    set(dz(((e.clientX - r.left) / r.width) * 2 - 1), dz(-(((e.clientY - r.top) / r.height) * 2 - 1)));
  };
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || el.closest('.ptz-off')) return;
    e.preventDefault();
    pid = e.pointerId;
    try { el.setPointerCapture(pid); } catch { /* the move listener still runs */ }
    el.focus({ preventScroll: true });
    fromPointer(e);
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === pid) fromPointer(e); });
  const up = (e: PointerEvent) => { if (e.pointerId !== pid) return; pid = -1; release(); };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
  el.addEventListener('blur', () => { keys.clear(); release(); });
  // the keyboard: arrows push the stick while held (Shift: slow)
  const fromKeys = (fine: boolean) => {
    const g = fine ? 0.3 : 0.7;
    set((keys.has('ArrowRight') ? g : 0) - (keys.has('ArrowLeft') ? g : 0), (keys.has('ArrowUp') ? g : 0) - (keys.has('ArrowDown') ? g : 0));
    if (!keys.size) release();
  };
  el.addEventListener('keydown', (e) => {
    if (!/^Arrow/.test(e.key) || e.repeat) { if (/^Arrow/.test(e.key)) e.preventDefault(); return; }
    e.preventDefault();
    keys.add(e.key);
    fromKeys(e.shiftKey);
  });
  el.addEventListener('keyup', (e) => {
    if (!keys.delete(e.key)) return;
    e.preventDefault();
    fromKeys(e.shiftKey);
  });
}
