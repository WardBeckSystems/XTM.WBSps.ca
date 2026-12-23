/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The start-up hook of the settings drawer. It puts the TEST MODE key (test-mode-key.ts) and the sound-server and
 * Profile faces (tap-faces.ts) in the drawer, then makes each setting a module in the settings racks (settings-modules.ts).
 *
 * Why it is a separate file: src/app.ts calls initSettingsDrawer() at start-up. The SETTINGS item of the cog's
 * drop-up menu (lower-unit-switcher.ts) opens the drawer. The footer bar was a <details>/<summary>. A <summary> cannot
 * hold the links and buttons of the bar, so the bar is now a plain `<div>`, and needs no wiring here.
 * Used by: src/app.ts.
 */
import { initialiseTestModeKey } from './test-mode-key';
import { initialiseTapFaces } from './tap-faces';
import { initialiseSettingsModules } from './settings-modules';

/** Adds the keys that the drawer's HTML (HyperText Markup Language) does not hold. Why: src/app.ts calls it at start-up. */
export function initialiseSettingsDrawer(): void {
  initialiseTestModeKey();
  initialiseTapFaces();
  initialiseSettingsModules(); // each setting a module, in racks (user, 2026-12-13: "each setting is a module")
}
