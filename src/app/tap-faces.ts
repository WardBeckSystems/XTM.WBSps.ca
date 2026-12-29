/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Puts the sound-server face and the Profile face (WebRouter, XTM.WBSps.ca#50) in SETTINGS, side by side under the
 * TEST MODE key.
 *
 * Why: the plan of Tap installs item 17 puts the Tap's state in SETTINGS as status, and the Profile keys are
 * controls, which belong there (docs/INSTALL-PROFILES.md: "Tap page, XTM (Ward-Beck XTM console) SETTINGS"). Why a separate file: the
 * mount is one job. The faces read the Tap only while the drawer shows them (lazy off screen). Their code loads on
 * first use, after the row is in place (import(), so it stays out of the launch JavaScript: the drawer is shut at launch).
 * Used by: src/app/settings-drawer.ts.
 */

/**
 * Adds a row with the two faces under the TEST MODE key (or under the Audio Tap rows when that key is not there).
 * Why: settings-drawer.ts calls it once at start-up.
 */
export function initialiseTapFaces(): void {
  if (document.querySelector('.tap-faces')) return;
  const anchor = document.querySelector('.test-mode-key')?.closest('.drawer-row') ?? document.getElementById('btnOpenMxlTab')?.closest('.drawer-row');
  if (!anchor) return;
  const row = document.createElement('div');
  row.className = 'drawer-row tap-faces';
  row.style.cssText = 'margin-bottom:10px;gap:6px;align-items:flex-start;justify-content:center;';
  anchor.after(row);
  void Promise.all([import('../../SUB MODULE - WebRouter/src/sound-face'), import('../../SUB MODULE - WebRouter/src/profile-face')])
    .then(([soundFaceModule, profileFaceModule]) => {
      new soundFaceModule.SoundFace(row);
      new profileFaceModule.ProfileFace(row);
    });
}
