/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The hand controls of the PTZ (Pan-Tilt-Zoom) bucket: the Elma knobs (by the one drag law), the spring-return stick, rocker and
 * faders, and the send throttle they share.
 *
 * Why a separate file: the controls are one job; index.ts lays the modules out and says what each control sends.
 * Taken from SPOG (Like.audio SPOG) camera-control (controls.ts: the velocity joystick that springs back, the RATE slider; mqtt-axes.ts:
 * zoom / iris) as elements of control only: no picture, no canvas.
 *
 * - A knob is an Elma (insert-panel.ts elmaKnobSvg) turned by knobDrag / wheelTurn (src/modules/knob-drag.ts): drag up
 *   = clockwise, 200 pixels a sweep, Shift fine, the arrows a step, double-click its default. Orange caps for time (FLY)
 *   and the speed multiplier (RATE).
 * - A spring control (stick, rocker, fader) sends a speed while held: deflection = speed, let go = 0 at once. It sends
 *   again every HOLD_MS while held, so the TAP's deadman (1 s) never stops a held move.
 */

import { knobDrag, wheelTurn } from '../../../src/modules/knob-drag';
import { elmaKnobSvg } from '../../../src/modules/insert-panel';
import type { Cap } from '../../../src/modules/insert-face';

/** The sweep of a knob, degrees each side of the top. */
const SWEEP = 135;
/** A held spring control sends again this often (milliseconds). Why: the TAP's deadman stops a move not refreshed in 1 second. */
const HOLD_MILLISECONDS = 250;
/** The quickest a control sends (milliseconds). Why: a drag gives 60 events a second; the TAP keeps only the latest anyway. */
const SEND_MILLISECONDS = 60;
/** How long a knob ignores the read-back after the hand lets go (milliseconds). Why: the head takes a moment to arrive. */
const SETTLE_MILLISECONDS = 1200;

/** Escapes text for HTML (HyperText Markup Language). */
export const escapeHtml = (text: unknown): string =>
  String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** A throttled sender, with `cancel` to drop what still waits. */
export type Throttled<Value> = ((value: Value) => void) & { cancel(): void };

/**
 * Calls `f` at most every SEND_MS, always with the newest value, and once more after the last call. `cancel` drops the
 * one waiting. Why: a spring let go must not be followed by a late speed that starts the head again.
 */
export function throttle<Value>(send: (value: Value) => void): Throttled<Value> {
  let last = 0, timer = 0, pending: { value: Value } | null = null;
  const throttled = ((value: Value) => {
    const now = performance.now();
    if (now - last >= SEND_MILLISECONDS) { last = now; pending = null; send(value); return; }
    pending = { value: value };
    if (!timer) timer = window.setTimeout(() => { timer = 0; last = performance.now(); if (pending) send(pending.value); pending = null; }, SEND_MILLISECONDS - (now - last));
  }) as Throttled<Value>;
  throttled.cancel = () => { pending = null; window.clearTimeout(timer); timer = 0; };
  return throttled;
}

/** What a knob turns: its range, default, step, and where a value goes. */
export interface KnobSpecification {
  id: string;
  label: string;
  minimum: number;
  maximum: number;
  step: number;
  defaultValue: number;
  cap: Cap;
  /** the value as the dot screen beside it says it */
  say: (value: number) => string;
  /** a new value from the hand (sent through a throttle by the caller) */
  set: (value: number) => void;
}

/** Gives the HTML of a knob. Its value is painted by `paintKnob`. */
export function knobHtml(knob: KnobSpecification): string {
  return `<span class="ptz-knob ir-knob" data-ptz-knob="${knob.id}" role="slider" tabindex="0" aria-label="${escapeHtml(knob.label)}" aria-valuemin="${knob.minimum}" aria-valuemax="${knob.maximum}" title="${escapeHtml(`${knob.label}: drag up or down, the wheel or the arrows; double-click: ${knob.say(knob.defaultValue)}`)}" style="--rot:${-SWEEP}deg">${elmaKnobSvg(knob.cap)}</span>`;
}

/** The knobs a hand holds now (and until SETTLE_MS after): the read-back leaves them alone. */
const held = new Map<string, number>();
/** True when the read-back may move knob `id`. */
export const knobFree = (id: string): boolean => (held.get(id) ?? 0) < performance.now();

/** Shows value `v` on knob `el` (turn and ARIA). */
export function paintKnob(knobElement: HTMLElement, knob: KnobSpecification, value: number): void {
  const fraction = (Math.min(knob.maximum, Math.max(knob.minimum, value)) - knob.minimum) / (knob.maximum - knob.minimum);
  const rotation = `${(-SWEEP + fraction * 2 * SWEEP).toFixed(1)}deg`;
  if (knobElement.style.getPropertyValue('--rot') !== rotation) knobElement.style.setProperty('--rot', rotation);
  knobElement.dataset.v = String(value);
  knobElement.setAttribute('aria-valuenow', String(value));
  knobElement.setAttribute('aria-valuetext', knob.say(value));
}

/**
 * Makes the knobs under `root` turn: drag, wheel, arrows, double-click. `specs` gives each by id; `shown` repaints
 * its screen. Why: one listener set for every knob of the bucket.
 */
export function bindKnobs(root: HTMLElement, specifications: Map<string, KnobSpecification>, shown: (id: string, value: number) => void): void {
  const knobOf = (target: EventTarget | null) => (target as Element | null)?.closest?.<HTMLElement>('[data-ptz-knob]') ?? null;
  const apply = (knobElement: HTMLElement, knob: KnobSpecification, value: number) => {
    const quantised = Math.round(Math.min(knob.maximum, Math.max(knob.minimum, value)) / knob.step) * knob.step;
    const rounded = +quantised.toFixed(4);
    if (+(knobElement.dataset.v ?? NaN) === rounded) return;
    held.set(knob.id, performance.now() + SETTLE_MILLISECONDS);
    paintKnob(knobElement, knob, rounded);
    shown(knob.id, rounded);
    knob.set(rounded);
  };
  root.addEventListener('pointerdown', (pointerEvent) => {
    const knobElement = knobOf(pointerEvent.target);
    const knob = knobElement && specifications.get(knobElement.dataset.ptzKnob!);
    if (!knobElement || !knob || pointerEvent.button > 0 || knobElement.closest('.ptz-off')) return;
    const from = (+(knobElement.dataset.v ?? knob.defaultValue) - knob.minimum) / (knob.maximum - knob.minimum);
    held.set(knob.id, Infinity);
    knobDrag(pointerEvent, knobElement, {
      from: Math.min(1, Math.max(0, from)),
      to: (turn) => apply(knobElement, knob, knob.minimum + turn * (knob.maximum - knob.minimum)),
      end: () => held.set(knob.id, performance.now() + SETTLE_MILLISECONDS),
    });
  });
  root.addEventListener('wheel', (wheelEvent) => {
    const knobElement = knobOf(wheelEvent.target);
    const knob = knobElement && specifications.get(knobElement.dataset.ptzKnob!);
    if (!knobElement || !knob || knobElement.closest('.ptz-off')) return;
    wheelEvent.preventDefault();
    const turnDelta = wheelTurn(wheelEvent, knob.step / (knob.maximum - knob.minimum));
    if (turnDelta) apply(knobElement, knob, +(knobElement.dataset.v ?? knob.defaultValue) + turnDelta * (knob.maximum - knob.minimum));
  }, { passive: false });
  root.addEventListener('keydown', (keyEvent) => {
    const knobElement = knobOf(keyEvent.target);
    const knob = knobElement && specifications.get(knobElement.dataset.ptzKnob!);
    if (!knobElement || !knob) return;
    const direction = keyEvent.key === 'ArrowUp' || keyEvent.key === 'ArrowRight' ? 1 : keyEvent.key === 'ArrowDown' || keyEvent.key === 'ArrowLeft' ? -1 : 0;
    if (!direction) return;
    keyEvent.preventDefault();
    apply(knobElement, knob, +(knobElement.dataset.v ?? knob.defaultValue) + direction * knob.step * (keyEvent.shiftKey ? 1 : 5));
  });
  root.addEventListener('dblclick', (doubleClickEvent) => {
    const knobElement = knobOf(doubleClickEvent.target);
    const knob = knobElement && specifications.get(knobElement.dataset.ptzKnob!);
    if (knobElement && knob) apply(knobElement, knob, knob.defaultValue);
  });
}

/** A spring control: which axes it drives and what it sends. */
export interface SpringSpecification {
  /** 'xy' the stick; 'x' the rocker; 'y' a fader */
  axes: 'xy' | 'x' | 'y';
  /** sends the speeds −1 … 1 (x right / in, y up) */
  send: (horizontal: number, vertical: number) => void;
}

/**
 * Makes element `springElement` a spring control: drag from its centre for speed, let go and it springs back (and sends 0 at
 * once). The puck (`.ptz-puck` inside) shows the deflection through --x / --y. The arrows drive it while it has focus.
 * Why: the SPOG velocity joystick (#190), the ZOOM rocker (#191), the pedestal and dolly faders (#192).
 */
export function bindSpring(springElement: HTMLElement, spring: SpringSpecification): void {
  let horizontal = 0, vertical = 0, pointerId = -1, holdTimer = 0;
  /** the arrow keys held now */
  const keys = new Set<string>();
  const sendNow = throttle<[number, number]>(([horizontalSpeed, verticalSpeed]) => spring.send(horizontalSpeed, verticalSpeed));
  const show = () => { springElement.style.setProperty('--x', horizontal.toFixed(3)); springElement.style.setProperty('--y', vertical.toFixed(3)); springElement.classList.toggle('ptz-held', horizontal !== 0 || vertical !== 0); };
  const set = (newHorizontal: number, newVertical: number) => {
    horizontal = spring.axes === 'y' ? 0 : Math.max(-1, Math.min(1, newHorizontal));
    vertical = spring.axes === 'x' ? 0 : Math.max(-1, Math.min(1, newVertical));
    show();
    sendNow([horizontal, vertical]);
    window.clearInterval(holdTimer);
    // a held deflection is sent again, so the TAP's deadman does not stop it
    if (horizontal || vertical) holdTimer = window.setInterval(() => spring.send(horizontal, vertical), HOLD_MILLISECONDS);
  };
  const release = () => {
    window.clearInterval(holdTimer);
    holdTimer = 0;
    if (horizontal === 0 && vertical === 0) return;
    horizontal = 0; vertical = 0;
    show();
    sendNow.cancel();
    spring.send(0, 0); // at once, not through the throttle: let go is stop (#190: within 100 milliseconds)
  };
  const fromPointer = (pointerEvent: PointerEvent) => {
    const bounds = springElement.getBoundingClientRect();
    // a small dead zone at the centre, so a resting finger sends nothing
    const deadZone = (deflection: number) => (Math.abs(deflection) < 0.06 ? 0 : (deflection - Math.sign(deflection) * 0.06) / 0.94);
    set(deadZone(((pointerEvent.clientX - bounds.left) / bounds.width) * 2 - 1), deadZone(-(((pointerEvent.clientY - bounds.top) / bounds.height) * 2 - 1)));
  };
  springElement.style.touchAction = 'none';
  springElement.addEventListener('pointerdown', (pointerEvent) => {
    if (pointerEvent.button > 0 || springElement.closest('.ptz-off')) return;
    pointerEvent.preventDefault();
    pointerId = pointerEvent.pointerId;
    try { springElement.setPointerCapture(pointerId); } catch { /* the move listener still runs */ }
    springElement.focus({ preventScroll: true });
    fromPointer(pointerEvent);
  });
  springElement.addEventListener('pointermove', (pointerEvent) => { if (pointerEvent.pointerId === pointerId) fromPointer(pointerEvent); });
  const up = (pointerEvent: PointerEvent) => { if (pointerEvent.pointerId !== pointerId) return; pointerId = -1; release(); };
  springElement.addEventListener('pointerup', up);
  springElement.addEventListener('pointercancel', up);
  springElement.addEventListener('lostpointercapture', up);
  springElement.addEventListener('blur', () => { keys.clear(); release(); });
  // the keyboard: arrows push the stick while held (Shift: slow)
  const fromKeys = (fine: boolean) => {
    const speed = fine ? 0.3 : 0.7;
    set((keys.has('ArrowRight') ? speed : 0) - (keys.has('ArrowLeft') ? speed : 0), (keys.has('ArrowUp') ? speed : 0) - (keys.has('ArrowDown') ? speed : 0));
    if (!keys.size) release();
  };
  springElement.addEventListener('keydown', (keyEvent) => {
    if (!/^Arrow/.test(keyEvent.key) || keyEvent.repeat) { if (/^Arrow/.test(keyEvent.key)) keyEvent.preventDefault(); return; }
    keyEvent.preventDefault();
    keys.add(keyEvent.key);
    fromKeys(keyEvent.shiftKey);
  });
  springElement.addEventListener('keyup', (keyEvent) => {
    if (!keys.delete(keyEvent.key)) return;
    keyEvent.preventDefault();
    fromKeys(keyEvent.shiftKey);
  });
}
