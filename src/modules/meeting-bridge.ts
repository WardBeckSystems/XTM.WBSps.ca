/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the M490J Meeting Bridges (SUB MODULE - Browser.WBSps.ca/web/jitsi) and to their styles.
 *
 * Why: the bridges stand in the INTERCOM rack, and a module does not import another module (docs/DOCUMENTATION.md §4).
 * Only this file knows where the Browser repository is.
 *
 * Used by: SUB MODULE - COMS.WBSps.ca/web/view.
 */
import '../../SUB MODULE - Browser.WBSps.ca/web/browser.css';

export { meetingBridges } from '../../SUB MODULE - Browser.WBSps.ca/web/jitsi';
export { DAEMON } from '../../SUB MODULE - Browser.WBSps.ca/web/browser';
