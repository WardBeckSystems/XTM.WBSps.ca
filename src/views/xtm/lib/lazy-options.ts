/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One list of choices for many pickers (#65; user, 2026-12-11: "the racks render MANY MANY MANY of the same elements",
 * "render one, copy it").
 *
 * Why: before, the red source picker of each module held the whole list of TAP flows as its own <option>s. Some
 * hundred pickers × the flows gave more than 80 000 elements, and each style recalculation of the page paid for them.
 * Now the app builds a list one time (its HTML, for its contents) and shares it under a key. A picker holds only its
 * first options (none, a lost source) and the picked option. The app copies the whole list into a picker when it
 * opens (dot-select.ts choicesOf, or a native open: pointerdown, focus or a key).
 * Used by: views/xtm/lib/dot-select.ts, modules/flow-options.ts.
 *
 *   const { attr, opts } = sharedOptions('faders-ch', items, cur);
 *   `<select${attr}><option value="">—</option>${lost}${opts}</select>`
 */

/** One option of a shared list: its value and its whole `<option …>…</option>` HTML. */
export interface SharedItem { value: string; html: string }
/** A shared list: its signature, the order of the values and the HTML of each value. */
interface List { sig: string; order: string[]; html: Map<string, string> }
/** The shared lists by key. */
const lists = new Map<string, List>();

/** Escapes text for an HTML attribute. */
const attrEsc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * Registers the list `key` and gives a picker of it.
 * - items: the value and the whole `<option …>…</option>` HTML of each option, never `selected`. The app calls it
 *   only when sigOf changes.
 * - attr: the attributes for the <select>.
 * - opts: the picked option alone. It is empty when `cur` is not in the list; then the "lost" option of the caller
 *   stands for it.
 *
 * Why: a rack draws many pickers of the same list. Each picker gets only one option until it opens.
 */
export function sharedOptions(key: string, items: () => SharedItem[], sigOf: string, cur: string | undefined, not = ''): { attr: string; opts: string } {
  let l = lists.get(key);
  if (!l || l.sig !== sigOf) {
    const its = items();
    l = { sig: sigOf, order: its.map((i) => i.value), html: new Map(its.map((i) => [i.value, i.html])) };
    lists.set(key, l);
  }
  const one = cur && cur !== not ? l.html.get(cur) : undefined;
  // `not` is one value that this picker leaves out (the own output of an insert module).
  return { attr: ` data-opts="${attrEsc(key)}"${not ? ` data-opts-not="${attrEsc(not)}"` : ''}`, opts: one ? one.replace('<option ', '<option selected ') : '' };
}

/** Copies the whole shared list into `sel` (one time for each list content) and keeps its choice. Why: the picker opens. */
export function fillOptions(sel: HTMLSelectElement): void {
  const key = sel.dataset.opts;
  const l = key ? lists.get(key) : undefined;
  if (!l || sel.dataset.optsSig === l.sig) return;
  const cur = sel.value;
  // Its own options (none, a lost source) stay first. The options of the list, the picked one too, come after them in order.
  sel.querySelectorAll('option').forEach((o) => { if (l.html.has(o.value)) o.remove(); });
  const t = document.createElement('template');
  const not = sel.dataset.optsNot;
  t.innerHTML = l.order.filter((v) => v !== not).map((v) => l.html.get(v)).join('');
  sel.append(t.content);
  sel.value = cur;
  sel.dataset.optsSig = l.sig;
}

/**
 * Adds the option for `v` to a picker that holds only its picked option. Call it before `sel.value = v`.
 * Why: a value that is not an option of the <select> does not set.
 */
export function ensureOption(sel: HTMLSelectElement, v: string): void {
  if (!v || !sel.dataset.opts || v === sel.dataset.optsNot || Array.from(sel.options).some((o) => o.value === v)) return;
  const h = lists.get(sel.dataset.opts)?.html.get(v);
  if (h) sel.insertAdjacentHTML('beforeend', h);
}

/** True after initLazyOptions ran. */
let wired = false;
/** Fills a native picker (not a red screen) just before it opens. Why: a native <select> opens without dot-select.ts. */
export function initLazyOptions(): void {
  if (wired) return;
  wired = true;
  const fill = (e: Event) => { const s = (e.target as Element | null)?.closest?.('select[data-opts]'); if (s) fillOptions(s as HTMLSelectElement); };
  for (const ev of ['pointerdown', 'focusin', 'keydown']) document.addEventListener(ev, fill, true);
}
