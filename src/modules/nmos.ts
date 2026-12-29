/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the shared NMOS (Networked Media Open Specifications) face parts of NMOS-IS-04.WBSps.ca: the list module parts
 * (web/nmos-module.ts) and the NMOS TOOLKIT key (web/toolkit.ts).
 *
 * Why: the NMOS faces (IS-05, IS-07, IS-12, BCP-008) draw their lists with the same parts, and the IS-07 and IS-12
 * modules show the same TOOLKIT key. A module does not import another module (docs/DOCUMENTATION.md §4). Each face
 * imports the parts from this file. Only this file knows where the IS-04 repository is.
 *
 * Used by: NMOS-IS-05.WBSps.ca, NMOS-IS-07.WBSps.ca, NMOS-IS-12.WBSps.ca and NMOS-BCP-008.WBSps.ca (web/index.ts).
 */

export { nmosModule, nmosRow, nmosFields, setFoot } from '../../SUB MODULE - NMOS-IS-04.WBSps.ca/web/nmos-module';
export { mountToolkit } from '../../SUB MODULE - NMOS-IS-04.WBSps.ca/web/toolkit';
