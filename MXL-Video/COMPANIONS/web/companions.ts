/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of COMPANIONS: the catalogue of Bitfocus, and the Tap's importer (Ward-Beck-Audio-Tap apps/x-companions,
 * POST /api/companions).
 *
 * Why a separate file: the face (index.ts) draws; this file talks. The catalogue allows any page to read it, so the
 * rack points straight at it (user, 2026-12-24: "I should be able to point here directly at the companions availible").
 * Downloading and running a plugin is the Tap's job.
 */

import { tapBase } from '../../../src/core/tap-base';
import { fetchConfirmed } from '../../../src/core/tap-confirm';

const CATALOGUE = 'https://developer.bitfocus.io/api/v1/companion/modules/connection';
const TAP = tapBase();

/** One plugin of the catalogue. */
export interface Listed { id: string; name: string; manufacturer: string; keywords: string[]; products: string[]; license: string; latestVersionNumber: string | null; githubUrl: string }
/** One setting field or action option of a plugin. */
export interface Field { id: string; type: string; label?: string; default?: unknown; choices?: { id: string | number; label: string }[] }
export interface Action { id: string; name: string; options: Field[] }
export interface Instance {
  module: string; status: string; message: string | null; actions: Action[] | number;
  variables: { id: string; name: string; value: unknown }[] | number; fields: Field[]; settings: Record<string, unknown>;
}
export interface Reply {
  error: string; imported: { module: string; version: string; programmingInterface: string; license: string }[];
  instances: Instance[]; library?: { running: boolean; total: number; done: number; failed: number; captured: number };
}

/** Gives the words of a refusal: the reason the Tap gives, else the number of its answer. */
async function refusalOf(response: Response): Promise<string> {
  const reply = await response.json().catch(() => null) as { error?: unknown } | null;
  return `REFUSED: ${reply?.error && typeof reply.error === 'string' ? reply.error : response.status}`;
}

export const companions = {
  catalogue: [] as Listed[],
  catalogueError: '',
  reply: null as Reply | null,
  /** null: not asked yet; false: no Tap answers; 'old': the Tap has no importer. */
  tap: null as boolean | 'old' | null,
  /** The words of the last refusal. */
  refusal: '',
  selected: '',
  listeners: [] as (() => void)[],
  onChange(listener: () => void): void { this.listeners.push(listener); },
  changed(): void { this.listeners.forEach((listener) => listener()); },
  /** Reads the catalogue once. */
  async readCatalogue(): Promise<void> {
    if (this.catalogue.length) return;
    try {
      const response = await fetch(CATALOGUE);
      if (!response.ok) throw new Error(String(response.status));
      this.catalogue = ((await response.json()) as { modules: Listed[] }).modules.sort((first, second) => first.name.localeCompare(second.name, 'en'));
      this.catalogueError = '';
    } catch { this.catalogueError = 'NO CATALOGUE'; }
    this.changed();
  },
  /** Sends one request to the Tap: `do` and the selected plugin. */
  async ask(request: string, more: Record<string, unknown> = {}): Promise<void> {
    try {
      const response = await fetchConfirmed(`${TAP}/api/companions`, { method: 'POST', body: JSON.stringify({ do: request, module: this.selected, ...more }) });
      if (!response.ok) { this.tap = response.status === 404 ? 'old' : true; this.refusal = await refusalOf(response); this.changed(); return; }
      this.tap = true;
      this.reply = (await response.json()) as Reply;
      // a refusal stays on the screen until the next thing the user asks
      if (request !== 'status') this.refusal = this.reply.error;
    } catch { this.tap = false; this.reply = null; }
    this.changed();
  },
};
