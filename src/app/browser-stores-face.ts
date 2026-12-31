/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * ONLY HERE: the part of the MEMORY module that shows what is kept only in this browser, and how large it is
 * (WardBeckSystems/WBSps.ca-Site-building-tools#141).
 *
 * It measures each time the module comes on screen. Names and sizes go in as text, never as markup.
 * Used by: settings-modules.ts.
 */
import { onShown } from '../modules/visible-loop';
import { measureStores, type StoreSize } from '../config/browser-store-sizes';

/** Gives a size in the unit that fits: 512 B (bytes), 12 KB (kilobytes), 3.4 MB (megabytes). */
export function sizeText(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1e6) return `${Math.round(bytes / 1000)} KB`;
  return bytes < 1e9 ? `${(bytes / 1e6).toFixed(1)} MB` : `${(bytes / 1e9).toFixed(1)} GB`;
}

/** Gives the lines: what only this browser has, the largest first, then what it does not tell. */
export function onlyHereLines(sizes: StoreSize[]): { title: string; size: string; explanation: string }[] {
  const shown = sizes.filter(({ store, onlyHere }) => !store.madeAgainFrom && onlyHere !== 0);
  return shown.sort((first, second) => (second.onlyHere ?? -1) - (first.onlyHere ?? -1)).map(({ store, onlyHere, tooLarge }) => {
    const missing = store.notInConsoleFile ? `Not in the .WBS file: ${store.notInConsoleFile}.` : tooLarge.length ? `Too large for the .WBS file: ${tooLarge.join(', ')}.` : 'EXPORT puts it in the .WBS file.';
    return { title: `${store.title}${store.notInConsoleFile || tooLarge.length ? ' *' : ''}`, size: onlyHere === null ? '?' : sizeText(onlyHere), explanation: `${store.holds}. ${missing}` };
  });
}

/** Fills the column. */
export function onlyHereFace(column: HTMLElement): void {
  const list = document.createElement('ul'), says = document.createElement('p');
  list.className = 'set-stores';
  says.className = 'set-says';
  column.append(list, says);
  const draw = async (): Promise<void> => {
    const lines = onlyHereLines(await measureStores());
    list.replaceChildren(...lines.map(({ title, size, explanation }) => {
      const line = document.createElement('li'), name = document.createElement('span'), value = document.createElement('b');
      name.textContent = title;
      value.textContent = size;
      line.title = explanation;
      line.append(name, value);
      return line;
    }));
    says.textContent = lines.length ? 'lost when this browser clears its data. * not in the .WBS file' : 'nothing is kept only here';
  };
  onShown(column, (shown) => { if (shown) void draw(); });
}
