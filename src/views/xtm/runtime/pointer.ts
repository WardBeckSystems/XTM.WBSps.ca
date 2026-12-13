/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The pointer input of the panel. The view attaches it one time:
 * - A press on each .xtm-btn (the WBS buttons and the McCurdy jacks).
 * - Auto-repeat while UP or DOWN is held.
 * - The release on pointerup or pointercancel of the window.
 * - Drag and wheel on the knobs send UP and DOWN.
 *
 * Why: the view builds its SVG again often. The listeners are on the container, so they stay after a rebuild.
 * Used by: views/xtm-view.ts.
 */

/** The view state that the handlers read and write (read at each event). */
export interface ButtonHost {
  heldButton: string | null;
  onButtonPressed: ((name: string) => void) | null;
  onButtonReleased: ((name: string) => void) | null;
}

/** The time before the auto-repeat starts, in ms. */
const REPEAT_DELAY_MS = 300;
/** The time between two repeats, in ms. */
const REPEAT_INTERVAL_MS = 90;

/** Attaches the pointer listeners to the container. Why: the view calls it one time; the host gets the button names. */
export function attachPointerEvents(container: HTMLElement, host: ButtonHost): void {
  let repeatTimer: any = null;
  let repeatInterval: any = null;
  let isDraggingKnob = false;
  let dragStartY = 0;

  /** Stops the auto-repeat. */
  const stopRepeat = () => {
    if (repeatTimer) { clearTimeout(repeatTimer); repeatTimer = null; }
    if (repeatInterval) { clearInterval(repeatInterval); repeatInterval = null; }
  };

  container.addEventListener('pointerdown', (e: PointerEvent) => {
    const target = e.target as Element | null;

    // Follow the drag of a rotary knob (the DR knob and the McCurdy attenuator).
    const knob = target?.closest('#instrument-knob, #mccurdy-vintage-knob-assembly, .wbs-vintage-knob, .mccurdy-knob');
    // Ctrl-click (⌘ on macOS) on a knob sets 0 (see docs/CTRL-CLICK.md).
    if (knob && (e.ctrlKey || e.metaKey) && !e.altKey) {
      e.preventDefault();
      host.onButtonPressed?.('SENS_ZERO');
      return;
    }
    if (knob) {
      isDraggingKnob = true;
      dragStartY = e.clientY;
      try { (knob as any).setPointerCapture?.(e.pointerId); } catch (_) {}
    }

    const btn = target?.closest('.xtm-btn');
    if (btn) {
      e.preventDefault();
      const name = btn.getAttribute('data-btn');
      if (name) {
        host.heldButton = name;

        // The logos of the dial faces: a click selects the next meter style. Ctrl+Alt+click toggles the dual-meter mode (no centre).
        if (name === 'CYCLE_STYLE') {
          stopRepeat();
          const isDualMeterShortcut = (e.ctrlKey || e.metaKey) && e.altKey;
          if (isDualMeterShortcut) {
            if (host.onButtonPressed) host.onButtonPressed('TOGGLE_LOCKED_EXPANDED');
            return;
          }
          if (host.onButtonPressed) host.onButtonPressed('CYCLE_STYLE');
          return;
        }

        // Ctrl-click (⌘) on an INPUT button: a new pick for it (for the tab input: share another tab).
        if (name.startsWith('INPUT_') && (e.ctrlKey || e.metaKey) && !e.altKey) {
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
            }, REPEAT_INTERVAL_MS);
          }, REPEAT_DELAY_MS);
        }
      }
    }
  });

  container.addEventListener('pointermove', (e: PointerEvent) => {
    if (isDraggingKnob && host.onButtonPressed) {
      const dy = dragStartY - e.clientY;
      if (Math.abs(dy) >= 14) {
        if (dy > 0) {
          host.onButtonPressed('UP');
        } else {
          host.onButtonPressed('DOWN');
        }
        dragStartY = e.clientY;
      }
    }
  });

  // The mouse wheel turns the attenuator knobs.
  container.addEventListener('wheel', (e: WheelEvent) => {
    const target = e.target as Element | null;
    const knob = target?.closest('#instrument-knob, #mccurdy-vintage-knob-assembly, .wbs-vintage-knob, .mccurdy-knob');
    if (knob && host.onButtonPressed) {
      e.preventDefault();
      if (e.deltaY < 0) {
        host.onButtonPressed('UP');
      } else if (e.deltaY > 0) {
        host.onButtonPressed('DOWN');
      }
    }
  }, { passive: false });

  /** Ends a drag and releases the held button. */
  const handleRelease = (): void => {
    isDraggingKnob = false;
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
