/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The storage consent banner and its status text in the settings drawer.
 *
 * Why it is a separate file: the consent is one job, and src/app.ts starts it. Used by: src/app.ts.
 */

import { configManager } from '../config/config-manager';
import { type AppContext, saveAppConfig } from './app-context';

/**
 * Tells if a press or a key is on the memory question.
 *
 * Why: the first gesture on the page can open the browser's share window, which takes the release of the press, and
 * the answer is lost (#152). The listeners of the first gesture ignore the question and wait for the next gesture.
 */
export function onConsentBanner(e: Event): boolean {
  return e.target instanceof Element && !!e.target.closest('#wbsConsentBanner');
}

/**
 * Connects the ALLOW, SESSION ONLY and RESET keys to the configuration manager and shows the state.
 *
 * Why: the page keeps settings in the browser's storage only when the user allows it. The banner shows until the
 * user selects one.
 */
export function initConsentBanner(ctx: AppContext): void {
  const consentBanner = document.getElementById('wbsConsentBanner');
  const btnConsentAllow = document.getElementById('btnConsentAllow');
  const btnConsentSession = document.getElementById('btnConsentSession');
  const btnResetConsent = document.getElementById('btnResetConsent');
  const consentStatusText = document.getElementById('consentStatusText');

  const footerBar = document.querySelector('#auxDrawer .drawer-toggle');
  // Gives the banner the height of the footer (--foot-h, css/components/consent-banner.css), so that the banner stays
  // above the footer keys (#152). The height is different for each look and window size, and 0 when the footer is hidden.
  const footerSize = new ResizeObserver(() => {
    if (footerBar) consentBanner?.style.setProperty('--foot-h', `${footerBar.getBoundingClientRect().height}px`);
  });

  function updateConsentUi() {
    const state = configManager.getConsent();
    if (consentStatusText) {
      if (state === 'allowed') {
        consentStatusText.textContent = 'ALLOWED (Persistent Memory)';
        consentStatusText.style.color = '#22c55e';
      } else if (state === 'session_only') {
        consentStatusText.textContent = 'SESSION ONLY';
        consentStatusText.style.color = '#eab308';
      } else {
        consentStatusText.textContent = 'PROMPTING...';
        consentStatusText.style.color = '#38bdf8';
      }
    }
    if (consentBanner) {
      consentBanner.style.display = state === 'prompt' ? 'flex' : 'none';
      // Only while the banner shows. observe() also reports the present size.
      if (state === 'prompt' && footerBar) footerSize.observe(footerBar);
      else footerSize.disconnect();
    }
  }

  if (btnConsentAllow) {
    btnConsentAllow.addEventListener('click', () => {
      configManager.setConsent('allowed');
      updateConsentUi();
      saveAppConfig(ctx);
    });
  }

  if (btnConsentSession) {
    btnConsentSession.addEventListener('click', () => {
      configManager.setConsent('session_only');
      updateConsentUi();
    });
  }

  if (btnResetConsent) {
    btnResetConsent.addEventListener('click', () => {
      configManager.resetConsent();
      updateConsentUi();
    });
  }

  updateConsentUi();
}
