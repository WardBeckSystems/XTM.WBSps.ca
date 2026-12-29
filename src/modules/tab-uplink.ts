/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the browser uplink (SUB MODULE - WebRouter/src/tab-uplink.ts) and to the type of the shared tab
 * (SUB MODULE - WebRouter/src/types.ts).
 *
 * Why: the page has one uplink for the shared tab. The CHANNEL 2 of the router and the M490W module of the BROWSER rack
 * send on it (XTM (Ward-Beck XTM console) issue #83). The M470W microphone sends on its own TabUplink. A module does not import another module
 * (docs/DOCUMENTATION.md §4). Thus the faces import the uplink from this file. Only this file knows where the
 * WebRouter repository is.
 *
 * Used by: SUB MODULE - Browser.WBSps.ca/web/index.ts, SUB MODULE - Browser.WBSps.ca/web/mic.ts.
 */

export { TabUplink, sharedTabUplink, TAB_PATH } from '../../SUB MODULE - WebRouter/src/tab-uplink';
export type { BrowserTabInformation } from '../../SUB MODULE - WebRouter/src/types';
