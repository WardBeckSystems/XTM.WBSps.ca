/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the MXL (Media eXchange Layer) EXPLORER's loudness graph (SUB MODULE - MXL-Explorer.WBSps.ca/web/graph.ts) and the reply that it draws.
 *
 * Why: the NMOS (Networked Media Open Specifications) EXPLORER meters a resource of this Tap the same way, and a module does not import another module
 * (docs/DOCUMENTATION.md §4).
 *
 * Used by: SUB MODULE - NMOS-Explorer.WBSps.ca/web.
 */
export { drawGraph } from '../../SUB MODULE - MXL-Explorer.WBSps.ca/web/graph';
export type { FlowDetail, Point } from '../../SUB MODULE - MXL-Explorer.WBSps.ca/web/explorer';
