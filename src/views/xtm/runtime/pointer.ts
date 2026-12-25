/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The pointer input of the panel. The view attaches it one time:
 * - A press on each .xtm-btn (the WBS (Ward-Beck Systems) buttons and the McCurdy jacks).
 * - Auto-repeat while UP or DOWN is held.
 * - The release on pointerup or pointercancel of the window.
 * - Drag and wheel on the knobs send UP and DOWN, by the drag law (src/modules/knob-drag.ts).
 *
 * Why: the view builds its SVG (Scalable Vector Graphics) again often. The listeners are on the container, so they stay after a rebuild.
 * Used by: views/xtm-view.ts.
 */

import type { XtmModel } from '../../../models/xtm-model';
import { knobDrag, wheelNotches } from '../../../modules/knob-drag';

/** The reference settings of DR, in decibels. */
const DR_DETENTS = [-10, 0, 10];
/** Gives the sensitivity that DR sets now, in decibels (undefined: none, as in the POD-33 mode). */
function sensitivityDecibels(): number | undefined {
  const model = (window as unknown as { 'xtmCtx'?: { model?: XtmModel } }).xtmCtx?.model;
  if (!model || model.mode === 'S') return undefined;
  if (/\btheme-mccurdy/.test(document.body.className)) return model.getMcCurdySensitivityDb();
  return model.lvlDb(model.mode === 'D' ? model.d.lvl : model.a.lvl);
}

/** The view state that the handlers read and write (read at each event). */
export interface ButtonHost {
  heldButton: string | null;
  onButtonPressed: ((name: string) => void) | null;
  onButtonReleased: ((name: string) => void) | null;
}

/** The time before the auto-repeat starts, in milliseconds. */
const REPEAT_DELAY_MILLISECONDS = 300;
/** The time between two repeats, in milliseconds. */
const REPEAT_INTERVAL_MILLISECONDS = 90;

/** Attaches the pointer listeners to the container. Why: the view calls it one time; the host gets the button names. */
export function attachPointerEvents(container: HTMLElement, host: ButtonHost): void {
  let repeatTimer: any = null;
  let repeatInterval: any = null;

  /** Stops the auto-repeat. */
  const stopRepeat = () => {
    if (repeatTimer) { clearTimeout(repeatTimer); repeatTimer = null; }
    if (repeatInterval) { clearInterval(repeatInterval); repeatInterval = null; }
  };

  container.addEventListener('pointerdown', (pointerEvent: PointerEvent) => {
    const target = pointerEvent.target as Element | null;

    // Follow the drag of a rotary knob (the DR knob and the McCurdy attenuator). A press on its middle is MODE, not the
    // knob: no drag starts, and Control with it steps back, not to 0.
    const knob = target?.closest('.xtm-knob-mode') ? null : target?.closest('#instrument-knob, #mccurdy-vintage-knob-assembly, .wbs-vintage-knob, .mccurdy-knob');
    // Ctrl-click (⌘ on macOS) on a knob sets 0 (see docs/CTRL-CLICK.md).
    if (knob && (pointerEvent.ctrlKey || pointerEvent.metaKey) && !pointerEvent.altKey) {
      pointerEvent.preventDefault();
      host.onButtonPressed?.('SENS_ZERO');
      return;
    }
    // The drag law (src/modules/knob-drag.ts): a step (UP / DOWN) for each 24 pixels up / down, 4× finer with Shift / a
    // second finger; a tap does not step.
    if (knob && pointerEvent.button <= 0) {
      // DR has detents at -10, 0 and +10 decibels: a drag that reaches one lets go, and the next drag goes on (user,
      // 2026-12-24: "ditto DR for 0 and -10 and +10")
      let stopped = false;
      knobDrag(pointerEvent, knob, { steps: Infinity, from: 0, to: (_stepIndex, steps) => {
        for (let remaining = Math.abs(steps); remaining > 0 && !stopped; remaining--) {
          const before = sensitivityDecibels();
          host.onButtonPressed?.(steps > 0 ? 'UP' : 'DOWN');
          const after = sensitivityDecibels();
          stopped = after !== before && DR_DETENTS.includes(after!);
        }
      } });
    }

    const button = target?.closest('.xtm-btn');
    if (button) {
      pointerEvent.preventDefault();
      const name = button.getAttribute('data-btn');
      if (name) {
        host.heldButton = name;

        // The logos of the dial faces: a click selects the next meter style. Control+Alternate+click toggles the dual-meter mode (no centre).
        if (name === 'CYCLE_STYLE') {
          stopRepeat();
          const isDualMeterShortcut = (pointerEvent.ctrlKey || pointerEvent.metaKey) && pointerEvent.altKey;
          if (isDualMeterShortcut) {
            if (host.onButtonPressed) host.onButtonPressed('TOGGLE_LOCKED_EXPANDED');
            return;
          }
          if (host.onButtonPressed) host.onButtonPressed('CYCLE_STYLE');
          return;
        }

        // Ctrl-click (⌘) on an INPUT button or SOURCE: the sources and the POOL MANAGER.
        if ((name.startsWith('INPUT_') || name === 'SOURCE') && (pointerEvent.ctrlKey || pointerEvent.metaKey) && !pointerEvent.altKey) {
          host.onButtonPressed?.('NEW_' + name);
          return;
        }
        if (host.onButtonPressed) host.onButtonPressed(name);

        // Auto-repeat UP and DOWN while the button is held.
        if (name === 'UP' || name === 'DOWN') {
          stopRepeat();
          repeatTimer = setTimeout(() => {
            repeatInterval = setInterval(() => {
              if (host.heldButton === name && host.onButtonPressed) {
                host.onButtonPressed(name);
              } else {
                stopRepeat();
              }
            }, REPEAT_INTERVAL_MILLISECONDS);
          }, REPEAT_DELAY_MILLISECONDS);
        }
      }
    }
  });

  // The mouse wheel turns the attenuator knobs: one step (UP / DOWN) for each notch.
  container.addEventListener('wheel', (wheelEvent: WheelEvent) => {
    const target = wheelEvent.target as Element | null;
    const knob = target?.closest('#instrument-knob, #mccurdy-vintage-knob-assembly, .wbs-vintage-knob, .mccurdy-knob');
    if (knob && host.onButtonPressed) {
      wheelEvent.preventDefault();
      const steps = wheelNotches(wheelEvent);
      for (let remaining = Math.abs(steps); remaining > 0; remaining--) host.onButtonPressed(steps > 0 ? 'UP' : 'DOWN');
    }
  }, { passive: false });

  /** Ends a drag and releases the held button. */
  const handleRelease = (): void => {
    const wasHeld = host.heldButton;
    stopRepeat();
    if (host.heldButton) {
      const name = host.heldButton;
      host.heldButton = null;
      if (host.onButtonReleased) host.onButtonReleased(name);
    }
  };

  window.addEventListener('pointerup', handleRelease);
  window.addEventListener('pointercancel', handleRelease);
}
