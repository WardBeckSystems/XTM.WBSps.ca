/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Keeps the values of a few parameters of the Audio Tap's registry, and sets them: the link of the OWN CONTROLS bucket.
 *
 * Why: a copied control shows the value of its source and writes to it (XTM (Ward-Beck XTM console) #442). The link
 * reads only what is under the paths it watches (`GET /api/params?path=faders/3&since=912`: `path` finds what is
 * *under* it), and only what changed since its last read. After a failed read, or an answer with a lower revision (the
 * Audio Tap started again), it reads all again. Each path has one POST at a time: a newer value waits and replaces
 * the one that waited. The caller reads four times a second, only while its bucket shows.
 * No page code: tools/check-own-controls.mjs runs it with a stand-in for `fetch`.
 *
 * Used by: src/views/own-controls-view.ts.
 */
import type { Parameter } from '../app/params';

/** What the link knows of the Audio Tap: it answers, it does not answer, or it has no list of parameters (an older one). */
export type LinkState = 'waiting' | 'linked' | 'no-tap' | 'no-registry';
/** The part of `fetch` that the link uses. */
export type Fetcher = (address: string, options?: { method?: string; headers?: Record<string, string>; body?: string; cache?: 'no-store' }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Gives the path above a parameter: `faders/3` for `faders/3/pan`. Why: `?path=` finds only what is under it. */
export const pathAbove = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')));

/** The values of the watched parameters. */
export class ParameterLink {
  /** What the link knows of the Audio Tap. */
  state: LinkState = 'waiting';
  /** The watched parameters that the Audio Tap has, by path, as its last answer gave them. */
  private known = new Map<string, Parameter>();
  /** The watched paths. */
  private watched = new Set<string>();
  /** The revision of the last answer. */
  private revision = 0;
  /** The next read is whole. Why a flag: a change of the watched paths while a read is on its way must not be lost when that read's answer comes. */
  private wholeNext = true;
  /** A read is on its way. */
  private reading = false;
  /** The paths with a POST on its way, each with the value that waits behind it (or nothing). */
  private sending = new Map<string, { waits: boolean; value?: unknown }>();

  /** `base`: the address of the Audio Tap. `changed`: called after a read or a write changed something. */
  private base: () => string;
  private changed: () => void;
  private fetcher: Fetcher;
  constructor(base: () => string, changed: () => void, fetcher: Fetcher = (address, options) => fetch(address, options)) {
    this.base = base;
    this.changed = changed;
    this.fetcher = fetcher;
  }

  /** Sets the paths to watch. A new set is read whole at the next read. */
  watch(paths: readonly string[]): void {
    const next = new Set(paths);
    if (next.size === this.watched.size && [...next].every((path) => this.watched.has(path))) return;
    this.watched = next;
    this.wholeNext = true;
    for (const path of [...this.known.keys()]) if (!next.has(path)) this.known.delete(path);
  }

  /** Gives a watched parameter with its value, or null while the Audio Tap does not have it (its module is gone, or no Tap). */
  parameter(path: string): Parameter | null {
    return this.state === 'linked' ? this.known.get(path) ?? null : null;
  }

  /** Reads what changed. The caller calls it four times a second while its bucket shows. */
  async read(): Promise<void> {
    if (this.reading || !this.watched.size) return;
    this.reading = true;
    const whole = this.wholeNext, before = this.state;
    this.wholeNext = false;
    try {
      const under = [...new Set([...this.watched].map(pathAbove))].filter(Boolean).join(',');
      const response = await this.fetcher(`${this.base()}/api/params?path=${encodeURIComponent(under)}&since=${whole ? 0 : this.revision}`, { cache: 'no-store' });
      if (!response.ok) { this.lost(response.status === 404 ? 'no-registry' : 'no-tap'); return; }
      const reply = await response.json() as { rev?: number; params?: Parameter[] } | null;
      if (!reply || !Array.isArray(reply.params) || typeof reply.rev !== 'number') { this.lost('no-registry'); return; }
      // a lower revision: the Audio Tap started again, so what is known may be gone: read all the next time
      if (!whole && reply.rev < this.revision) { this.wholeNext = true; return; }
      let moved = this.state !== 'linked';
      if (whole) { moved = moved || this.known.size > 0; this.known.clear(); }
      for (const parameter of reply.params) if (this.watched.has(parameter.path) && !this.sending.has(parameter.path)) { this.known.set(parameter.path, parameter); moved = true; }
      this.revision = reply.rev;
      this.state = 'linked';
      if (moved) this.changed();
    } catch { this.lost('no-tap'); } finally {
      this.reading = false;
      if (this.state !== before && this.state !== 'linked') this.changed();
    }
  }

  /** The Audio Tap did not answer as needed: nothing is known, and the next read is whole. */
  private lost(state: LinkState): void {
    this.state = state;
    this.wholeNext = true;
  }

  /**
   * Sets a parameter (`value` undefined starts an action). The value shows at once. One POST for each path at a time:
   * a value set meanwhile waits, and a newer one replaces it. Gives the answer of the POST that this call started,
   * or nothing when the value only waits.
   */
  set(path: string, value?: unknown): Promise<boolean> | void {
    const parameter = this.known.get(path);
    if (parameter && value !== undefined) this.known.set(path, { ...parameter, value });
    const busy = this.sending.get(path);
    if (busy) { busy.waits = true; busy.value = value; return; }
    this.sending.set(path, { waits: false });
    return this.post(path, value);
  }

  /** Sends one POST, then the value that waited behind it. A refused value is read again from the Audio Tap. */
  private async post(path: string, value: unknown): Promise<boolean> {
    let accepted = false;
    try {
      const response = await this.fetcher(`${this.base()}/api/params`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value === undefined ? { path } : { path, value }) });
      accepted = response.ok;
    } catch { /* no Audio Tap: the next read says so */ }
    const busy = this.sending.get(path);
    if (busy?.waits) { busy.waits = false; void this.post(path, busy.value); return accepted; }
    this.sending.delete(path);
    // what the Audio Tap has now: a refused value goes back, a clamped one shows as it was taken
    this.wholeNext = true;
    return accepted;
  }
}
