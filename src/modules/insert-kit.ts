/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the panel kits of the FILTERS and COMPRESSOR racks: `inRowHeight` (the height of the IN key row on a
 * filter panel, SUB MODULE - Filters.WBSps.ca/web/kit.ts), `keyName` (a module's short name letter over letter beside its on key,
 * the same file) and `across` (moves the parts of a panel across,
 * SUB MODULE - Compressor.WBSps.ca/web/kit.ts).
 *
 * Why: the M466S face (Filters) uses the compressor's `across`, and the M466C / M466L / M466D faces (Compressor) use the
 * filter's `inRowHeight`. A module does not import another module (docs/DOCUMENTATION.md §4). This file holds only the two
 * kits and no faces, so that it makes no import loop with insert-faces.ts.
 *
 * Used by: SUB MODULE - Filters.WBSps.ca/web/M466S.ts, SUB MODULE - Compressor.WBSps.ca/web/M466parts.ts, and `keyName` by every face with an on key.
 */

export { inRowHeight, keyName } from '../../SUB MODULE - Filters.WBSps.ca/web/kit';
export { across } from '../../SUB MODULE - Compressor.WBSps.ca/web/kit';
