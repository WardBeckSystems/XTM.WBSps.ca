/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the CM-10 4D FACE BALL (SUB MODULE - Visualizers.WBSps.ca/web/faceball.ts).
 *
 * Why: SCANALYZERS shows the face ball in its own rack too. A module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the Visualizers repository is.
 *
 * Used by: SUB MODULE - Scanalyzers.WBSps.ca/web/index.ts.
 */

export { FaceBall, faceBallFace } from '../../SUB MODULE - Visualizers.WBSps.ca/web/faceball';
