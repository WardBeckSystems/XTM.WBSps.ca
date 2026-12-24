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
 *   `const { attr, opts } = sharedOptions('faders-ch', items, current);`
 *   `<select${attr}><option value="">—</option>${lost}${opts}</select>`
 */

/** One option of a shared list: its value and its whole `<option …>…</option>` HTML (HyperText Markup Language). */
export interface SharedItem { value: string; html: string }
/** A shared list: its signature, the order of the values and the HTML of each value. */
interface List { signature: string; order: string[]; html: Map<string, string> }
/** The shared lists by key. */
const lists = new Map<string, List>();

/** Escapes text for an HTML attribute. */
const attributeEscape = (value: string) => value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/**
 * Registers the list `key` and gives a picker of it.
 * - items: the value and the whole `<option …>…</option>` HTML of each option, never `selected`. The app calls it
 *   only when signatureOfItems changes.
 * - `attr`: the attributes for the <select>.
 * - `opts`: the picked option alone. It is empty when `cur` is not in the list; then the "lost" option of the caller
 *   stands for it.
 *
 * Why: a rack draws many pickers of the same list. Each picker gets only one option until it opens.
 */
export function sharedOptions(key: string, items: () => SharedItem[], signatureOfItems: string, current: string | undefined, not = ''): { attribute: string; options: string } {
  let list = lists.get(key);
  if (!list || list.signature !== signatureOfItems) {
    const its = items();
    list = { signature: signatureOfItems, order: its.map((item) => item.value), html: new Map(its.map((item) => [item.value, item.html])) };
    lists.set(key, list);
  }
  const one = current && current !== not ? list.html.get(current) : undefined;
  // `not` is one value that this picker leaves out (the own output of an insert module).
  return { attribute: ` data-opts="${attributeEscape(key)}"${not ? ` data-opts-not="${attributeEscape(not)}"` : ''}`, options: one ? one.replace('<option ', '<option selected ') : '' };
}

/** Copies the whole shared list into `sel` (one time for each list content) and keeps its choice. Why: the picker opens. */
export function fillOptions(select: HTMLSelectElement): void {
  const key = select.dataset.opts;
  const list = key ? lists.get(key) : undefined;
  if (!list || select.dataset.optsSig === list.signature) return;
  const current = select.value;
  // Its own options (none, a lost source) stay first. The options of the list, the picked one too, come after them in order.
  select.querySelectorAll('option').forEach((option) => { if (list.html.has(option.value)) option.remove(); });
  const template = document.createElement('template');
  const not = select.dataset.optsNot;
  template.innerHTML = list.order.filter((value) => value !== not).map((value) => list.html.get(value)).join('');
  select.append(template.content);
  select.value = current;
  select.dataset.optsSig = list.signature;
}

/**
 * Adds the option for `v` to a picker that holds only its picked option. Call it before `sel.value = v`.
 * Why: a value that is not an option of the <select> does not set.
 */
export function ensureOption(select: HTMLSelectElement, value: string): void {
  if (!value || !select.dataset.opts || value === select.dataset.optsNot || Array.from(select.options).some((option) => option.value === value)) return;
  const html = lists.get(select.dataset.opts)?.html.get(value);
  if (html) select.insertAdjacentHTML('beforeend', html);
}

/** True after initLazyOptions ran. */
let wired = false;
/** Fills a native picker (not a red screen) just before it opens. Why: a native <select> opens without dot-select.ts. */
export function initialiseLazyOptions(): void {
  if (wired) return;
  wired = true;
  const fill = (domEvent: Event) => { const select = (domEvent.target as Element | null)?.closest?.('select[data-opts]'); if (select) fillOptions(select as HTMLSelectElement); };
  for (const eventName of ['pointerdown', 'focusin', 'keydown']) document.addEventListener(eventName, fill, true);
}
