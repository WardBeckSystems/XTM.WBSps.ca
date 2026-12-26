/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * DOCUMENTATION ▸ API (Application Programming Interface) REFERENCE: every group, view, button, knob, list, storage key,
 * Tap address and file's logic, in one window with a search box (user, 2026-12-24: "all buttons all logic for pages for
 * strage groups for lists for anything shall be in the documentation"). The text is public/reference.json, written by
 * tools/build-reference.mjs. It has a link to the SCHEMATIC, and exports the entries shown as CSV (comma-separated
 * values) or JSON (JavaScript Object Notation) (user, 2026-12-26).
 *
 * A section draws its rows when it is opened: the whole reference is large.
 * Used by: app/lower-unit-switcher.ts (loaded the first time it shows).
 */
import './reference-view.css';
import { escapeMarkup } from '../core/escape-markup';
import { isShown } from '../modules/visible-loop';
import { showDocumentationPage } from './documentation-pages';
import { filtered, sectionsOf, toCsv, toJson, type Reference, type Section } from './reference-entries';

/** The most rows a section draws at once: a search narrows the rest (an export holds them all). */
const ROW_LIMIT = 600;

/** Gives the address of the schematic in the look of the address now. */
const schematicAddress = (): string => {
  const look = location.hash.split('/')[1];
  return `#schematic${look ? `/${look}` : ''}`;
};

/** Saves `text` as the file `name`. */
function save(name: string, type: string, text: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

/** Gives the table of a section. */
function tableHtml(section: Section): string {
  const head = section.head.length ? `<thead><tr>${section.head.map((cell) => `<th scope="col">${escapeMarkup(cell)}</th>`).join('')}</tr></thead>` : '';
  const body = section.rows.slice(0, ROW_LIMIT).map((row) => `<tr>${row.cells.map((cell) => `<td>${escapeMarkup(cell)}</td>`).join('')}</tr>`).join('');
  const more = section.rows.length > ROW_LIMIT ? `<p>${section.rows.length - ROW_LIMIT} more rows: search to narrow.</p>` : '';
  return `<table>${head}<tbody>${body}</tbody></table>${more}`;
}

/** Draws the reference in `stage`. CLOSE and Escape give back what the rack showed before. */
export function mount(stage: HTMLElement): void {
  stage.innerHTML = `<div class="ref-bar"><h1 class="ref-title" tabindex="-1">API REFERENCE</h1>
    <a class="ref-schematic" href="${schematicAddress()}" title="Back to the schematic">SCHEMATIC</a>
    <input type="search" class="ref-find" placeholder="find a button, key, list, address, file" aria-label="find in the reference" spellcheck="false">
    <span class="ref-count" aria-live="polite"></span>
    <button type="button" class="ref-export" data-export="csv" title="Download the entries shown as a CSV file" aria-describedby="referenceExportNote" disabled>EXPORT CSV</button>
    <button type="button" class="ref-export" data-export="json" title="Download the entries shown as a JSON file" aria-describedby="referenceExportNote" disabled>EXPORT JSON</button>
    <span class="ref-note" id="referenceExportNote"></span>
    <button type="button" class="ref-close">CLOSE</button></div><div class="ref-body">loading…</div>`;
  const body = stage.querySelector<HTMLElement>('.ref-body')!, find = stage.querySelector<HTMLInputElement>('.ref-find')!, count = stage.querySelector<HTMLElement>('.ref-count')!;
  const note = stage.querySelector<HTMLElement>('.ref-note')!, exportKeys = stage.querySelectorAll<HTMLButtonElement>('.ref-export');
  let sections: Section[] = [], shown: Section[] = [];
  const draw = (): void => {
    const words = find.value.trim();
    shown = filtered(sections, words);
    const entries = shown.reduce((total, section) => total + section.rows.length, 0);
    count.textContent = `${shown.length} sections`;
    note.textContent = words ? `export: the ${entries} entries shown` : `export: all ${entries} entries`;
    exportKeys.forEach((key) => { key.disabled = !entries; });
    body.innerHTML = shown.map((section) => `<details><summary>${escapeMarkup(section.title)} <i>${section.rows.length}</i></summary></details>`).join('');
    body.querySelectorAll<HTMLDetailsElement>('details').forEach((details, order) => {
      const fill = () => { if (details.open && details.children.length === 1) details.insertAdjacentHTML('beforeend', tableHtml(shown[order]!)); };
      details.addEventListener('toggle', fill);
      if (words && shown.length <= 8) { details.open = true; fill(); }
    });
  };
  find.addEventListener('input', draw);
  find.addEventListener('keydown', (keyEvent) => keyEvent.stopPropagation()); // the console's own keys do not hear the typing
  exportKeys.forEach((key) => key.addEventListener('click', () => {
    const words = find.value.trim(), entries = shown.flatMap((section) => section.rows.map((row) => row.entry));
    const name = `ward-beck-api-reference${words ? '-filtered' : ''}`;
    if (key.dataset.export === 'csv') save(`${name}.csv`, 'text/csv;charset=utf-8', toCsv(entries));
    else save(`${name}.json`, 'application/json', toJson(entries, words));
  }));
  const link = stage.querySelector<HTMLAnchorElement>('.ref-schematic')!;
  window.addEventListener('hashchange', () => { link.href = schematicAddress(); });
  link.addEventListener('click', (clickEvent) => {
    // a click with a modifier opens the address in a tab of its own, as with any link
    if (clickEvent.ctrlKey || clickEvent.metaKey || clickEvent.shiftKey) return;
    clickEvent.preventDefault();
    showDocumentationPage('schematic', '#schematicStage .sc-reference');
  });
  const leave = (): void => (window as unknown as { xtmCloseView?: (view: string) => void }).xtmCloseView?.('reference');
  stage.querySelector('.ref-close')!.addEventListener('click', leave);
  // isShown, not offsetParent: the sheet is position: fixed, and a fixed element has no offsetParent
  document.addEventListener('keydown', (keyEvent) => { if (keyEvent.key === 'Escape' && !keyEvent.defaultPrevented && isShown(stage)) { keyEvent.preventDefault(); leave(); } });
  fetch('reference.json').then((response) => response.json()).then((reference: Reference) => { sections = sectionsOf(reference); draw(); })
    .catch(() => { body.textContent = 'The reference did not load.'; });
}
