/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PWA "Install Page as App" banner: the browser's install prompt, or the iOS Add to Home Screen steps.
 *
 * Why it is a separate file: the install banner is one job, and src/app.ts starts it. Used by: src/app.ts.
 */
import { keepAboveFooter } from './banner-place';

/**
 * Shows the banner when the browser offers an install (or on iOS), and connects its install and dismiss keys.
 *
 * Why: the user can install the XTM as an app. An installed (standalone) page shows no banner.
 */
export function initPwaInstall(): void {
  const pwaBanner = document.getElementById('pwaInstallBanner');
  const btnPwaInstall = document.getElementById('btnPwaInstall');
  const btnPwaDismiss = document.getElementById('btnPwaDismiss');
  const pwaSubText = document.getElementById('pwaSubText');

  let deferredInstallPrompt: any = null;
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
  const isMobile = /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(navigator.userAgent) || (window.innerWidth <= 840);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;

  if (!pwaBanner || isStandalone) return;
  keepAboveFooter(pwaBanner); // above the footer keys, and above the memory question while it shows (#156)

  window.addEventListener('beforeinstallprompt', (e: any) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    pwaBanner.style.display = 'block';
  });

  // Android and desktop Chrome: the banner shows only after the browser sends beforeinstallprompt (above).
  // Thus "Install App" always installs. iOS Safari has no install API, so it shows the Add to Home Screen steps.
  if (isMobile && isIos) {
    if (pwaSubText) {
      pwaSubText.innerHTML = 'Tap the Share icon <strong>[⎋]</strong> in Safari and choose <strong>Add to Home Screen</strong>';
    }
    if (btnPwaInstall) {
      btnPwaInstall.textContent = 'How to Install';
      btnPwaInstall.addEventListener('click', () => {
        alert('To install this app on iOS:\n1. Tap the Share button in Safari (box with up arrow).\n2. Scroll down and tap "Add to Home Screen".');
      });
    }
    pwaBanner.style.display = 'block';
  }
  window.addEventListener('appinstalled', () => {
    pwaBanner.style.display = 'none';
    deferredInstallPrompt = null;
  });

  if (btnPwaInstall && !isIos) {
    btnPwaInstall.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
          pwaBanner.style.display = 'none';
        }
        deferredInstallPrompt = null;
      } else {
        pwaBanner.style.display = 'none'; // No install offer: the app is installed, or the browser cannot install.
      }
    });
  }

  if (btnPwaDismiss) {
    btnPwaDismiss.addEventListener('click', () => {
      pwaBanner.style.display = 'none';
    });
  }
}
