/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the effect faces that another rack shows: M459S SONIC, the distortion (DIST.WBSps.ca/web/SONIC.ts).
 *
 * Why: the REVERB rack shows two SONIC modules (user, 2026-12-09). A module does not import another module
 * (docs/DOCUMENTATION.md §4). The shell owns the shared faces, and each rack imports them from this file.
 * Only this file knows where the DIST.WBSps.ca repository is.
 *
 * Used by: Reverb.WBSps.ca/web/index.ts.
 */

export { SONIC } from '../../DIST.WBSps.ca/web/SONIC';
