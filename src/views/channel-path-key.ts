/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The storage key that the switcher and the `CH PATH` view share.
 *
 * Why a separate file: the switcher runs at launch and needs only this key. Importing it from channel-path.ts put
 * that whole file in the launch JavaScript (XTM (Ward-Beck XTM console) issue 292). Used by: lower-unit-switcher.ts, channel-path-view.ts.
 */

/** The localStorage key of the channel whose path the `CH PATH` bucket shows. Why: the switcher writes it, the view reads it. */
export const PATH_CHANNEL_KEY = 'xtm.channelpath.channel';
