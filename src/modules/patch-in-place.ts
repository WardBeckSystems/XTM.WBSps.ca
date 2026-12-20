/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Updates a live module in place from its old and its new HTML: it writes only the attributes, classes, style
 * properties and texts that changed. It adds and removes no element.
 *
 * `updateInPlace(live, was, nu)`: `was` and `nu` are parsed copies of the old and the new HTML of the module. The
 * function compares `was` with `nu`. It writes each difference into `live`, at the same place. It returns false when
 * the change is not only values (an element comes or goes, a tag changes, a <select> list changes), or when `live`
 * does not have the shape of `was` at a changed place (other code added elements there, for example a dot screen).
 * Then the caller replaces the module, as before.
 *
 * What it keeps on `live`:
 *  - classes that other code added (rack-*, lit from a paint, ir-holding): it adds and removes only the classes that
 *    differ between `was` and `nu`;
 *  - style properties that other code set (the fit, --pos, --rot, --strip-vu-w): it writes only the properties that
 *    differ;
 *  - attributes that other code set (name, data-dm-up, data-wired), and all event listeners.
 *
 * Why: the user found the racks slow (user, 2026-12-10: "when i let go of a fader things get slow"; "slow to change
 * placements"). Each TAP answer changed some values in a module (a key lit, a level, a label). Before, rack-patch.ts
 * replaced that whole module: new elements, its meters bound again, its tapes fitted again (#43, step "build once,
 * then update in place"). One generic update serves every rack (FADERS, the insert racks, COMS, P160, PreMix …):
 * no face needs its own update(state).
 *
 * Why a separate file: one job (compare and write). Used by: rack-patch.ts patchRack. Test: tools/check-patch-in-place.mjs.
 */

/**
 * Writes into `live` each difference between `was` and `nu`. Returns false when the difference is not only values;
 * `live` can then be partly written, and the caller must replace it.
 *
 * Why: patchRack calls it for each module whose HTML (HyperText Markup Language) changed, before it replaces the module.
 */
export function updateInPlace(live: Element, was: Element, nu: Element): boolean {
  if (was.tagName !== nu.tagName || live.tagName !== was.tagName) return false;
  if (was.isEqualNode(nu)) return true;
  // A <select>: its list and its picked option. rack-patch.ts patchSelects owns these (dot screens follow its value).
  if (was.tagName === 'SELECT') return false;
  if (!sameAttributes(was, nu)) writeAttributes(live, was, nu);
  const wasChildren = was.childNodes, newChildren = nu.childNodes, liveChildren = live.childNodes;
  if (wasChildren.length !== newChildren.length) return false;
  let checked = false;
  for (let childIndex = 0; childIndex < wasChildren.length; childIndex++) {
    const wasChild = wasChildren[childIndex]!, newChild = newChildren[childIndex]!;
    if (wasChild.isEqualNode(newChild)) continue;
    if (wasChild.nodeType !== newChild.nodeType) return false;
    // The live children must have the shape of the old ones before one is written by its place (once for each element).
    if (!checked) { if (!sameShape(liveChildren, wasChildren)) return false; checked = true; }
    const liveChild = liveChildren[childIndex]!;
    if (newChild.nodeType === Node.ELEMENT_NODE) {
      if (!updateInPlace(liveChild as Element, wasChild as Element, newChild as Element)) return false;
    } else if (newChild.nodeType === Node.TEXT_NODE) {
      // A new text node, not a new nodeValue: tape-fit.ts and others watch childList, not characterData.
      liveChild.parentNode!.replaceChild(document.createTextNode(newChild.nodeValue ?? ''), liveChild);
    } else liveChild.nodeValue = newChild.nodeValue;
  }
  return true;
}

/** Tells if two elements have the same attributes. Why: most changed elements differ only below them. */
function sameAttributes(first: Element, second: Element): boolean {
  if (first.attributes.length !== second.attributes.length) return false;
  for (const at of Array.from(first.attributes)) if (second.getAttribute(at.name) !== at.value) return false;
  return true;
}

/**
 * Tells if two child lists have the same node types and tags, in order. Why: a write by place is correct only when the
 * live children are the old children.
 */
function sameShape(live: NodeListOf<ChildNode>, was: NodeListOf<ChildNode>): boolean {
  if (live.length !== was.length) return false;
  for (let childIndex = 0; childIndex < was.length; childIndex++) {
    const liveChild = live[childIndex]!, wasChild = was[childIndex]!;
    if (liveChild.nodeType !== wasChild.nodeType || (liveChild.nodeType === Node.ELEMENT_NODE && (liveChild as Element).tagName !== (wasChild as Element).tagName)) return false;
  }
  return true;
}

/**
 * Writes the attributes that differ between `was` and `nu` into `live`. Classes and style go by item, so that the
 * items that other code set stay. Why: updateInPlace.
 */
function writeAttributes(live: Element, was: Element, nu: Element): void {
  const names = new Set<string>();
  for (const at of Array.from(was.attributes)) names.add(at.name);
  for (const at of Array.from(nu.attributes)) names.add(at.name);
  for (const name of names) {
    const wasValue = was.getAttribute(name), newValue = nu.getAttribute(name);
    if (wasValue === newValue) continue;
    if (name === 'class') writeClasses(live, wasValue ?? '', newValue ?? '');
    else if (name === 'style' && 'style' in live) writeStyle(live as HTMLElement, was as HTMLElement, nu as HTMLElement);
    else if (newValue === null) live.removeAttribute(name);
    else live.setAttribute(name, newValue);
    // An input shows its property, not its attribute, after a user change: set it as a new element would have it.
    if (live instanceof HTMLInputElement) {
      if (name === 'value') live.value = newValue ?? '';
      else if (name === 'checked') live.checked = newValue !== null;
    }
  }
}

/** Removes the classes only in `a`, adds the classes only in `b`. Why: classes that a paint or a fit added stay. */
function writeClasses(live: Element, wasClasses: string, newClasses: string): void {
  const was = new Set(wasClasses.split(/\s+/).filter(Boolean)), nu = new Set(newClasses.split(/\s+/).filter(Boolean));
  for (const className of was) if (!nu.has(className)) live.classList.remove(className);
  for (const className of nu) if (!was.has(className)) live.classList.add(className);
}

/** Writes the style properties that differ (custom properties too). Why: properties that a paint or a fit set stay. */
function writeStyle(live: ElementCSSInlineStyle, was: ElementCSSInlineStyle, nu: ElementCSSInlineStyle): void {
  const wasStyle = was.style, newStyle = nu.style;
  for (let propertyIndex = 0; propertyIndex < wasStyle.length; propertyIndex++) { const property = wasStyle[propertyIndex]!; if (!newStyle.getPropertyValue(property)) live.style.removeProperty(property); }
  for (let propertyIndex = 0; propertyIndex < newStyle.length; propertyIndex++) {
    const property = newStyle[propertyIndex]!, value = newStyle.getPropertyValue(property), priority = newStyle.getPropertyPriority(property);
    if (wasStyle.getPropertyValue(property) !== value || wasStyle.getPropertyPriority(property) !== priority) live.style.setProperty(property, value, priority);
  }
}
