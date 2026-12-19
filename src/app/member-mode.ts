/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MEMBER MODE: the coffee cup was filled (body.xtm-member, src/views/donate-cup.ts). After 10 s with no mouse, touch or
 * key, the footer, its drop-ups and every side bar go (html.xtm-clean, css/components/member-mode.css) and the console
 * takes the whole screen; any movement brings them back.
 *
 * Why: the user asked for it (user, 2026-12-19: "when the coffee cup is filled, call it member mode", "I would like the
 * footer and all menus to hide after 10 seconds of no mouse activity leaving a clean screen with no footer or side bars
 * to console real estate").
 * Used by: src/app.ts.
 */

/** How long the screen waits, still, before it clears, in ms. */
const IDLE_MS = 10_000;
const CLEAN = 'xtm-clean';

/** Watches the pointer, touch and keys for a member and clears the screen when they rest. */
export function initMemberMode(): void {
  const root = document.documentElement;
  let timer = 0;
  const member = () => document.body.classList.contains('xtm-member');
  /** The racks fit the screen again: the switcher and the rack scaler listen for resize. */
  const refit = () => window.dispatchEvent(new Event('resize'));
  const clean = (on: boolean) => {
    if (root.classList.contains(CLEAN) === on) return;
    root.classList.toggle(CLEAN, on);
    refit();
  };
  const wake = () => {
    clearTimeout(timer);
    clean(false);
    if (member()) timer = window.setTimeout(() => clean(true), IDLE_MS);
  };
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
    window.addEventListener(ev, wake, { passive: true, capture: true });
  }
  // the cup filled (or a console opened as a member): start the watch; not a member any more: never clear
  window.addEventListener('xtm-member', wake);
  wake();
}
