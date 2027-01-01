#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-screen-layout.mjs: the layout rules of a console on its monitors, with the meter bridge
 * (src/views/members/screen-layout.ts and bridge-layout.ts; XTM (Ward-Beck XTM console) issue 454).
 *
 *   slots     1920 × 1080 has 11 slots in a row, and 13 with a bridge of 15 %
 *   fit       13 to 11 slots, half full and full: no module is lost; a full row keeps its extra slots
 *   bridge    adding and removing a bridge loses no module; RESET keeps the bridge
 *   scan      one screen fewer: the monitor stays with its modules and its bridge until the second press
 *   read      a layout from before the bridge reads as before; bad and overlapping cells are left out; an unknown
 *             part is kept; settings are texts, numbers and booleans only
 *   place     a part goes into free columns, narrower when the room is smaller, not at all under its smallest width
 *   move      to a free column, onto another part (they change places), to another monitor; without room it goes back
 *
 * Why: a change of the layout must never lose a module, and a console saved before must open unchanged.
 *
 * Usage: node tools/check-screen-layout.mjs   Exit 1 on any fault.
 */
import { load } from './stand-in-page.mjs';

const { slotsAcross, fitSlots, fitScreens, resetScreens, refitRows, missingMonitors, readScreens, moduleCount,
  readBridge, placePart, movePart, resizePart, removePart, freeRun, freeColumns } = await load(
  "export * from './src/views/members/screen-layout'; export * from './src/views/members/bridge-layout';");

let bad = 0;
/** Prints a result and counts a fault. */
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
const same = (first, second) => JSON.stringify(first) === JSON.stringify(second);
/** The modules of a list of slots, sorted: what must never change. */
const modules = (slots) => slots.filter(Boolean).sort();
const names = (count, prefix = 'M') => Array.from({ length: count }, (_, index) => `${prefix}${100 + index}`);

// slots
check(slotsAcross(1920, 1080) === 11, `slots: 1920 × 1080 has 11 slots in a row (${slotsAcross(1920, 1080)})`);
check(slotsAcross(1920, 1080, 15) === 13, `slots: with a bridge of 15 % it has 13 (${slotsAcross(1920, 1080, 15)})`);
check(slotsAcross(1920, 1080, 0) === slotsAcross(1920, 1080), 'slots: no bridge is the height of before');

// fit
const halfFull = [...names(6), null, null, null, null, null, 'M900', 'M901'];
const fittedHalf = fitSlots(halfFull, 11);
check(fittedHalf.length === 11 && same(modules(fittedHalf), modules(halfFull)), `fit: 13 to 11, half full: 11 slots and every module still there (${fittedHalf.join(' ')})`);
check(same(fittedHalf.slice(0, 6), names(6)), 'fit: the modules that fit stay in their slots');
const full = names(13);
const fittedFull = fitSlots(full, 11);
check(fittedFull.length === 13 && same(fittedFull, full), 'fit: 13 to 11, full: the row keeps its 13 slots, in order');
const oneOver = [...names(10), null, 'M900', 'M901'];
const fittedOver = fitSlots(oneOver, 11);
check(fittedOver.length === 12 && same(modules(fittedOver), modules(oneOver)), `fit: one empty slot for two modules past the end: 12 slots (${fittedOver.length})`);
check(same(fitSlots(names(3), 5), [...names(3), null, null]), 'fit: a longer row gets empty slots');

// bridge
const racks = [{ name: 'A', modules: names(20, 'A') }, { name: 'B', modules: names(20, 'B') }, { name: 'C', modules: names(20, 'C') }, { name: 'D', modules: names(20, 'D') }];
const seen = [{ w: 1920, h: 1080, x: 0, y: 0, label: 'MAIN' }, { w: 1920, h: 1080, x: 1920, y: 0, label: 'MONITOR 2' }];
let screens = fitScreens([], seen, racks);
check(screens.length === 2 && screens[0].rows[0].slots.length === 11 && !('bridge' in screens[0]), 'bridge: a new console has two monitors of 11 slots and no bridge');
const before = screens.map(moduleCount);
screens[0].bridge = { height: 15, cells: [] };
refitRows(screens[0]);
check(screens[0].rows.every((row) => row.slots.length === 13) && moduleCount(screens[0]) === before[0], 'bridge: added: 13 slots in each row, every module there');
screens[0].rows[0].slots[11] = 'X1'; screens[0].rows[0].slots[12] = 'X2';
const withExtra = moduleCount(screens[0]);
delete screens[0].bridge;
refitRows(screens[0]);
check(moduleCount(screens[0]) === withExtra && screens[0].rows[0].slots.length === 13 && screens[0].rows[1].slots.length === 11, `bridge: removed from a full row: no module lost, the full row keeps 13 slots (${screens[0].rows.map((row) => row.slots.length)})`);
screens[1].bridge = readBridge({ height: 20, cells: [{ column: 0, width: 2, part: 'clock' }] });
const reset = resetScreens(screens, racks);
check(same(reset[1].bridge, screens[1].bridge) && reset[1].rows[0].rack === 'C' && reset[1].rows[0].slots.length === slotsAcross(1920, 1080, 20), 'bridge: RESET loads the rows again and keeps the bridge');

// scan
const missing = missingMonitors(screens, 1);
check(missing.length === 1 && missing[0].says === `MONITOR 2 IS NOT HERE: ${moduleCount(screens[1])} MODULES`, `scan: one screen fewer says what is not here (${missing[0]?.says})`);
const firstPress = [...fitScreens(screens, seen.slice(0, 1), racks), ...missing.map((gone) => gone.monitor)];
check(firstPress.length === 2 && same(firstPress[1], screens[1]), 'scan: after the first press the monitor is still there, with its modules and its bridge');
check(fitScreens(screens, seen.slice(0, 1), racks).length === 1, 'scan: the second press removes it');
check(missingMonitors(screens, 2).length === 0, 'scan: with every monitor found nothing is said');
const again = fitScreens(firstPress, seen, racks);
check(same(again[1].bridge, screens[1].bridge) && moduleCount(again[1]) === moduleCount(screens[1]), 'scan: plugged in again, the monitor is as it was');

// read
const old = JSON.stringify([{ name: 'MAIN', w: 1920, h: 1080, x: 0, y: 0, rows: [{ rack: 'A', slots: ['M1', null] }, { rack: 'B', slots: [null, 'M2'] }] }]);
check(JSON.stringify(readScreens(old)) === old, 'read: a layout from before the bridge reads as it was stored, with no bridge field');
check(same(readScreens('nonsense'), []) && same(readScreens(null), []) && same(readScreens('{}'), []), 'read: no layout, or a broken one, is an empty list');
const bridge = readBridge({ height: 99, cells: [
  { column: 4, width: 2, part: 'clock' },
  { column: 0, width: 4, part: 'meters', settings: { flow: 'source', channel: 3, loud: true, bad: { no: 1 }, long: 'x'.repeat(200), nothing: null } },
  { column: 5, width: 2, part: 'timer' },
  { column: 11, width: 2, part: 'clock' },
  { column: 8, width: 1, part: 'hologram' },
  { column: -1, width: 1, part: 'clock' }, { column: 9, width: 0, part: 'clock' }, { column: 9.5, width: 1, part: 'clock' }, { column: 9, width: 1 }, null, 'text'] });
check(bridge.height === 30, 'read: a height over 30 is 30');
check(readBridge({ cells: [] }).height === 15 && readBridge({ height: 3 }).height === 10, 'read: no height is 15, under 10 is 10');
check(same(bridge.cells.map((cell) => `${cell.column}+${cell.width} ${cell.part}`), ['0+4 meters', '4+2 clock', '8+1 hologram']), `read: overlapping and bad cells are left out, an unknown part is kept, in the order of the columns (${bridge.cells.map((cell) => `${cell.column}+${cell.width} ${cell.part}`)})`);
check(same(bridge.cells[0].settings, { flow: 'source', channel: 3, loud: true, long: 'x'.repeat(80) }), 'read: settings are texts (80 characters at most), numbers and booleans');
check(readBridge(undefined) === undefined && readBridge('x') === undefined && readBridge([]) === undefined, 'read: no field is no bridge');
const stored = JSON.stringify([{ name: 'MAIN', w: 1920, h: 1080, x: 0, y: 0, rows: [{ rack: 'A', slots: ['M1'] }], bridge: { height: 15, cells: [{ column: 0, width: 4, part: 'meters', settings: { flow: 'source' } }, { column: 4, width: 2, part: 'clock' }] } }]);
check(JSON.stringify(readScreens(stored)) === stored, 'read: a layout with a bridge reads as it was stored');

// place
const empty = { height: 15, cells: [] };
check(same(freeColumns(empty), [0]) && freeRun(empty, 0) === 12, 'place: an empty bridge is 12 free columns');
const meters = placePart(empty, 'meters', 0, 4, 2, { flow: 'source' });
const clock = placePart(empty, 'clock', 5, 2, 1);
check(meters?.width === 4 && clock?.column === 5 && same(freeColumns(empty), [4, 7]), 'place: two parts, free columns at 4 and 7');
const narrow = placePart(empty, 'talk', 4, 4, 1);
check(narrow?.width === 1, 'place: a part is as wide as the room when the room is smaller');
removePart(empty, narrow);
check(placePart(empty, 'talk', 4, 4, 3) === null && empty.cells.length === 2, 'place: under its smallest width it is not placed, and nothing changes');
check(resizePart(empty, meters, 6, 2) === false && resizePart(empty, meters, 3, 2) && meters.width === 3 && resizePart(empty, meters, 1, 2) === false, 'place: wider only into free columns, never under the smallest width');

// move
check(movePart(empty, clock, empty, 9, 1) && clock.column === 9, 'move: to a free column');
check(movePart(empty, clock, empty, 0, 1) && clock.column === 0 && clock.width === 3 && meters.column === 9 && meters.width === 2, 'move: onto another part, the two change places');
const second = { height: 15, cells: [] };
check(movePart(empty, clock, second, 2, 1) && second.cells.length === 1 && empty.cells.length === 1 && clock.column === 2, 'move: to the bridge of another monitor');
const tight = { height: 15, cells: [{ column: 0, width: 5, part: 'hear' }, { column: 6, width: 6, part: 'talk' }] };
const wide = { column: 0, width: 4, part: 'hear' };
const other = { height: 15, cells: [wide] };
check(movePart(other, wide, tight, 5, 3) === false && other.cells.includes(wide) && wide.column === 0 && wide.width === 4 && tight.cells.length === 2, 'move: without room the part goes back, and nothing changes');

console.log(bad ? `check-screen-layout: ${bad} fault(s)` : 'check-screen-layout: PASS');
process.exit(bad ? 1 : 0);
