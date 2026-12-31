/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the A/V PLAYER: GET and POST /api/avplayer of the Tap (Ward-Beck-Audio-Tap apps/x-player).
 *
 * Why a separate file: the face (index.ts) draws; this file talks. The Tap holds the playlist and the state; the page
 * keeps nothing.
 */

import { tapBase } from '../../../src/core/tap-base';

/** What is on the CUED screen. */
export interface Cued {
  name: string; number: number; ready: boolean; loading: boolean; lufs: number | null; match_decibels: number | null; seconds: number | null;
  /** The true peak holds the file under the target; why it has no gain. Undefined with an older Tap. */
  held_by_peak?: boolean; not_measured?: string | null;
}
/** One output: the deck or the loop player. Position, remaining and length are seconds. */
export interface Output {
  state: 'STOPPED' | 'ON AIR' | 'LOOPING'; name: string; position: number; remaining: number; length: number;
  cued: Cued; late_frames: number; fault: string;
  /** The gain that MATCH gave the file on air; null: it plays unmatched. Undefined with an older Tap. */
  match_decibels?: number | null;
}
/** The reply of the Tap. */
export interface PlayerState {
  folder: string; library: string[]; format: string; formats: string[]; auto: boolean; loop: boolean; repeat: boolean;
  match: boolean; fault: string; deck: Output; loop_player: Output; loop_player_file: string;
  playlist: { file: string; on_air: boolean; cued: boolean }[];
}

const TAP = tapBase();

/** The last reply, shared by the face. */
export const player = {
  state: null as PlayerState | null,
  /** null: not asked yet; false: no Tap answers; 'old': the Tap has no /api/avplayer. */
  tap: null as boolean | 'old' | null,
  /** Why the last command was refused. */
  refused: '',
  listeners: [] as (() => void)[],
  onChange(listener: () => void): void { this.listeners.push(listener); },
  changed(): void { this.listeners.forEach((listener) => listener()); },
  /** Sends one command, or reads the state when there is none. */
  async ask(command?: Record<string, unknown>): Promise<void> {
    try {
      const response = await fetch(`${TAP}/api/avplayer`, command ? { method: 'POST', body: JSON.stringify(command) } : { cache: 'no-store' });
      if (response.ok) {
        this.state = (await response.json()) as PlayerState;
        this.tap = true;
        if (command) this.refused = '';
      } else if (response.status === 404) {
        this.tap = 'old';
        this.state = null;
      } else {
        this.tap = true;
        this.refused = ((await response.json().catch(() => ({}))) as { error?: string }).error ?? `THE TAP ANSWERS ${response.status}`;
      }
    } catch {
      this.tap = false;
      this.state = null;
    }
    this.changed();
  },
};
