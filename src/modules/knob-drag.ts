/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The one knob drag law of the XTM (Ward-Beck XTM console): how a hand (mouse, pen or finger) turns every knob. It maps input to a turn; it
 * never changes what a knob stores.
 *
 * Why: each rack had its own copy (160 pixels a sweep here, 14 pixels a step there, 3 pixels a decibel, a drag round on the wheels,
 * native sliders that jumped to the finger), and every knob was poor on a touch screen and too quick with the mouse
 * (user, 2026-12-13, with a picture of the DR knob: drag the knob up and down with a finger, more movement for a
 * change, finer). The law (docs/DESIGN.md "Knobs: one drag law"):
 * - Drag up or right turns clockwise, down or left anticlockwise, for mouse, pen and touch; the two ways add up
 *   (user, 2026-12-25: "when I click and drpo right it should go up drap up and it should go up in volume... this is
 *   the same for all knobs").
 * - The full sweep is KNOB_SWEEP_PIXELS (200 pixels); a stepped knob (a selector, a detented switch) moves one step for each
 *   KNOB_STEP_PIXELS (24 pixels), counted from where it last stepped, so it never chatters on the edge.
 * - Fine: Shift or Control held, or a second finger resting anywhere: KNOB_FINE (4×) finer.
 * - A press does not turn it: the turn counts only after KNOB_SLOP_PIXELS of movement, from where it is then.
 *   A tap changes nothing, and nothing jumps to the finger. A click that did not turn shows a − and a + key
 *   (knob-step-keys.ts), so that every knob also turns with single clicks.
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

import { openKnobStepKeys } from './knob-step-keys';
import { installTouchBar, openTouchBar } from './touch-bar';

/** The drag in CSS (Cascading Style Sheets) pixels for the whole sweep of a knob. Why: the law (user, 2026-12-13: finer, more movement). */
export const KNOB_SWEEP_PIXELS = 200;
/** The drag in CSS pixels for one step of a stepped knob. Why: the law. */
export const KNOB_STEP_PIXELS = 24;
/** How much finer the fine mode is (Shift, Control, or a second finger). Why: the law. */
export const KNOB_FINE = 4;
/** The vertical movement in CSS pixels before a press becomes a turn. Why: a tap must not change the value. */
export const KNOB_SLOP_PIXELS = 4;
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
  /** False: a click on this knob already does something else, so it shows no − and + keys. */
  tapKeys?: boolean;
  /** The smallest step of a smooth knob, as a place: one click of − or + moves it at least this far. */
  quantum?: number;
  /** A smooth knob that has no ends (an endless wheel): its place is not held in 0 … 1. */
  endless?: boolean;
  /** Where it is when the press lands: the place 0 … 1, or the step index (0 for an endless encoder). */
  from: number;
  /** Turns it: `v` the new place (or index), `d` the change since the last call. Called only on a change. */
  to(place: number, change: number): void;
  /** The press became a turn (past the slop). */
  start?(): void;
  /** The hand let go; `moved`: it turned. */
  end?(moved: boolean): void;
  /** The control's reset for a finger's double tap on the touch bar. Left out: the knob gets a double-click, which is its reset. */
  reset?(): void;
}

/** True when the turn is fine now: Shift or Control (⌘), or another finger resting. Why: the law's fine mode. */
export const knobFine = (mouseEvent: MouseEvent): boolean =>
  mouseEvent.shiftKey || mouseEvent.ctrlKey || mouseEvent.metaKey || [...touches].some((id) => id !== (mouseEvent as PointerEvent).pointerId);

/**
 * Turns a knob by the law from its press `e` until the hand lets go. The caller has found the knob and checked that it
 * may turn; this takes the pointer (capture), and calls `k.to` on each change.
 *
 * Why: every knob of the XTM turns the same way (see the file's header).
 */
export function knobDrag(pointerEvent: PointerEvent, knobElement: Element, turn: KnobTurn): void {
  installKnobLaw();
  pointerEvent.preventDefault(); // no text selection, no compatibility mouse events (a native range does not move)
  // A finger on a smooth knob opens the full-screen graph (src/modules/touch-bar.ts); a range is taken there already.
  if ((pointerEvent.pointerType === 'touch' || pointerEvent.pointerType === 'pen') && turn.steps === undefined && !turn.endless) {
    let held = turn.from;
    openTouchBar({
      name: knobElement.getAttribute('aria-label') ?? knobElement.querySelector('title')?.textContent ?? 'LEVEL',
      read: () => held,
      write: (place) => { const change = place - held; held = place; turn.start?.(); turn.to(place, change); },
      settle: () => turn.end?.(true),
      untouched: () => turn.end?.(false),
      // the double tap is the knob's double-click, as on a knob that opens no graph
      reset: turn.reset ?? (() => { knobElement.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, detail: 2 })); }),
    }, pointerEvent);
    return;
  }
  const pointerId = pointerEvent.pointerId;
  try { knobElement.setPointerCapture(pointerId); } catch { /* the window listeners carry the drag */ }
  const stepped = turn.steps !== undefined;
  const lowest = turn.endless || turn.steps === Infinity ? -Infinity : 0;
  const highest = turn.endless || turn.steps === Infinity ? Infinity : stepped ? Math.max(0, turn.steps! - 1) : 1;
  let lastPointerTop = pointerEvent.clientY, lastPointerLeft = pointerEvent.clientX, moved = false;
  let at = turn.from; // the value last sent (index or place)
  let place = Math.min(highest, Math.max(lowest, turn.from)); // where the hand has it, in steps or places
  const move = (moveEvent: PointerEvent) => {
    if (moveEvent.pointerId !== pointerId) return;
    if (!moved) {
      if (Math.max(Math.abs(moveEvent.clientY - lastPointerTop), Math.abs(moveEvent.clientX - lastPointerLeft)) < KNOB_SLOP_PIXELS) return;
      moved = true;
      lastPointerTop = moveEvent.clientY; // the turn counts from here: nothing jumps
      lastPointerLeft = moveEvent.clientX;
      turn.start?.();
      return;
    }
    const rise = lastPointerTop - moveEvent.clientY + (moveEvent.clientX - lastPointerLeft); // up and right = clockwise
    lastPointerTop = moveEvent.clientY;
    lastPointerLeft = moveEvent.clientX;
    if (!rise) return;
    const pixelsPerUnit = (stepped ? KNOB_STEP_PIXELS : KNOB_SWEEP_PIXELS * (turn.turns ?? 1)) * (knobFine(moveEvent) ? KNOB_FINE : 1);
    place = Math.min(highest, Math.max(lowest, place + rise / pixelsPerUnit));
    if (stepped) {
      // A step for each whole step of travel from where it last stepped: a hand resting on the edge does not chatter.
      const wholeSteps = Math.trunc(place - at + Math.sign(place - at) * 1e-9); // 1e-9: whole steps of float travel count
      if (wholeSteps) { at += wholeSteps; turn.to(at, wholeSteps); }
    } else if (place !== at) { const change = place - at; at = place; turn.to(place, change); }
  };
  const up = (upEvent: PointerEvent) => {
    if (upEvent.pointerId !== pointerId) return;
    removeEventListener('pointermove', move, true);
    removeEventListener('pointerup', up, true);
    removeEventListener('pointercancel', up, true);
    if (moved) {
      // A turn is not a click: eat the click that follows it.
      const eat = (clickEvent: Event) => { clickEvent.stopPropagation(); clickEvent.preventDefault(); };
      addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', eat, true), 0);
    }
    // A plain click (no drag, no modifier key): the − and + keys, the route without a drag. They open before end(),
    // which may draw the knob again: its place on screen is read while it is still there.
    const plain = !pointerEvent.ctrlKey && !pointerEvent.metaKey && !pointerEvent.altKey && !pointerEvent.shiftKey;
    if (!moved && plain && upEvent.type === 'pointerup' && turn.tapKeys !== false) openKnobStepKeys(knobElement, turn);
    turn.end?.(moved);
  };
  addEventListener('pointermove', move, true);
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
}

/** The wheel's travel not yet a notch (a touch pad sends small deltas), and when it last came. */
let wheelAccumulated = 0, wheelAt = 0;
/** A touch pad's pixels for one notch. */
const PAD_PIXELS_PER_NOTCH = 40;
/** True on a Mac, whose natural scrolling (on from the factory) sends a wheel or two fingers pushed up as a scroll down. */
const MAC = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || navigator.userAgent);
/**
 * Gives the whole notches of a wheel event, + = up (clockwise), on every computer (user, 2026-12-21: "Fix the Mac
 * scroll-wheel interaction for adjusting controls. it seems mac os scroll pad is weird on knobs"):
 * - the hand up turns clockwise on a Mac too: its natural scrolling is undone (Safari says when it is on; another
 *   browser on a Mac is taken to have the factory setting, on);
 * - a mouse's notch (lines or pages, or the old wheelDelta a multiple of 120) is one notch;
 * - a touch pad's pixels add up, PAD_PIXELS_PER_NOTCH a notch and never more than one a event, so a flick and the
 *   glide after it do not race the knob round;
 * - only the axis the hand moved most along counts: a push up on a pad drifts sideways, and Shift + wheel is sideways.
 *
 * Why: the law's wheel: one notch, one small step.
 */
export function wheelNotches(wheelEvent: WheelEvent): number {
  const raw = Math.abs(wheelEvent.deltaY) >= Math.abs(wheelEvent.deltaX) ? wheelEvent.deltaY : wheelEvent.deltaX;
  if (!raw) return 0;
  let pixels = wheelEvent.deltaMode === 1 ? raw * 33 : wheelEvent.deltaMode === 2 ? raw * 100 : raw;
  const legacy = wheelEvent as WheelEvent & { webkitDirectionInvertedFromDevice?: boolean } & Partial<Record<'wheelDeltaX' | 'wheelDeltaY', number>>;
  if (legacy.webkitDirectionInvertedFromDevice ?? MAC) pixels = -pixels;
  if (wheelEvent.timeStamp - wheelAt > 300) wheelAccumulated = 0;
  wheelAt = wheelEvent.timeStamp;
  const oldDelta = (raw === wheelEvent.deltaY ? legacy['wheelDeltaY'] : legacy['wheelDeltaX']) ?? 0;
  const mouseNotch = wheelEvent.deltaMode !== 0 || (oldDelta !== 0 && oldDelta % 120 === 0);
  if (mouseNotch) { wheelAccumulated = 0; return -Math.sign(pixels); }
  wheelAccumulated += pixels;
  if (Math.abs(wheelAccumulated) < PAD_PIXELS_PER_NOTCH) return 0;
  const direction = Math.sign(wheelAccumulated);
  wheelAccumulated = 0;
  return -direction;
}

/**
 * Gives the change of place (of 0 … 1) for a wheel event on a smooth knob: 1 % a notch (fine: a quarter), at least
 * `quantum` (the knob's own smallest step as a place, so a notch always moves it).
 *
 * Why: the law's wheel.
 */
export const wheelTurn = (wheelEvent: WheelEvent, quantum = 0): number =>
  wheelNotches(wheelEvent) * Math.max(quantum, knobFine(wheelEvent) ? KNOB_WHEEL / KNOB_FINE : KNOB_WHEEL);

/**
 * Gives the positions of a linear knob whose step leaves 12 or fewer (a detented switch: a word knob, a 5-way TYPE),
 * else undefined (a smooth knob).
 *
 * Why: the law's stepped knobs move a step for each KNOB_STEP_PIXELS; a smooth one sweeps in KNOB_SWEEP_PIXELS.
 */
export function knobPositions(range: { minimum: number; maximum: number; step?: number; log?: boolean }): number | undefined {
  if (range.log || !range.step || !(range.maximum > range.minimum)) return undefined;
  const positions = (range.maximum - range.minimum) / range.step + 1;
  return positions <= 12 && Math.abs(positions - Math.round(positions)) < 1e-6 ? Math.round(positions) : undefined;
}

/** A knob's travel as the panel kit gives it (minimum, maximum, step, log). */
export interface KnobRange { minimum: number; maximum: number; step?: number; log?: boolean }

/**
 * Drags a panel-kit knob whose place is `t0` (0 … 1): a smooth one by place, a detented one (knobPositions) by step;
 * `turn(t)` gets the new place either way. Why: most racks turn their knobs by place (travelOf / valueAtTravel); one call each.
 */
export function knobDragTravel(pointerEvent: PointerEvent, knobElement: Element, range: KnobRange, startTravel: number, turn: (travel: number) => void, end?: (moved: boolean) => void): void {
  const positions = knobPositions(range);
  if (positions) knobDrag(pointerEvent, knobElement, { steps: positions, from: Math.round(startTravel * (positions - 1)), to: (position) => turn(position / (positions - 1)), end });
  else knobDrag(pointerEvent, knobElement, { from: startTravel, to: turn, end });
}

/** Gives the change of place for a wheel event on a panel-kit knob: a step of a detented one, else wheelTurn. */
export function wheelTravel(wheelEvent: WheelEvent, range: KnobRange): number {
  const positions = knobPositions(range);
  if (positions) return wheelNotches(wheelEvent) / (positions - 1);
  return wheelTurn(wheelEvent, range.step && !range.log && range.maximum > range.minimum ? range.step / (range.maximum - range.minimum) : 0);
}

/**
 * The detents of a range with `data-detents` (its reference values, spaces between them): a drag that reaches one
 * stops there and the knob or fader lets go; the next drag goes on past it.
 *
 * Why: user, 2026-12-24: a knob snaps to its reference and lets go, and needs two moves to pass it. One hook for the Elma
 * knobs and the native faders: both send `input`, and this hears it first.
 * The wheel and the keys are not held (no drag).
 */
/** The part of a fader cap's height, each side of its middle, that holds the middle line and the first ridge. */
const CAP_MIDDLE_PART = 17 / 126;

/**
 * Tells if a fader was taken by the top half of its cap, above the middle line and its first ridge; marks the fader
 * then (.pgf-free: the highlight moves up), and its detent does not stop it for that drag.
 */
function grabbedByTopHalf(range: HTMLInputElement, pointerDown: number): boolean {
  const cap = range.parentElement?.querySelector('.pgf-cap')?.getBoundingClientRect();
  if (!cap?.height) return false;
  const above = pointerDown >= cap.top && pointerDown < cap.top + cap.height * (0.5 - CAP_MIDDLE_PART);
  if (above) range.parentElement!.classList.add('pgf-free');
  return above;
}

function installDetents(): void {
  let held: { range: HTMLInputElement; last: number; stopped: string | null } | null = null;
  addEventListener('pointerdown', (pointerEvent) => {
    const range = (pointerEvent.target as Element | null)?.closest?.<HTMLInputElement>('input[type="range"][data-detents]');
    held = range && !grabbedByTopHalf(range, pointerEvent.clientY) ? { range, last: +range.value, stopped: null } : null;
  }, true);
  for (const eventType of ['pointerup', 'pointercancel'] as const) addEventListener(eventType, () => {
    setTimeout(() => { held = null; });
    for (const fader of document.querySelectorAll('.pgf-free')) fader.classList.remove('pgf-free');
  }, true);
  addEventListener('input', (inputEvent) => {
    if (!held || inputEvent.target !== held.range) return;
    const value = +held.range.value, last = held.last;
    if (held.stopped === null) {
      const reached = held.range.dataset.detents!.split(' ').map(Number)
        .filter((detent) => (last < detent && value >= detent) || (last > detent && value <= detent))
        .sort((first, second) => Math.abs(first - last) - Math.abs(second - last))[0];
      if (reached === undefined) { held.last = value; return; }
      held.stopped = String(reached);
    }
    held.range.value = held.stopped;
  }, true);
}

/** Gives the range under a knob element for the double tap's double-click (as ctrl-reset.ts does). */
const resetTarget = (knob: Element): Element => knob.querySelector('input[type="range"]') ?? knob;

/** Sets an Elma range to place `t` (snapped to its step); sends input. Why: the law drives the native range. */
function rangeTo(rangeInput: HTMLInputElement, travel: number): void {
  const minimum = +rangeInput.min || 0, maximum = rangeInput.max === '' ? 100 : +rangeInput.max, step = +rangeInput.step || 1;
  const value = Math.min(maximum, Math.max(minimum, Math.round((minimum + travel * (maximum - minimum) - minimum) / step) * step + minimum));
  const text = String(+value.toFixed(6));
  if (rangeInput.value === text) return;
  rangeInput.value = text;
  rangeInput.dispatchEvent(new Event('input', { bubbles: true }));
}
/** The place 0 … 1 of a range. */
const rangeTravel = (rangeInput: HTMLInputElement): number => { const minimum = +rangeInput.min || 0, maximum = rangeInput.max === '' ? 100 : +rangeInput.max; return maximum > minimum ? (+rangeInput.value - minimum) / (maximum - minimum) : 0; };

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
  installTouchBar(); // first: it takes a finger on a range before the hooks below
  installDetents();
  // touch-action none on the knobs only, so the page still scrolls under a finger elsewhere.
  const css = document.createElement('style');
  css.id = 'wbs-knob-law';
  css.textContent = `:is(${KNOB_SELECTOR}), ${RANGE_KNOB} { touch-action: none; }\n${RANGE_KNOB} { cursor: ns-resize; }`;
  document.head.append(css);
  // The fingers down now (the fine mode).
  addEventListener('pointerdown', (pointerEvent) => { if (pointerEvent.pointerType === 'touch') touches.add(pointerEvent.pointerId); }, true);
  for (const eventType of ['pointerup', 'pointercancel'] as const) addEventListener(eventType, (pointerEvent) => touches.delete(pointerEvent.pointerId), true);
  // An Elma range: a finger must not slide it natively (Chrome drives a range from touch events of its own).
  addEventListener('touchstart', (touchEvent) => { if ((touchEvent.target as Element | null)?.closest?.(RANGE_KNOB)) touchEvent.preventDefault(); }, { capture: true, passive: false });
  addEventListener('pointerdown', (pointerEvent) => {
    const rangeInput = (pointerEvent.target as Element | null)?.closest?.<HTMLInputElement>(RANGE_KNOB);
    if (!rangeInput || pointerEvent.button > 0 || pointerEvent.ctrlKey || pointerEvent.metaKey) return; // CONTROL + click is ctrl-reset's
    if (rangeInput.disabled) { pointerEvent.preventDefault(); return; }
    rangeInput.focus({ preventScroll: true });
    knobDrag(pointerEvent, rangeInput, {
      turns: +(rangeInput.dataset.turns ?? 1) || 1, // a multi-turn pot (data-turns)
      quantum: (+rangeInput.step || 1) / (((rangeInput.max === '' ? 100 : +rangeInput.max) - (+rangeInput.min || 0)) || 1),
      from: rangeTravel(rangeInput),
      to: (travel) => rangeTo(rangeInput, travel),
      end: (moved) => { if (moved) rangeInput.dispatchEvent(new Event('change', { bubbles: true })); },
    });
  }, true);
  addEventListener('wheel', (wheelEvent) => {
    const rangeInput = (wheelEvent.target as Element | null)?.closest?.<HTMLInputElement>(RANGE_KNOB);
    if (!rangeInput || rangeInput.disabled) return;
    wheelEvent.preventDefault();
    const span = (rangeInput.max === '' ? 100 : +rangeInput.max) - (+rangeInput.min || 0);
    const turn = wheelTurn(wheelEvent, span > 0 ? (+rangeInput.step || 1) / span : 0);
    if (!turn) return;
    rangeTo(rangeInput, Math.min(1, Math.max(0, rangeTravel(rangeInput) + turn)));
    rangeInput.dispatchEvent(new Event('change', { bubbles: true }));
  }, { capture: true, passive: false });
  // The double tap (a finger or a pen): two taps on one knob within 400 milliseconds are its double-click (its reset). A native
  // double-click that might follow is eaten, so the reset runs once.
  let down: { id: number; knob: Element; left: number; top: number; time: number } | null = null;
  let last: { knob: Element; left: number; top: number; time: number } | null = null;
  let madeAt = 0;
  addEventListener('pointerdown', (pointerEvent) => {
    if (pointerEvent.pointerType === 'mouse') return;
    const knob = (pointerEvent.target as Element | null)?.closest?.(KNOB_SELECTOR);
    down = knob ? { id: pointerEvent.pointerId, knob, left: pointerEvent.clientX, top: pointerEvent.clientY, time: pointerEvent.timeStamp } : null;
  }, true);
  addEventListener('pointerup', (pointerEvent) => {
    const press = down;
    if (!press || press.id !== pointerEvent.pointerId) return;
    down = null;
    if (Math.hypot(pointerEvent.clientX - press.left, pointerEvent.clientY - press.top) > KNOB_SLOP_PIXELS * 2 || pointerEvent.timeStamp - press.time > 350) { last = null; return; }
    if (last && last.knob === press.knob && press.time - last.time < 400 && Math.hypot(press.left - last.left, press.top - last.top) < 30) {
      last = null;
      madeAt = performance.now();
      resetTarget(press.knob).dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, detail: 2 }));
    } else last = { knob: press.knob, left: press.left, top: press.top, time: pointerEvent.timeStamp };
  }, true);
  addEventListener('pointercancel', () => { down = null; }, true);
  addEventListener('dblclick', (clickEvent) => { if (clickEvent.isTrusted && performance.now() - madeAt < 700) { clickEvent.stopImmediatePropagation(); clickEvent.preventDefault(); } }, true);
}
