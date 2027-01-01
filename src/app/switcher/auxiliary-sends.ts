/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Opens the auxiliary sends bucket and gives the bucket back: the switcher's handler of the event `xtm-auxiliary-sends`
 * (`{ from?, bank?, auxiliary?, anchor? }`).
 *
 * Why: the SENDS key of an M470B, and a touch on the printed `A3` of an M470R or `auxiliary 3` of an M479, ask for the send
 * faders of one auxiliary bus (XTM (Ward-Beck XTM console) #431). The bucket that turns is picked here
 * (auxiliary-sends-turn.ts), then the rack is swapped with `xtm-rack-swap`, as the ROUTE, equaliser and FADER keys do.
 *
 * Used by: src/app/lower-unit-switcher.ts (once).
 */
import { AUXILIARY_SENDS_EVENT, pickAuxiliary, wireAuxiliaryOpen } from '../../../SUB MODULE - Faders.WBSps.ca/web/auxiliary-pick';
import { type LowerUnitMode, STAGES, MODES } from './view-table';
import { twoRacks } from './window-layout';
import { SENDS_VIEW, sendsTurn } from './auxiliary-sends-turn';
import type { Switcher } from './context';

/** Gives the view of the stage that holds `anchor`, or ''. Why: a printed number does not know the bucket it stands in. */
function viewOfAnchor(anchor: unknown): string {
  const stageId = anchor instanceof Element ? anchor.closest<HTMLElement>('.meter-unit[id]')?.id : undefined;
  return (stageId && MODES.find((view) => STAGES[view].ids.includes(stageId))) || '';
}

/** Gives the views of the buckets on screen, the two of each column together. */
function shownViews(switcher: Switcher): string[] {
  if (!twoRacks()) return [switcher.currentMode];
  return Array.from({ length: switcher.segmentCount }, (_, segment) => [switcher.slotOf(segment, 'a')[0], switcher.slotOf(segment, 'b')[0]]).flat();
}

/** Listens for `xtm-auxiliary-sends`, and wires the printed auxiliary numbers of the page. */
export function buildAuxiliarySends(switcher: Switcher): void {
  /** The view that the auxiliary sends bucket showed before it turned. */
  let before = 'faders';
  wireAuxiliaryOpen();
  window.addEventListener(AUXILIARY_SENDS_EVENT, (sendsEvent) => {
    const detail = ((sendsEvent as CustomEvent).detail ?? {}) as { from?: string; bank?: number; auxiliary?: number; anchor?: unknown };
    const picked = typeof detail.auxiliary === 'number';
    if (picked) pickAuxiliary(detail.auxiliary!);
    const turn = sendsTurn(detail.from ?? viewOfAnchor(detail.anchor), shownViews(switcher), before, picked);
    if (!turn) return;
    if (turn.to === SENDS_VIEW) before = turn.from;
    const bank = typeof detail.bank === 'number' ? detail.bank : switcher.consoleBank;
    window.dispatchEvent(new CustomEvent('xtm-rack-swap', { detail: { from: turn.from as LowerUnitMode, to: turn.to as LowerUnitMode, page: bank, bank } }));
  });
}
