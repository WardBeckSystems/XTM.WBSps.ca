/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MEMBER MODE: the coffee cup was filled (body.xtm-member, src/views/donate-cup.ts). After 10 s with no mouse, touch or
 * key, the footer, its drop-ups and every side bar slide away (html.xtm-clean, css/components/member-mode.css) from
 * over the console, which always has the whole screen; a click on a blank module or empty space (or Escape) brings them back. Escape also
 * clears the screen at once.
 *
 * Why: the user asked for it (user, 2026-12-19: "when the coffee cup is filled, call it member mode", "I would like the
 * footer and all menus to hide after 10 seconds of no mouse activity leaving a clean screen with no footer or side bars
 * to console real estate").
 * Used by: src/app.ts.
 */

/** How long the screen waits, still, before it clears, in milliseconds. */
const IDLE_MILLISECONDS = 10_000;
const CLEAN = 'xtm-clean';

/** Watches the pointer, touch and keys for a member and clears the screen when they rest. */
export function initialiseMemberMode(): void {
  const root = document.documentElement;
  let timer = 0;
  const member = () => document.body.classList.contains('xtm-member');
  /** The racks fit the whole screen, once, when member mode begins: the switcher and the rack scaler listen for resize. */
  const refit = () => {
    const footerHeight = document.querySelector<HTMLElement>('#auxDrawer .drawer-toggle')?.offsetHeight ?? 0;
    root.style.setProperty('--member-footer-height', `${footerHeight}px`); // the lower side bar ends above it
    window.dispatchEvent(new Event('resize'));
  };
  // no refit here: the footer and the side bars lie over the console, so their coming and going moves no rack
  const clean = (on: boolean) => { root.classList.toggle(CLEAN, on); };
  const wake = () => {
    clearTimeout(timer);
    clean(false);
    if (member()) timer = window.setTimeout(() => clean(true), IDLE_MILLISECONDS);
  };
  // Once clean, movement no longer brings them back: a click (or a touch) on a blank module or empty space does, or Escape
  // (user, 2026-12-19: "in member mode the user needs to click any blank module or space to show the footer and side
  // bars"). A click on a module's control works the control and leaves the screen clean.
  const blank = (target: EventTarget | null): boolean => {
    const element = target instanceof Element ? target : null;
    if (!element) return true;
    if (element.closest('.rack-blank')) return true;
    return !element.closest('.wbs-mod, [data-rack-units], button, a, input, select, textarea, label, canvas, svg, [role], [tabindex], [contenteditable]');
  };
  const stir = (activityEvent: Event) => {
    const escape = activityEvent.type === 'keydown' && (activityEvent as KeyboardEvent).key === 'Escape';
    if (!root.classList.contains(CLEAN)) {
      // Escape clears the screen at once, so that the screws under the bars can be reached (user, 2026-12-23: "i want to
      // be able to hide them with an escape command as well"). In a text box, Escape stays the box's own.
      const typing = activityEvent.target instanceof Element && !!activityEvent.target.closest('input, textarea, select, [contenteditable]');
      if (escape && member() && !typing && !(activityEvent as KeyboardEvent).repeat) { clearTimeout(timer); clean(true); }
      else wake();
      return;
    }
    if (activityEvent.type === 'pointerdown' && blank(activityEvent.target)) wake();
    else if (escape && !(activityEvent as KeyboardEvent).repeat) wake();
  };
  for (const eventName of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
    window.addEventListener(eventName, stir, { passive: true, capture: true });
  }
  // the cup filled (or a console opened as a member): start the watch; not a member any more: never clear
  window.addEventListener('xtm-member', () => { wake(); refit(); });
  wake();
}
