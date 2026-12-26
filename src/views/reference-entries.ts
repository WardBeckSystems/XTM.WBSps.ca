/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The entries of the API (Application Programming Interface) reference and their two export files: CSV (comma-separated
 * values) and JSON (JavaScript Object Notation).
 *
 * Why: the user asked for it (user, 2026-12-26: "In the reference there should be exports for CSV and JSON"). Each row
 * that the reference shows carries one entry, so that an export holds what is on screen and nothing else.
 *
 * Why a separate file: it has no page and no stylesheet, so that tools/check-reference-export.mjs can run it in Node.
 * Used by: views/reference-view.ts.
 */

/** One call of a Tap address, as tools/build-reference.mjs reads it from the source. */
export interface Call { method: string; parameters: string }
/** One control of a view, as tools/reference-collect.js gives it. */
export interface Control { model: string; module: string; group: string; kind: string; name: string; about: string; count: number; choices: string[] }
export interface View { view: string; name?: string; about?: string; pages?: string[]; controls: Control[] }
export interface Reference {
  rules: string;
  groups: { name: string; views: string[] }[];
  views: View[];
  chrome: View[];
  storage: { name: string; group: string; files: string[] }[];
  addresses: { name: string; files: string[]; calls?: Call[] }[];
  files: { file: string; words: string }[];
}
/** One entry of an export. `method`, `path` and `parameters` are '' where the reference does not know them. */
export interface Entry { group: string; kind: string; name: string; method: string; path: string; parameters: string; description: string }
/** One row on screen and the entry that it exports. */
export interface Row { cells: string[]; entry: Entry }
/** One section: its title and its rows. */
export interface Section { title: string; head: string[]; rows: Row[] }

/** The fields of an entry, in the order of the columns of the CSV file. */
export const FIELDS = ['group', 'kind', 'name', 'method', 'path', 'parameters', 'description'] as const;

/** Gives a row of `cells` with its entry. */
function row(cells: string[], group: string, kind: string, name: string, rest: Partial<Entry>): Row {
  return { cells, entry: { group, kind, name, method: '', path: '', parameters: '', description: '', ...rest } };
}

/** Gives the sections of the reference. */
export function sectionsOf(reference: Reference): Section[] {
  const rules = reference.rules.split(/\n## /).slice(1).map((part): Section => {
    const [title = '', ...lines] = part.split('\n');
    const group = `Rules · ${title}`;
    return { title: group, head: [], rows: lines.filter((line) => line.trim() && !/^\|[-|\s]+\|$/.test(line)).map((line) => {
      const cells = line.startsWith('|') ? line.slice(1, -1).split('|').map((cell) => cell.trim()) : [line.replace(/^- /, '')];
      return row(cells, group, 'rule', cells.length > 1 ? cells[0]! : '', { description: cells.slice(cells.length > 1 ? 1 : 0).join(' · ') });
    }) };
  });
  return [
    ...rules,
    { title: 'Groups', head: ['Group', 'Buckets'], rows: reference.groups.map((group) => row([group.name, group.views.join(', ')], 'Groups', 'group', group.name, { description: group.views.join(', ') })) },
    ...[...reference.views, ...reference.chrome].map((view): Section => {
      const group = `Bucket · ${view.name ?? view.view}${view.pages?.length ? ` (pages: ${view.pages.join(', ')})` : ''}`;
      return { title: group, head: ['Module', 'Group', 'Kind', 'Name', 'What it does', 'Count'], rows: view.controls.map((control) => {
        const module = [control.model, control.module].filter(Boolean).join(' · ');
        const choices = control.choices.length ? ` Choices: ${control.choices.join(', ')}.` : '';
        return row([module, control.group, control.kind, control.name, `${control.about}${choices}`, String(control.count)],
          group, control.kind, [module, control.group, control.name].filter(Boolean).join(' · '), { parameters: control.choices.join(' | '), description: control.about });
      }) };
    }),
    { title: 'Storage keys (this browser)', head: ['Group', 'Key', 'Files'], rows: reference.storage.map((entry) =>
      row([entry.group, entry.name, entry.files.join(', ')], 'Storage keys (this browser)', 'storage key', entry.name, { description: `Used by: ${entry.files.join(', ')}` })) },
    { title: 'Tap addresses', head: ['Address', 'Method', 'Parameters', 'Files'], rows: reference.addresses.flatMap((address) =>
      (address.calls?.length ? address.calls : [{ method: '', parameters: '' }]).map((call) =>
        row([address.name, call.method, call.parameters, address.files.join(', ')], 'Tap addresses', 'Tap address', address.name,
          { method: call.method, path: address.name, parameters: call.parameters, description: `Used by: ${address.files.join(', ')}` }))) },
    ...reference.files.map((entry): Section => ({ title: `Logic · ${entry.file}`, head: [], rows: [row([entry.words], `Logic · ${entry.file}`, 'logic', entry.file, { description: entry.words })] })),
  ];
}

/** Gives the sections and rows that hold `filter`: all of them when `filter` is ''. A title that holds it keeps all its rows. */
export function filtered(sections: Section[], filter: string): Section[] {
  const words = filter.toLowerCase().trim();
  if (!words) return sections;
  const holds = (text: string) => text.toLowerCase().includes(words);
  return sections.map((section) => (holds(section.title) ? section : { ...section, rows: section.rows.filter((one) => holds(one.cells.join(' '))) }))
    .filter((section) => section.rows.length);
}

/**
 * Gives `value` as one CSV cell: in quotation marks, each quotation mark doubled. A text that a spreadsheet would run as
 * a formula (it starts with = + - @, also their full-width forms, or with a tab or a line break) gets an apostrophe
 * first, so that the spreadsheet shows it as text.
 */
export function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@＝＋－＠]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Gives the CSV file of `entries`: a byte order mark (a spreadsheet then reads it as UTF-8), a head line, one line each. */
export function toCsv(entries: Entry[]): string {
  const lines = [FIELDS as readonly string[], ...entries.map((entry) => FIELDS.map((field) => entry[field]))];
  return `\uFEFF${lines.map((cells) => cells.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

/** Gives the JSON file of `entries`, with the filter that chose them ('' = all of the reference). */
export function toJson(entries: Entry[], filter: string): string {
  return `${JSON.stringify({ reference: 'Ward-Beck XTM API reference', filter, count: entries.length, entries }, null, 1)}\n`;
}
