/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The single-click route of every knob: a click (a press that did not turn) shows a − and a + key beside the knob.
 * Each click of a key turns the knob one step.
 *
 * Why: a user who cannot drag must still turn every knob (WCAG (Web Content Accessibility Guidelines) 2.5.7,
 * issue #338). The click itself changes nothing, as the drag law says.
 *
 * Used by: modules/knob-drag.ts, so every knob that follows the drag law has it.
 */
import type { KnobTurn } from './knob-drag';

/** One click on a smooth knob: a fraction of its sweep, as its arrow keys turn it. */
const SMOOTH_STEP = 0.02;

/** Closes the keys that are open now. */
let close: (() => void) | null = null;

/**
 * Gives where one click in `direction` puts a knob that stands at `place`, and how far that is.
 *
 * Why: a stepped knob moves one position, a smooth knob at least its own smallest step; both stop at their ends.
 */
export function stepOfKnob(turn: Pick<KnobTurn, 'steps' | 'turns' | 'endless' | 'quantum'>, place: number, direction: 1 | -1): { place: number; change: number } {
  const stepped = turn.steps !== undefined;
  const unbounded = turn.endless || turn.steps === Infinity;
  const size = stepped ? 1 : Math.max(turn.quantum ?? 0, SMOOTH_STEP / (turn.turns ?? 1));
  const wanted = place + direction * size;
  const next = unbounded ? wanted : Math.min(stepped ? Math.max(0, turn.steps! - 1) : 1, Math.max(0, wanted));
  return { place: next, change: next - place };
}

/** Puts the style of the keys on the page, one time. */
function installStyle(): void {
  if (document.getElementById('wbs-knob-step-keys-style')) return;
  const style = document.createElement('style');
  style.id = 'wbs-knob-step-keys-style';
  style.textContent = `.wbs-knob-steps { position: fixed; z-index: 100000; display: flex; gap: 4px; padding: 4px; border-radius: 8px; background: #111417; border: 1px solid #475569; box-shadow: 0 4px 14px rgba(0,0,0,0.5); }
.wbs-knob-steps button { width: 32px; height: 28px; border-radius: 5px; border: 1px solid #64748b; background: #1f2937; color: #f8fafc; font: 700 18px/1 system-ui, sans-serif; cursor: pointer; }`;
  document.head.append(style);
}

/**
 * Opens the − and + keys under a knob (above it at the foot of the window). A press elsewhere, the wheel, Escape or a
 * double-click (the knob's reset) closes them.
 */
export function openKnobStepKeys(knobElement: Element, turn: KnobTurn): void {
  close?.();
  installStyle();
  const name = knobElement.getAttribute('aria-label') ?? knobElement.querySelector('title')?.textContent ?? knobElement.getAttribute('title') ?? 'Knob';
  const keys = document.createElement('div');
  keys.className = 'wbs-knob-steps';
  keys.setAttribute('role', 'group');
  keys.setAttribute('aria-label', name);
  let place = turn.from;
  for (const [legend, label, direction] of [['−', 'Turn down', -1], ['+', 'Turn up', 1]] as const) {
    const key = document.createElement('button');
    key.type = 'button';
    key.textContent = legend;
    key.setAttribute('aria-label', label);
    key.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      const next = stepOfKnob(turn, place, direction);
      if (!next.change) return;
      place = next.place;
      turn.start?.();
      turn.to(next.place, next.change);
      turn.end?.(true);
    });
    keys.append(key);
  }
  for (const type of ['pointerdown', 'click', 'dblclick'] as const) keys.addEventListener(type, (domEvent) => domEvent.stopPropagation());
  // A dialog that is open holds the top layer and the focus: the keys go in it.
  (knobElement.closest('dialog[open]') ?? document.body).append(keys);
  const knobBox = knobElement.getBoundingClientRect(), keysBox = keys.getBoundingClientRect();
  const under = knobBox.bottom + 4;
  keys.style.left = `${Math.max(4, Math.min(innerWidth - keysBox.width - 4, knobBox.left + knobBox.width / 2 - keysBox.width / 2))}px`;
  keys.style.top = `${under + keysBox.height > innerHeight - 4 ? Math.max(4, knobBox.top - keysBox.height - 4) : under}px`;

  const outside = (domEvent: Event): void => { if (!keys.contains(domEvent.target as Node)) close?.(); };
  const escape = (keyEvent: KeyboardEvent): void => { if (keyEvent.key === 'Escape') close?.(); };
  const listened = ['pointerdown', 'wheel', 'dblclick', 'keydown'] as const;
  for (const type of listened) addEventListener(type, type === 'keydown' ? escape as EventListener : outside, true);
  const away = (): void => close?.();
  for (const type of ['resize', 'hashchange', 'blur'] as const) addEventListener(type, away);
  close = () => {
    close = null;
    keys.remove();
    for (const type of listened) removeEventListener(type, type === 'keydown' ? escape as EventListener : outside, true);
    for (const type of ['resize', 'hashchange', 'blur'] as const) removeEventListener(type, away);
  };
}
