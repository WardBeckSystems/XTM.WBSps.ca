/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The full-screen bar graph of a touch screen: a finger on a fader or a smooth knob opens it, and the whole screen is
 * then the scale of that control, the top 100 % and the bottom 0 %.
 *
 * Why: the user asked for it (user, 2026-12-25: "when a user touches a control on a tablet or ytouch pabnel a bar graph
 * of the value of the fader should show up and the user should be able to scroll that bar graph to see the higher
 * resolution the bar graph should then use the whole screen as the entry top screen = 100% and bottom -= 0").
 *
 * The touch that opens the graph changes nothing: a level must not jump because a control was picked up. The next
 * touches set the value where the finger is. DONE, or a short rest, closes it. A second tap at once on the same place is
 * the control's double tap (its reset), as without the graph.
 *
 * Used by: src/modules/knob-drag.ts (installKnobLaw starts it; knobDrag opens it for a smooth knob that is not a range).
 */

/** A control the graph can drive. */
export interface BarControl {
  /** What the control is called, shown at the top of the graph. */
  name: string;
  /** Where the control stands now: 0 (bottom) … 1 (top). */
  read(): number;
  /** Puts the control at a place 0 … 1. */
  write(place: number): void;
  /** The finger left the glass. */
  settle?(): void;
  /** The control's own reset, for a double tap. */
  reset?(): void;
  /** The graph closed and no finger set a value on it. Why: a control that waits for the end of its turn must not wait for ever. */
  untouched?(): void;
}

/** The faders and the knobs that are native ranges. */
const RANGES = '.pgf-range, .wr-pan input[type="range"], input[type="range"].wr-mix-pan';
/** The share of the screen's height at the top and at the bottom that already gives 100 % and 0 %: a finger cannot reach the last pixel. */
const EDGE = 0.03;
/** The graph closes this long after the last finger left it. */
const REST_MILLISECONDS = 5000;
/** A second tap within this time of the opening touch, near the same place, is a double tap. */
const DOUBLE_TAP_MILLISECONDS = 400;
const DOUBLE_TAP_PIXELS = 30;

const STYLE = `
.touch-bar { position: fixed; inset: 0; z-index: 2147483000; background: rgba(8, 9, 11, 0.93); touch-action: none; user-select: none; color: #fff; font: 800 18px 'Helvetica Neue', Helvetica, Arial, sans-serif; }
.touch-bar-fill { position: absolute; left: 25%; width: 50%; bottom: 3%; background: linear-gradient(#f59e0b, #22c55e 30%); }
.touch-bar-scale { position: absolute; left: 25%; width: 50%; top: 3%; bottom: 3%; border: 1px solid #64748b; background: repeating-linear-gradient(to bottom, rgba(255, 255, 255, 0.35) 0 1px, transparent 1px 10%); pointer-events: none; }
.touch-bar-value { position: absolute; left: 0; width: 25%; top: 45%; text-align: center; font-size: 40px; pointer-events: none; }
.touch-bar-name { position: absolute; left: 0; width: 25%; top: 12px; text-align: center; padding: 0 6px; box-sizing: border-box; pointer-events: none; }
.touch-bar button { position: absolute; right: 6%; top: 45%; min-width: 96px; min-height: 64px; font: inherit; color: #fff; background: #1f2937; border: 2px solid #94a3b8; border-radius: 8px; }
`;

let shut: (() => void) | null = null;

/** Opens the graph for a control; the pointer that opened it is `opening`. */
export function openTouchBar(control: BarControl, opening: PointerEvent): void {
  shut?.();
  if (!document.getElementById('touch-bar-style')) {
    const style = document.createElement('style');
    style.id = 'touch-bar-style';
    style.textContent = STYLE;
    document.head.append(style);
  }
  const bar = document.createElement('div');
  bar.className = 'touch-bar';
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-label', control.name);
  bar.innerHTML = '<div class="touch-bar-fill"></div><div class="touch-bar-scale"></div><div class="touch-bar-name"></div><div class="touch-bar-value"></div><button type="button">DONE</button>';
  bar.querySelector('.touch-bar-name')!.textContent = control.name;
  const fill = bar.querySelector<HTMLElement>('.touch-bar-fill')!, value = bar.querySelector<HTMLElement>('.touch-bar-value')!;
  const show = (place: number): void => {
    fill.style.height = `${place * (1 - 2 * EDGE) * 100}%`;
    value.textContent = `${Math.round(place * 100)} %`;
  };
  show(control.read());
  const openedAt = performance.now();
  let finger: number | null = null;
  let rest = 0;
  let written = false;
  const close = (): void => {
    window.clearTimeout(rest);
    removeEventListener('keydown', escape, true);
    bar.remove();
    shut = null;
    if (!written) control.untouched?.();
    else if (finger !== null) control.settle?.(); // closed under a finger that still sets the value
    finger = null;
  };
  const wait = (): void => { window.clearTimeout(rest); rest = window.setTimeout(close, REST_MILLISECONDS); };
  const escape = (keyEvent: KeyboardEvent): void => { if (keyEvent.key === 'Escape') { keyEvent.stopPropagation(); close(); } };
  const put = (top: number): void => {
    const height = window.innerHeight;
    const place = Math.min(1, Math.max(0, (height * (1 - EDGE) - top) / (height * (1 - 2 * EDGE))));
    written = true;
    control.write(place);
    show(place);
  };
  bar.addEventListener('pointerdown', (pointerEvent) => {
    pointerEvent.preventDefault();
    pointerEvent.stopPropagation();
    if ((pointerEvent.target as Element).closest('button')) return; // DONE closes on its click
    const doubleTap = performance.now() - openedAt < DOUBLE_TAP_MILLISECONDS && Math.hypot(pointerEvent.clientX - opening.clientX, pointerEvent.clientY - opening.clientY) < DOUBLE_TAP_PIXELS;
    if (doubleTap && control.reset) { control.reset(); close(); return; }
    if (finger !== null) return; // one finger sets the value; a second one is ignored
    finger = pointerEvent.pointerId;
    window.clearTimeout(rest);
    try { bar.setPointerCapture(finger); } catch { /* the move events still come to the bar, which covers the screen */ }
    put(pointerEvent.clientY);
  });
  bar.addEventListener('pointermove', (pointerEvent) => { if (pointerEvent.pointerId === finger) put(pointerEvent.clientY); });
  for (const eventType of ['pointerup', 'pointercancel'] as const) bar.addEventListener(eventType, (pointerEvent) => {
    if (pointerEvent.pointerId !== finger) return;
    finger = null;
    control.settle?.();
    wait();
  });
  bar.querySelector('button')!.addEventListener('click', close);
  addEventListener('keydown', escape, true);
  document.body.append(bar);
  shut = close;
  wait();
}

/**
 * A range as a control of the graph. It is found again by its label when its module was drawn again (each value sent
 * draws the module), so the graph does not write into a control that left the page.
 */
function rangeControl(range: HTMLInputElement): BarControl {
  const label = range.getAttribute('aria-label') ?? '';
  let held = range;
  const live = (): HTMLInputElement => {
    if (!held.isConnected && label) held = document.querySelector<HTMLInputElement>(`input[type="range"][aria-label="${CSS.escape(label)}"]`) ?? held;
    return held;
  };
  const bounds = () => { const input = live(); return { low: +input.min || 0, high: input.max === '' ? 100 : +input.max, step: +input.step || 0 }; };
  return {
    name: label || range.title || 'LEVEL',
    read: () => { const { low, high } = bounds(); return high > low ? (+live().value - low) / (high - low) : 0; },
    write: (place) => {
      const { low, high, step } = bounds(), wanted = low + place * (high - low);
      live().value = String(+(step ? low + Math.round((wanted - low) / step) * step : wanted).toFixed(6));
      live().dispatchEvent(new Event('input', { bubbles: true }));
    },
    settle: () => { live().dispatchEvent(new Event('change', { bubbles: true })); },
    reset: () => { live().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, detail: 2 })); },
  };
}

/** Starts the listeners for the ranges, once. It must run before the other pointerdown hooks of the knob law. */
export function installTouchBar(): void {
  // A browser drives a range from its touch events too: stopped, so the finger does not slide the small fader.
  addEventListener('touchstart', (touchEvent) => { if ((touchEvent.target as Element | null)?.closest?.(RANGES)) touchEvent.preventDefault(); }, { capture: true, passive: false });
  addEventListener('pointerdown', (pointerEvent) => {
    if (pointerEvent.pointerType !== 'touch' && pointerEvent.pointerType !== 'pen') return;
    const range = (pointerEvent.target as Element | null)?.closest?.<HTMLInputElement>(RANGES);
    if (!range || range.disabled) return;
    pointerEvent.preventDefault();
    pointerEvent.stopImmediatePropagation();
    openTouchBar(rangeControl(range), pointerEvent);
  }, true);
}
