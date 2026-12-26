/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The storage consent and its status text in the settings drawer.
 *
 * No banner asks on arrival any more (user, 2026-12-17: "every time i go to a domain within the team of apps the prompts
 * are overwhelming"; each family domain has its own storage, so each asked again). A page starts SESSION ONLY in
 * effect: until ALLOW MEMORY, the storage guard first in index.html sends every localStorage write to the session, so
 * nothing is kept but the consent itself and LOGIC's programs (xtm.logic.*), as the card says (#172). ALLOW MEMORY is a
 * line in the card of the key under the coffee cup (src/views/install-key.ts). Settings keeps ALLOW, SESSION ONLY and
 * RESET.
 *
 * Why it is a separate file: the consent is one job, and src/app.ts starts it. Used by: src/app.ts.
 */

import { configurationManager } from '../config/config-manager';
import { type AppContext, saveApplicationConfiguration } from './app-context';
import { keepAboveFooter } from './banner-place';

/**
 * Tells if a press or a key is on the memory question.
 *
 * Why: the first gesture on the page can open the browser's share window, which takes the release of the press, and
 * the answer is lost (#152). The listeners of the first gesture ignore the question and wait for the next gesture.
 */
export function onConsentBanner(clickEvent: Event): boolean {
  return clickEvent.target instanceof Element && !!clickEvent.target.closest('#wbsConsentBanner, .wbs-install, .wbs-install-card');
}

/** The context to save with, once the app starts. */
let appContext: AppContext | null = null;
/** The listeners of a change of the consent (the key under the cup shows or hides its line). */
const consentListeners = new Set<() => void>();
/** True while nobody chose: the key under the cup offers ALLOW MEMORY. */
export const memoryUnasked = (): boolean => configurationManager.getConsent() === 'prompt';
/** Allows the memory and saves the settings now. Why: the line in the card under the cup. */
export function allowMemory(): void {
  configurationManager.setConsent('allowed');
  if (appContext) saveApplicationConfiguration(appContext);
  consentListeners.forEach((listener) => listener());
}
/** Calls `fn` when the consent changes. Gives the stop. */
export function onConsent(listener: () => void): () => void {
  consentListeners.add(listener);
  return () => consentListeners.delete(listener);
}

/**
 * Connects the ALLOW, SESSION ONLY and RESET keys to the configuration manager and shows the state.
 *
 * Why: the page keeps settings in the browser's storage only when the user allows it. The banner shows until the
 * user selects one.
 */
export function initialiseConsentBanner(context: AppContext): void {
  appContext = context;
  const consentBanner = document.getElementById('wbsConsentBanner');
  const consentAllowButton = document.getElementById('btnConsentAllow');
  const consentSessionButton = document.getElementById('btnConsentSession');
  const resetConsentButton = document.getElementById('btnResetConsent');
  const consentStatusText = document.getElementById('consentStatusText');
  const notKeptMark = document.getElementById('btnSettingsNotKept');
  // the mark opens SETTINGS by its own menu key: ALLOW MEMORY is there
  notKeptMark?.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); document.getElementById('btnMenuSettings')?.click(); });

  // above the footer keys (#152), the lowest of the banners
  if (consentBanner) keepAboveFooter(consentBanner);

  function updateConsentUi() {
    const state = configurationManager.getConsent();
    if (consentStatusText) {
      if (state === 'allowed') {
        consentStatusText.textContent = 'ALLOWED (Persistent Memory)';
        consentStatusText.style.color = '#22c55e';
      } else if (state === 'session_only') {
        consentStatusText.textContent = 'SESSION ONLY';
        consentStatusText.style.color = '#eab308';
      } else {
        consentStatusText.textContent = 'NOT ASKED: NOTHING KEPT';
        consentStatusText.style.color = '#38bdf8';
      }
    }
    if (consentBanner) consentBanner.style.display = 'none'; // asked in the card under the cup, not on arrival
    if (notKeptMark) notKeptMark.hidden = state === 'allowed';
    consentListeners.forEach((listener) => listener());
  }

  if (consentAllowButton) {
    consentAllowButton.addEventListener('click', () => {
      configurationManager.setConsent('allowed');
      updateConsentUi();
      saveApplicationConfiguration(context);
    });
  }

  if (consentSessionButton) {
    consentSessionButton.addEventListener('click', () => {
      configurationManager.setConsent('session_only');
      updateConsentUi();
    });
  }

  if (resetConsentButton) {
    resetConsentButton.addEventListener('click', () => {
      configurationManager.resetConsent();
      updateConsentUi();
    });
  }

  updateConsentUi();
}
