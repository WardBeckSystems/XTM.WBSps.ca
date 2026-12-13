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
 * Turns the storage guard in the head of index.html on or off.
 *
 * Why: with SESSION ONLY on, the guard sends each localStorage write to sessionStorage, also writes from other files.
 */
const setSessionOnly = (on: boolean): void => { (window as { wbsSessionOnly?: (on: boolean) => void }).wbsSessionOnly?.(on); };

/**
 * Gives the stored consent: 'allowed', 'session_only' or 'prompt' (not asked yet). Gives 'session_only' when storage is blocked.
 *
 * Why: the page reads it at start to decide where settings go and whether to show the banner.
 */
export function readConsent(): StorageConsentState {
  try {
    const val = localStorage.getItem(CONSENT_KEY);
    if (val === 'allowed') return 'allowed';
    if (val === 'session_only') return 'session_only';
    return 'prompt';
  } catch (_) {
    return 'session_only';
  }
}

/** Stores the user's answer and sets the storage guard to match. Why: the answer must apply now, not only after a reload. */
export function writeConsent(consent: 'allowed' | 'session_only'): void {
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch (_) {}
  setSessionOnly(consent === 'session_only');
}

/** Removes the stored answer, so that the banner asks again. Why: the user can change the answer from the settings. */
export function clearConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch (_) {}
  // The banner asks again. Until the answer comes, SESSION ONLY (if it was on) stays on and keeps nothing.
}
