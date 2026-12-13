/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The start-up hook of the settings drawer. The function is empty.
 *
 * Why it is a separate file: src/app.ts calls initSettingsDrawer() at start-up. The SETTINGS item of the cog's
 * drop-up menu (lower-unit-switcher.ts) opens the drawer. The footer bar was a <details>/<summary>. A <summary> cannot
 * hold the links and buttons of the bar, so the bar is now a plain <div>. Thus this hook has no work to do.
 * Used by: src/app.ts.
 */

/** Does nothing. Why: src/app.ts calls it at start-up; the drawer needs no wiring now (see the file comment). */
export function initSettingsDrawer(): void {}
