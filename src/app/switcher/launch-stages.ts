/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 1 of 16: the stages that are not inside a rack, the menu and its keys, and what each rack shows.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 */

import { initialiseVideoBuckets } from '../video-buckets';
import { initialiseBenchBuckets } from '../bench-buckets';
import { initialisePerformerBuckets } from '../performer-buckets';
import { mountLater } from '../lazy-mount';
import { warmOnIntent, type LowerUnitMode, MODES, FILLABLE, STAGES } from './view-table';
import { GROUPS } from './view-groups';
import { functionOfView } from '../../core/functions';
import { QUAD_SECOND_RACK_KEY, QUAD_TOP_RIGHT_KEY, QUAD_TOP_LEFT_KEY } from './window-layout';
import { CONSOLE_BANKED, pageBank } from './view-catalogue';
import type { Switcher, Slot, Row } from './context';

/**
 * Writes the function of each view on its stages (data-function, src/core/functions.ts): the footer group says it.
 * Why: colour guides by function (XTM (Ward-Beck XTM console) #428). A face or one control can declare its own; the nearest one counts.
 */
function writeStageFunctions(): void {
  for (const [group, views] of GROUPS) {
    for (const view of views) {
      for (const id of STAGES[view as LowerUnitMode]?.ids ?? []) {
        const stage = document.getElementById(id);
        if (stage && !stage.dataset.function) stage.dataset.function = functionOfView(view, group);
      }
    }
  }
}

/** Makes the stages that are not inside a rack, the menu and its keys, and what each rack shows. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildStages(switcher: Switcher): void {
  // the video buckets' keys and stages first: the menus are built from the keys below
  initialiseVideoBuckets();
  initialiseBenchBuckets();
  initialisePerformerBuckets();
  writeStageFunctions();
  const referenceStage = document.getElementById('referenceStage');
  if (referenceStage) document.body.append(referenceStage); // over the racks, not inside one (their zoom)
  mountLater(referenceStage, () => import('../../views/reference-view').then((view) => view.mount(referenceStage!)), () => import('../../views/reference-view'));
  warmOnIntent(); // a view's code fetched when the pointer is on its key (#100)
  const menu = document.getElementById('footerViewMenu');
  switcher.menu = menu;
  const trigger = document.getElementById('btnOpenSettings');
  switcher.trigger = trigger;
  const currentName = document.getElementById('footerViewCurrentName');
  switcher.currentName = currentName;
  // the views' buttons, and a button per extra tab of a view's racks ("routing 2": ten modules to a
  // rack, the rest spill to another tab; rack-ratio.ts)
  const all = () => Array.from(document.querySelectorAll<HTMLElement>('#footerViewMenu [data-view]:not([data-left-out]):not([data-unused])'));
  switcher.all = all;
  switcher.currentMode = 'loudness';
  switcher.currentPage = 0;
  // quadrants: the left rack (the last view that was not loudness) and the right one (kept per browser)
  switcher.firstRack = 'routing';
  switcher.firstPage = 0;
  /** a side panel's pick under way: its rack only (alone, below) */
  switcher.sideAlone = false;
  /** what each rack showed before (a view closed: CLOSE / Escape on the schematic) */
  switcher.beforeSettings = ['loudness', 0];
  switcher.firstBefore = ['routing', 0];
  switcher.secondBefore = ['monitoring', 0];
  switcher.secondRack = (() => { try { const saved = localStorage.getItem(QUAD_SECOND_RACK_KEY) as LowerUnitMode | null; return saved && MODES.includes(saved) ? saved : 'monitoring'; } catch { return 'monitoring'; } })();
  switcher.secondPage = 0;
  /** the CONSOLE's bank on screen (0: channels 1-8), and a bank just picked on a rack that is not the view asked (the
   *  second rack, a CHANNELS module, a bank key): it leads the next setMode */
  switcher.consoleBank = 0;
  switcher.bankLead = null;
  const leadIf = (view: LowerUnitMode, page: number) => { if (CONSOLE_BANKED.includes(view)) switcher.bankLead = pageBank(view, page); };
  switcher.leadIf = leadIf;
  // quadrants: the top right, the loudness's place, with its own side panel (user, 2026-12-07: "this quad view... needs
  // the selector on the loudness"): LOUDNESS, or any view picked there
  switcher.topRightRack = (() => { try { const saved = localStorage.getItem(QUAD_TOP_RIGHT_KEY) as LowerUnitMode | null; return saved && MODES.includes(saved) && saved !== 'settings' ? saved : 'loudness'; } catch { return 'loudness'; } })();
  switcher.topRightPage = 0;
  // the top left is a bucket too (user, 2026-12-25: "the meters in this quad big screen mode should be a bucket"): METERS,
  // whose panel then stays where it is, or any view picked there
  switcher.topLeftRack = (() => { try { const saved = localStorage.getItem(QUAD_TOP_LEFT_KEY) as LowerUnitMode | null; return saved && MODES.includes(saved) && saved !== 'settings' ? saved : 'meterpanel'; } catch { return 'meterpanel'; } })();
  switcher.topLeftPage = 0;
  const FILL: [LowerUnitMode, LowerUnitMode][] = [['faders', 'fadersroute'], ['filters', 'compressor'], ['coms', 'monitoring']];
  switcher.FILL = FILL;
  const extra: Record<'a' | 'b', Slot>[] = [];
  switcher.extra = extra;
  switcher.segmentCount = 1;
  const slotOf = (segment: number, row: Row): Slot => segment === 0 ? (row === 'a' ? [switcher.firstRack, switcher.firstPage] : row === 'b' ? [switcher.secondRack, switcher.secondPage] : row === 'l' ? [switcher.topRightRack, switcher.topRightPage] : [switcher.topLeftRack, switcher.topLeftPage]) : extra[segment - 1]![row === 'l' || row === 'm' ? 'a' : row];
  switcher.slotOf = slotOf;
  const setSlot = (segment: number, row: 'a' | 'b', slot: Slot) => {
    if (segment === 0) { if (row === 'a') [switcher.firstRack, switcher.firstPage] = slot; else [switcher.secondRack, switcher.secondPage] = slot; } else extra[segment - 1]![row] = slot;
  };
  switcher.setSlot = setSlot;
  /** the monitors' pairs: as many as the window covers, a new one filled from FILL */
  const fillSegments = (count: number) => {
    extra.length = Math.min(extra.length, count - 1);
    while (extra.length < count - 1) {
      const used = new Set<LowerUnitMode>([switcher.firstRack, switcher.secondRack, ...extra.flatMap((extraPair) => [extraPair.a[0], extraPair.b[0]])]);
      const pair = FILL.find(([upper, lower]) => !used.has(upper) && !used.has(lower))
        ?? [...FILL.flat(), ...FILLABLE].filter((mode) => mode !== 'loudness' && mode !== 'settings' && !used.has(mode)).slice(0, 2) as [LowerUnitMode, LowerUnitMode];
      extra.push({ a: [pair[0], 0], b: [pair[1] ?? pair[0], 0] });
    }
  };
  switcher.fillSegments = fillSegments;
  /** a view put on a monitor's rack: where it showed before takes what this rack showed (one view shows once) */
  const place = (segment: number, row: 'a' | 'b', slot: Slot) => {
    const old = slotOf(segment, row);
    for (let otherSegment = 0; otherSegment < switcher.segmentCount; otherSegment++) for (const otherRow of ['a', 'b'] as const) {
      if ((otherSegment !== segment || otherRow !== row) && slotOf(otherSegment, otherRow)[0] === slot[0]) setSlot(otherSegment, otherRow, old);
    }
    setSlot(segment, row, slot);
  };
  switcher.place = place;
}
