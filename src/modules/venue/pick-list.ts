/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The list of the picked places for the drop-up of the footer: for each field only its key, name, column and title
 * (listing), the field picked now (pickedKey), and the drop-up in columns (pickList).
 *
 * Why: #100: the drop-up shows at launch, but the placement files are 1 MB of patch lists and floors. This file reads
 * only four small values of each file (`virtual:placement-listing`, made at build time), so the launch bundle does not
 * carry the patch lists. The full fields (pick-field.ts catalogue) load with the SPORTS or PLACES rack.
 *
 * Used by: src/app/lower-unit-switcher.ts (pickList), intercom-show.ts (pickedKey), pick.ts (pickKey, re-exports pickList).
 */

// the four values of each field, made from the placement files at build time (tools/placement-listing-plugin.mjs)
import LISTING from 'virtual:placement-listing';

/** One field in the drop-up: the values that its key shows. */
export interface ListedField { key: string; name: string; 'col': string; what: string }
/** The drop-up of one rack: its columns and its fields, in the order of index.json. */
export interface Listing { columns: string[]; fields: ListedField[] }

/**
 * Gives the drop-up list of a rack, in the order of index.json.
 * Why: the footer fills the PLACEMENT drop-up at launch; this list does not need the full placement files.
 */
export function listing(rack: 'sports' | 'places'): Listing {
  return LISTING[rack];
}

/** Gives the localStorage key of the picked field of a view. Why: pick.ts and this file read the same pick. */
export const pickKey = (view: string): string => `xtm.${view}.pick`;

/**
 * Gives the key of the field picked now in a rack: the kept pick, or the first field of the list.
 * Why: the drop-up and the intercom show need the key only; pick.ts current() gives the full field.
 */
export function pickedKey(view: string, list: { fields: { key: string }[] }): string {
  let key = '';
  try { key = localStorage.getItem(pickKey(view)) || ''; } catch { /* A private window. */ }
  return (list.fields.find((field) => field.key === key) ?? list.fields[0])?.key ?? '';
}

/**
 * Fills the drop-up of the footer for a picked place, with its fields in columns. One click picks the field and opens
 * the rack. `base` is the key of the view (kept but hidden: the key of the group goes to it and shows the name of the
 * field, unless `rename` is false). `opener` opens the rack when the view's key stands in another group's list. `more` are keys of other views to put in a column (TENNIS in OUTDOOR …).
 *
 * Why: the user asked for it (user, 2026-12-09: "very very fast to choose from").
 */
export function pickList(list: HTMLElement, view: string, cat: Listing, more: [HTMLElement, string][] = [], rename = true, opener: HTMLElement | null = null): void {
  const base = list.querySelector<HTMLElement>(`[data-view="${view}"]:not([data-page])`);
  const columns = document.createElement('div');
  columns.className = 'fv-cols';
  const columnOf = new Map<string, HTMLElement>();
  // First the columns of other views that the catalogue does not have (the VENUES of PLACEMENT: the STAGE, ARENA …).
  const lead = [...new Set(more.map(([, column]) => column))].filter((column) => !cat.columns.includes(column));
  for (const name of [...lead, ...cat.columns]) {
    const column = document.createElement('div');
    column.className = 'fv-col';
    column.innerHTML = `<div class="fv-col-head">${name}</div>`;
    columnOf.set(name, column);
    columns.append(column);
  }
  for (const [button, column] of more) columnOf.get(column)?.append(button);
  for (const field of cat.fields) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'footer-view-btn fv-pick';
    button.setAttribute('role', 'menuitem');
    button.dataset.pickView = view;
    button.dataset.pick = field.key;
    button.title = `${field.name}: ${field.what}`;
    button.dataset.does = field.what;
    button.innerHTML = `<span class="footer-view-name">${field.name}</span>`; // the lamp is the key's ::before (footer-bar.css)
    columnOf.get(field.col)?.append(button);
  }
  // An empty column does not show (user, 2026-12-09: "empty pages are bad pages").
  columnOf.forEach((column) => { if (column.children.length < 2) column.remove(); });
  list.append(columns);
  list.classList.add('fv-has-cols');
  if (base) { base.classList.add('fv-pick-base'); list.prepend(base); }
  const name = base?.querySelector('.footer-view-name');
  const light = () => {
    const key = pickedKey(view, cat);
    // the view's key says the field picked (a place); not where the fields are only ways in (the clocks: rename false)
    if (name && rename) name.textContent = cat.fields.find((field) => field.key === key)?.name ?? '';
    const on = !!base?.classList.contains('active');
    columns.querySelectorAll<HTMLElement>('.fv-pick').forEach((button) => button.classList.toggle('on', on && button.dataset.pick === key));
  };
  light();
  if (base) new MutationObserver(light).observe(base, { attributes: true, attributeFilter: ['class'] });
  columns.addEventListener('click', (clickEvent) => {
    const button = (clickEvent.target as Element).closest<HTMLElement>('.fv-pick');
    if (!button) return;
    clickEvent.preventDefault();
    try { localStorage.setItem(pickKey(view), button.dataset.pick!); } catch { /* A private window. */ }
    window.dispatchEvent(new CustomEvent('xtm-pick', { detail: { view, field: button.dataset.pick } }));
    light();
    // The rack opens (the click of the menu on the key of the view: Shift for the right-hand rack, Control to pop it out).
    (base ?? opener)?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: (clickEvent as MouseEvent).shiftKey, ctrlKey: (clickEvent as MouseEvent).ctrlKey, metaKey: (clickEvent as MouseEvent).metaKey }));
    button.closest('.fv-group')?.classList.remove('open');
  });
}
