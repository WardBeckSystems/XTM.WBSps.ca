/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads a list of performers from a coordination report, with the APK.softapp.DATATYPE.wireless parsers
 * (../wireless, built for the browser), or from a plain text table: CSV (Comma-Separated Values).
 * Why: user, 2026-12-24: "each should have an import button that loads a list of performers".
 * A program's export has its own words for the columns, so each column has a list of names that it can have.
 */

/** One row of an imported list: a performer's microphone or in-ear. */
export interface ImportRow { name: string; group: string; frequency: string; ear: boolean }

const COLUMNS = {
  name: ['performer', 'performer name', 'channel name', 'name', 'device name', 'channel'],
  group: ['group name', 'performer group', 'zone', 'department', 'group', 'location'],
  frequency: ['frequency', 'frequency (mhz)', 'freq', 'freq (mhz)', 'mhz'],
  type: ['type', 'device type', 'category', 'model', 'device', 'series'],
};
/** The report sources that have a parser. Each parser is the repository APK.softapp.DATATYPE.wireless.<repository>. */
export const SOURCES = [
  { source: 'WWB', repository: 'SHUREwirelessWorkbench', title: 'Wireless Workbench', accept: '.shw', help: 'The show file (.shw).' },
  { source: 'IAS', repository: 'IAS', title: 'IAS', accept: '.html,.htm', help: 'The HTML (HyperText Markup Language) coordination report.' },
  { source: 'SOUNDBASE', repository: 'SOUNDbase', title: 'SoundBase', accept: '.csv', help: 'The CSV export of the report.' },
  { source: 'PDF', repository: 'PDF', title: 'SoundBase PDF', accept: '.pdf', help: 'The PDF (Portable Document Format) frequency report.' },
  { source: 'CSV', repository: 'CSV', title: 'CSV', accept: '.csv,.txt,.tsv', help: 'A coordination CSV, or a list with NAME, GROUP, FREQUENCY, TYPE.' },
] as const;
export type Source = (typeof SOURCES)[number]['source'];

/** A type or model that is an in-ear system. */
const EAR = /\b(iem|in[- ]?ear|psm\d*|monitor|ear)/i;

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

/** Gives the performers' rows of a table. It throws when no row of column names is found. */
export function readList(text: string): ImportRow[] {
  const rows = table(text.replace(/^\uFEFF/, ''));
  const columnOf = (names: string[], wanted: string[]): number => {
    for (const word of wanted) { const place = names.indexOf(word); if (place >= 0) return place; }
    return -1;
  };
  // Lines of a title can come before the column names.
  for (let line = 0; line < rows.length; line++) {
    const names = rows[line]!.map((word) => word.toLowerCase());
    const name = columnOf(names, COLUMNS.name), group = columnOf(names, COLUMNS.group), frequency = columnOf(names, COLUMNS.frequency);
    if (name < 0 || (group < 0 && frequency < 0)) continue;
    const types = COLUMNS.type.map((word) => names.indexOf(word)).filter((place) => place >= 0);
    return rows.slice(line + 1).filter((row) => row[name]).map((row) => ({
      name: row[name]!.slice(0, 40),
      group: (row[group] ?? '').slice(0, 24),
      frequency: (row[frequency] ?? '').slice(0, 16),
      ear: types.some((place) => EAR.test(row[place] ?? '')),
    }));
  }
  throw new Error('No column names found: the list needs a NAME column and a GROUP or FREQUENCY column.');
}

/** The rows of a report of `source`. The parsers load at the first import. */
export async function readReport(source: Source, fileName: string, bytes: Uint8Array): Promise<ImportRow[]> {
  const parsers = await import('./wireless/wireless');
  await parsers.default();
  let found: { name: string; group: string; frequency: string; equipment: string }[] = [], refusal: unknown;
  try { found = JSON.parse(parsers.read_report(source, fileName, bytes)); } catch (failure) { refusal = failure; }
  // Channels of one name in one group are different channels: the second one is "name 2". A microphone and an
  // in-ear of one name stay one performer.
  const count = new Map<string, number>();
  const rows = found.map((row) => {
    const ear = EAR.test(row.equipment), key = JSON.stringify([row.group, row.name.toLowerCase(), ear]);
    const number = (count.get(key) ?? 0) + 1;
    count.set(key, number);
    const suffix = number > 1 ? ` ${number}` : '';
    return { name: row.name.slice(0, 40 - suffix.length) + suffix, group: row.group.slice(0, 24), frequency: row.frequency.slice(0, 16), ear };
  });
  if (rows.length) return rows;
  // A list of names with no frequencies is not a coordination report: read it as a plain table.
  if (source === 'CSV') return readList(new TextDecoder().decode(bytes));
  throw new Error(refusal ? String(refusal) : 'No channels found in this file.');
}
