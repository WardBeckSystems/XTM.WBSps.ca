/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The IMPORT bucket: one module for each source, each with the rows of its file above and the running list of
 * frequencies below. Opening a file changes nothing: only PUSH puts the selected rows in the list. The CSV
 * (Comma-Separated Values) module has a second module that says what each column is.
 * Why: user, 2027-01-02: "a preview and push, select all, select group, search filter and so on, same thing for each. the
 * CSV may need another to be sure that there is extra categories".
 */
import { escapeMarkup } from '../../src/core/escape-markup';
import { bayHtml, moduleHtml, optionsHtml, wordOptionsHtml } from './face';
import { ROLES, SOURCES, checkKind, openTable, readReport, tableRows, withRole, type ColumnTable, type ImportRow, type Role, type Source } from './import';
import { NO_FILTER, ROW_STATES, categoryWords, compare, listAfter, passes, type Filter, type PreviewRow } from './preview';
import { CHANGED, groups, merge } from './store';

const LARGEST_FILE = 20_000_000;
/** A category with more values than this (a serial number) is no help as a filter; the search finds it. */
const MOST_FILTER_VALUES = 40;

const importerHtml = ({ source, title, accept, help }: (typeof SOURCES)[number]): string => moduleHtml(source, 5, `${source} IMPORT`, `
  <div class="performer-tools"><b class="performer-title">${escapeMarkup(title)}</b><p>${escapeMarkup(help)}</p>
    <button type="button" class="wbs-key performer-key" data-performer-import>OPEN FILE</button>
    <input type="file" data-file accept="${escapeMarkup(accept)}" hidden></div>
  <div class="performer-tools">
    <input type="search" data-filter="search" placeholder="search" aria-label="Search">
    <label>GROUP<select data-filter="group"></select></label>
    <label>STATE<select data-filter="state">${wordOptionsHtml('ALL', ROW_STATES, '')}</select></label>
    <label>CATEGORY<select data-filter="category"></select></label></div>
  <div class="performer-table performer-file"><table><thead><tr><th></th><th>NAME</th><th>MHz</th><th>FOR</th><th>CATEGORIES</th><th>IN THE LIST</th><th>STATE</th></tr></thead><tbody data-rows></tbody></table></div>
  <div class="performer-tools">
    <button type="button" class="wbs-key performer-key" data-select="all">SELECT ALL</button>
    <button type="button" class="wbs-key performer-key" data-select="none">SELECT NONE</button>
    <label class="performer-target">PUSH INTO<select data-target></select></label>
    <button type="button" class="wbs-key performer-key" data-push disabled>PUSH</button></div>
  <p role="status"></p>
  <b class="performer-list-title" data-list-title></b>
  <div class="performer-table performer-list"><table><thead><tr><th>MHz</th><th>NAME</th><th>GROUP</th><th>FOR</th><th></th></tr></thead><tbody data-list></tbody></table></div>`, source);

const columnsHtml = (): string => moduleHtml('COLUMNS', 3, 'CSV COLUMNS', `
  <p>What each column of the file is. CATEGORY keeps the column with the performer.</p>
  <div class="performer-table"><table><thead><tr><th>COLUMN</th><th>EXAMPLE</th><th>USE AS</th></tr></thead><tbody data-columns></tbody></table></div>
  <p data-column-words></p>`, 'COLUMNS');

const use = (ear: boolean): string => (ear ? 'IN-EAR' : 'MIC');
const messageRow = (columns: number, words: string): string => `<tr><td colspan="${Number(columns)}">${escapeMarkup(words)}</td></tr>`;

/** The rows that the filter shows, under a heading for each group. */
function rowsHtml(shown: [PreviewRow, number][]): string {
  const byGroup = new Map<string, [PreviewRow, number][]>();
  for (const one of shown) byGroup.set(one[0].group, [...(byGroup.get(one[0].group) ?? []), one]);
  return [...byGroup].map(([group, members]) => `<tr class="performer-group-row"><th><input type="checkbox" data-select-group="${escapeMarkup(group)}" aria-label="Select group ${escapeMarkup(group)}"></th>
    <th colspan="6">${escapeMarkup(group)} (${members.length})</th></tr>${members.map(([{ row, state, listed }, place]) => {
    const categories = Object.entries(row.categories).map(([name, value]) => categoryWords(name, value)).join(' · ');
    return `<tr data-state="${escapeMarkup(state)}"><td><input type="checkbox" data-row="${Number(place)}" aria-label="Select ${escapeMarkup(row.name)}"></td><td>${escapeMarkup(row.name)}</td><td>${escapeMarkup(row.frequency)}</td>
      <td>${escapeMarkup(use(row.ear))}</td><td class="performer-categories" title="${escapeMarkup(categories)}">${escapeMarkup(categories)}</td><td>${escapeMarkup(listed)}</td><td>${escapeMarkup(state)}</td></tr>`;
  }).join('')}`).join('');
}

/** The categories that the filter offers: those that have more than one value, but not a different one for each row. */
function filterCategories(rows: ImportRow[]): string[] {
  const values = new Map<string, Set<string>>();
  for (const row of rows) for (const [name, value] of Object.entries(row.categories)) values.set(name, (values.get(name) ?? new Set()).add(value));
  return [...values].filter(([, found]) => found.size <= MOST_FILTER_VALUES).flatMap(([name, found]) => [...found].sort().map((value) => categoryWords(name, value)));
}

/** Makes one import module work. `columns` is the second module, which only CSV has. */
function startImporter(module: HTMLElement, source: Source, columns: HTMLElement | null): void {
  const part = <Kind extends HTMLElement = HTMLElement>(selector: string): Kind => module.querySelector<Kind>(selector)!;
  const status = part('[role="status"]'), picker = part<HTMLInputElement>('[data-file]'), pushKey = part<HTMLButtonElement>('[data-push]');
  let table: ColumnTable | null = null, rows: ImportRow[] = [], previews: PreviewRow[] = [], filter: Filter = { ...NO_FILTER }, target = '';
  const selected = new Set<number>();
  const shown = (): [PreviewRow, number][] => previews.map((preview, place): [PreviewRow, number] => [preview, place]).filter(([preview]) => passes(preview, filter));
  const chosenRows = (): ImportRow[] => rows.filter((_, place) => selected.has(place));

  /** Shows what is selected: the boxes, the count, and the running list as it will be. */
  const drawSelection = (): void => {
    const visible = shown(), hidden = selected.size - visible.filter(([, place]) => selected.has(place)).length;
    for (const box of module.querySelectorAll<HTMLInputElement>('[data-row]')) box.checked = selected.has(Number(box.dataset.row));
    for (const box of module.querySelectorAll<HTMLInputElement>('[data-select-group]')) {
      const members = visible.filter(([preview]) => preview.group === box.dataset.selectGroup), count = members.filter(([, place]) => selected.has(place)).length;
      box.checked = count === members.length;
      box.indeterminate = count > 0 && count < members.length;
    }
    pushKey.disabled = !selected.size;
    pushKey.textContent = `PUSH ${selected.size} OF ${rows.length}${hidden ? ` (${hidden} NOT SHOWN)` : ''}`;
    const list = listAfter(chosenRows(), groups(), target), added = list.filter((line) => line.added).length;
    part('[data-list-title]').textContent = `RUNNING LIST${added ? ' AFTER THE PUSH' : ''}: ${list.length} LINES${added ? `, ${added} NEW OR CHANGED` : ''}`;
    part('[data-list]').innerHTML = list.map((line) => `<tr${line.added ? ' data-added' : ''}><td>${escapeMarkup(line.frequency || '—')}</td><td>${escapeMarkup(line.name)}</td><td>${escapeMarkup(line.group)}</td>
      <td>${escapeMarkup(line.frequency ? use(line.ear) : '')}</td><td>${line.added ? 'PUSH' : ''}</td></tr>`).join('') || messageRow(5, 'The list is empty.');
  };
  const drawRows = (): void => {
    part('[data-rows]').innerHTML = rowsHtml(shown()) || messageRow(7, rows.length ? 'No row passes the filter.' : 'Open a file to see its rows. Nothing goes in the list before PUSH.');
    drawSelection();
  };
  /** Compares the rows with the running list again. */
  const drawAll = (): void => {
    const all = groups();
    if (target && !all.some((group) => group.name === target)) target = '';
    previews = compare(rows, all, target);
    const groupNames = [...new Set(previews.map((preview) => preview.group))].sort(), categories = filterCategories(rows);
    if (!groupNames.includes(filter.group)) filter.group = '';
    if (!categories.includes(filter.category)) filter.category = '';
    part('[data-filter="group"]').innerHTML = wordOptionsHtml('ALL', groupNames, filter.group);
    part('[data-filter="category"]').innerHTML = wordOptionsHtml('ALL', categories, filter.category);
    part('[data-target]').innerHTML = wordOptionsHtml('AS IN THE FILE', all.map((group) => group.name), target);
    drawRows();
  };
  /** Selects what the push would change. A row that clashes waits for the person. */
  const selectUseful = (): void => {
    selected.clear();
    previews.forEach(({ state }, place) => { if (state === 'NEW' || state === 'CHANGES') selected.add(place); });
    drawSelection();
    const count = (state: string): number => previews.filter((preview) => preview.state === state).length;
    if (rows.length) status.textContent = `${rows.length} rows in the file: ${ROW_STATES.map((state) => `${count(state)} ${state}`).join(', ')}.`;
  };
  const drawColumns = (): void => {
    if (!columns) return;
    const { names, lines, roles } = table ?? { names: [], lines: [], roles: [] };
    columns.querySelector('[data-columns]')!.innerHTML = names.map((name, place) => `<tr><td>${escapeMarkup(name)}</td><td>${escapeMarkup(lines.find((line) => line[place])?.[place] ?? '')}</td>
      <td><select data-column="${Number(place)}" aria-label="Use ${escapeMarkup(name)} as">${optionsHtml(ROLES.map((role) => [role, role]), roles[place]!)}</select></td></tr>`).join('') || messageRow(3, 'Open a file in the CSV module.');
    const kept = names.filter((_, place) => roles[place] === 'CATEGORY' || roles[place] === 'ZONE');
    columns.querySelector('[data-column-words]')!.textContent = !table ? '' : kept.length ? `Extra categories: ${kept.join(', ')}.` : 'No extra categories.';
  };
  const take = (found: ImportRow[]): void => { rows = found; drawAll(); selectUseful(); };
  const open = async (file: File): Promise<void> => {
    if (file.size > LARGEST_FILE) throw new Error('The file is larger than 20 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    checkKind(source, bytes);
    const opened = source === 'CSV' ? await openTable(bytes) : null;
    const found = opened ? tableRows(opened) : await readReport(source, file.name, bytes);
    table = opened;
    filter = { ...NO_FILTER };
    for (const control of module.querySelectorAll<HTMLInputElement>('[data-filter="search"], [data-filter="state"]')) control.value = '';
    drawColumns();
    take(found);
  };
  const push = (): void => {
    const chosen = chosenRows();
    try {
      const taken = merge(chosen, target);
      selected.clear();
      drawSelection();
      status.textContent = `${taken} of ${chosen.length} rows pushed to the list.${taken < chosen.length ? ' The others need a new group, and there can be 40 groups.' : ''}`;
    } catch (failure) { status.textContent = (failure as Error).message; }
  };
  const select = (places: number[], on: boolean): void => { for (const place of places) if (on) selected.add(place); else selected.delete(place); drawSelection(); };

  module.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-performer-import], [data-select], [data-push]');
    if (!key) return;
    if ('performerImport' in key.dataset) picker.click();
    else if (key.dataset.select) select(shown().map(([, place]) => place), key.dataset.select === 'all');
    else push();
  });
  module.addEventListener('input', (inputEvent) => {
    const control = inputEvent.target as HTMLInputElement, field = control.dataset.filter as keyof Filter | undefined;
    if (field) { filter[field] = control.value; drawRows(); }
  });
  module.addEventListener('change', (changeEvent) => {
    const control = changeEvent.target as HTMLInputElement, { row, selectGroup } = control.dataset;
    if (row !== undefined) select([Number(row)], control.checked);
    else if (selectGroup !== undefined) select(shown().filter(([preview]) => preview.group === selectGroup).map(([, place]) => place), control.checked);
    else if ('target' in control.dataset) { target = control.value; drawAll(); selectUseful(); }
    else if (control === picker && picker.files?.[0]) {
      const file = picker.files[0];
      void open(file).catch((failure: Error) => { status.textContent = `${file.name}: ${failure.message}`; }).finally(() => { picker.value = ''; });
    }
  });
  columns?.addEventListener('change', (changeEvent) => {
    const control = changeEvent.target as HTMLSelectElement;
    if (!table || control.dataset.column === undefined) return;
    table = { ...table, roles: withRole(table.roles, Number(control.dataset.column), control.value as Role) };
    drawColumns();
    take(tableRows(table));
    if (!rows.length) status.textContent = 'No column is the NAME or the FREQUENCY. Set one in CSV COLUMNS.';
  });
  window.addEventListener(CHANGED, drawAll);
  drawColumns();
  drawAll();
}

/** Draws the IMPORT bucket on `stage`. */
export function mountImport(stage: HTMLElement): void {
  stage.innerHTML = bayHtml(SOURCES.map(importerHtml).join('') + columnsHtml());
  const moduleOf = (hook: string): HTMLElement => stage.querySelector<HTMLElement>(`[data-performer-module="${hook}"]`)!;
  for (const { source } of SOURCES) startImporter(moduleOf(source), source, source === 'CSV' ? moduleOf('COLUMNS') : null);
}
