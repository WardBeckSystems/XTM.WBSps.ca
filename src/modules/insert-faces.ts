/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the insert faces of the FILTERS and COMPRESSOR racks: M462B (EQ, Filters.WBSps.ca), M466,
 * M466M and M467 (compressor, its meter and gate, Compressor.WBSps.ca).
 *
 * Why: other racks show these faces in their own processing chains. A module does not import another module
 * (docs/DOCUMENTATION.md §4). The shell owns the shared faces, and each rack imports them from this file.
 * Only this file knows where the Filters and Compressor repositories are.
 *
 * Used by: COMS.WBSps.ca/web/index.ts (the chain of each M7886 turret). Other faces that import these files directly
 * move to this file.
 */

export { M462B } from '../../Filters.WBSps.ca/web/M462B';
export { M466 } from '../../Compressor.WBSps.ca/web/M466';
export { m466m } from '../../Compressor.WBSps.ca/web/M466M';
export { M467 } from '../../Compressor.WBSps.ca/web/M467';
