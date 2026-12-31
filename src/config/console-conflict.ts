/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The question when somebody saved a console again while this page was changing it: keep both, take the newer one, or
 * overwrite it on purpose (WBSps.ca-Site-building-tools#152: "Two people cannot silently overwrite each other").
 *
 * - The newer save is shown with its time and who made it, as far as the TAP knows. The TAP knows a window of the XTM
 *   (Ward-Beck XTM console) by its name (`xtm#3f2c`), and each other client by its address, not the person.
 * - CANCEL changes nothing: the console stays in this page and the newer one in the TAP.
 *
 * Used by: consoles.ts (each save).
 */

import { askText, choose } from '../app/ask';
import { clientName } from '../app/rewindle';
import type { ConsoleRow, SavedConsole } from './consoles';

const KEEP_BOTH = 'KEEP BOTH';
const TAKE_NEWER = 'TAKE THE NEWER';
const OVERWRITE = 'OVERWRITE';

/** What the user chose. */
export type Settled = { choice: 'rename'; name: string } | { choice: 'newer' | 'overwrite' | 'cancel' };

/** Gives when a console was saved and by whom, in words; what is not known is said so. */
export function savedWords(saved: Pick<SavedConsole, 'saved' | 'who'>): string {
  const time = saved.saved ? `on ${new Date(saved.saved * 1000).toLocaleString()}` : 'at a time that is not known';
  const who = !saved.who ? 'it is not known by whom' : saved.who === clientName() ? `by this window (${saved.who})` : `by ${saved.who}`;
  return saved.who ? `${time} ${who}` : `${time}, ${who}`;
}

/** Gives a name that no saved console has: "STUDIO" → "STUDIO 2", in at most `maximum` characters. */
export function freeName(name: string, taken: string[], maximum: number): string {
  const stem = name.replace(/ \d+$/, '');
  for (let number = 2; ; number++) {
    const free = `${stem.slice(0, maximum - ` ${number}`.length).trimEnd()} ${number}`;
    if (!taken.includes(free)) return free;
  }
}

/**
 * Asks what to do with this page's console when `newer` stands in the way. `opened` tells if this page started from an
 * earlier save of it. `list` gives the saved consoles, for a name that is free.
 */
export async function settleConflict(newer: SavedConsole, opened: boolean, maximum: number, list: () => Promise<ConsoleRow[]>): Promise<Settled> {
  const why = opened ? `${newer.name} was saved again after this page opened or saved it` : `The TAP already has a console named ${newer.name}, and this page did not start from it`;
  const damaged = newer.console ? '' : '\nThe TAP cannot read it: its file is damaged.';
  const words = `${why}: ${savedWords(newer)}.${damaged}

${KEEP_BOTH}: save this page's console under a new name.
${newer.console ? `${TAKE_NEWER}: open the newer console. The changes of this page are lost.\n` : ''}${OVERWRITE}: replace the newer console with this page's. Its changes are lost.`;
  for (;;) {
    const choice = await choose(words, newer.console ? [KEEP_BOTH, TAKE_NEWER, OVERWRITE] : [KEEP_BOTH, OVERWRITE]);
    if (choice === TAKE_NEWER) return { choice: 'newer' };
    if (choice === OVERWRITE) return { choice: 'overwrite' };
    if (choice !== KEEP_BOTH) return { choice: 'cancel' };
    const free = freeName(newer.name, (await list()).map((row) => row.name), maximum);
    const name = (await askText(`The new name of this page's console (at most ${maximum} characters)`, free))?.trim().toUpperCase().slice(0, maximum).trim();
    if (name) return { choice: 'rename', name };
    // no name: the question comes back, so that nothing is decided by a slip
  }
}
