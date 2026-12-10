/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** Storage / cookie consent state (persistent memory permission). */

import { CONSENT_KEY, type StorageConsentState } from './config-types';

/** The storage guard in index.html's head: SESSION ONLY sends every localStorage write to sessionStorage. */
const setSessionOnly = (on: boolean): void => { (window as { wbsSessionOnly?: (on: boolean) => void }).wbsSessionOnly?.(on); };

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

export function writeConsent(consent: 'allowed' | 'session_only'): void {
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch (_) {}
  setSessionOnly(consent === 'session_only');
}

export function clearConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch (_) {}
  // asked again: until the answer, SESSION ONLY (if it was on) keeps holding nothing
}
