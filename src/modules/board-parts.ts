/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The door between a face and the circuit board behind it (module-board.ts): what a face adds to the standard board.
 *
 * Why: there is one panel for every module (docs/MODULE-PCB.md). A face with more to show (the preamp, the curve and the
 * typed settings of an insert; the microphone of the M470R; the raw audio of the TC-R) gives it here, and the panel puts
 * it on its board. A separate file, with no code of the panel in it: the faces load at launch or with their view, the
 * panel only on the first hold.
 *
 * Used by: module-page.ts, module-board.ts, insert-rack.ts, SUB MODULE - Faders.WBSps.ca/web and SUB MODULE - LTC.WBSps.ca/web.
 */

/** The boards that a face can add to. */
export type Part = 'in' | 'circuit' | 'settings' | 'out';

/** What a face adds to the standard board while its board is open. */
export interface Extra {
  /** The HTML (HyperText Markup Language) for each board. The panel asks again after boardChanged(). */
  parts(): Partial<Record<Part, string>>;
  /** Starts the listeners of these parts, one time for each opening, on the element that holds the boards. */
  wire?(root: HTMLElement): void;
  /** After the parts are drawn (again). */
  drawn?(root: HTMLElement): void;
  /** Each frame while the board is on screen. */
  paint?(root: HTMLElement): void;
  /** The levels that the face has already, dBFS for each channel (null: it receives nothing). A side that is not here: the board meters the flows of the device. */
  levels?(): { online: boolean; in?: number[] | null; out?: number[] | null; from: string; to: string };
  /** The settings of its device (GET /api/params) stand under its own SETTINGS. */
  params?: boolean;
  /** The stages of the signal between IN and OUT, in order. */
  stages?: string[];
  /** The board closed. */
  closed?(): void;
}

/** A module that a face knows better than its markup says. */
export interface Held {
  /** Its name in the address: #filters/mxl/m462.2. Without it: the name on the face, and its number in the bucket. */
  id?: string;
  /** The archive module, for the shade of the board and the back end. Without it: the name on the face. */
  model?: string;
  /** Which of its kind it is, from 1 (its device in the engine). */
  copy?: number;
  /** What it adds to the standard board. */
  open?(): Promise<Extra>;
}

/** A face (or a bucket of faces) that tells about its modules. */
export interface BoardSource {
  root: HTMLElement;
  /** Gives the module, or null when it is not one of this face. */
  of(moduleElement: HTMLElement): Held | null;
  /** Finds the module of an address, also when its name is not drawn yet. */
  find?(id: string): HTMLElement | null;
}

/** The faces that told about themselves. */
const sources = new Set<BoardSource>();
/** A face tells about its modules. Why: a view calls it one time, when it is built. */
export function boardSource(source: BoardSource): void { sources.add(source); }
/** Gives what a face knows of its module, or null. */
export function heldOf(moduleElement: HTMLElement): Held | null {
  for (const source of sources) { const held = source.root.contains(moduleElement) ? source.of(moduleElement) : null; if (held) return held; }
  return null;
}
/** Finds the module of an address in `stage` through its face. */
export function findHeld(stage: HTMLElement, id: string): HTMLElement | null {
  for (const source of sources) { const found = stage.contains(source.root) || source.root.contains(stage) ? source.find?.(id) : null; if (found) return found; }
  return null;
}

/** What the open panel listens to, and how a key opens it (module-board.ts and module-page.ts set them). */
export const board: { changed: (() => void) | null; open: ((moduleElement: HTMLElement) => void) | null } = { changed: null, open: null };
/** Something that a face shows on its board changed: the open board draws its parts again. */
export const boardChanged = (): void => board.changed?.();
/** Opens (or closes) the board of a module, as a hold on its name does. Why: a key of a face can do the same (TRANSDUCER on the M470F). */
export const openBoardOf = (moduleElement: HTMLElement): void => board.open?.(moduleElement);

/** The address of an open board: #<view>/<look>/<id>; null takes the id away. Why: a refresh or a link opens it again. */
export function boardAddress(id: string | null): void {
  const [view = '', skin = ''] = location.hash.slice(1).split('/');
  const want = `#${view}${skin || id ? `/${skin}` : ''}${id ? `/${id}` : ''}`;
  if (view && location.hash !== want) history.replaceState(null, '', `${location.pathname}${location.search}${want}`);
}
