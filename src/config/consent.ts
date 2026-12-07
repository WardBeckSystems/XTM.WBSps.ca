/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/** Storage / cookie consent state (persistent memory permission). */

import { CONSENT_KEY, type StorageConsentState } from './config-types';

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
}

export function clearConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch (_) {}
}
