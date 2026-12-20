/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The mechanical zero-adjust screw of each console meter: the slotted screw on the face (the cover plate of the
 * MXL (Media eXchange Layer) quadrant, the pivot of the MXL round and square housings, the skirt of the Bakelite bezels)
 * turns the movement's resting point, as the zero screw of a real moving-coil meter does.
 *
 * Why: the user asked for it (user, 2026-12-19: "THESE SCREWS SHOULD BE INTERACTIVE TO ZERO THE METERS", "SO WHEN
 * TOUCHING OR ADJUSTING IT SETS THE RESTING POINT").
 *
 * How it works:
 * - Each meter (0 VU (Volume Unit) A, 1 PPM (Peak Programme Meter) A, 2 VU B, 3 PPM B) keeps its own offset, in
 *   degrees of the needle's law (the ±45° sweep of 90°), held to ±ZERO_ADJUST_LIMIT_DEGREES (5 % of the scale). The offset moves the whole movement, so the needle
 *   rests at the new point with no signal and every reading follows it (runtime/needles.ts adds it each frame).
 * - Turning: a vertical drag by the one knob drag law (modules/knob-drag.ts: up is clockwise, Shift or a second finger
 *   finer, a tap does not turn it), or the mouse wheel. The slot of the screw turns with it.
 * - Back to the factory zero: a double-click or a double tap, or Control + click (the knobs' reset to unity).
 * - Kept in localStorage under STORAGE_KEY (the console's settings in this browser, read with lsGet and written with lsSet
 *   as the lamps are), and read again when another window of this browser changes it.
 * - The screws sit inside the panel's SVG (or the needle layer's top SVG), so the rack pan and the member mode's
 *   wake on a blank space never take a press on them (both leave every svg alone).
 *
 * Used by: meter/mxl-square.ts and meter/chamber.ts (they draw the screws), runtime/needles.ts (the offsets) and
 * xtm-view.ts (attachZeroAdjust).
 */
import { lsGet, lsSet } from '../../../app/lamp-mode';
import { knobDrag, wheelTurn } from '../../../modules/knob-drag';

/** The furthest the screw moves the resting point either way, in degrees of the needle's law (5 % of the 90° sweep). */
export const ZERO_ADJUST_LIMIT_DEGREES = 4.5;
/** The localStorage key of the four offsets (a JSON (JavaScript Object Notation) array, by meter). */
const STORAGE_KEY = 'xtm.meter.zero';
/** The number of console meters. */
const METER_COUNT = 4;
/** How far the slot turns for one degree of the needle. Why: a small trim is a visible turn of the screw (±135°). */
const SLOT_DEGREES_PER_NEEDLE_DEGREE = 30;
/** Two taps closer together than this, in milliseconds, are a double tap (the reset). */
const DOUBLE_TAP_MILLISECONDS = 400;
/** The class of a zero-adjust screw (its whole head, the part that takes the pointer). */
const SCREW_CLASS = 'xtm-zero-screw';
/** The class of the turning part of a screw (the slot, or the head with its slot). */
const SLOT_CLASS = 'xtm-zero-slot';

/** Holds a number to the trim's range; anything that is not a finite number is the factory zero. */
const clampOffset = (degrees: unknown): number =>
  typeof degrees === 'number' && Number.isFinite(degrees) ? Math.max(-ZERO_ADJUST_LIMIT_DEGREES, Math.min(ZERO_ADJUST_LIMIT_DEGREES, degrees)) : 0;

/** Reads the four offsets from localStorage (all zero when none are kept or the record is bad). */
function loadOffsets(): number[] {
  let stored: unknown = null;
  try { stored = JSON.parse(lsGet(STORAGE_KEY) ?? 'null'); } catch { stored = null; }
  const list = Array.isArray(stored) ? stored : [];
  return Array.from({ length: METER_COUNT }, (_unused, meter) => clampOffset(list[meter]));
}

/** The offset of each meter now, in degrees of the needle's law. */
const offsets: number[] = typeof window === 'undefined' ? new Array<number>(METER_COUNT).fill(0) : loadOffsets();

/** Gives the zero offset of meter `meter` in degrees of its law (0 for a meter that has no screw). Why: needles.ts adds it each frame. */
export function zeroOffset(meter: number): number {
  return offsets[meter] ?? 0;
}

/** Gives the turn of a screw's slot for meter `meter`: its drawn angle `restingSlotDegrees` plus the turn of the trim. */
export function zeroSlotAngle(meter: number, restingSlotDegrees: number): number {
  return restingSlotDegrees + zeroOffset(meter) * SLOT_DEGREES_PER_NEEDLE_DEGREE;
}

/** True for one of the four console meters (another meter drawn by the same code, as the PHASE copy, has no zero adjust). */
const isConsoleMeter = (meter: number): boolean => Number.isInteger(meter) && meter >= 0 && meter < METER_COUNT;

/**
 * Gives the attributes of a zero-adjust screw's head group for meter `meter`: its class, its meter, the cursor, the
 * pointer (on, also inside a group that takes none) and no touch scrolling; nothing for a meter that is not one of the
 * four console meters. Why: the drawings put it on the screw.
 */
export function zeroScrewAttributes(meter: number): string {
  if (!isConsoleMeter(meter)) return '';
  return ` class="${SCREW_CLASS}" data-zero-meter="${meter}" style="cursor: ns-resize; pointer-events: auto; touch-action: none;"`;
}

/**
 * Gives the tooltip of the zero-adjust screw of meter `meter` (nothing for a meter with no zero adjust).
 * Why: the drawings put it as the screw's first child (an SVG (Scalable Vector Graphics) title element).
 */
export function zeroScrewTitle(meter: number): string {
  if (!isConsoleMeter(meter)) return '';
  return '<title>Zero adjust: drag up or down, or turn the wheel, to set the resting point. Double-click: factory zero</title>';
}

/**
 * Gives the opening tag of the turning part of a screw for meter `meter`, drawn at `restingSlotDegrees` at the factory
 * zero. Why: the drawings wrap the slot in it, and setOffset turns every copy of it (the panel's and the top layer's).
 */
export function zeroSlotOpen(meter: number, restingSlotDegrees: number): string {
  return `<g class="${SLOT_CLASS}" data-slot-rest="${restingSlotDegrees}" transform="rotate(${zeroSlotAngle(meter, restingSlotDegrees).toFixed(2)})">`;
}

/** Turns the slot of every drawn screw of meter `meter` to its offset now (the panel, the needle layer's copy, a preview). */
function turnSlots(meter: number): void {
  document.querySelectorAll<SVGGElement>(`.${SCREW_CLASS}[data-zero-meter="${meter}"] .${SLOT_CLASS}`).forEach((slot) => {
    const restingSlotDegrees = Number(slot.getAttribute('data-slot-rest') ?? 0);
    slot.setAttribute('transform', `rotate(${zeroSlotAngle(meter, restingSlotDegrees).toFixed(2)})`);
  });
}

/** Sets the offset of meter `meter` (held to the range), turns its slots and keeps it. */
function setOffset(meter: number, degrees: number): void {
  if (!isConsoleMeter(meter)) return;
  const held = clampOffset(degrees);
  if (held === offsets[meter]) return;
  offsets[meter] = held;
  turnSlots(meter);
  lsSet(STORAGE_KEY, JSON.stringify(offsets.map((offset) => Math.round(offset * 1000) / 1000)));
}

/** Gives the meter of the zero-adjust screw under `target`, or null when the target is not on one. */
function screwUnder(target: EventTarget | null): { screw: Element; meter: number } | null {
  const screw = (target as Element | null)?.closest?.(`.${SCREW_CLASS}`);
  if (!screw) return null;
  const meter = Number(screw.getAttribute('data-zero-meter'));
  return isConsoleMeter(meter) ? { screw, meter } : null;
}

/** The containers already listening. Why: the view builds its SVG again often; the listeners must not double. */
const attached = new WeakSet<HTMLElement>();
/** True once the storage listener is on. */
let listeningToStorage = false;

/**
 * Makes the zero-adjust screws inside `container` turn: drag, wheel, double-click or double tap, Control + click.
 * Why: xtm-view.ts calls it with its other pointer listeners; on the container, they outlive every rebuild of the SVG.
 */
export function attachZeroAdjust(container: HTMLElement): void {
  if (attached.has(container)) return;
  attached.add(container);
  /** The last tap (a press that did not turn) on a screw: its meter and when it ended. */
  let lastTap: { meter: number; time: number } | null = null;

  container.addEventListener('pointerdown', (event: PointerEvent) => {
    const found = screwUnder(event.target);
    if (!found || event.button > 0) return;
    event.stopPropagation();
    const { screw, meter } = found;
    // Control (⌘) + click: back to the factory zero, as Control + click sets a knob back to unity.
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      event.preventDefault();
      setOffset(meter, 0);
      return;
    }
    const span = 2 * ZERO_ADJUST_LIMIT_DEGREES;
    knobDrag(event, screw, {
      from: (zeroOffset(meter) + ZERO_ADJUST_LIMIT_DEGREES) / span,
      to: (place) => setOffset(meter, place * span - ZERO_ADJUST_LIMIT_DEGREES),
      end: (moved) => {
        if (moved) { lastTap = null; return; }
        // Two taps on the same screw: the double-click of a finger or a pen (a mouse's dblclick lands here too).
        const now = performance.now();
        if (lastTap && lastTap.meter === meter && now - lastTap.time < DOUBLE_TAP_MILLISECONDS) {
          lastTap = null;
          setOffset(meter, 0);
        } else {
          lastTap = { meter, time: now };
        }
      },
    });
  });

  container.addEventListener('wheel', (event: WheelEvent) => {
    const found = screwUnder(event.target);
    if (!found) return;
    event.preventDefault();
    event.stopPropagation();
    const change = wheelTurn(event);
    if (change) setOffset(found.meter, zeroOffset(found.meter) + change * 2 * ZERO_ADJUST_LIMIT_DEGREES);
  }, { passive: false });

  // A press on a screw is never a click on the face behind it.
  container.addEventListener('dblclick', (event: MouseEvent) => {
    if (screwUnder(event.target)) { event.preventDefault(); event.stopPropagation(); }
  });

  // Another window of this browser turned a screw: read the offsets again.
  if (!listeningToStorage) {
    listeningToStorage = true;
    window.addEventListener('storage', (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const fresh = loadOffsets();
      for (let meter = 0; meter < METER_COUNT; meter++) {
        if (fresh[meter] !== offsets[meter]) { offsets[meter] = fresh[meter]!; turnSlots(meter); }
      }
    });
  }
}
