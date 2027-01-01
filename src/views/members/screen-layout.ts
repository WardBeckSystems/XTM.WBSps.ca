/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The layout of a console on its monitors, as data: the monitors, their two rows of module slots and their optional
 * meter bridge (XTM (Ward-Beck XTM console) issue 454). No page is in this file.
 *
 * The rule of this file: **a change of the layout never loses a module.**
 *
 * | Change                                             | Result                                                        |
 * |----------------------------------------------------|---------------------------------------------------------------|
 * | A bridge is added                                  | The rows are lower, so more slots fit: empty slots are added   |
 * | A bridge is removed or made lower                  | Fewer slots fit: modules past the end go to empty slots of the same row; with too few empty slots the row keeps its extra slots and draws its modules smaller |
 * | SCAN finds fewer monitors                          | The monitors that are not there stay, until SCAN is pressed a second time (`missingMonitors` says what would go) |
 * | SCAN finds a monitor of another size               | The same as for a bridge: no module is dropped                |
 * | RESET                                              | The rows are loaded again; the bridge stays                   |
 *
 * Why a separate file: members-view.ts draws; these rules are tested without a browser (tools/check-screen-layout.mjs).
 * Used by: members-view.ts, bridge-editor.ts.
 */
import { readBridge, type Bridge } from './bridge-layout';

/** A rack of the console: its name (a footer group) and its modules, in order. */
export interface Rack { name: string; modules: string[] }
/** One row of a monitor: the rack loaded into it and its slots (a model number, or null: empty). */
export interface Row { rack: string; slots: (string | null)[] }
/**
 * One monitor: its name, its size and place on the desktop (CSS (Cascading Style Sheets) pixels), its two rows and
 * its optional meter bridge. The size and place keep their one-letter names: they are stored in the layout
 * (console-page.ts) and in published links.
 */
export type Monitor = { name: string; rows: Row[]; bridge?: Bridge } & Record<'w' | 'h' | 'x' | 'y', number>;
/** A screen of this computer as the browser gives it, with the size and place of a monitor. */
export type Seen = Omit<Monitor, 'name' | 'rows' | 'bridge'> & { label: string };

/** The width / height of a module (a 3U panel 1.6 × 5.25: src/app/rack-ratio.ts). */
export const RATIO = 1.6 / 5.25;
/** The rows on each monitor. */
export const ROWS = 2;

/**
 * The module slots across one row of a monitor: modules at the full height of the row. The rows share the height
 * that a bridge of `bridgePercent` percent leaves.
 */
export const slotsAcross = (width: number, height: number, bridgePercent = 0): number =>
  Math.max(1, Math.floor(width / (((height * (100 - bridgePercent)) / 100 / ROWS) * RATIO) + 0.01));

/**
 * Fits the slots of a row to `count` slots and never drops a module. Modules past the end go to empty slots of the
 * row, in their order. When the row has too few empty slots, it keeps extra slots for them: the row is then drawn
 * with its modules smaller.
 */
export function fitSlots(slots: (string | null)[], count: number): (string | null)[] {
  const fitted = Array.from({ length: count }, (_, slotIndex) => slots[slotIndex] ?? null);
  const pastTheEnd = slots.slice(count).filter((model): model is string => !!model);
  for (let slotIndex = 0; slotIndex < fitted.length && pastTheEnd.length; slotIndex++) if (!fitted[slotIndex]) fitted[slotIndex] = pastTheEnd.shift()!;
  return [...fitted, ...pastTheEnd];
}

/** A row with a rack loaded: its first modules in the slots, the rest of the slots empty. */
export const loaded = (rack: Rack | undefined, slotCount: number): Row => ({ rack: rack?.name ?? '', slots: Array.from({ length: slotCount }, (_, slotIndex) => rack?.modules[slotIndex] ?? null) });

/** The slots of one row of a monitor as it is now (its size and its bridge). */
export const slotsOf = (monitor: Pick<Monitor, 'w' | 'h' | 'bridge'>): number => slotsAcross(monitor.w, monitor.h, monitor.bridge?.height ?? 0);

/** Fits the rows of a monitor again after its size or its bridge changed. No module is lost (`fitSlots`). */
export function refitRows(monitor: Monitor): void {
  const slotCount = slotsOf(monitor);
  for (const row of monitor.rows) row.slots = fitSlots(row.slots, slotCount);
}

/**
 * Fits the kept monitors to the scanned ones: names, slots and bridges kept by place, new monitors loaded with the
 * next racks. A kept monitor with no scanned one at its place is not in the answer: see `missingMonitors`.
 */
export function fitScreens(kept: Monitor[], seen: Seen[], racks: Rack[]): Monitor[] {
  return seen.map((found, screenIndex) => {
    const old = kept[screenIndex];
    const slotCount = slotsAcross(found.w, found.h, old?.bridge?.height ?? 0);
    const rows = Array.from({ length: ROWS }, (_, rowIndex) => {
      const oldRow = old?.rows[rowIndex];
      if (!oldRow) return loaded(racks[screenIndex * ROWS + rowIndex], slotCount);
      return { rack: oldRow.rack, slots: fitSlots(oldRow.slots, slotCount) };
    });
    return { name: old?.name ?? found.label, w: found.w, h: found.h, x: found.x, y: found.y, rows, ...(old?.bridge ? { bridge: old.bridge } : {}) };
  });
}

/** Loads every row again with the console's racks. Names, sizes and bridges stay (RESET). */
export function resetScreens(kept: Monitor[], racks: Rack[]): Monitor[] {
  return kept.map((monitor, screenIndex) => ({
    ...monitor,
    rows: Array.from({ length: ROWS }, (_, rowIndex) => loaded(racks[screenIndex * ROWS + rowIndex], slotsOf(monitor))),
  }));
}

/** The modules in the rows of a monitor. */
export const moduleCount = (monitor: Monitor): number => monitor.rows.reduce((total, row) => total + row.slots.filter(Boolean).length, 0);

/**
 * The kept monitors that a scan of `seenCount` monitors did not find, each with what SCAN says first:
 * `MONITOR 2 IS NOT HERE: 12 MODULES`. Only a second press of SCAN removes them.
 */
export function missingMonitors(kept: Monitor[], seenCount: number): { monitor: Monitor; says: string }[] {
  return kept.slice(seenCount).map((monitor, offset) => {
    const modules = moduleCount(monitor);
    return { monitor, says: `${monitor.name || `MONITOR ${seenCount + offset + 1}`} IS NOT HERE: ${modules} MODULE${modules === 1 ? '' : 'S'}` };
  });
}

/**
 * Reads a stored layout (the text of xtm.members.screens, or the screens of a published link). Gives [] for no layout.
 * Only known fields are copied; a monitor without rows is left out; a layout from before the bridge has none.
 */
export function readScreens(text: string | null | undefined): Monitor[] {
  let stored: unknown;
  try { stored = JSON.parse(text ?? ''); } catch { return []; }
  if (!Array.isArray(stored)) return [];
  return (stored as Partial<Monitor>[]).filter((monitor) => monitor && Array.isArray(monitor.rows)).map((monitor) => {
    const bridge = readBridge(monitor.bridge);
    return {
      name: String(monitor.name ?? ''), w: +monitor.w! || 1920, h: +monitor.h! || 1080, x: +monitor.x! || 0, y: +monitor.y! || 0,
      rows: monitor.rows!.slice(0, ROWS).map((row) => ({ rack: String(row.rack ?? ''), slots: (row.slots ?? []).map((slot) => (typeof slot === 'string' ? slot : null)) })),
      ...(bridge ? { bridge } : {}),
    };
  });
}
