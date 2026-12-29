/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The sample tracks of the page: the public library Ward-Beck-AI-SHLOCK-jingles, read from its `tracks.json` list and
 * kept in memory as the compressed files (about 40 megabytes).
 *
 * - Nothing is fetched until a view asks (`loadSamples`, when a cart machine is first on screen).
 * - The list: the copy that the deploy put beside the site (samples/), and the published list on GitHub Pages. The
 *   published list says which tracks there are, so a new track shows with no code change. A track that the site has
 *   with the same size comes from the site; a different or new one comes from GitHub Pages.
 * - Three files at a time. A file that did not come is tried again at the next call of `loadSamples`.
 * - Nothing is decoded here: a player decodes the carts that it needs.
 *
 * localStorage `xtm.samples` names another copy of the published library (a test).
 *
 * Used by: SUB MODULE - Carousel-Player.WBSps.ca/web (the shell holds it, so that any module can use it).
 */

/** The published library. */
const PUBLISHED = 'https://wardbecksystems.github.io/Ward-Beck-AI-SHLOCK-jingles/';
/** The folder that the sample tracks stand in, in the identifier of a cart (the Audio Tap uses the same). */
const FOLDER = 'SHLOCK/';
const AT_ONE_TIME = 3;

export interface Sample { identifier: string; name: string; bytes: number; address: string }
export interface SampleStatus { state: 'idle' | 'loading' | 'ready' | 'failed'; loaded: number; total: number; bytes: number; message: string }

let samples: Sample[] = [];
const files = new Map<string, Blob>();
const waiting = new Map<string, Promise<Blob>>();
const listeners = new Set<() => void>();
let state: SampleStatus['state'] = 'idle';
let message = '';
let working: Promise<void> | null = null;

/** Tells if `identifier` is a cart of a sample track. */
export const isSample = (identifier: string): boolean => identifier.startsWith(FOLDER);
/** Gives the tracks of the list, empty before the list came. */
export const sampleList = (): readonly Sample[] => samples;
/** Gives the name of a sample track, from the list or from its file name. */
export const sampleName = (identifier: string): string =>
  samples.find((sample) => sample.identifier === identifier)?.name ?? identifier.slice(FOLDER.length).replace(/\.[^.]+$/, '');
/** Calls `listener` at each change of the list or of the state. */
export const onSamples = (listener: () => void): void => { listeners.add(listener); };
const tell = (): void => listeners.forEach((listener) => listener());

export function sampleStatus(): SampleStatus {
  return { state, loaded: files.size, total: samples.length, bytes: [...files.values()].reduce((sum, file) => sum + file.size, 0), message };
}

/** Reads the list of the library at `base`, or nothing. A file outside the library is left out. */
async function readList(base: string): Promise<Sample[]> {
  try {
    const response = await fetch(new URL('tracks.json', base), { cache: 'no-cache' });
    if (!response.ok) return [];
    const list = await response.json() as { tracks?: { title?: string; file?: string; bytes?: number }[] };
    return (list.tracks ?? []).flatMap(({ title, file, bytes }) => {
      if (!file) return [];
      const address = new URL(file, base).href;
      if (!address.startsWith(base)) return [];
      const fileName = decodeURIComponent(address.slice(address.lastIndexOf('/') + 1));
      return [{ identifier: FOLDER + fileName, name: title || fileName, bytes: bytes ?? 0, address }];
    });
  } catch {
    return [];
  }
}

/** Gives the compressed file of one sample. It is fetched one time, also when two callers ask together. */
export function sampleFile(identifier: string): Promise<Blob> {
  const kept = files.get(identifier);
  if (kept) return Promise.resolve(kept);
  let request = waiting.get(identifier);
  if (!request) {
    request = (async () => {
      const sample = samples.find((candidate) => candidate.identifier === identifier);
      if (!sample) throw new Error(`${identifier}: not in the sample library`);
      const response = await fetch(sample.address);
      if (!response.ok) throw new Error(`${sample.address}: ${response.status}`);
      const file = await response.blob();
      files.set(identifier, file);
      tell();
      return file;
    })().finally(() => waiting.delete(identifier));
    waiting.set(identifier, request);
  }
  return request;
}

/** Fetches the list and every file that is not in memory. Returns when done; a second call while it works gives the same work. */
export function loadSamples(): Promise<void> {
  if (working) return working;
  if (state === 'ready') return Promise.resolve();
  working = (async () => {
    state = 'loading';
    message = '';
    tell();
    if (!samples.length) {
      let published = PUBLISHED;
      try { published = localStorage.getItem('xtm.samples') || PUBLISHED; } catch { /* blocked storage */ }
      const [site, remote] = await Promise.all([readList(new URL('samples/', document.baseURI).href), readList(published)]);
      samples = remote.length ? remote.map((sample) => site.find((copy) => copy.identifier === sample.identifier && copy.bytes === sample.bytes) ?? sample) : site;
      tell();
    }
    const queue = samples.filter((sample) => !files.has(sample.identifier));
    let failed = 0;
    await Promise.all(Array.from({ length: AT_ONE_TIME }, async () => {
      for (let sample = queue.shift(); sample; sample = queue.shift()) {
        try { await sampleFile(sample.identifier); } catch { failed += 1; }
      }
    }));
    state = samples.length && !failed ? 'ready' : 'failed';
    message = !samples.length ? 'NO SAMPLE TRACKS: OFFLINE, OR THE LIBRARY IS NOT THERE' : failed ? `${failed} SAMPLE TRACKS DID NOT COME` : '';
    tell();
  })().finally(() => { working = null; });
  return working;
}
