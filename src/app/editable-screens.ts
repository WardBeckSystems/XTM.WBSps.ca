/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Marks every dot-matrix screen that can be edited, entered or picked from with the class dm-edit, in every window:
 * css/components/dot-name.css shows the sign `:` at the left edge of a marked screen (XTM (Ward-Beck XTM console) #428). A screen without the
 * sign is a read-out.
 *
 * A screen is marked when it is, or sits in, a control; when it is one of the pick screens (SCREEN_FIELDS); or when
 * the pointer over it is a hand or a text bar. A read-out is none of these. A key is not marked: it is plainly a key.
 * A control that is disabled, and a screen that says NO TAP, are not marked: they cannot be changed now.
 *
 * The same watch writes the sign `offline` (inverted dots) on a picker whose flow the Tap no longer has. Inverted dots
 * mean error or offline, and nothing else: this file inverts no window because it can be changed.
 *
 * Why: this replaces the rule of 2026-12-29 ("in all windows that are user editable or a selection it should be bit
 * inverted"): most windows were inverted while all was well, so a fault did not stand out (owner, 2026-12-31). The faces
 * make their fields in many ways, so one rule reads the drawn page and a list of classes does not.
 *
 * Used by: app.ts.
 */

import { setSign } from '../modules/module-behaviour';
import { presenceOf } from '../modules/flow-options';
import { markScreen } from './window-lead';

/**
 * Tells if the picker of the window `host` holds a flow that the Tap no longer has. A window with nothing picked, a
 * silent flow and a list that is not loaded yet are not gone.
 */
function flowGone(host: Element): boolean {
  const picker = host.classList.contains('dm-select') ? host.previousElementSibling : null;
  // one rule for each flow picker (src/modules/flow-options.ts, XTM issue 444): gone only when the Tap's list is read
  if (picker instanceof HTMLSelectElement && picker.dataset.flowPick !== undefined) return presenceOf(picker.value) === 'gone';
  // a dot window that is no <select> carries the id of its pick: data-flow-pick="wbs-rx3"
  const pick = host.closest<HTMLElement>('[data-flow-pick]')?.dataset.flowPick;
  return !!pick && presenceOf(pick) === 'gone';
}

/** Writes the sign `offline` on a picker of flows whose flow is gone, and removes the sign that it wrote before. */
function signGoneFlow(host: HTMLElement): void {
  const gone = flowGone(host);
  if (gone) { setSign(host, 'offline'); if (host.dataset.signGone !== '1') host.dataset.signGone = '1'; }
  else if (host.dataset.signGone) { setSign(host, 'plain'); delete host.dataset.signGone; }
}

/** Marks, or unmarks, the screen that draws the group `group`, and writes the sign of a flow that is gone. */
function mark(group: SVGGElement): void {
  const host = markScreen(group);
  if (host instanceof HTMLElement) signGoneFlow(host);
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
        const target = change.target as Element;
        if (change.attributeName !== 'class') {
          touched.add(target);
          // the screen of a picker is beside its <select>, not in it (dot-select.ts)
          if (target.nextElementSibling?.classList.contains('dm-select')) touched.add(target.nextElementSibling);
        }
        // a rack patched in place writes a screen's class again, without the mark (rack-patch.ts)
        else if (target instanceof SVGSVGElement) { if (!target.classList.contains('dm-edit') && target.parentElement) touched.add(target.parentElement); }
        // a picker that is disabled, and a face that wrote the classes of a window again
        else if (target.classList.contains('dm-select') || (!target.classList.contains('dm-can-change') && target.querySelector(':scope > svg.dm-edit, :scope > .dm-line > svg.dm-edit'))) touched.add(target);
      }
      else change.addedNodes.forEach((node) => { if (node instanceof Element) touched.add(node.closest('svg')?.parentElement ?? node); });
    }
    markAll(touched);
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled', 'aria-disabled', 'role', 'tabindex', 'viewBox', 'data-no-tap'] });
  markAll(new Set([document.body]));
  // a flow can go away without its window being drawn again
  window.setInterval(() => document.querySelectorAll<HTMLElement>('.dm-select').forEach(signGoneFlow), 1000);
}
