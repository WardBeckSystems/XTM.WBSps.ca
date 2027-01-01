/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the CHANNELS module (M470B, SUB MODULE - Channels.WBSps.ca/web/channels.ts): the console's bank keys and
 * view keys.
 *
 * Why: the FADERS, FADER ROUTE and CONSOLE EQUALISER racks draw a CHANNELS module beside their faders or equalizers. A module
 * does not import another module (docs/DOCUMENTATION.md §4). Only this file knows where the Channels repository is.
 *
 * Used by: SUB MODULE - Faders.WBSps.ca/web/index.ts, SUB MODULE - Faders.WBSps.ca/web/console-inserts.ts.
 */

export { channelsHtml, channelsClick, consoleViews, bankOf, bankTo, BANK, banksPerRow, GAP_HTML, setBanksOnScreen, setBanksAvailable } from '../../SUB MODULE - Channels.WBSps.ca/web/channels';
