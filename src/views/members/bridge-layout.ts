/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The meter bridge of a monitor as stored data: its height and its cells (XTM (Ward-Beck XTM console) issue 454).
 *
 * A monitor of the PRESERVATIONALISTS builder has one optional bridge above its two rows. The bridge is cut into
 * 12 columns; a cell takes some columns and holds one part (src/app/bridge/bridge-parts.ts).
 *
 * ```json
 * "bridge": {"height": 15, "cells": [
 *   {"column": 0, "width": 4, "part": "meters", "settings": {"flow": "source"}},
 *   {"column": 4, "width": 2, "part": "clock"}]}
 * ```
 *
 * | Stored                                   | Read as                                                        |
 * |------------------------------------------|----------------------------------------------------------------|
 * | No `bridge` field                        | No bridge: a console saved before opens unchanged              |
 * | `height` outside 10 to 30, or no number  | The nearest allowed height; 15 for no number                   |
 * | A cell off the 12 columns, or no part    | Left out                                                       |
 * | A cell over an earlier cell              | Left out                                                       |
 * | A part that this version does not know   | Kept, and shown as NOT IN THIS VERSION                         |
 * | A setting that is no text, number or boolean, or a text over 80 characters | Left out (the text is cut to 80)       |
 *
 * Why a separate file: the rules have no page in them, so tools/check-screen-layout.mjs runs them in Node.
 * Used by: screen-layout.ts (reading), bridge-editor.ts (changes), bridge-live.ts (drawing).
 */

/** The columns of a bridge. */
export const BRIDGE_COLUMNS = 12;
/** The height of a bridge, in percent of its monitor: the least, the most, and that of a new bridge. */
export const BRIDGE_HEIGHT_LEAST = 10;
export const BRIDGE_HEIGHT_MOST = 30;
export const BRIDGE_HEIGHT_USUAL = 15;
/** The longest text of a setting, and the longest name of a part. */
const SETTING_TEXT_LIMIT = 80;
const PART_NAME_LIMIT = 40;

/** The settings of one part in one cell. */
export type PartSettings = Record<string, string | number | boolean>;
/** One cell: its first column (0 to 11), its width in columns, the part and the part's settings. */
export interface BridgeCell { column: number; width: number; part: string; settings?: PartSettings }
/** The bridge of one monitor: its height in percent of the monitor, and its cells in the order of their columns. */
export interface Bridge { height: number; cells: BridgeCell[] }

/** Gives a height that a bridge may have. */
export const bridgeHeight = (height: unknown): number =>
  (typeof height === 'number' && Number.isFinite(height) ? Math.min(BRIDGE_HEIGHT_MOST, Math.max(BRIDGE_HEIGHT_LEAST, Math.round(height))) : BRIDGE_HEIGHT_USUAL);

/** Reads the settings of a cell: texts (cut to 80 characters), finite numbers and booleans only. */
function readSettings(raw: unknown): PartSettings | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const settings: PartSettings = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key.length > PART_NAME_LIMIT) continue;
    if (typeof value === 'string') settings[key] = value.slice(0, SETTING_TEXT_LIMIT);
    else if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) settings[key] = value;
  }
  return Object.keys(settings).length ? settings : undefined;
}

/** True when the columns `column` to `column + width` are inside the bridge and free of the cells `cells`. */
function fits(cells: BridgeCell[], column: number, width: number): boolean {
  if (!Number.isInteger(column) || !Number.isInteger(width) || column < 0 || width < 1 || column + width > BRIDGE_COLUMNS) return false;
  return cells.every((cell) => column + width <= cell.column || column >= cell.column + cell.width);
}

/**
 * Reads a stored bridge. Gives `undefined` for no bridge (no field, or not an object): a console saved before has
 * none. A bad or overlapping cell is left out; an unknown part is kept.
 */
export function readBridge(raw: unknown): Bridge | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const stored = raw as { height?: unknown; cells?: unknown };
  const cells: BridgeCell[] = [];
  for (const candidate of Array.isArray(stored.cells) ? stored.cells as Partial<BridgeCell>[] : []) {
    if (!candidate || typeof candidate.part !== 'string' || !candidate.part || candidate.part.length > PART_NAME_LIMIT) continue;
    if (!fits(cells, candidate.column as number, candidate.width as number)) continue;
    const settings = readSettings(candidate.settings);
    cells.push({ column: candidate.column!, width: candidate.width!, part: candidate.part, ...(settings ? { settings } : {}) });
  }
  cells.sort((first, second) => first.column - second.column);
  return { height: bridgeHeight(stored.height), cells };
}

/** The free columns from `column` to the next cell or the end, not counting the cell `except`. */
export function freeRun(bridge: Bridge, column: number, except?: BridgeCell): number {
  let run = 0;
  const others = bridge.cells.filter((cell) => cell !== except);
  while (column + run < BRIDGE_COLUMNS && fits(others, column + run, 1)) run++;
  return run;
}

/** The first columns of each free stretch of a bridge: where a new part can start. */
export function freeColumns(bridge: Bridge): number[] {
  const starts: number[] = [];
  for (let column = 0; column < BRIDGE_COLUMNS; column++) if (freeRun(bridge, column) && (column === 0 || !freeRun(bridge, column - 1))) starts.push(column);
  return starts;
}

/**
 * Puts a part into a bridge at `column`, `usualWidth` wide or as wide as the free columns there allow. Gives the new
 * cell, or null when fewer than `smallestWidth` columns are free there: the bridge is then not changed.
 */
export function placePart(bridge: Bridge, part: string, column: number, usualWidth: number, smallestWidth: number, settings?: PartSettings): BridgeCell | null {
  const width = Math.min(usualWidth, freeRun(bridge, column));
  if (width < smallestWidth || width < 1) return null;
  const cell: BridgeCell = { column, width, part, ...(settings && Object.keys(settings).length ? { settings: { ...settings } } : {}) };
  bridge.cells.push(cell);
  bridge.cells.sort((first, second) => first.column - second.column);
  return cell;
}

/** Sets the width of a cell, when the columns are free. Gives false (and changes nothing) without room or under `smallestWidth`. */
export function resizePart(bridge: Bridge, cell: BridgeCell, width: number, smallestWidth: number): boolean {
  if (width < smallestWidth || !fits(bridge.cells.filter((other) => other !== cell), cell.column, width)) return false;
  cell.width = width;
  return true;
}

/** Takes a cell out of its bridge. */
export function removePart(bridge: Bridge, cell: BridgeCell): void {
  bridge.cells = bridge.cells.filter((other) => other !== cell);
}

/**
 * Moves a cell to `column` of bridge `to` (its own bridge, or that of another monitor).
 *
 * | At the target                                   | Result                                                   |
 * |-------------------------------------------------|----------------------------------------------------------|
 * | Free columns for the whole width                | The part moves there                                     |
 * | Fewer free columns, but at least `smallestWidth`| The part moves, and is as wide as the room               |
 * | Another part (`column` is inside its cell)      | The two change places, when each fits the other's room   |
 * | No room                                         | Nothing changes: the part goes back. Gives false         |
 */
export function movePart(from: Bridge, cell: BridgeCell, to: Bridge, column: number, smallestWidth: number, smallestOf: (part: string) => number = () => 1): boolean {
  const other = to.cells.find((candidate) => candidate !== cell && column >= candidate.column && column < candidate.column + candidate.width);
  if (other) {
    // a swap: each takes the other's columns, when it is not under its own smallest width there
    if (other.width < smallestWidth || cell.width < smallestOf(other.part)) return false;
    [cell.column, other.column] = [other.column, cell.column];
    [cell.width, other.width] = [other.width, cell.width];
    if (from !== to) {
      from.cells = from.cells.filter((candidate) => candidate !== cell).concat(other);
      to.cells = to.cells.filter((candidate) => candidate !== other).concat(cell);
    }
  } else {
    const room = Math.min(cell.width, freeRun(to, column, cell));
    if (room < smallestWidth || room < 1) return false;
    if (from !== to) { from.cells = from.cells.filter((candidate) => candidate !== cell); to.cells.push(cell); }
    cell.column = column;
    cell.width = room;
  }
  for (const bridge of [from, to]) bridge.cells.sort((first, second) => first.column - second.column);
  return true;
}
