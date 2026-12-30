/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tab in a bucket turns to its next tab, Shift + Tab to the one before, round.
 *
 * Why: the user asked for it (user, 2026-12-29: "if I am in a bucket and i press tab it should go to the next bucket";
 * picked: the next page of the bucket). The bucket is the one that holds the focus, else the one under the pointer.
 * In a typing field, a menu, a dialog or a bucket with one tab, Tab does what the browser does with it.
 */
import { type LowerUnitMode, STAGES } from './view-table';
import type { Switcher } from './context';

/** Where Tab keeps its own meaning. */
const TYPING = 'input, textarea, select, [contenteditable="true"]';
/** What is open over the buckets and takes its own Tab. */
const OVERLAYS = 'dialog[open], .dm-menu, .dm-kbd, .pcb-host, .fv-group.open';

/** Listens for Tab. Why: buildViewEvents calls it once. */
export function installBucketTabKey(switcher: Switcher, modes: readonly LowerUnitMode[]): void {
  let underPointer: Element | null = null;
  document.addEventListener('pointerover', (pointerEvent) => { underPointer = pointerEvent.target as Element; }, { passive: true });
  document.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key !== 'Tab' || keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey || keyEvent.defaultPrevented) return;
    const focused = document.activeElement;
    if (focused?.matches(TYPING) || document.querySelector(OVERLAYS)) return;
    const stage = (focused?.closest<HTMLElement>('[data-rack-pages]') ?? underPointer?.closest<HTMLElement>('[data-rack-pages]'));
    const pages = +(stage?.dataset.rackPages ?? 1);
    const mode = modes.find((candidate) => stage && STAGES[candidate].ids.includes(stage.id));
    if (!mode || pages < 2) return;
    keyEvent.preventDefault();
    const turn = (page: number) => (page + (keyEvent.shiftKey ? pages - 1 : 1)) % pages;
    (focused as HTMLElement | null)?.blur?.();
    // another monitor's or the second rack: its own tab turns, the others stay
    for (let segment = 0; segment < switcher.segmentCount; segment++) for (const row of ['a', 'b'] as const) {
      const [view, page] = switcher.slotOf(segment, row);
      if (view !== mode || (segment === 0 && row === 'a')) continue;
      switcher.setSlot(segment, row, [view, turn(page)]);
      switcher.setMode(switcher.currentMode, switcher.currentPage, false);
      return;
    }
    switcher.setMode(mode, turn(mode === switcher.currentMode ? switcher.currentPage : 0));
  });
}
