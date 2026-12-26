/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 10 of 16: the corner racks of the quadrants and the second rack.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 */

import { type LowerUnitMode, FILLABLE, mountView } from './view-table';
import { QUAD_TOP_RIGHT_KEY, QUAD_TOP_LEFT_KEY, QUAD_SECOND_RACK_KEY, apkTheme } from './window-layout';
import { transmitterSource, PARTNER } from './view-catalogue';
import { isDocumentation } from './view-groups';
import type { Switcher, Slot } from './context';

/** Makes the corner racks of the quadrants and the second rack. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildCornerRacks(switcher: Switcher): void {
  const { FILL, leadIf } = switcher;
  /** quadrants: the top right gets a view (one view shows once: a rack showing it takes what was there, or a free view) */
  function setTopRight(view: LowerUnitMode, page: number): void {
    switcher.topRightRack = view; switcher.topRightPage = page;
    try { localStorage.setItem(QUAD_TOP_RIGHT_KEY, view); } catch {}
  }
  switcher.setTopRight = setTopRight;
  /** quadrants: the top left gets a view */
  function setTopLeft(view: LowerUnitMode, page: number): void {
    switcher.topLeftRack = view; switcher.topLeftPage = page;
    try { localStorage.setItem(QUAD_TOP_LEFT_KEY, view); } catch {}
  }
  switcher.setTopLeft = setTopLeft;
  /** a view picked at a top side panel: whatever showed it takes what this corner showed (one view shows once) */
  const putCorner = (corner: 'l' | 'm', view: LowerUnitMode, page: number) => {
    const old: Slot = corner === 'l' ? [switcher.topRightRack, switcher.topRightPage] : [switcher.topLeftRack, switcher.topLeftPage];
    const [set, setOther, other] = corner === 'l' ? [switcher.setTopRight, switcher.setTopLeft, switcher.topLeftRack] : [switcher.setTopLeft, switcher.setTopRight, switcher.topRightRack];
    // a rack never takes the loudness: a free view instead
    const forRack = (): Slot => (old[0] !== 'loudness' ? old : [([...FILL.flat(), ...FILLABLE] as LowerUnitMode[]).find((mode) => mode !== 'loudness' && mode !== 'settings' && mode !== view && mode !== switcher.firstRack && mode !== switcher.secondRack && mode !== other)!, 0]);
    if (view === other) setOther(...old);
    if (view === switcher.secondRack) { [switcher.secondRack, switcher.secondPage] = forRack(); try { localStorage.setItem(QUAD_SECOND_RACK_KEY, switcher.secondRack); } catch {} }
    set(view, page);
    if (view === switcher.firstRack) { [switcher.firstRack, switcher.firstPage] = forRack(); switcher.setMode(switcher.firstRack, switcher.firstPage); return; }
    switcher.setMode(switcher.currentMode === view ? switcher.firstRack : switcher.currentMode, switcher.currentMode === view ? switcher.firstPage : switcher.currentPage, false);
  };
  switcher.putCorner = putCorner;

  /** the second rack (quadrants' right, APK.audio's bottom) gets a view */
  switcher.putSecond = (view: LowerUnitMode, page: number) => {
    leadIf(view, page); // a bank picked on the second rack: the console's other rack follows it
    // APK.audio: a paired view picked underneath loads its partner up top too, once, then lets it go ("when one is
    // loaded the other is also loaded", "then let go", "free to choose"): the transmitters' source, the faders' routing
    const partner = !apkTheme() || switcher.sideAlone || (view === switcher.secondRack && page === switcher.secondPage) ? null : view === 'mxl' ? transmitterSource(page) : PARTNER[view] ?? null;
    if (partner && partner !== view) { switcher.secondRack = view; switcher.secondPage = page; try { localStorage.setItem(QUAD_SECOND_RACK_KEY, view); } catch {} switcher.setMode(partner, 0); return; }
    if (view === 'schematic' && switcher.secondRack !== 'schematic') { mountView(view); if (!isDocumentation(switcher.secondRack)) window.dispatchEvent(new CustomEvent('xtm-schematic-for', { detail: switcher.secondRack })); }
    if (view !== switcher.secondRack && !(isDocumentation(view) && isDocumentation(switcher.secondRack))) switcher.secondBefore = [switcher.secondRack, switcher.secondPage];
    // the first rack's bucket picked for the second: they trade places
    if (view === switcher.firstRack && view !== switcher.secondRack) [switcher.firstRack, switcher.firstPage] = [switcher.secondRack, switcher.secondPage];
    switcher.secondRack = view; switcher.secondPage = page;
    if (switcher.firstRack === switcher.secondRack && switcher.firstPage === switcher.secondPage) { switcher.firstRack = switcher.currentMode === view ? 'routing' : switcher.firstRack; }
    try { localStorage.setItem(QUAD_SECOND_RACK_KEY, view); } catch {}
    switcher.setMode(switcher.currentMode === view ? switcher.firstRack : switcher.currentMode, switcher.currentMode === view ? switcher.firstPage : switcher.currentPage);
  };
}
