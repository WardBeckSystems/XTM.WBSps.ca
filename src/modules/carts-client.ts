/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the client of the CARTS rack (SUB MODULE - PL400.WBSps.ca/web/carts.ts): the state of /api/carts, its
 * poller and sender, and the small helpers of the carts.
 *
 * Why: the LIBRARY face (Cart-Library.WBSps.ca) and the PL400 faces share one state. A module does not import another
 * module (docs/DOCUMENTATION.md §4). The shell owns the shared client, and the LIBRARY imports it from this file.
 * Only this file knows where the PL400 repository is.
 *
 * Used by: SUB MODULE - Cart-Library.WBSps.ca/web/LIBRARY.ts.
 */

export { carts, clock, nameOf, MODS, CARTS, type Cart, type Player, type LibraryTrack, type Carts } from '../../SUB MODULE - PL400.WBSps.ca/web/carts';
