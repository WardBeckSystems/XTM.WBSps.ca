/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of one key in a side panel's list: its lamp and its name.
 *
 * Why it is a separate file: the name comes from the footer's key, and can be the title of a show that somebody
 * declared. It is text, never markup (tools/check-outside-text.mjs).
 */

import { escapeMarkup } from '../../core/escape-markup';

/** Gives the markup of the key `name`, its lamp lit when the rack shows that view. Why: side-panels.ts draws the list. */
export const sideKeyMarkup = (name: string, lit: boolean): string =>
  `<span class="footer-view-led${lit ? ' lit-green' : ''}"></span><span>${escapeMarkup(name)}</span>`;
