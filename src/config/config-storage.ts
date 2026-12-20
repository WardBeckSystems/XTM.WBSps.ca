/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads and writes one stored setting: in localStorage with consent, else in sessionStorage.
 *
 * Why: the page must keep nothing after the session when the user did not allow it. This file holds that rule in
 * one place, so that the callers do not repeat it. A separate file, because the rule does not need the profile code.
 *
 * Used by: src/config/config-manager.ts.
 */

/**
 * Reads a value: localStorage first when `persistent()` is true, then sessionStorage. Gives null when storage is blocked.
 *
 * Why: a value written before the consent changed can be in either store.
 */
export function storageGetWith(persistent: () => boolean, key: string): string | null {
  try {
    if (persistent()) {
      const stored = localStorage.getItem(key);
      if (stored !== null) return stored;
    }
    return sessionStorage.getItem(key);
  } catch (_) {
    return null;
  }
}

/**
 * Writes a value into localStorage when `persistent()` is true, else into sessionStorage.
 *
 * Why: without consent, a setting must stop at the end of the session.
 */
export function storageSetWith(persistent: () => boolean, key: string, value: string): void {
  try {
    if (persistent()) {
      localStorage.setItem(key, value);
    } else {
      sessionStorage.setItem(key, value);
    }
  } catch (_) {}
}

/** Removes a value from both stores. Why: a reset must not leave an old copy in the other store. */
export function storageRemoveBoth(key: string): void {
  try {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  } catch (_) {}
}
