/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One list of choices, many pickers (#65; user, 2026-12-11: "the racks render MANY MANY MANY of the same elements",
 * "render one, copy it"). Every module's red source picker offered the TAP's whole list of flows as its own <option>s:
 * a few hundred pickers × the flows made 80 000+ elements nobody looks at, and every style recalc of the page paid for
 * them. Now a list is built once (its HTML, per its contents) and shared under a key; a picker holds only its first
 * options (none / a lost source) and the one picked, and the whole list is copied into it as it opens
 * (dot-select.ts choicesOf, or a native open: pointerdown / focus / a key).
 *
 *   const { attr, opts } = sharedOptions('faders-ch', items, cur);
 *   `<select${attr}><option value="">—</option>${lost}${opts}</select>`
 */

export interface SharedItem { value: string; html: string }
interface List { sig: string; order: string[]; html: Map<string, string> }
const lists = new Map<string, List>();

const attrEsc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * Register the list `key` (items: each option's value and its whole `<option …>…</option>` HTML, never `selected`) and
 * give a picker of it: `attr` for its <select>, `opts` the picked option alone (empty when `cur` is not in the list:
 * the caller's own "lost" option stands for it).
 */
export function sharedOptions(key: string, items: () => SharedItem[], sigOf: string, cur: string | undefined, not = ''): { attr: string; opts: string } {
  let l = lists.get(key);
  if (!l || l.sig !== sigOf) {
    const its = items();
    l = { sig: sigOf, order: its.map((i) => i.value), html: new Map(its.map((i) => [i.value, i.html])) };
    lists.set(key, l);
  }
  const one = cur && cur !== not ? l.html.get(cur) : undefined;
  // `not`: one value this picker leaves out (an insert module's own output)
  return { attr: ` data-opts="${attrEsc(key)}"${not ? ` data-opts-not="${attrEsc(not)}"` : ''}`, opts: one ? one.replace('<option ', '<option selected ') : '' };
}

/** Copy the whole shared list into `sel` (once per list contents), the choice it holds kept. */
export function fillOptions(sel: HTMLSelectElement): void {
  const key = sel.dataset.opts;
  const l = key ? lists.get(key) : undefined;
  if (!l || sel.dataset.optsSig === l.sig) return;
  const cur = sel.value;
  // its own options (none, a lost source) stay first; the list's, the picked one too, come in order after them
  sel.querySelectorAll('option').forEach((o) => { if (l.html.has(o.value)) o.remove(); });
  const t = document.createElement('template');
  const not = sel.dataset.optsNot;
  t.innerHTML = l.order.filter((v) => v !== not).map((v) => l.html.get(v)).join('');
  sel.append(t.content);
  sel.value = cur;
  sel.dataset.optsSig = l.sig;
}

/** Before `sel.value = v`: the option for `v` put in when the picker holds only its picked one. */
export function ensureOption(sel: HTMLSelectElement, v: string): void {
  if (!v || !sel.dataset.opts || v === sel.dataset.optsNot || Array.from(sel.options).some((o) => o.value === v)) return;
  const h = lists.get(sel.dataset.opts)?.html.get(v);
  if (h) sel.insertAdjacentHTML('beforeend', h);
}

let wired = false;
/** A native picker (not a red screen) fills as it is about to open. */
export function initLazyOptions(): void {
  if (wired) return;
  wired = true;
  const fill = (e: Event) => { const s = (e.target as Element | null)?.closest?.('select[data-opts]'); if (s) fillOptions(s as HTMLSelectElement); };
  for (const ev of ['pointerdown', 'focusin', 'keydown']) document.addEventListener(ev, fill, true);
}
