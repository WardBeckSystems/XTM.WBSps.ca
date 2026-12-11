/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Every hidden gesture says itself (product review 2.7, #34): a hold, a right-click, a double-click, a Ctrl or Shift
 * click, a wheel, a drag, a key. The list below is the one place they are written; a pointer over (or focus on) a
 * thing that has one adds its line to the tooltip and to the screen reader's description, once, when it is wanted
 * (nothing is walked or watched: the module repos keep drawing their own titles).
 *
 * The keyboard route: Enter or Space on a model number that holds (`data-hold`, tabbable) is the hold, so the deep
 * settings open (and close) with the keyboard alone; the Menu key (or Shift+F10) is a right-click, so an INPUT key's
 * picker opens from the keyboard too.
 */

/** [what, its line]: the first that matches wins ('' = nothing to say); a line already in a tooltip is not added */
const HINTS: [string, string | ((el: Element) => string)][] = [
  ['[data-hold]', 'ENTER: AS A HOLD'],
  ['.wbs-mod-top > span:last-child', 'HOLD: THE BACK END'],
  ['[data-btn^="INPUT_"]', 'HOLD, RIGHT-CLICK or MENU KEY: CHOOSE ITS INPUT'],
  ['#instrument-knob, #mccurdy-vintage-knob-assembly, .wbs-vintage-knob, .mccurdy-knob', 'DRAG or WHEEL: TURN · CTRL+CLICK: 0'],
  ['.xtm-monitor-knob', 'DRAG, WHEEL or ARROWS: TURN · DOUBLE-CLICK: AS IT STARTS'],
  ['.ir-knob', 'DRAG or WHEEL: TURN · DOUBLE-CLICK: RESET'],
  ['[data-xp]', 'DOUBLE-CLICK: 0 dB · WHEEL: LEVEL'],
  ['input[data-mf], input[data-am], input[data-mix], input[data-pod-fader-in]', 'DOUBLE-CLICK: RESET'],
  ['[data-film-play]', 'DOUBLE-CLICK: BACK TO THE START'],
  ['.fv-find > .fv-group-btn', ''], // FIND: a box, no gesture
  ['.fv-group > .fv-group-btn', 'AGAIN: ITS LIST · AGAIN: THE NEXT · SHIFT+CLICK: RIGHT RACK'],
  ['.footer-view-btn', 'SHIFT+CLICK: RIGHT RACK · CTRL+CLICK: OWN WINDOW'],
  ['.ir-rx-screw, .pl-screw, .rc-arp-screw, .viz-cfg-screw, .vn-demo', 'CLICK THE SCREW: OPEN'],
  ['#btnApk', 'AGAIN: NEXT RACK COLOURS'],
  ['#btnMxl', 'AGAIN: NEXT LANGUAGE · CTRL+CLICK: BACKGROUND ONLY'],
  ['.footer-style-btn:not(.wbsps-btn)', 'AGAIN: NEXT METER SCALE · CTRL+CLICK: BACKGROUND ONLY'],
  ['#btnTimelineNowTime', 'KEY T: CLOCK'],
  ['.rack-pannable :is(.wbs-mod-top, .rack-blank, .dv-m498-top)', 'DRAG: PAN THE RACK'],
];
const ALL = HINTS.map(([s]) => s).join(', ');

function hintOf(el: Element): [Element, string] | null {
  for (const [sel, h] of HINTS) {
    const at = el.closest(sel);
    if (at) return [at, typeof h === 'string' ? h : h(at)];
  }
  return null;
}

/** add the line to the tooltip (the nearest one shown, if it has none of its own) and the description */
function say(t: EventTarget | null): void {
  const el = t instanceof Element ? t : null;
  if (!el?.closest(ALL)) return;
  const got = hintOf(el);
  if (!got?.[1]) return;
  const [at, line] = got;
  const now = at.getAttribute('title') ?? at.parentElement?.closest('[title]')?.getAttribute('title') ?? '';
  if (!now.includes(line)) at.setAttribute('title', now ? `${now}\n${line}` : line);
  if (at.getAttribute('aria-description') !== line) at.setAttribute('aria-description', line);
}

export function initGestureHints(): void {
  // first (capture), so the hover card (api-hover.ts) reads the tooltip with the line in it
  document.addEventListener('pointerover', (e) => say(e.target), { passive: true, capture: true });
  document.addEventListener('focusin', (e) => say(e.target));
  // Enter / Space on a model number that holds: the hold, from the keyboard
  document.addEventListener('keydown', (e) => {
    // the Menu key or Shift+F10 on something with a right-click of its own: that right-click
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      const el = (e.target as Element | null)?.closest?.('[data-btn^="INPUT_"]');
      if (!el) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width / 2, clientY: r.bottom }));
      return;
    }
    if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = (e.target as Element | null)?.closest?.('[data-hold]') as HTMLElement | null;
    if (!el) return;
    e.preventDefault();
    const r = el.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, composed: true, button: 0, buttons: 1, pointerId: 1, isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    el.dispatchEvent(new PointerEvent('pointerdown', at));
    // the hold's own timer opens it; let go after it has, and the keyboard goes on to the panel's CLOSE
    window.setTimeout(() => {
      if (el.isConnected) el.dispatchEvent(new PointerEvent('pointerup', { ...at, buttons: 0 }));
      document.querySelector<HTMLElement>('[data-deep-close]')?.focus();
    }, (+(el.dataset.hold || 0) || 600) + 100);
  });
}
