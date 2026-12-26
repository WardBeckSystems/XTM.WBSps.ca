/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The hints of the hidden gestures: a hold, a right-click, a double-click, a `Ctrl` or Shift click, a wheel, a drag, a key.
 *
 * Why: each hidden gesture must tell the user about itself (product review 2.7, #34).
 * - The HINTS list below is the only place that has these lines.
 * - When the pointer goes over an element with a gesture (or the element gets the focus), this file adds the line
 *   to its tooltip and to its screen-reader description, one time.
 * - This file does not walk or watch the DOM (Document Object Model). The module repositories keep their own titles.
 *
 * The keyboard:
 * - Enter or Space on a model number opens its circuit board (src/modules/module-page.ts).
 * - The Menu key (or Shift+F10) is a right-click. Thus the picker of an INPUT key opens from the keyboard.
 * - A routing grid is one Tab stop; the arrows move inside it (WebRouter/src/grid-keys.ts).
 *
 * Used by: src/app.ts.
 */

/**
 * The list of [selector, hint line]. The first selector that matches is used ('' = no hint).
 * Why: one list keeps all the hints the same. A line that is already in a tooltip is not added again.
 */
const HINTS: [string, string | ((element: Element) => string)][] = [
  ['.set-tap-number', 'CLICK: WHAT THE SOUND SERVER CLIENTS ARE · HOLD or ENTER: THE CIRCUIT BOARD'],
  [':is(.wbs-mod-top, .dv-m498-top) > span:last-child:not(:first-child)', 'HOLD or ENTER: THE CIRCUIT BOARD'],
  [':is(.wbs-mod-top, .dv-m498-top) > span:first-child', 'HOLD: POP OUT THE MODULE OR ITS BUCKET'],
  ['.wr-grid :is(.wr-matrix-btn, .wr-fb-btn, .dm-select, [data-mtape])', 'ARROWS: MOVE IN THE GRID (ONE TAB STOP)'],
  ['[data-btn^="INPUT_"]', 'HOLD, RIGHT-CLICK or MENU KEY: CHOOSE ITS INPUT'],
  ['#instrument-knob, #mccurdy-vintage-knob-assembly, .wbs-vintage-knob, .mccurdy-knob', 'DRAG or WHEEL: TURN · CTRL+CLICK: 0'],
  ['.xtm-monitor-knob', 'DRAG UP / DOWN, WHEEL or ARROWS: TURN · SHIFT: FINE · DOUBLE-CLICK: AS IT STARTS'],
  ['.ir-knob', 'DRAG UP / DOWN or WHEEL: TURN · SHIFT: FINE · DOUBLE-CLICK: RESET'],
  ['.wr-pan input[type="range"]', 'DRAG UP / DOWN or WHEEL: TURN · SHIFT: FINE · DOUBLE-CLICK: RESET'],
  ['[data-xp]', 'DOUBLE-CLICK: 0 dB · WHEEL: LEVEL'],
  ['input[data-mf], input[data-am], input[data-mix], input[data-pod-fader-in]', 'DOUBLE-CLICK: RESET'],
  ['[data-film-play]', 'DOUBLE-CLICK: BACK TO THE START'],
  ['.fv-find > .fv-group-btn', ''], // FIND is a text box, with no gesture.
  ['.fv-group > .fv-group-btn', 'AGAIN: ITS LIST · AGAIN: THE NEXT · SHIFT+CLICK: RIGHT BUCKET'],
  ['.footer-view-btn', 'SHIFT+CLICK: RIGHT BUCKET · CTRL+CLICK: OWN WINDOW'],
  ['.ir-rx-screw, .pl-screw, .rc-arp-screw, .viz-cfg-screw, .vn-demo', 'CLICK THE SCREW: OPEN'],
  ['.apk-btn', 'AGAIN: NEXT BUCKET COLOURS'],
  ['.mxl-btn', 'AGAIN: NEXT LANGUAGE · CTRL+CLICK: BACKGROUND ONLY'],
  ['.footer-style-btn:not(.wbsps-btn)', 'AGAIN: NEXT METER SCALE · CTRL+CLICK: BACKGROUND ONLY'],
  ['#btnTimelineNowTime', 'KEY T: CLOCK'],
  ['.rack-pannable :is(.wbs-mod-top, .rack-blank, .dv-m498-top)', 'DRAG: PAN THE BUCKET'],
];
/** All the selectors in one. Why: one closest() call tells if an element can have a hint. */
const ALL = HINTS.map(([selector]) => selector).join(', ');

/** Gives the element that matches and its hint line, or null. Why: say() needs the element that gets the line. */
function hintOf(element: Element): [Element, string] | null {
  for (const [selector, hint] of HINTS) {
    const at = element.closest(selector);
    if (at) return [at, typeof hint === 'string' ? hint : hint(at)];
  }
  return null;
}

/**
 * Adds the hint line to the tooltip and to aria-description of the element under `t`.
 * Why: the user sees the gesture on hover, and a screen reader says it. An element with no title gets the title of
 * the nearest parent, plus the line.
 */
function say(target: EventTarget | null): void {
  const element = target instanceof Element ? target : null;
  if (!element?.closest(ALL)) return;
  const got = hintOf(element);
  if (!got?.[1]) return;
  const [at, line] = got;
  const now = at.getAttribute('title') ?? at.parentElement?.closest('[title]')?.getAttribute('title') ?? '';
  if (!now.includes(line)) at.setAttribute('title', now ? `${now}\n${line}` : line);
  if (at.getAttribute('aria-description') !== line) at.setAttribute('aria-description', line);
}

/**
 * Starts the hover, focus and keyboard listeners.
 *
 * Why: src/app.ts calls it once at start-up.
 */
export function initialiseGestureHints(): void {
  // Capture: this runs first, so that the hover card (api-hover.ts) reads the tooltip with the line in it.
  document.addEventListener('pointerover', (pointerEvent) => say(pointerEvent.target), { passive: true, capture: true });
  document.addEventListener('focusin', (focusEvent) => say(focusEvent.target));
  document.addEventListener('keydown', (keyEvent) => {
    // The Menu key or Shift+F10 on an element with its own right-click: send that right-click.
    if (keyEvent.key === 'ContextMenu' || (keyEvent.key === 'F10' && keyEvent.shiftKey)) {
      const element = (keyEvent.target as Element | null)?.closest?.('[data-btn^="INPUT_"]');
      if (!element) return;
      keyEvent.preventDefault();
      const box = element.getBoundingClientRect();
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: box.left + box.width / 2, clientY: box.bottom }));
      return;
    }
  });
}
