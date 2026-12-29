/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the MeterArt type of the router's meters (SUB MODULE - WebRouter/src).
 *
 * Why: a meter face that the router draws gives its art in this shape. A module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the WebRouter repository is.
 *
 * Used by: SUB MODULE - Phase.WBSps.ca/web/phase-meter.ts.
 */

export type { MeterArt } from '../../SUB MODULE - WebRouter/src';
