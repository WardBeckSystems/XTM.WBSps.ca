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
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled', 'aria-disabled', 'role', 'tabindex'] });
  markAll(new Set([document.body]));
}
