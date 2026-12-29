/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the wink key (SUB MODULE - Faders.WBSps.ca/web/M470F.ts, `wink`): a key with a lens that winks open when lit.
 *
 * Why: the M495s of the LOUDSPEAKERS rack use the same wink keys as the M470F faders. A module does not import
 * another module (docs/DOCUMENTATION.md §4). Only this file knows where the Faders repository is.
 *
 * Used by: SUB MODULE - PLACE.STAGE.WBSps.ca/web/loudspeakers.ts.
 */

export { wink } from '../../SUB MODULE - Faders.WBSps.ca/web/M470F';
