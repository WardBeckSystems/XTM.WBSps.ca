/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the state of the M5040C closed captioner (SUB MODULE - ANC.WBSps.ca/web/captions.ts).
 *
 * Why: the loudness chart draws the captions over its trace, and a module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the ANC (Ancillary data) repository is.
 *
 * Used by: Loudness.WBSps.ca (web/dbfs/caption-marks.ts, init-canvas.ts).
 */
export { captions, type SeenRow } from '../../SUB MODULE - ANC.WBSps.ca/web/captions';
