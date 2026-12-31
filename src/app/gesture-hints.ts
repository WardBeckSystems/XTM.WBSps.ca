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
 * - A routing grid is one Tab stop; the arrows move inside it (SUB MODULE - WebRouter/src/grid-keys.ts).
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
  [':is([data-mf-key="solo"], [data-mf-key="pfl"], [data-mf-key="afl"], [data-m524="solo"], [data-m524="pfl"], [data-m524="afl"])', 'TAP: STAYS ON · HOLD: WHILE HELD'],
  ['.xtm-knob-mode', 'CLICK: THE NEXT BUCKET · HOLD: SETUP · DRAG: TURN'],
  ['#instrument-knob, #mccurdy-vintage-knob-assembly, .wbs-vintage-knob, .mccurdy-knob', 'DRAG or WHEEL: TURN · CTRL+CLICK: 0'],
  ['.xtm-monitor-knob', 'DRAG UP / DOWN, WHEEL or ARROWS: TURN · SHIFT: FINE · DOUBLE-CLICK: AS IT STARTS'],
  ['.ir-knob', 'DRAG UP / DOWN or WHEEL: TURN · SHIFT: FINE · DOUBLE-CLICK: RESET'],
  ['.wr-pan input[type="range"]', 'DRAG UP / DOWN or WHEEL: TURN · SHIFT: FINE · DOUBLE-CLICK: RESET'],
  ['[data-xp]', 'DOUBLE-CLICK: 0 dB · WHEEL: LEVEL'],
  ['input[data-mf], input[data-am], input[data-mix], input[data-pod-fader-in]', 'DOUBLE-CLICK: RESET'],
  ['[data-film-play]', 'DOUBLE-CLICK: BACK TO THE START'],
  ['.fv-find > .fv-group-btn', ''], // FIND is a text box, with no gesture.
  ['.fv-group > .fv-group-btn', 'OPENS ITS LIST · AGAIN: THE NEXT · SHIFT+CLICK: RIGHT BUCKET'],
  ['.footer-view-btn', 'SHIFT+CLICK: RIGHT BUCKET · CTRL+CLICK: OWN WINDOW'],
  ['.ir-rx-screw, .pl-screw, .rc-arp-screw, .viz-cfg-screw, .vn-demo', 'CLICK THE SCREW: OPEN'],
  ['.apk-btn', 'AGAIN: NEXT BUCKET COLOURS'],
  ['.leitch-btn', 'AGAIN: NEXT PLATE · CTRL+CLICK: BACKGROUND ONLY'],
  ['.footer-style-btn:not(.wbsps-btn)', 'CTRL+CLICK: BACKGROUND ONLY'],
  ['#btnTimelineNowTime', 'KEY T: CLOCK'],
  ['.rack-pannable :is(.wbs-mod-top, .rack-blank, .dv-m498-top)', 'DRAG: PAN THE BUCKET'],
];
/** Where each hint applies, in words, by its selector. Why: the KEYS AND GESTURES page has no element to point at. */
const PLACES: Record<string, string> = {
  '.set-tap-number': 'A model number in SETTINGS',
  ':is(.wbs-mod-top, .dv-m498-top) > span:last-child:not(:first-child)': 'A module\'s model number',
  ':is(.wbs-mod-top, .dv-m498-top) > span:first-child': 'A module\'s maker name',
  '.wr-grid :is(.wr-matrix-btn, .wr-fb-btn, .dm-select, [data-mtape])': 'A routing grid',
  '[data-btn^="INPUT_"]': 'An INPUT key',
  ':is([data-mf-key="solo"], [data-mf-key="pfl"], [data-mf-key="afl"], [data-m524="solo"], [data-m524="pfl"], [data-m524="afl"])': 'A listen key: SOLO, PFL or AFL',
  '.xtm-knob-mode': 'The middle of the large knob (MODE)',
  '#instrument-knob, #mccurdy-vintage-knob-assembly, .wbs-vintage-knob, .mccurdy-knob': 'The large knob',
  '.xtm-monitor-knob': 'A monitor knob',
  '.ir-knob': 'A module knob',
  '.wr-pan input[type="range"]': 'A pan control',
  '[data-xp]': 'A crosspoint',
  'input[data-mf], input[data-am], input[data-mix], input[data-pod-fader-in]': 'A fader',
  '[data-film-play]': 'The film PLAY key',
  '.fv-group > .fv-group-btn': 'A group key at the foot of the page',
  '.footer-view-btn': 'A bucket in a group\'s list',
  '.ir-rx-screw, .pl-screw, .rc-arp-screw, .viz-cfg-screw, .vn-demo': 'The screw of a module that has settings',
  '.apk-btn': 'The APK.audio and Like.audio logos',
  '.leitch-btn': 'The LEITCH logos',
  '.footer-style-btn:not(.wbsps-btn)': 'The other logos',
  '#btnTimelineNowTime': 'The time on the loudness graph',
  '.rack-pannable :is(.wbs-mod-top, .rack-blank, .dv-m498-top)': 'The top of a module, or a blank panel',
};

/** Gives every gesture that has a hint, as [where, hint line]. Why: the KEYS AND GESTURES page lists them from here, so
 *  that the tooltips and the page cannot differ. */
export const gestureList = (): [string, string][] => HINTS.flatMap(([selector, hint]) => (typeof hint === 'string' && hint ? [[PLACES[selector] ?? selector, hint] as [string, string]] : []));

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
