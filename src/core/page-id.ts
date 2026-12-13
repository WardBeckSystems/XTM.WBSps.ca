/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The id of this page (this tab), made one time when the file loads.
 *
 * Why: the Tap lists the pages connected to it on the CM444 COMPUTER (XTM.WBSps.ca#102: three headless Chromes ran
 * for 7 h and nobody saw them). Each long stream to the Tap carries `page=<id>`, so the Tap counts the flow and the
 * meter stream of one tab as one page. The id is random and holds no data about the user.
 *
 * Used by: src/core/tap-flow.ts (the flow) and src/audio/engine/sources/xmxl-live.ts (the meter stream).
 */
export const PAGE_ID: string = Math.random().toString(36).slice(2, 12);
