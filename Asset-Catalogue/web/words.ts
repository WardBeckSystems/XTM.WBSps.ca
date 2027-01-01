/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the ASSETS face writes on its screens: the words for a title, a person, a format, a loudness, a reason, a time.
 *
 * Why a separate file: these are plain functions of a reply of the Audio Tap, tested without a page
 * (tools/check-asset-catalogue.mjs). The names of the fields are those of the Tap's docs/HTTP-API.md.
 *
 * Acronyms: UUID (Universally Unique Identifier), LUFS (Loudness Units relative to Full Scale). PEAK is the true peak
 * in decibels relative to full scale; its unit does not fit the screen and is in the manual.
 */

/** One value of a data type in the catalogue, as GET /api/catalogue?uuid= gives it. */
export interface Entry { entry_id: number; value: Record<string, unknown>; source?: unknown; may_leave?: boolean }
export type Entries = Record<string, Entry[] | undefined>;

interface LanguageText { language?: string; text: string }
interface Party { who?: string; names?: { text: string }[]; agreed?: boolean }
interface Reading { state?: string; value?: number; unit?: string; reason?: string }

const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {});
const texts = (value: unknown): LanguageText[] => (Array.isArray(record(value).texts) ? (record(value).texts as LanguageText[]) : []);

/** The first eight characters of a UUID: what a screen has room for. The tooltip has the whole. */
export const short = (uuid: string): string => uuid.slice(0, 8).toUpperCase();

/** The title entry that a face shows: the main one, else the first. */
export function titleEntry(entries: Entries): Entry | undefined {
  const all = entries.titles ?? [];
  return all.find((entry) => entry.value.kind === 'main') ?? all[0];
}

/** The first text of an entry with texts (a title, a description), or ''. */
export const firstText = (entry: Entry | undefined): string => texts(entry?.value)[0]?.text ?? '';

/**
 * A person or an organisation, in a few words. The name shows only when that person agreed: without `agreed` the role
 * shows and the name does not (the rule of the Tap's docs/PAM-DESIGN.md, section 5).
 */
export function personWords(entry: Entry): string {
  const party = record(entry.value.party) as Party;
  const kind = String(entry.value.kind ?? 'person').toUpperCase();
  const name = party.names?.[0]?.text ?? '';
  if (party.who === 'organisation') return `${kind}: ${name || 'NO NAME'}`;
  return `${kind}: ${party.agreed && name ? name : 'NAME NOT AGREED'}`;
}

/** The technical format in one line: container, sample rate, word length, channels. */
export function formatWords(entry: Entry | undefined): string {
  if (!entry) return 'NOT DECLARED';
  const audio = record(entry.value.audio), container = record(entry.value.container);
  const parts = [
    String(container.name ?? entry.value.name ?? ''),
    audio.sampling_rate ? `${audio.sampling_rate} HZ` : '',
    audio.sample_size ? `${audio.sample_size} BIT` : '',
    audio.channels ? `${audio.channels} CH` : '',
  ];
  return parts.filter(Boolean).join(' ') || 'NOT DECLARED';
}

/** The length of the audio in samples and its sample rate, from the declared format, or null when nobody declared it. */
export function lengthOf(entries: Entries): { samples: number; rate: number } | null {
  const duration = record(entries.formats?.[0]?.value.duration);
  const units = Number(duration.units), rate = Number(duration.rate);
  return units > 0 && rate > 0 ? { samples: units, rate } : null;
}

const readingWords = (reading: unknown, unit: string): string => {
  const read = record(reading) as Reading;
  if (read.state === 'measured' && typeof read.value === 'number') return `${read.value.toFixed(1)} ${unit}`;
  if (read.state === 'minus_infinity') return `SILENT`;
  return '';
};

/** The stored loudness in one line, or why there is none. Nothing is guessed. */
export function loudnessWords(entry: Entry | undefined): string {
  if (!entry) return 'NOT MEASURED';
  const loudness = readingWords(entry.value.integrated_loudness, 'LUFS'), peak = readingWords(entry.value.true_peak, '').trim();
  return [loudness, peak ? `PEAK ${peak}` : ''].filter(Boolean).join(' ') || `NOT MEASURED: ${String((record(entry.value.integrated_loudness) as Reading).reason ?? 'no reason given')}`;
}

/** Why a take was found. The text is null when it is private: then the part alone is told. */
export interface Reason { part: string; grade: number; text: string | null; data_type?: string | null; confidence?: number | null }
export function reasonWords(reason: Reason): string {
  const sure = typeof reason.confidence === 'number' ? ` (HEARD, ${Math.round(reason.confidence * 100)} %)` : '';
  return `${reason.part.toUpperCase()}: ${reason.text ?? 'PRIVATE'}${sure}`;
}

/** A place in a recording as hours, minutes and seconds, with the sample itself for the tooltip. */
export function clockWords(sample: number, rate: number): string {
  if (!(rate > 0) || !(sample >= 0)) return '--:--:--';
  const seconds = Math.floor(sample / rate);
  const two = (value: number): string => String(value).padStart(2, '0');
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

/** A number of bytes in a few characters. */
export function bytesWords(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes, place = 0;
  while (value >= 1000 && place < units.length - 1) { value /= 1000; place += 1; }
  return `${place ? value.toFixed(1) : value} ${units[place]}`;
}

/** The name of a file without its folders. */
export const fileName = (path: string): string => path.split(/[\\/]/).pop() ?? path;

/** A new identifier for a note or an answer. crypto.randomUUID is not there on a page without https. */
export function newIdentifier(kind: string): string {
  const digits = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${kind}-${digits}`;
}
