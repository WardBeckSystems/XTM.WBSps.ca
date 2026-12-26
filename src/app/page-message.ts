/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A message on the face that does not stop the page: a strip at the top, with a CLOSE key.
 *
 * Why: the browser's message box stopped the whole page, the meters too, and did not follow the look
 * (XTM (Ward-Beck XTM console) issue #306).
 * - A notice is a `role=status` region and goes away by itself; an error is a `role=alert` region and stays until CLOSE.
 * - The region is made empty and the words are written a moment later: a screen reader reads a change of a region that
 *   is already on the page.
 * - A message can be kept for the next load of the page, for an import that loads the page again.
 *
 * Used by: csv-export.ts, wbs-profile.ts. Its look: css/components/page-message.css (css/xtm.css loads it).
 */

export type PageMessageKind = 'status' | 'alert';

/** How long a notice stays on the face, milliseconds. */
const NOTICE_MILLISECONDS = 8000;
/** The wait between the empty region and its words, milliseconds. */
const WRITE_MILLISECONDS = 60;
/** The browser's session storage key of the message that is kept for the next load. */
const KEPT_KEY = 'wbs.pageMessage';

const timers: Record<PageMessageKind, ReturnType<typeof setTimeout>[]> = { status: [], alert: [] };

/** The strip of the two regions, made on first use. */
function strip(): HTMLElement {
  let element = document.getElementById('xtmPageMessages');
  if (!element) {
    element = document.createElement('div');
    element.id = 'xtmPageMessages';
    element.className = 'page-messages';
    for (const kind of ['alert', 'status'] as const) {
      const region = document.createElement('div');
      region.id = `xtmPageMessage-${kind}`;
      region.setAttribute('role', kind);
      region.setAttribute('aria-atomic', 'true');
      element.append(region);
    }
    document.body.append(element);
  }
  return element;
}

/** Shows `words` on the face. A new message of the same kind takes the place of the old one. */
export function showPageMessage(words: string, kind: PageMessageKind = 'status'): void {
  strip();
  const region = document.getElementById(`xtmPageMessage-${kind}`)!;
  timers[kind].forEach(clearTimeout);
  region.textContent = '';
  const write = setTimeout(() => {
    const line = document.createElement('span');
    line.textContent = words;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'wbs-key';
    close.textContent = 'CLOSE';
    close.addEventListener('click', () => { region.textContent = ''; });
    region.append(line, close);
  }, WRITE_MILLISECONDS);
  timers[kind] = [write];
  if (kind === 'status') timers[kind].push(setTimeout(() => { region.textContent = ''; }, NOTICE_MILLISECONDS));
}

/** Keeps `words` for the next load of the page. Why: an import loads the page again, and the message must not be lost. */
export function keepPageMessage(words: string): void {
  try { sessionStorage.setItem(KEPT_KEY, words); } catch { /* storage is refused: the message shows before the load only */ }
}

/** Makes the empty regions, and shows the kept message as an error, one time. Why: wbs-profile.ts calls it at start-up. */
export function showKeptPageMessage(): void {
  strip(); // the empty regions are on the page from the start, long before their first words
  let words: string | null = null;
  try {
    words = sessionStorage.getItem(KEPT_KEY);
    sessionStorage.removeItem(KEPT_KEY);
  } catch { /* storage is refused: there is no kept message */ }
  if (words) showPageMessage(words, 'alert');
}
