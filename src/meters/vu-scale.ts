/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the VU (Volume Unit) scale (SUB MODULE - VU.WBSps.ca/web/faces/vu-scale.ts).
 *
 * Why: the phase meters use the red of the VU scale. A module does not import another module
 * (docs/DOCUMENTATION.md §4). The shell owns the shared meters, and each face imports them from this file.
 * Only this file knows where the VU repository is.
 *
 * Used by: SUB MODULE - Phase.WBSps.ca/web/phase-meter.ts, SUB MODULE - Phase.WBSps.ca/web/mxl-phase.ts.
 */

export { VU_RED } from '../../SUB MODULE - VU.WBSps.ca/web/faces/vu-scale';
