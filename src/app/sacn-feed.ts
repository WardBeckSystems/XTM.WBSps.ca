/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the network interfaces of the sACN (Streaming Architecture for Control Networks) output
 * (SUB MODULE - Meter-sACN.WBSps.ca/web/sacn-api.ts).
 *
 * Why: the lighting sends over the same interfaces, and a module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the repository is.
 *
 * Used by: SUB MODULE - MXL-Video.WBSps.ca/LIGHTING/web/index.ts.
 */
export { interfaceOptions, type SacnInterface } from '../../SUB MODULE - Meter-sACN.WBSps.ca/web/sacn-api';
