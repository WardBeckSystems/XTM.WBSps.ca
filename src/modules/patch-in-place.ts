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
 * Why: patchRack calls it for each module whose HTML changed, before it replaces the module.
 */
export function updateInPlace(live: Element, was: Element, nu: Element): boolean {
  if (was.tagName !== nu.tagName || live.tagName !== was.tagName) return false;
  if (was.isEqualNode(nu)) return true;
  // A <select>: its list and its picked option. rack-patch.ts patchSelects owns these (dot screens follow its value).
  if (was.tagName === 'SELECT') return false;
  if (!sameAttrs(was, nu)) writeAttrs(live, was, nu);
  const wc = was.childNodes, nc = nu.childNodes, lc = live.childNodes;
  if (wc.length !== nc.length) return false;
  let checked = false;
  for (let i = 0; i < wc.length; i++) {
    const w = wc[i]!, n = nc[i]!;
    if (w.isEqualNode(n)) continue;
    if (w.nodeType !== n.nodeType) return false;
    // The live children must have the shape of the old ones before one is written by its place (once for each element).
    if (!checked) { if (!sameShape(lc, wc)) return false; checked = true; }
    const l = lc[i]!;
    if (n.nodeType === Node.ELEMENT_NODE) {
      if (!updateInPlace(l as Element, w as Element, n as Element)) return false;
    } else if (n.nodeType === Node.TEXT_NODE) {
      // A new text node, not a new nodeValue: tape-fit.ts and others watch childList, not characterData.
      l.parentNode!.replaceChild(document.createTextNode(n.nodeValue ?? ''), l);
    } else l.nodeValue = n.nodeValue;
  }
  return true;
}

/** Tells if two elements have the same attributes. Why: most changed elements differ only below them. */
function sameAttrs(a: Element, b: Element): boolean {
  if (a.attributes.length !== b.attributes.length) return false;
  for (const at of Array.from(a.attributes)) if (b.getAttribute(at.name) !== at.value) return false;
  return true;
}

/**
 * Tells if two child lists have the same node types and tags, in order. Why: a write by place is correct only when the
 * live children are the old children.
 */
function sameShape(live: NodeListOf<ChildNode>, was: NodeListOf<ChildNode>): boolean {
  if (live.length !== was.length) return false;
  for (let i = 0; i < was.length; i++) {
    const l = live[i]!, w = was[i]!;
    if (l.nodeType !== w.nodeType || (l.nodeType === Node.ELEMENT_NODE && (l as Element).tagName !== (w as Element).tagName)) return false;
  }
  return true;
}

/**
 * Writes the attributes that differ between `was` and `nu` into `live`. Classes and style go by item, so that the
 * items that other code set stay. Why: updateInPlace.
 */
function writeAttrs(live: Element, was: Element, nu: Element): void {
  const names = new Set<string>();
  for (const at of Array.from(was.attributes)) names.add(at.name);
  for (const at of Array.from(nu.attributes)) names.add(at.name);
  for (const name of names) {
    const a = was.getAttribute(name), b = nu.getAttribute(name);
    if (a === b) continue;
    if (name === 'class') writeClasses(live, a ?? '', b ?? '');
    else if (name === 'style' && 'style' in live) writeStyle(live as HTMLElement, was as HTMLElement, nu as HTMLElement);
    else if (b === null) live.removeAttribute(name);
    else live.setAttribute(name, b);
    // An input shows its property, not its attribute, after a user change: set it as a new element would have it.
    if (live instanceof HTMLInputElement) {
      if (name === 'value') live.value = b ?? '';
      else if (name === 'checked') live.checked = b !== null;
    }
  }
}

/** Removes the classes only in `a`, adds the classes only in `b`. Why: classes that a paint or a fit added stay. */
function writeClasses(live: Element, a: string, b: string): void {
  const was = new Set(a.split(/\s+/).filter(Boolean)), nu = new Set(b.split(/\s+/).filter(Boolean));
  for (const c of was) if (!nu.has(c)) live.classList.remove(c);
  for (const c of nu) if (!was.has(c)) live.classList.add(c);
}

/** Writes the style properties that differ (custom properties too). Why: properties that a paint or a fit set stay. */
function writeStyle(live: ElementCSSInlineStyle, was: ElementCSSInlineStyle, nu: ElementCSSInlineStyle): void {
  const ws = was.style, ns = nu.style;
  for (let i = 0; i < ws.length; i++) { const p = ws[i]!; if (!ns.getPropertyValue(p)) live.style.removeProperty(p); }
  for (let i = 0; i < ns.length; i++) {
    const p = ns[i]!, v = ns.getPropertyValue(p), pr = ns.getPropertyPriority(p);
    if (ws.getPropertyValue(p) !== v || ws.getPropertyPriority(p) !== pr) live.style.setProperty(p, v, pr);
  }
}
