/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Marks every dot-matrix screen that can be edited, entered or picked from with the class dm-edit, in every window:
 * css/components/dot-name.css draws a marked screen with its bits inverted.
 *
 * A screen is marked when it is, or sits in, a control; when it is one of the pick screens (SCREEN_FIELDS); or when
 * the pointer over it is a hand or a text bar. A read-out is none of these.
 *
 * Why: user, 2026-12-29: "in all windows that are user editable or a selection it should be bit inverted". The faces
 * make their fields in many ways, so one rule reads the drawn page and a list of classes does not.
 *
 * Used by: app.ts.
 */

import { DOT_STATE_INK, stateTail, type DotState } from '../views/xtm/lib/dot-name';
import { racks } from '../audio/engine/racks';

/**
 * Gives the state of the window at `host`: what its view says in data-dm-state; else, for a picker of flows, nothing picked,
 * a flow the Tap no longer has, or a flow it has; else green where the view draws a live setting, orange otherwise.
 */
function stateOf(host: Element): DotState {
  const said = host.closest<HTMLElement>('[data-dm-state]')?.dataset.dmState;
  if (said && said in DOT_STATE_INK) return said as DotState;
  const picker = host.classList.contains('dm-select') ? host.previousElementSibling : null;
  if (picker instanceof HTMLSelectElement && picker.dataset.flowPick !== undefined) {
    if (!picker.value) return 'none';
    return racks.flows.length && !racks.flows.some((flow) => flow.id === picker.value) ? 'dead' : 'flowing';
  }
  return (host as HTMLElement).dataset.dmInk === 'green' ? 'flowing' : 'none';
}

/** Colours the inverted window `screen` by its state. A user label (yellow) and the other inks keep their colour. */
function paintState(screen: SVGSVGElement, host: Element): void {
  const ink = (host as HTMLElement).dataset.dmInk ?? 'red';
  if (ink !== 'red' && ink !== 'green') return;
  const state = stateOf(host);
  const tail = screen.querySelector<SVGRectElement>(':scope > rect.dm-east-inverted');
  const fill = stateTail(state);
  if (tail && tail.getAttribute('fill') !== fill) tail.setAttribute('fill', fill);
  for (const name of Object.keys(DOT_STATE_INK)) if (screen.classList.contains(`dm-state-${name}`) !== (name === state)) screen.classList.toggle(`dm-state-${name}`, name === state);
}

/** The controls a screen can be, or sit in. */
const CONTROLS = 'button, select, input, textarea, label, summary, a[href], [role="button"], [role="combobox"], [role="textbox"], [role="slider"], [contenteditable="true"]';
/** The screens that are fields by their kind. */
const SCREEN_FIELDS = '.dm-select, .dm-step-scr, .dm-kbd-scr, .dm-name-btn';

/** Marks, or unmarks, the screen that draws the group `group`. */
function mark(group: SVGGElement): void {
  // a group with no unlit dots (printed lettering, the running letters of a long name) is no screen
  if (!group.querySelector(':scope > .dm-dots:not(.dm-lit)')) return;
  const screen = group.ownerSVGElement;
  const host = screen?.closest('.dm-name') ?? screen?.parentElement;
  if (!screen || !host) return;
  const control = host.closest(CONTROLS) ?? [host, host.parentElement].find((element) => element?.matches('[tabindex]:not([tabindex="-1"])'));
  let editable = host.matches(SCREEN_FIELDS);
  if (!editable && control) editable = !control.matches(':disabled, [aria-disabled="true"]');
  if (!editable && !control) editable = /^(pointer|text)$/.test(getComputedStyle(host).cursor);
  // written only when it changes: a write is a change that the watch below would see again
  if (screen.classList.contains('dm-edit') !== editable) screen.classList.toggle('dm-edit', editable);
  if (editable) paintState(screen, host);
}

/**
 * Watches the page and marks the screens as they are drawn.
 *
 * Why: a screen is marked in the observer's own turn, before the page is painted. Players and node lists draw their
 * screens again at every poll, and a mark that waits for a timer shows each of them plain for a moment.
 */
export function markEditableScreens(): void {
  const markAll = (elements: Set<Element>) => {
    for (const element of elements) if (element.isConnected) element.querySelectorAll<SVGGElement>('.dm-text').forEach(mark);
  };
  new MutationObserver((changes) => {
    const touched = new Set<Element>();
    for (const change of changes) {
      if (change.type === 'attributes') {
        // a rack patched in place writes a screen's class again, without the mark (rack-patch.ts)
        const target = change.target as Element;
        if (change.attributeName !== 'class') touched.add(target);
        else if (target instanceof SVGSVGElement && !target.classList.contains('dm-edit') && target.parentElement) touched.add(target.parentElement);
      }
      else change.addedNodes.forEach((node) => { if (node instanceof Element) touched.add(node.closest('svg')?.parentElement ?? node); });
    }
    markAll(touched);
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled', 'aria-disabled', 'role', 'tabindex', 'data-dm-state', 'data-dm-ink'] });
  markAll(new Set([document.body]));
  // a flow can go away without its window being drawn again
  window.setInterval(() => document.querySelectorAll<SVGSVGElement>('svg.dm-edit').forEach((screen) => {
    const host = screen.closest('.dm-name') ?? screen.parentElement;
    if (host) paintState(screen, host);
  }), 1000);
}
