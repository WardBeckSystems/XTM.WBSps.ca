/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads and writes the user's storage consent: allowed, session only, or not asked yet.
 *
 * Why: the consent decides if the page can keep settings after the session. A separate file, because the consent
 * banner and the profile code both need it, and it has no other job.
 *
 * Used by: src/config/config-manager.ts.
 */

import { CONSENT_KEY, type StorageConsentState } from './config-types';

/**
 * Turns the storage guard in the head of index.html on or off. `keepDisk`: copy what is kept into the session but leave
 * it on the disk (unanswered), instead of moving it off (SESSION ONLY).
 *
 * Why: until memory is allowed, the guard sends each localStorage write to sessionStorage, also writes from other files
 * (#172: the page promises that nothing is kept).
 */
const setSessionOnly = (on: boolean, keepDisk = false): void => {
  (window as { wbsSessionOnly?: (on: boolean, keepDisk?: boolean) => void }).wbsSessionOnly?.(on, keepDisk);
};

/**
 * Gives the stored consent: 'allowed', 'session_only' or 'prompt' (not asked yet). Gives 'session_only' when storage is blocked.
 *
 * Why: the page reads it at start to decide where settings go and whether to show the banner.
 */
export function readConsent(): StorageConsentState {
  try {
    const stored = localStorage.getItem(CONSENT_KEY);
    if (stored === 'allowed') return 'allowed';
    if (stored === 'session_only') return 'session_only';
    return 'prompt';
  } catch (_) {
    return 'session_only';
  }
}

/** Stores the user's answer and sets the storage guard to match. Why: the answer must apply now, not only after a reload. */
export function writeConsent(consent: 'allowed' | 'session_only'): void {
  // Allowed: the settings go to the disk before the answer does. Why: another window follows the answer as soon as it hears
  // it (html/boot/storage-guard.js), and must find the settings of this window there.
  if (consent === 'allowed') setSessionOnly(false);
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch (_) {}
  if (consent === 'session_only') setSessionOnly(true);
}

/** Removes the stored answer, so that the banner asks again. Why: the user can change the answer from the settings. */
export function clearConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch (_) {}
  // Asked again. Until the answer comes, nothing more is kept: the guard is on (what was kept stays on the disk).
  setSessionOnly(true, true);
}
