/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws a rack again, module by module.
 *
 * `patchRack(host, html)` parses the new HTML (HyperText Markup Language) of the rack one time. It changes only the modules whose HTML changed
 * since they were drawn. The other modules keep their elements and their layout. A module whose values changed (a
 * key lit, a level, a label) is updated in place (patch-in-place.ts, #43): it keeps its elements. A new module takes the place of the
 * old module in the fitted rack (rack-ratio.ts swapPiece), so the rack does not fit again. When the shape of the rack
 * changes (a different bay, more or fewer modules), the function draws the whole rack, as before.
 *
 * Why: the user asked for it (user, 2026-12-11: "the racks render MANY MANY MANY of the same elements … render one,
 * copy it paste it"). Before, each TAP poll built the whole rack again (innerHTML) and fitted it again: approximately 0.3 s
 * for each poll (#66, a trace 2026-12-11).
 *
 * Why a separate file: many racks use it. Used by: insert-rack.ts, src/views/carts-view.ts, and the faces of A566,
 * COMS, Distribution, LTC (Linear Timecode), P160, Faders and PreMix.
 */
import { swapPiece } from '../app/rack-ratio';
import { updateInPlace } from './patch-in-place';

/** The HTML that each module was drawn from. Why: patchRack compares it with the new HTML. */
const drawnFrom = new WeakMap<Element, string>();
/**
 * The last HTML drawn into each host, with the elements it then held (the bay and its children, or the host's children).
 * Why (#43): most TAP polls and a fader release give the same HTML again. Before, each call parsed the whole rack and
 * wrote each module out again to compare (approximately 15-30 milliseconds for FADERS, 48 modules); now the same HTML into the same
 * elements does nothing.
 */
const lastDrawn = new WeakMap<HTMLElement, { html: string; els: Element[] }>();
/** Gives the elements of a host that patchRack draws: its children and, for one bay, the bay's children. */
const drawnEls = (host: HTMLElement): Element[] => {
  const b = host.childElementCount === 1 && host.firstElementChild!.matches('.wbs-bay') ? host.firstElementChild! : null;
  return b ? [b, ...Array.from(b.children)] : Array.from(host.children);
};
/** True when the host holds the same elements, in the same order, as when `els` was taken. */
const sameEls = (host: HTMLElement, els: Element[]): boolean => {
  const now = drawnEls(host);
  return now.length === els.length && now.every((e, i) => e === els[i]);
};

/**
 * Matches the phase of a scrolling dot screen (dot-name.ts dotNameSvg: --dm-delay comes from the wall clock).
 * Why: each draw writes a new phase, so a rack with a scrolling name (NO TAP with no Tap) was never "the same HTML" and its
 * modules were built again at each poll: focus, a held board and the layout tests lost them (XTM (Ward-Beck XTM console) issue #178, 2026-12-18).
 */
const PHASE = /--dm-delay:-?[\d.]+s;?/g;
/** The HTML without the phases of its scrolling screens. Why: two draws that differ only there are the same draw. */
export const samePhase = (a: string | undefined, b: string): boolean => a !== undefined && (a === b || a.replace(PHASE, '') === b.replace(PHASE, ''));

/** Matches the children that are not modules (blanks and spares). Why: patchRack does not compare them. */
const SKIP = (c: Element) => c.classList.contains('rack-blank') || c.hasAttribute('data-rack-spare');

/** Gives the attributes of an element as one sorted string. Why: patchRack compares the bays with it. */
const attrs = (e: Element) => Array.from(e.attributes).map((a) => `${a.name}=${a.value}`).sort().join(' ');

/**
 * Draws `html` into `host` and replaces only the modules that changed. Returns true when it drew something.
 *
 * Why: the racks call it at each TAP poll in place of innerHTML (#66).
 */
export function patchRack(host: HTMLElement, html: string): boolean {
  const last = lastDrawn.get(host);
  if (last && samePhase(last.html, html) && sameEls(host, last.els)) return false;
  const drew = patchRackNow(host, html);
  lastDrawn.set(host, { html, els: drawnEls(host) });
  return drew;
}

/** Draws `html` into `host` (patchRack without its same-HTML check). */
function patchRackNow(host: HTMLElement, html: string): boolean {
  const t = document.createElement('template');
  t.innerHTML = html;
  const nuRoots = Array.from(t.content.children);
  // One bay: patch its modules in place. If not, patch the children of the host.
  const oldBay = host.firstElementChild;
  let oldHost: Element = host, nuKids = nuRoots;
  if (nuRoots.length === 1 && nuRoots[0].matches('.wbs-bay') && oldBay?.matches('.wbs-bay') && host.childElementCount === 1) {
    if (attrs(oldBay) !== attrs(nuRoots[0]) && !sameButFit(oldBay, nuRoots[0])) return whole(host, t);
    oldHost = oldBay; nuKids = Array.from(nuRoots[0].children);
  }
  const oldKids = Array.from(oldHost.children).filter((c) => !SKIP(c));
  if (!oldKids.length || oldKids.length !== nuKids.length) return whole(host, t);
  let any = false;
  nuKids.forEach((n, i) => {
    const o = oldKids[i], h = n.outerHTML;
    const was = drawnFrom.get(o);
    if (samePhase(was, h)) return;
    // Only the classes of the module changed. Example: ir-idle comes or goes with its source, for all modules of a
    // rack when the TAP first answers. Set the classes and keep the inside (#66: before, the whole rack was built
    // again in the first second of a view).
    if (was !== undefined && o.tagName === n.tagName && rootClassOnly(was, h)) {
      const keep = Array.from(o.classList).filter((c) => c.startsWith('rack-'));
      o.className = n.className;
      if (keep.length) o.classList.add(...keep);
      drawnFrom.set(o, h);
      any = true;
      return;
    }
    // Only the lists of its pickers changed (the names and titles of the flows, as the TAP answers). Set these
    // <select>s in place and keep their dot screens (dot-select.ts follows their value). Do not replace the module
    // (#66: before, each module of FADERS was replaced as its lists filled, and this was the longest frame when
    // FADERS opened). Set the classes of the module too, as above.
    if (was !== undefined && o.tagName === n.tagName && patchSelects(o, n, was.replace(CLASS1, '$1'), h.replace(CLASS1, '$1'))) {
      if (o.className !== n.className) {
        const keep = Array.from(o.classList).filter((c) => c.startsWith('rack-'));
        o.className = n.className;
        if (keep.length) o.classList.add(...keep);
      }
      drawnFrom.set(o, h);
      any = true;
      return;
    }
    // Only values changed (a key lit, a level, a label): write them into the live module and keep its elements (#43).
    if (was !== undefined && updateInPlace(o, parseOne(was), n)) {
      drawnFrom.set(o, h);
      any = true;
      return;
    }
    drawnFrom.set(n, h);
    if (o.tagName !== n.tagName) { o.replaceWith(n); any = true; return; }
    swapPiece(o, n);
    any = true;
  });
  return any;
}

/** Parses the HTML of one module. Why: updateInPlace compares the old drawing with the new one. */
function parseOne(h: string): Element {
  const t = document.createElement('template');
  t.innerHTML = h;
  return t.content.firstElementChild ?? t.content.appendChild(document.createElement('div'));
}

/**
 * Records that `el` was drawn from `html`. Why: a view that puts its own element in the place of a stand-in (the COMS
 * turret chains) marks it with the stand-in's HTML, so that patchRack keeps it.
 */
export function markDrawn(el: Element, html: string): void { drawnFrom.set(el, html); }

/** Matches each <select> element in module HTML. */
const SELECT = /<select\b[^>]*>[\s\S]*?<\/select>/g;
/**
 * Sets the changed <select>s of `live` from `nu`. Returns false when `was` and `h` differ outside their <select>s.
 *
 * Why: the flow lists fill in as the TAP answers. A change of only the lists does not replace the module.
 */
function patchSelects(live: Element, nu: Element, was: string, h: string): boolean {
  const a = was.match(SELECT), b = h.match(SELECT);
  if (!a || !b || a.length !== b.length || was.replace(SELECT, '<select>') !== h.replace(SELECT, '<select>')) return false;
  const ls = live.querySelectorAll('select'), ns = nu.querySelectorAll('select');
  if (ls.length !== b.length || ns.length !== b.length) return false;
  b.forEach((sel, i) => {
    if (sel === a[i]) return;
    const l = ls[i]!, m = ns[i]!;
    const up = l.dataset.dmUp; // A dot screen replaced this <select> (dot-select.ts). Keep it so.
    for (const at of Array.from(l.attributes)) if (!m.hasAttribute(at.name) && at.name !== 'data-dm-up') l.removeAttribute(at.name);
    for (const at of Array.from(m.attributes)) if (l.getAttribute(at.name) !== at.value) l.setAttribute(at.name, at.value);
    if (up) { l.dataset.dmUp = up; l.classList.add('dm-hidden-select'); }
    l.innerHTML = m.innerHTML;
    l.value = m.value;
  });
  return true;
}

/** Matches the class attribute of the outermost element. */
const CLASS1 = /^(<[a-z][\w-]*\s[^>]*?)class="[^"]*"/i;
/** Returns true when two drawings of a module differ only in the class of the outermost element. Why: patchRack then sets only the classes. */
function rootClassOnly(a: string, b: string): boolean {
  if (a.length > b.length + 200 || b.length > a.length + 200) return false;
  const x = a.replace(CLASS1, '$1'), y = b.replace(CLASS1, '$1');
  return x === y && x !== a;
}

/**
 * Returns true when two bays differ only in what the fit wrote (rack-ratio.ts: the rack-* classes and style).
 *
 * Why: the fit changes the live bay. This change alone does not make patchRack draw the whole rack.
 */
function sameButFit(a: Element, b: Element): boolean {
  const strip = (e: Element) => Array.from(e.attributes).filter((x) => x.name !== 'style').map((x) => x.name === 'class' ? `class=${x.value.split(/\s+/).filter((c) => !c.startsWith('rack-')).sort().join(' ')}` : `${x.name}=${x.value}`).sort().join(' ');
  return strip(a) === strip(b);
}

/** Draws the whole rack and records the HTML of each module. Why: patchRack uses it when the shape changes. */
function whole(host: HTMLElement, t: HTMLTemplateElement): boolean {
  const kids = Array.from(t.content.children);
  const bay = kids.length === 1 && kids[0].matches('.wbs-bay') ? Array.from(kids[0].children) : kids;
  bay.forEach((k) => drawnFrom.set(k, k.outerHTML));
  host.replaceChildren(t.content);
  return true;
}
