/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The arrow, Home and End keys of the footer's menus (issue #336), after the menu pattern of ARIA (Accessible Rich
 * Internet Applications).
 *
 * - On the bar: Left, Right, Home and End move along the group keys; Down and Up open a group's list at its first or
 *   last key.
 * - In an open list: Up and Down move round it, Home and End go to its ends, Left and Right close it and go to the
 *   group key beside its own.
 * - On the drop-up page (every list on screen): Up, Down, Home and End move over every key; Left and Right go to the
 *   previous or next group.
 *
 * Tab, Enter, Space and Escape keep what they did. A box that is typed in keeps its own keys (FIND).
 *
 * Why it is a separate file: it is one job, and it is tested alone (tools/check-menu-arrow-keys.mjs). Used by:
 * src/app/lower-unit-switcher.ts.
 */

const MOVES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];

/** Says whether an element is on screen. */
const onScreen = (element: HTMLElement): boolean => element.getClientRects().length > 0;

/**
 * Gives the keys under `root` that are on screen, as they are seen: keys side by side in one parent follow their CSS
 * (Cascading Style Sheets) order (a show on the air stands at the top of its list).
 */
function keysIn(root: Element, shown: (element: HTMLElement) => boolean): HTMLElement[] {
  const runs: HTMLElement[][] = [];
  for (const key of root.querySelectorAll<HTMLButtonElement>('button')) {
    if (key.disabled || !shown(key)) continue;
    const run = runs[runs.length - 1];
    if (run && run[0]!.parentElement === key.parentElement) run.push(key);
    else runs.push([key]);
  }
  return runs.flatMap((run) => run.sort((first, second) => (Number(first.style.order) || 0) - (Number(second.style.order) || 0)));
}

/** Gives the key `step` places from `from`, round the ends; with `from` not among them, the first or the last. */
function beside(keys: HTMLElement[], from: HTMLElement, step: number): HTMLElement | undefined {
  const at = keys.indexOf(from);
  if (at < 0) return keys[step > 0 ? 0 : keys.length - 1];
  return keys[(at + step + keys.length) % keys.length];
}

/**
 * Listens for the arrow, Home and End keys on `menu`: the footer's menu, or a list lifted out of it. `openList` opens a
 * group's list (and shuts the others); given null, it shuts every list.
 *
 * Why: the lists say that they are menus, so the keys of a menu must move in them (screen reader users expect it).
 */
export function menuArrowKeys(menu: HTMLElement, openList: (group: HTMLElement | null) => void, shown: (element: HTMLElement) => boolean = onScreen): void {
  menu.addEventListener('keydown', (keyEvent) => {
    const { key } = keyEvent;
    if (!MOVES.includes(key) || keyEvent.defaultPrevented || keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey || keyEvent.shiftKey) return;
    const target = keyEvent.target as HTMLElement;
    if (target.matches('input, textarea, select')) return;
    const onBar = menu.classList.contains('inline');
    const list = target.closest<HTMLElement>('.fv-group-list');
    const group = target.closest<HTMLElement>('.fv-group');
    const step = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1;
    const sideways = key === 'ArrowLeft' || key === 'ArrowRight';
    /** The group keys of the bar, and any key that stands on the bar by itself. */
    const barKeys = () => keysIn(menu, shown).filter((candidate) => !candidate.closest('.fv-group-list'));
    let next: HTMLElement | undefined;
    if (key === 'Home' || key === 'End') {
      const keys = onBar ? (list ? keysIn(list, shown) : barKeys()) : keysIn(menu, shown);
      next = keys[key === 'Home' ? 0 : keys.length - 1];
    } else if (onBar && !list) {
      if (sideways) next = beside(barKeys(), target, step);
      else if (group) {
        openList(group);
        // FIND: its list starts with the box that is typed in
        const box = group.querySelector<HTMLElement>('.fv-group-list input');
        const keys = keysIn(group.querySelector('.fv-group-list')!, shown);
        next = box ?? keys[step > 0 ? 0 : keys.length - 1];
      } else next = beside(barKeys(), target, step);
    } else if (sideways && group) {
      const keys = barKeys();
      // on the bar to the next group's key; on the page to the first key of the next group that has one
      if (onBar) { openList(null); next = beside(keys, group.querySelector<HTMLElement>('.fv-group-btn')!, step); }
      else {
        const groups = [...menu.querySelectorAll<HTMLElement>('.fv-group')].filter((candidate) => keysIn(candidate, shown).length);
        const beyond = beside(groups, group, step);
        next = beyond && keysIn(beyond, shown)[0];
      }
    } else if (!sideways) next = beside(keysIn(onBar && list ? list : menu, shown), target, step);
    if (!next) return;
    keyEvent.preventDefault();
    next.focus();
  });
}
