/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The folds of a list in the menu: a line that opens to show the keys under it, one open at a time.
 *
 * Why: forty groups of performers made a list higher than the screen (user, 2027-01-02: "these lists got so big").
 * Used by: performer-buckets.ts (the footer's menu) and switcher/side-panels.ts (the list of a side panel, a copy of it).
 */
import { escapeMarkup } from '../core/escape-markup';

let lists = 0;
const foldsIn = (list: Element): HTMLDetailsElement[] => [...list.querySelectorAll<HTMLDetailsElement>('.menu-fold')];

/** The fold `name` of `list`, made at the end of it when it is not there. Folds of one list have one name, so the browser closes the others. */
export function foldNamed(list: Element, name: string): HTMLDetailsElement {
  const folds = foldsIn(list), found = folds.find((fold) => fold.dataset.fold === name);
  if (found) return found;
  const fold = document.createElement('details');
  fold.className = 'menu-fold';
  fold.name = folds[0]?.name ?? `menu-folds-${++lists}`;
  fold.dataset.fold = name;
  fold.innerHTML = `<summary>${escapeMarkup(name)}</summary>`;
  list.appendChild(fold);
  return fold;
}

/** Where the copy of `key` goes in `list`: a fold like the one that `key` is in, or the list. A lit key opens its fold. */
export function placeLike(key: Element, list: Element, lit: boolean): Element {
  const name = key.closest<HTMLElement>('.menu-fold')?.dataset.fold;
  if (!name) return list;
  const fold = foldNamed(list, name);
  if (lit) fold.open = true;
  return fold;
}
