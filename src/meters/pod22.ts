/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the micro POD-22 meters (SUB MODULE - POD22.WBSps.ca/web/pod22-micro.ts).
 *
 * Why: many module faces show their channels on micro POD-22 bars. A module does not import another module
 * (docs/DOCUMENTATION.md §4). The shell owns the shared meters, and each face imports them from this file.
 * Only this file knows where the POD-22 repository is.
 *
 * Used by: SUB MODULE - NDI.WBSps.ca/web/index.ts, SUB MODULE - Faders.WBSps.ca/web/strip-meter.ts. Other faces that import pod22-micro
 * directly move to this file.
 */

export { Pod22Rack8, Pod22Micro, pairFrame, type ChannelLevels } from '../../SUB MODULE - POD22.WBSps.ca/web/pod22-micro';
