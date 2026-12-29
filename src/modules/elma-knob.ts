/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the Elma knob art (SUB MODULE - WebRouter/src/ams81.ts).
 *
 * Why: the M470F faders, the M473 sub-groups and the A566 automixer show the same black Elma knob as the router's
 * AMS-81 mixer. A module does not import another module (docs/DOCUMENTATION.md §4). Only this file knows where the
 * router's art is.
 *
 * Used by: SUB MODULE - Faders.WBSps.ca/web/M470F.ts, SUB MODULE - Faders.WBSps.ca/web/summing.ts, SUB MODULE - A566.WBSps.ca/web/a566-module.ts.
 */

export { ELMA_KNOB, ELMA_GAIN, PAN_LAW, PUSH_LAW, PICK_LAW, pushRot } from '../../SUB MODULE - WebRouter/src/ams81';
