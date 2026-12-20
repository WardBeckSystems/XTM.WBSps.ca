/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Gives a name to each form field that has no name and no id.
 *
 * Why: Chrome's Issues panel showed "A form field element has neither an id nor a name attribute" (user,
 * 2026-12-07). The views draw their controls as HTML (HyperText Markup Language) strings without a name: a receiver's <select>, a knob's range
 * <input>, the hidden <select> of a dot-matrix list. This file gives each field a name when it appears.
 *
 * The name comes from the field itself, in this order:
 * - its first data-* attribute and value (data-ir-rx="M462.3" → ir-rx-M462.3);
 * - its aria-label;
 * - its first class.
 * A number at the end keeps each name unique. Nothing else on the field changes.
 *
 * Used by: src/styleguide/controls.ts (it calls installFormNames once).
 */

/** The selector of a field without a name and without an id. Why: only these fields need a name. */
const FIELDS = 'input:not([name]):not([id]), select:not([name]):not([id]), textarea:not([name]):not([id])';
/** The count of each base name given so far. Why: the second field with the same base gets "-2", so names stay unique. */
const used = new Map<string, number>();

/** Makes text safe for a name attribute (letters, digits, dots, hyphens; at most 48 characters). Why: labels can hold any text. */
const slug = (text: string) => text.trim().replace(/[^A-Za-z0-9.]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

/** Gives the unique name for one field. Why: the name tells the field's job in the Issues panel and in form data. */
function nameFor(element: Element): string {
  const dataAttribute = Array.from(element.attributes).find((attribute) => attribute.name.startsWith('data-') && !attribute.name.startsWith('data-dm'));
  const base = slug(dataAttribute ? `${dataAttribute.name.slice(5)}${dataAttribute.value ? `-${dataAttribute.value}` : ''}` : element.getAttribute('aria-label') || element.className.toString().split(/\s+/)[0] || element.tagName.toLowerCase()) || element.tagName.toLowerCase();
  const count = (used.get(base) ?? 0) + 1;
  used.set(base, count);
  return count === 1 ? base : `${base}-${count}`;
}

/** Names `root` and each field without a name in it. Why: a view can add one field or a whole module at a time. */
function nameAll(root: ParentNode): void {
  if (root instanceof Element && root.matches(FIELDS)) root.setAttribute('name', nameFor(root));
  root.querySelectorAll(FIELDS).forEach((element) => element.setAttribute('name', nameFor(element)));
}

/**
 * Names the fields on the page now, and each field that a view adds later.
 *
 * Why: views draw their HTML at any time (a rack opens, a list changes). A MutationObserver names each new field.
 */
export function installFormNames(): void {
  const start = () => {
    nameAll(document);
    new MutationObserver((records) => {
      for (const record of records) record.addedNodes.forEach((addedNode) => { if (addedNode.nodeType === 1) nameAll(addedNode as Element); });
    }).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
