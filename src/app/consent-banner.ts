/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The storage consent and its status text in the settings drawer.
 *
 * No banner asks on arrival any more (user, 2026-12-17: "every time i go to a domain within the team of apps the prompts
 * are overwhelming"; each family domain has its own storage, so each asked again). A page starts SESSION ONLY in
 * effect: until ALLOW MEMORY, the storage guard first in index.html sends every localStorage write to the session, so
 * nothing is kept but the consent itself and LOGIC's programs (xtm.logic.*), as the card says (#172). ALLOW MEMORY is a
 * line in the card of the key under the coffee cup (src/views/install-key.ts), and a key beside CHANGE in SETTINGS ▸
 * CONSOLE MEMORY, where the NOT KEPT mark leads (#304). An answer shows at once in every window. FORGET, in the same
 * place, takes what is kept off the computer: CHANGE only stops the keeping.
 *
 * Why it is a separate file: the consent is one job, and src/app.ts starts it. Used by: src/app.ts.
 */

import { configurationManager } from '../config/config-manager';
import { CONSENT_KEY } from '../config/config-types';
import { type AppContext, saveApplicationConfiguration } from './app-context';
import { keepAboveFooter } from './banner-place';

/**
 * Tells if a press or a key is on the memory question.
 *
 * Why: the first gesture on the page can open the browser's share window, which takes the release of the press, and
 * the answer is lost (#152). The listeners of the first gesture ignore the question and wait for the next gesture.
 */
export function onConsentBanner(clickEvent: Event): boolean {
  return clickEvent.target instanceof Element && !!clickEvent.target.closest('#wbsConsentBanner, #btnConsentAllow, .wbs-install, .wbs-install-card');
}

/** The context to save with, once the app starts. */
let appContext: AppContext | null = null;
/** The listeners of a change of the consent (the key under the cup shows or hides its line). */
const consentListeners = new Set<() => void>();
/** True while nobody chose: the key under the cup offers ALLOW MEMORY. */
export const memoryUnasked = (): boolean => configurationManager.getConsent() === 'prompt';
/** Shows the consent on the page and tells the listeners (set when the app starts). */
let showConsent = (): void => consentListeners.forEach((listener) => listener());
/** Allows the memory and saves the settings now. Why: the line in the card under the cup, and the key in SETTINGS. */
export function allowMemory(): void {
  configurationManager.setConsent('allowed');
  if (appContext) saveApplicationConfiguration(appContext);
  showConsent();
}
/** The words of the FORGET key, and of its second press. */
const FORGET_WORDS = 'FORGET';
const FORGET_CONFIRM_WORDS = 'PRESS AGAIN';
/**
 * Makes `forgetButton` the FORGET key: the second press answers SESSION ONLY, and the storage guard then takes every kept
 * setting off the disk, in every open window. This window keeps its settings until it closes.
 *
 * Why (#304): CHANGE stops the keeping but leaves what an older visit kept on the disk, and no key removed it.
 */
function connectForgetKey(forgetButton: HTMLElement, afterForget: () => void): void {
  forgetButton.addEventListener('click', () => {
    if (forgetButton.textContent !== FORGET_CONFIRM_WORDS) { forgetButton.textContent = FORGET_CONFIRM_WORDS; return; }
    forgetButton.textContent = FORGET_WORDS;
    configurationManager.setConsent('session_only');
    afterForget();
  });
  forgetButton.addEventListener('blur', () => { forgetButton.textContent = FORGET_WORDS; });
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
  const forgetButton = document.getElementById('btnForgetKept');
  const consentStatusText = document.getElementById('consentStatusText');
  const notKeptMark = document.getElementById('btnSettingsNotKept');
  // the mark opens SETTINGS at CONSOLE MEMORY, with the focus on ALLOW MEMORY: the press on that key is the answer
  notKeptMark?.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); void import('./settings-modules').then((settingsModules) => settingsModules.showMemory()); });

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
    if (consentAllowButton) consentAllowButton.hidden = state === 'allowed';
    // SESSION ONLY has nothing on the disk to forget
    if (forgetButton) { forgetButton.hidden = state === 'session_only'; forgetButton.textContent = FORGET_WORDS; }
    consentListeners.forEach((listener) => listener());
  }

  if (consentAllowButton) {
    consentAllowButton.addEventListener('click', allowMemory);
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

  if (forgetButton) connectForgetKey(forgetButton, updateConsentUi);

  showConsent = updateConsentUi;
  // answered in another window: the storage guard has followed it already
  window.addEventListener('storage', (storageEvent) => { if (storageEvent.key === CONSENT_KEY || storageEvent.key === null) updateConsentUi(); });
  updateConsentUi();
}
