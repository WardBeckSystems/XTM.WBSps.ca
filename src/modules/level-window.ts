/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The level window of the displays: a floor and a ceiling in dBFS (decibels relative to full scale), kept in this browser.
 * Another tab or window of this browser that moves a line moves it here too.
 *
 * A level below the floor is not drawn. A level above the ceiling is clipped or highlighted. At its start the floor is
 * at the bottom of the scale and the ceiling at the top, so nothing is removed and nothing is highlighted.
 * Why: CM-6 WATERFALL sets the two lines and CM-10 4D FACE BALL uses the same ones (issue 341). A module does not import
 * another module (docs/DOCUMENTATION.md §4), so the shell holds the setting.
 * CM-10 reads each level that CM-6 shows (the loudest band of a moment, with no limit at the top). This file imports nothing, so that
 * tools/check-level-window.mjs tests it in Node.
 * Used by: SUB MODULE - Scanalyzers.WBSps.ca/SUB MODULE - CM-6.WBSps.ca/web, SUB MODULE - Scanalyzers.WBSps.ca/web/index.ts, SUB MODULE - Visualizers.WBSps.ca/web/faceball.ts.
 */

/** The ends of the scale, in dBFS. Why: the spectrum of CM-6 goes from −96 to 0. */
export const SCALE_BOTTOM_DECIBELS = -96, SCALE_TOP_DECIBELS = 0;
/** The colour of a level above the ceiling: a cyan that the Sunset colours do not have. */
export const ABOVE_CEILING_COLOUR = '#4ad7ff';
/** The localStorage key of the two lines. */
export const LEVEL_WINDOW_KEY = 'xtm.level-window';

/** The two lines, in whole decibels; the floor is always below the ceiling. */
export interface LevelWindow { floor: number; ceiling: number }
/** The name of one of the two lines. */
export type LevelLine = keyof LevelWindow;

/** Gives a level window inside the scale, in whole decibels, with the floor 1 decibel or more below the ceiling. The line that `moved` names stops at the other one. */
export function fitLevelWindow(floor: number, ceiling: number, moved: LevelLine = 'ceiling'): LevelWindow {
  const inside = (decibels: number, lowest: number, highest: number, otherwise: number) =>
    Number.isFinite(decibels) ? Math.max(lowest, Math.min(highest, Math.round(decibels))) : otherwise;
  if (moved === 'floor') {
    const top = inside(ceiling, SCALE_BOTTOM_DECIBELS + 1, SCALE_TOP_DECIBELS, SCALE_TOP_DECIBELS);
    return { floor: inside(floor, SCALE_BOTTOM_DECIBELS, top - 1, SCALE_BOTTOM_DECIBELS), ceiling: top };
  }
  const bottom = inside(floor, SCALE_BOTTOM_DECIBELS, SCALE_TOP_DECIBELS - 1, SCALE_BOTTOM_DECIBELS);
  return { floor: bottom, ceiling: inside(ceiling, bottom + 1, SCALE_TOP_DECIBELS, SCALE_TOP_DECIBELS) };
}

/** Gives the lines that the browser kept, or the start values (also when storage is blocked or holds something else). */
function keptLevelWindow(): LevelWindow {
  try {
    const kept = JSON.parse(localStorage.getItem(LEVEL_WINDOW_KEY) ?? 'null') as Partial<LevelWindow> | null;
    return fitLevelWindow(Number(kept?.floor ?? SCALE_BOTTOM_DECIBELS), Number(kept?.ceiling ?? SCALE_TOP_DECIBELS));
  } catch { return { floor: SCALE_BOTTOM_DECIBELS, ceiling: SCALE_TOP_DECIBELS }; }
}

let current = keptLevelWindow();
const listeners = new Set<() => void>();

/** Gives the two lines now. */
export const levelWindow = (): Readonly<LevelWindow> => current;

/** Shows a level window here and tells the listeners; false when it is the same as now. */
function show(next: LevelWindow): boolean {
  if (next.floor === current.floor && next.ceiling === current.ceiling) return false;
  current = next;
  listeners.forEach((listener) => listener());
  return true;
}

/** Takes a level window that was set here: shows it and keeps it. */
function take(next: LevelWindow): void {
  if (!show(next)) return;
  try { localStorage.setItem(LEVEL_WINDOW_KEY, JSON.stringify(next)); } catch { /* Blocked storage: the lines last as long as the page. */ }
}

// Another tab moved a line (no key: it cleared the storage). Without this, the next move here would put its other line back.
if (typeof window !== 'undefined') window.addEventListener('storage', (storageEvent) => {
  if (storageEvent.key === LEVEL_WINDOW_KEY || storageEvent.key === null) show(keptLevelWindow());
});

/** Moves one line to `decibels`; it stops 1 decibel from the other line. */
export function setLevelLine(line: LevelLine, decibels: number): void {
  take(fitLevelWindow(line === 'floor' ? decibels : current.floor, line === 'ceiling' ? decibels : current.ceiling, line));
}
/** Puts both lines back at the ends of the scale (the double click). */
export function resetLevelWindow(): void { take({ floor: SCALE_BOTTOM_DECIBELS, ceiling: SCALE_TOP_DECIBELS }); }
/** Calls `listener` after each change of the lines. */
export function onLevelWindowChange(listener: () => void): void { listeners.add(listener); }

/** True when a level is below the floor. A floor at the bottom of the scale is off: no level is below it. */
export const isBelowFloor = (decibels: number): boolean => current.floor > SCALE_BOTTOM_DECIBELS && decibels < current.floor;
/** True when a level is above the ceiling. */
export const isAboveCeiling = (decibels: number): boolean => decibels > current.ceiling;
