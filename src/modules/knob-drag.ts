/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The one knob drag law of the XTM (Ward-Beck XTM console): how a hand (mouse, pen or finger) turns every knob. It maps input to a turn; it
 * never changes what a knob stores.
 *
 * Why: each rack had its own copy (160 pixels a sweep here, 14 pixels a step there, 3 pixels a decibel, a drag round on the wheels,
 * native sliders that jumped to the finger), and every knob was poor on a touch screen and too quick with the mouse
 * (user, 2026-12-13, with a picture of the DR knob: drag the knob up and down with a finger, more movement for a
 * change, finer). The law (docs/DESIGN.md "Knobs: one drag law"):
 * - Vertical drag: up turns clockwise, down anticlockwise, for mouse, pen and touch. Sideways movement is ignored.
 * - The full sweep is KNOB_SWEEP_PX (200 pixels); a stepped knob (a selector, a detented switch) moves one step for each
 *   KNOB_STEP_PX (24 pixels), counted from where it last stepped, so it never chatters on the edge.
 * - Fine: Shift or Control held, or a second finger resting anywhere: KNOB_FINE (4×) finer.
 * - A press does not turn it: the turn counts only after KNOB_SLOP_PX of vertical movement, from where it is then.
 *   A tap changes nothing, and nothing jumps to the finger.
 * - The wheel: one notch is 1 % of the range (a quarter of that fine), or one step of a stepped knob.
 * - Touch: touch-action none on the knobs only (the page still scrolls elsewhere), pointer capture, pointercancel ends
 *   the drag like pointerup, and a double tap is a double-click (the knob's own reset to its default).
 * - The keys stay each knob's own (the arrows a step).
 *
 * Used by: src/modules/insert-rack.ts, src/app/settings-modules.ts, src/views/xtm/runtime/pointer.ts (DR / McCurdy),
 * src/views/xtm/controls/monitor-knob.ts, src/modules/venue/view.ts, src/modules/logic/index.ts, the module views
 * (Browser, COMS, Generators, Monitor, P160, PLACE.STAGE, PreMix, Sprockets, Stream-Deck), and installKnobLaw (the
 * Elma range knobs of the AMS-81, M470F, A566, matrix, cinema processor and loudspeakers; ctrl-reset.ts starts it).
 */

/** The drag in CSS (Cascading Style Sheets) pixels for the whole sweep of a knob. Why: the law (user, 2026-12-13: finer, more movement). */
export const KNOB_SWEEP_PX = 200;
/** The drag in CSS pixels for one step of a stepped knob. Why: the law. */
export const KNOB_STEP_PX = 24;
/** How much finer the fine mode is (Shift, Control, or a second finger). Why: the law. */
export const KNOB_FINE = 4;
/** The vertical movement in CSS pixels before a press becomes a turn. Why: a tap must not change the value. */
export const KNOB_SLOP_PX = 4;
/** One wheel notch of a smooth knob: a fraction of its range. Why: the law (1/100 of the range). */
export const KNOB_WHEEL = 0.01;

/**
 * Everything that is a knob to the page-wide hooks: touch-action none, the double tap. Why: one list, kept beside the
 * law (ctrl-reset.ts has its own list for CONTROL + click, which also takes the faders).
 */
export const KNOB_SELECTOR = [
  '.ir-knob', '.wr-pan', '[data-bw-level]', '.xtm-monitor-knob', '#instrument-knob', '#mccurdy-vintage-knob-assembly',
  '.wbs-vintage-knob', '.mccurdy-knob', '.wr-hp-wheel', '.sd-knob', '.sd-wheel', '.lg-wheel',
].join(', ');

/** The Elma knobs: an invisible <input type=range> over the turning art. Why: installKnobLaw drives them by the law. */
const RANGE_KNOB = '.wr-pan input[type="range"]';

/** The touch pointers down now, anywhere on the page. Why: a second finger resting is the fine mode. */
const touches = new Set<number>();

/** What a knob drag turns. */
export interface KnobTurn {
  /**
   * The positions of a stepped knob (2 or more; Infinity: an endless encoder that sends steps). Left out: a smooth
   * knob, whose value is a place 0 … 1 of its sweep.
   */
  steps?: number;
  /** The whole turns of a multi-turn pot end to end (the SENS's 5): its sweep that many times as long. */
  turns?: number;
  /** A smooth knob that has no ends (an endless wheel): its place is not held in 0 … 1. */
  endless?: boolean;
  /** Where it is when the press lands: the place 0 … 1, or the step index (0 for an endless encoder). */
  from: number;
  /** Turns it: `v` the new place (or index), `d` the change since the last call. Called only on a change. */
  to(v: number, d: number): void;
  /** The press became a turn (past the slop). */
  start?(): void;
  /** The hand let go; `moved`: it turned. */
  end?(moved: boolean): void;
}

/** True when the turn is fine now: Shift or Control (⌘), or another finger resting. Why: the law's fine mode. */
export const knobFine = (e: MouseEvent): boolean =>
  e.shiftKey || e.ctrlKey || e.metaKey || [...touches].some((id) => id !== (e as PointerEvent).pointerId);

/**
 * Turns a knob by the law from its press `e` until the hand lets go. The caller has found the knob and checked that it
 * may turn; this takes the pointer (capture), and calls `k.to` on each change.
 *
 * Why: every knob of the XTM turns the same way (see the file's header).
 */
export function knobDrag(e: PointerEvent, el: Element, k: KnobTurn): void {
  installKnobLaw();
  e.preventDefault(); // no text selection, no compatibility mouse events (a native range does not move)
  const pid = e.pointerId;
  try { el.setPointerCapture(pid); } catch { /* the window listeners carry the drag */ }
  const stepped = k.steps !== undefined;
  const lo = k.endless || k.steps === Infinity ? -Infinity : 0;
  const hi = k.endless || k.steps === Infinity ? Infinity : stepped ? Math.max(0, k.steps! - 1) : 1;
  let y = e.clientY, moved = false;
  let at = k.from; // the value last sent (index or place)
  let pos = Math.min(hi, Math.max(lo, k.from)); // where the hand has it, in steps or places
  const move = (m: PointerEvent) => {
    if (m.pointerId !== pid) return;
    if (!moved) {
      if (Math.abs(m.clientY - y) < KNOB_SLOP_PX) return;
      moved = true;
      y = m.clientY; // the turn counts from here: nothing jumps
      k.start?.();
      return;
    }
    const dy = y - m.clientY; // up = clockwise
    y = m.clientY;
    if (!dy) return;
    const px = (stepped ? KNOB_STEP_PX : KNOB_SWEEP_PX * (k.turns ?? 1)) * (knobFine(m) ? KNOB_FINE : 1);
    pos = Math.min(hi, Math.max(lo, pos + dy / px));
    if (stepped) {
      // A step for each whole step of travel from where it last stepped: a hand resting on the edge does not chatter.
      const n = Math.trunc(pos - at + Math.sign(pos - at) * 1e-9); // 1e-9: whole steps of float travel count
      if (n) { at += n; k.to(at, n); }
    } else if (pos !== at) { const d = pos - at; at = pos; k.to(pos, d); }
  };
  const up = (m: PointerEvent) => {
    if (m.pointerId !== pid) return;
    removeEventListener('pointermove', move, true);
    removeEventListener('pointerup', up, true);
    removeEventListener('pointercancel', up, true);
    if (moved) {
      // A turn is not a click: eat the click that follows it.
      const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', eat, true), 0);
    }
    k.end?.(moved);
  };
  addEventListener('pointermove', move, true);
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
}

/** The wheel's travel not yet a notch (a touch pad sends small deltas), and when it last came. */
let wheelAcc = 0, wheelAt = 0;
/**
 * Gives the whole notches of a wheel event, + = up (clockwise). A mouse notch is one; a touch pad's small deltas add up
 * (50 pixels a notch). Shift + wheel arrives sideways (deltaX) and counts the same.
 *
 * Why: the law's wheel: one notch, one small step.
 */
export function wheelNotches(e: WheelEvent): number {
  const raw = e.deltaY || e.deltaX;
  const px = e.deltaMode === 1 ? raw * 33 : e.deltaMode === 2 ? raw * 100 : raw;
  if (e.timeStamp - wheelAt > 300) wheelAcc = 0;
  wheelAt = e.timeStamp;
  if (Math.abs(px) >= 50) { wheelAcc = 0; return -Math.sign(px); }
  wheelAcc += px;
  const n = Math.trunc(wheelAcc / 50);
  wheelAcc -= n * 50;
  return n ? -n : 0;
}

/**
 * Gives the change of place (of 0 … 1) for a wheel event on a smooth knob: 1 % a notch (fine: a quarter), at least
 * `quantum` (the knob's own smallest step as a place, so a notch always moves it).
 *
 * Why: the law's wheel.
 */
export const wheelTurn = (e: WheelEvent, quantum = 0): number =>
  wheelNotches(e) * Math.max(quantum, knobFine(e) ? KNOB_WHEEL / KNOB_FINE : KNOB_WHEEL);

/**
 * Gives the positions of a linear knob whose step leaves 12 or fewer (a detented switch: a word knob, a 5-way TYPE),
 * else undefined (a smooth knob).
 *
 * Why: the law's stepped knobs move a step for each KNOB_STEP_PX; a smooth one sweeps in KNOB_SWEEP_PX.
 */
export function knobPositions(c: { min: number; max: number; step?: number; log?: boolean }): number | undefined {
  if (c.log || !c.step || !(c.max > c.min)) return undefined;
  const n = (c.max - c.min) / c.step + 1;
  return n <= 12 && Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : undefined;
}

/** A knob's travel as the panel kit gives it (minimum, maximum, step, log). */
export interface KnobRange { min: number; max: number; step?: number; log?: boolean }

/**
 * Drags a panel-kit knob whose place is `t0` (0 … 1): a smooth one by place, a detented one (knobPositions) by step;
 * `turn(t)` gets the new place either way. Why: most racks turn their knobs by place (toT / fromT); one call each.
 */
export function knobDragT(e: PointerEvent, el: Element, c: KnobRange, t0: number, turn: (t: number) => void, end?: (moved: boolean) => void): void {
  const n = knobPositions(c);
  if (n) knobDrag(e, el, { steps: n, from: Math.round(t0 * (n - 1)), to: (i) => turn(i / (n - 1)), end });
  else knobDrag(e, el, { from: t0, to: turn, end });
}

/** Gives the change of place for a wheel event on a panel-kit knob: a step of a detented one, else wheelTurn. */
export function wheelT(e: WheelEvent, c: KnobRange): number {
  const n = knobPositions(c);
  if (n) return wheelNotches(e) / (n - 1);
  return wheelTurn(e, c.step && !c.log && c.max > c.min ? c.step / (c.max - c.min) : 0);
}

/** Gives the range under a knob element for the double tap's double-click (as ctrl-reset.ts does). */
const resetTarget = (k: Element): Element => k.querySelector('input[type="range"]') ?? k;

/** Sets an Elma range to place `t` (snapped to its step); sends input. Why: the law drives the native range. */
function rangeTo(r: HTMLInputElement, t: number): void {
  const min = +r.min || 0, max = r.max === '' ? 100 : +r.max, step = +r.step || 1;
  const v = Math.min(max, Math.max(min, Math.round((min + t * (max - min) - min) / step) * step + min));
  const s = String(+v.toFixed(6));
  if (r.value === s) return;
  r.value = s;
  r.dispatchEvent(new Event('input', { bubbles: true }));
}
/** The place 0 … 1 of a range. */
const rangeT = (r: HTMLInputElement): number => { const min = +r.min || 0, max = r.max === '' ? 100 : +r.max; return max > min ? (+r.value - min) / (max - min) : 0; };

/**
 * Starts the page-wide hooks of the law, once: touch-action none on the knobs, the finger count of the fine mode, the
 * Elma range knobs (drag, wheel, no native slide), and the double tap as a double-click.
 *
 * Why: the Elma knobs are native ranges that slid sideways and jumped to the finger; a finger's double tap gives no
 * double-click. ctrl-reset.ts (installControlReset, the page-wide knob hook) calls it; knobDrag calls it too.
 */
export function installKnobLaw(): void {
  if (typeof window === 'undefined' || (window as any).__wbsKnobLaw) return;
  (window as any).__wbsKnobLaw = true;
  // touch-action none on the knobs only, so the page still scrolls under a finger elsewhere.
  const css = document.createElement('style');
  css.id = 'wbs-knob-law';
  css.textContent = `:is(${KNOB_SELECTOR}), ${RANGE_KNOB} { touch-action: none; }\n${RANGE_KNOB} { cursor: ns-resize; }`;
  document.head.append(css);
  // The fingers down now (the fine mode).
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touches.add(e.pointerId); }, true);
  for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, (e) => touches.delete(e.pointerId), true);
  // An Elma range: a finger must not slide it natively (Chrome drives a range from touch events of its own).
  addEventListener('touchstart', (e) => { if ((e.target as Element | null)?.closest?.(RANGE_KNOB)) e.preventDefault(); }, { capture: true, passive: false });
  addEventListener('pointerdown', (e) => {
    const r = (e.target as Element | null)?.closest?.<HTMLInputElement>(RANGE_KNOB);
    if (!r || e.button > 0 || e.ctrlKey || e.metaKey) return; // CONTROL + click is ctrl-reset's
    if (r.disabled) { e.preventDefault(); return; }
    r.focus({ preventScroll: true });
    knobDrag(e, r, {
      turns: +(r.dataset.turns ?? 1) || 1, // a multi-turn pot (data-turns)
      from: rangeT(r),
      to: (t) => rangeTo(r, t),
      end: (moved) => { if (moved) r.dispatchEvent(new Event('change', { bubbles: true })); },
    });
  }, true);
  addEventListener('wheel', (e) => {
    const r = (e.target as Element | null)?.closest?.<HTMLInputElement>(RANGE_KNOB);
    if (!r || r.disabled) return;
    e.preventDefault();
    const span = (r.max === '' ? 100 : +r.max) - (+r.min || 0);
    const d = wheelTurn(e, span > 0 ? (+r.step || 1) / span : 0);
    if (!d) return;
    rangeTo(r, Math.min(1, Math.max(0, rangeT(r) + d)));
    r.dispatchEvent(new Event('change', { bubbles: true }));
  }, { capture: true, passive: false });
  // The double tap (a finger or a pen): two taps on one knob within 400 milliseconds are its double-click (its reset). A native
  // double-click that might follow is eaten, so the reset runs once.
  let down: { id: number; k: Element; x: number; y: number; t: number } | null = null;
  let last: { k: Element; x: number; y: number; t: number } | null = null;
  let madeAt = 0;
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const k = (e.target as Element | null)?.closest?.(KNOB_SELECTOR);
    down = k ? { id: e.pointerId, k, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  }, true);
  addEventListener('pointerup', (e) => {
    const d = down;
    if (!d || d.id !== e.pointerId) return;
    down = null;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > KNOB_SLOP_PX * 2 || e.timeStamp - d.t > 350) { last = null; return; }
    if (last && last.k === d.k && d.t - last.t < 400 && Math.hypot(d.x - last.x, d.y - last.y) < 30) {
      last = null;
      madeAt = performance.now();
      resetTarget(d.k).dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, detail: 2 }));
    } else last = { k: d.k, x: d.x, y: d.y, t: e.timeStamp };
  }, true);
  addEventListener('pointercancel', () => { down = null; }, true);
  addEventListener('dblclick', (e) => { if (e.isTrusted && performance.now() - madeAt < 700) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}
