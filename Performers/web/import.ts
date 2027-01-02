/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads a list of performers from a coordination report, with this project's own parsers (../wireless/src, built for
 * the browser), or from a plain text table: CSV (Comma-Separated Values), where the person can say what each column is. All of it runs in the page: it asks no
 * Audio Tap and no server.
 * Why: user, 2026-12-24: "each should have an import button that loads a list of performers".
 * A program's export has its own words for the columns, so each column has a list of names that it can have.
 */

/** One row of an imported list: a performer's microphone or in-ear. */
export interface ImportRow {
  name: string; group: string; frequency: string; ear: boolean;
  /** The file's words for the equipment. */
  equipment: string;
  /** The fields that the console has no place for, by name: the overflow of the performer. */
  categories: Record<string, string>;
}

/** What a column of a table is for. ZONE: the group of a row that has no group, and also a category. */
export const ROLES = ['NAME', 'GROUP', 'ZONE', 'FREQUENCY', 'TYPE', 'CATEGORY', 'SKIP'] as const;
export type Role = (typeof ROLES)[number];
/** The roles that only one column can have. */
const SINGLE_ROLES: Role[] = ['NAME', 'GROUP', 'ZONE', 'FREQUENCY'];

/** The names that a column can have for each role, the best name first. */
const COLUMNS: [Role, string[]][] = [
  ['NAME', ['performer', 'performer name', 'channel name', 'name', 'device name', 'channel']],
  ['GROUP', ['group name', 'performer group', 'group', 'department']],
  ['ZONE', ['zone', 'location']],
  ['FREQUENCY', ['frequency', 'frequency (mhz)', 'freq', 'freq (mhz)', 'mhz']],
];
const TYPE_COLUMNS = ['type', 'device type', 'category', 'model', 'device', 'series'];
/** The sources of a list. Each has a parser in ../wireless/src, but not CSV: readTable reads it. */
export const SOURCES = [
  { source: 'WWB', title: 'Wireless Workbench', accept: '.shw', help: 'The show file (.shw).' },
  { source: 'IAS', title: 'IAS', accept: '.html,.htm,.docx', help: 'The coordination report: HTML (HyperText Markup Language) or Word.' },
  { source: 'SOUNDBASE', title: 'SoundBase', accept: '.csv', help: 'The CSV export of the report.' },
  { source: 'PDF', title: 'SoundBase PDF', accept: '.pdf', help: 'The PDF (Portable Document Format) frequency report.' },
  { source: 'CSV', title: 'CSV', accept: '.csv,.txt,.tsv,.xlsx', help: 'A coordination CSV or Excel sheet, or a list with NAME, GROUP, FREQUENCY, TYPE.' },
] as const;
export type Source = (typeof SOURCES)[number]['source'];

/** A type or model that is an in-ear system. */
const EAR = /\b(iem|in[- ]?ear|psm\d*|monitor|ear)/i;

/** The most letters of a group name. Two long names with the same start must stay two groups. */
export const GROUP_LETTERS = 40;

/** Splits the text into rows of fields. A field in quotation marks can hold the delimiter and new lines. */
export function table(text: string): string[][] {
  const first = text.split('\n', 20).join('\n');
  const delimiter = ['\t', ';', ','].sort((one, other) => first.split(other).length - first.split(one).length)[0]!;
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let place = 0; place < text.length; place++) {
    const character = text[place]!;
    if (quoted) {
      if (character !== '"') field += character;
      else if (text[place + 1] === '"') { field += '"'; place++; }
      else quoted = false;
    } else if (character === '"') quoted = true;
    else if (character === delimiter) { row.push(field.trim()); field = ''; }
    else if (character === '\n') { row.push(field.trim()); rows.push(row); row = []; field = ''; }
    else if (character !== '\r') field += character;
  }
  if (field || row.length) rows.push([...row, field.trim()]);
  return rows;
}

/** A table of a file: its column names, its lines, and what each column is for. */
export interface ColumnTable { names: string[]; lines: string[][]; roles: Role[] }

/** The role of each column, from its name. A column with a name that is not known is a category: nothing is lost. */
function rolesOf(names: string[]): Role[] {
  const lower = names.map((name) => name.toLowerCase());
  const roles = lower.map((name): Role => (!name ? 'SKIP' : TYPE_COLUMNS.includes(name) ? 'TYPE' : 'CATEGORY'));
  for (const [role, wanted] of COLUMNS) {
    const best = wanted.find((word) => lower.includes(word));
    if (best) roles[lower.indexOf(best)] = role;
  }
  return roles;
}

/** Gives the table of a text. Lines of a title can come before the column names; with no known name the first line has them. */
export function readTable(text: string): ColumnTable {
  return tableOf(table(text.replace(/^\uFEFF/, '')));
}

/** The table of a CSV file, or of the first sheet of an Excel file. */
export async function openTable(bytes: Uint8Array): Promise<ColumnTable> {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return readTable(new TextDecoder().decode(bytes)); // the first two bytes of a zip archive
  const parsers = await import('./wireless/wireless');
  await parsers.default();
  try { return tableOf(JSON.parse(parsers.read_sheet(bytes))); } catch (failure) { throw failure instanceof Error ? failure : new Error(String(failure)); }
}

function tableOf(all: string[][]): ColumnTable {
  const rows = all.filter((row) => row.some(Boolean));
  if (rows.length < 2) throw new Error('This file has no table: it needs a line of column names and one line for each channel.');
  const known = (row: string[]): number => rolesOf(row).filter((role) => SINGLE_ROLES.includes(role)).length;
  const heading = Math.max(0, rows.findIndex((row) => known(row) >= 2));
  const lines = rows.slice(heading + 1), width = Math.max(rows[heading]!.length, ...lines.map((line) => line.length));
  const names = Array.from({ length: width }, (_, place) => (rows[heading]![place] || `COLUMN ${place + 1}`).slice(0, 24));
  return { names, lines, roles: rolesOf(names) };
}

/** Gives a column its role. A role for one column only goes away from the column that had it. */
export function withRole(roles: Role[], place: number, role: Role): Role[] {
  return roles.map((had, other) => (other === place ? role : had === role && SINGLE_ROLES.includes(role) ? 'CATEGORY' : had));
}

/** A frequency in MHz with three decimals. Text that is not a carrier frequency gives ''. */
function megahertz(text: string): string {
  const value = Number(text.replace(/\s*mhz$/i, '').replace(',', '.'));
  return value > 100 && value < 3000 ? value.toFixed(3) : '';
}

/** The fields that a performer keeps in its overflow. */
const overflow = (equipment: string, fields: [string, string][]): Record<string, string> =>
  Object.fromEntries([...(equipment ? [['EQUIPMENT', equipment] as [string, string]] : []), ...fields].map(([name, value]) => [name, value.slice(0, 120)]));

/** The rows of a table. A line with no name takes its equipment and frequency as its name; a line with none of them is left out. */
export function tableRows({ names, lines, roles }: ColumnTable): ImportRow[] {
  const cell = (line: string[], role: Role): string => line[roles.indexOf(role)] ?? '';
  const rows = lines.map((line) => {
    const equipment = line.filter((_, place) => roles[place] === 'TYPE').filter(Boolean).join(' '), frequency = megahertz(cell(line, 'FREQUENCY'));
    const kept = names.map((name, place) => [name, line[place] ?? '', roles[place]] as const).filter(([, value, role]) => value && (role === 'CATEGORY' || role === 'ZONE'));
    return {
      name: cell(line, 'NAME') || (frequency && `${equipment} ${frequency}`.trim()),
      group: cell(line, 'GROUP') || cell(line, 'ZONE'), frequency, equipment, ear: EAR.test(equipment),
      categories: overflow(equipment, kept.map(([name, value]) => [name, value])),
    };
  });
  return numbered(rows.filter((row) => row.name));
}

/**
 * Cuts the names to their length, and makes them different. Channels of one name in one group are different channels:
 * the second one is "name 2". A microphone and an in-ear of one name stay one performer.
 */
function numbered(rows: ImportRow[]): ImportRow[] {
  const count = new Map<string, number>();
  return rows.map((row) => {
    const key = JSON.stringify([row.group.toLowerCase(), row.name.toLowerCase(), row.ear]), number = (count.get(key) ?? 0) + 1;
    count.set(key, number);
    const suffix = number > 1 ? ` ${number}` : '';
    return { ...row, name: row.name.slice(0, 40 - suffix.length) + suffix, group: row.group.slice(0, GROUP_LETTERS).trim() };
  });
}

/** What a file is, from its first bytes: its words for the person, and the module that reads it. */
const KINDS: [RegExp, string, Source | null][] = [
  [/^%PDF/, 'a PDF', 'PDF'],
  [/^PK/, 'a Word, Excel or ZIP file', null],
  [/^\s*(<\?xml[^>]*>\s*)?<show\b/i, 'a Wireless Workbench show', 'WWB'],
  [/^\s*(<\?xml[^>]*>\s*)?<(!doctype html|html)/i, 'an HTML page', 'IAS'],
];

/** Refuses a file that is for a different module, and names that module. */
export function checkKind(source: Source, bytes: Uint8Array): void {
  const start = new TextDecoder('latin1').decode(bytes.slice(0, 400)).replace(/^\u00EF\u00BB\u00BF/, '');
  const kind = KINDS.find(([pattern]) => pattern.test(start));
  // a show can be in an archive, and a Word file and an Excel file are one
  if (!kind || kind[2] === source || (!kind[2] && (source === 'WWB' || source === 'IAS' || source === 'CSV'))) return;
  throw new Error(kind[2] ? `This file is ${kind[1]}. Use the ${kind[2]} module.` : `This file is ${kind[1]}. Save it in the format of this module first.`);
}

/** The rows of a report of `source`. The parsers load at the first import. A table (CSV) is read with readTable. */
export async function readReport(source: Source, fileName: string, bytes: Uint8Array): Promise<ImportRow[]> {
  const parsers = await import('./wireless/wireless');
  await parsers.default();
  let found: { name: string; group: string; frequency: string; equipment: string; extra: [string, string][] }[];
  try { found = JSON.parse(parsers.read_report(source, fileName, bytes)); } catch (failure) { throw new Error(String(failure)); }
  if (!found.length) throw new Error('No channels found in this file.');
  return numbered(found.map(({ name, group, frequency, equipment, extra }) =>
    ({ name, group, frequency, equipment, ear: EAR.test(equipment), categories: overflow(equipment, extra) })));
}
