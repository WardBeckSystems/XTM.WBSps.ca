/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the panels of the ASSETS face share: the picked asset as the Audio Tap gave it, the status line, the keyboard.
 *
 * Why: six modules show one asset. One reader (index.ts) asks the Tap for it; the panels only show what it has now.
 * Nothing here is kept after the page: no storage key, no copy of a record (the Tap's docs/PAM-DESIGN.md, section 8).
 *
 * Acronyms: UUID (Universally Unique Identifier).
 */
import type { Health } from '../../src/modules/module-behaviour';
import type { Entries } from './words';

/** GET /api/catalogue?uuid=. */
export interface AssetReply { uuid: string; role: string; revision: number; files?: { path: string }[]; entries: Entries }
/** GET /api/catalogue?lifecycle=. */
export interface LifecycleReply {
  state: string | null; may_become?: string[]; held: boolean; reason: string | null;
  holds: { hold: string; asset: string; through: string }[];
}
export interface Relative { uuid: string; steps: number; in_catalogue: boolean }
/** GET /api/catalogue?lineage=. */
export interface LineageReply { ancestors: Relative[]; descendants: Relative[]; complete?: boolean }
/** GET /api/catalogue?address=. */
export interface AddressReply { state: string; reason: string | null; files: { path: string; from?: string; tier?: string }[]; away?: { tier: string; path: string }[] }
/** A data type as GET /api/catalogue names it: its tier, and whether an operator may edit it. */
export interface DataType { name: string; tier: string; editable?: boolean }

/** The picked asset, as the Tap gave it at the last read. A part is null when the Tap did not give it. */
export interface Picked {
  uuid: string;
  asset: AssetReply | null;
  lifecycle: LifecycleReply | null;
  lineage: LineageReply | null;
  address: AddressReply | null;
}

/** A part of a recording to play: what a found take says to audition. */
export interface Audition { uuid: string; first_sample: number; last_sample: number | null; sample_rate: number; is_part: boolean }

export interface Shared {
  /** true while the Tap answers. */
  online: boolean;
  /** the number of assets in the catalogue, and its data types by name. */
  assets: number;
  dataTypes: Record<string, DataType>;
  picked: Picked | null;
  /** what the found take says to play, when the picked asset came from the list of takes. */
  audition: Audition | null;
  /** where player 1 is in the picked asset, or null when it does not hold it. */
  playhead: { sample: number; last: number | null } | null;
  /** Picks an asset and reads it. null: none. */
  pick(uuid: string | null, audition?: Audition | null): Promise<void>;
  /** Reads the picked asset again, after an action changed it. */
  reload(): Promise<void>;
  /** Writes the status line; the next press takes it away. */
  say(words: string, health?: Health): void;
  /** Opens the keyboard of the console; gives the typed text at ENTER. A cancel gives nothing: the promise stays open. */
  type(title: string, value: string, maximum?: number): Promise<string>;
  /** Opens a list on a screen; gives the picked value. */
  choose(anchor: HTMLElement, label: string, choices: { value: string; label: string; disabled?: boolean; title?: string }[], current: string): Promise<string>;
  /** Draws every panel again. */
  paint(): void;
}

/** One module of the face. */
export interface Panel {
  element: HTMLElement;
  /** Draws what the panel has now. */
  paint(): void;
  /** What each key and each pressed screen does, by its data-ac. `pressedAcross`: where the press was, in pixels from the left of the window. */
  actions: Record<string, (pressed: HTMLElement, pressedAcross: number) => void | Promise<void>>;
  /** Reads what the panel shows of the Tap as a whole: when the face comes on screen with a Tap, and on LOOK. */
  refresh?(): Promise<void>;
  /** Reads what the panel shows of the picked asset: after each pick. */
  picked?(): Promise<void>;
  /** Reads what changes by itself, each second while the face shows. */
  tick?(): Promise<void>;
}
