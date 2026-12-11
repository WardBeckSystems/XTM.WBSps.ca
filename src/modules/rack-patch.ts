/**
 * A rack redrawn module by module (user, 2026-12-11: "the racks render MANY MANY MANY of the same elements … render
 * one, copy it paste it"): `patchRack(host, html)` parses the rack's new HTML once and swaps in only the modules whose
 * HTML changed since they were drawn; the rest keep their elements (and their layout). A swapped module takes the old
 * one's place in the fitted rack (rack-ratio.ts swapPiece), so the rack is not fitted again. A rack whose shape changed
 * (another bay, more or fewer modules) is drawn whole, as before.
 *
 * #66 (a trace 2026-12-11): each TAP poll rebuilt a whole rack (innerHTML) and fitted it again, ~0.3 s a poll.
 */
import { swapPiece } from '../app/rack-ratio';

/** the HTML each module was drawn from */
const drawnFrom = new WeakMap<Element, string>();
const SKIP = (c: Element) => c.classList.contains('rack-blank') || c.hasAttribute('data-rack-spare');

const attrs = (e: Element) => Array.from(e.attributes).map((a) => `${a.name}=${a.value}`).sort().join(' ');

/** Draw `html` into `host`, swapping only what changed. Returns true when anything was drawn. */
export function patchRack(host: HTMLElement, html: string): boolean {
  const t = document.createElement('template');
  t.innerHTML = html;
  const nuRoots = Array.from(t.content.children);
  // one bay: its modules patched in place; else the host's own children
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
    if (was === h) return;
    // only the module's own classes changed (ir-idle as its source comes or goes: every module of a rack at once when
    // the TAP first answers): its classes set, its inside kept (#66: a whole rack rebuilt in a view's first second)
    if (was !== undefined && o.tagName === n.tagName && rootClassOnly(was, h)) {
      const keep = Array.from(o.classList).filter((c) => c.startsWith('rack-'));
      o.className = n.className;
      if (keep.length) o.classList.add(...keep);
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

/** two drawings of a module the same but for the class of its outermost element */
const CLASS1 = /^(<[a-z][\w-]*\s[^>]*?)class="[^"]*"/i;
function rootClassOnly(a: string, b: string): boolean {
  if (a.length > b.length + 200 || b.length > a.length + 200) return false;
  const x = a.replace(CLASS1, '$1'), y = b.replace(CLASS1, '$1');
  return x === y && x !== a;
}

/** the bay's own attributes the same but for what the fit wrote on it (rack-ratio.ts: rack-spill, style) */
function sameButFit(a: Element, b: Element): boolean {
  const strip = (e: Element) => Array.from(e.attributes).filter((x) => x.name !== 'style').map((x) => x.name === 'class' ? `class=${x.value.split(/\s+/).filter((c) => !c.startsWith('rack-')).sort().join(' ')}` : `${x.name}=${x.value}`).sort().join(' ');
  return strip(a) === strip(b);
}

function whole(host: HTMLElement, t: HTMLTemplateElement): boolean {
  const kids = Array.from(t.content.children);
  const bay = kids.length === 1 && kids[0].matches('.wbs-bay') ? Array.from(kids[0].children) : kids;
  bay.forEach((k) => drawnFrom.set(k, k.outerHTML));
  host.replaceChildren(t.content);
  return true;
}
