/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the insert faces of the FILTERS and COMPRESSOR racks: M462B, M462A and M462 (EQUALISER,
 * Filters.WBSps.ca), M466, M466M and M467 (compressor, its meter and gate, Compressor.WBSps.ca). It also gives `inRowHeight`,
 * the height of the IN key row on a filter panel (SUB MODULE - Filters.WBSps.ca/web/kit.ts).
 *
 * Why: other racks show these faces in their own processing chains. A module does not import another module
 * (docs/DOCUMENTATION.md §4). The shell owns the shared faces, and each rack imports them from this file.
 * Only this file knows where the Filters and Compressor repositories are.
 *
 * Used by: SUB MODULE - COMS.WBSps.ca/web/index.ts (the chain of each M7886 turret), SUB MODULE - Faders.WBSps.ca/web/console-inserts.ts (the
 * CONSOLE EQUALISER and the SUMMING inserts). Other faces that import these files directly
 * move to this file.
 */

export { M462B } from '../../SUB MODULE - Filters.WBSps.ca/web/M462B';
export { M462A } from '../../SUB MODULE - Filters.WBSps.ca/web/M462A';
export { M462 } from '../../SUB MODULE - Filters.WBSps.ca/web/M462';
export { inRowHeight } from '../../SUB MODULE - Filters.WBSps.ca/web/kit';
export { M466 } from '../../SUB MODULE - Compressor.WBSps.ca/web/M466';
export { makeCompressorMeterFace } from '../../SUB MODULE - Compressor.WBSps.ca/web/M466M';
export { M467 } from '../../SUB MODULE - Compressor.WBSps.ca/web/M467';
