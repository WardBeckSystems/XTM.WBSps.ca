/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the names of the performers (SUB MODULE - Performers.WBSps.ca/web/store.ts).
 *
 * Why: an intercom turret shows who has the microphone, and a module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the repository is.
 *
 * Used by: SUB MODULE - COMS.WBSps.ca/web/panels/turret-panel.ts.
 */
export { keepSpeaker, performerOfMicrophone } from '../../SUB MODULE - Performers.WBSps.ca/web/store';
