/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The update check: it compares version.json with the build stamp, and shows the update notice.
 *
 * Why it is a separate file: the service worker (service-worker.ts) and the timer here both show the same notice.
 * Used by: src/app.ts, service-worker.ts.
 */

import { promptNewVersion } from './version-prompt';

/** True after the notice shows. Why: the notice shows one time only. */
let updateNotified = false;

/**
 * Shows the update notice: the orange pulse on Settings, a dot, an update banner in the drawer and the build stamp.
 *
 * Why: the user must know that a new version is ready, and load it with one click.
 */
export function notifyUpdateAvailable(newVersion?: string): void {
  if (updateNotified) return;
  updateNotified = true;
  // the prompt: REFRESH to it, then RESTART THE TAP (version-prompt.ts; user, 2026-12-19)
  if (newVersion) promptNewVersion(newVersion);

  document.body.classList.add('has-new-version');

  const button = document.getElementById('btnOpenSettings');
  const label = document.querySelector('.drawer-gear-label');
  const toggleLeft = document.getElementById('drawerToggleLeft');

  const versionLabel = newVersion ? (newVersion.startsWith('v') ? newVersion : `v${newVersion}`) : '';

  if (button) {
    button.classList.add('has-update');
    button.setAttribute('title', `New version available${versionLabel ? ' (' + versionLabel + ')' : ''}! Click Settings to update`);
  }

  if (label) {
    label.classList.add('has-update');
    if (!label.querySelector('.settings-update-dot')) {
      const dot = document.createElement('span');
      dot.className = 'settings-update-dot';
      dot.title = 'New update available';
      label.appendChild(dot);
    }
  }

  if (toggleLeft) {
    toggleLeft.classList.add('has-update');
  }

  // Put an update banner at the top of the Settings drawer, if the drawer is there.
  const drawerGrid = document.querySelector('.drawer-grid');
  if (drawerGrid && !document.getElementById('updateAvailableBanner')) {
    const banner = document.createElement('div');
    banner.id = 'updateAvailableBanner';
    banner.className = 'update-available-banner';
    banner.innerHTML = `
      <span>⚡ New version available${versionLabel ? ' (' + versionLabel + ')' : ''}</span>
      <button type="button" id="btnReloadNewVersion">Reload &amp; Update Now</button>
    `;
    drawerGrid.parentElement?.insertBefore(banner, drawerGrid);
    document.getElementById('btnReloadNewVersion')?.addEventListener('click', () => {
      window.location.reload();
    });
  }

  // Change the build stamp of the footer, if it is there.
  const stamp = document.querySelector('.build-stamp');
  if (stamp) {
    stamp.innerHTML = `<span style="color:#f97316;cursor:pointer;font-weight:bold" title="Click to reload with new version">Update: ${versionLabel || 'Available'} ⟳</span>`;
    stamp.addEventListener('click', () => window.location.reload());
  }
}

/**
 * Starts the check: after 3 s, each 60 s, and when the tab becomes visible. It also shows the current version.
 *
 * Why: src/app.ts calls it once. window.testUpdatePulse(version) shows the notice for a test.
 */
export function initialiseUpdateCheck(): void {
  // A global test function: it shows the orange pulse at any time.
  (window as any).testUpdatePulse = (version = '1.0.99') => notifyUpdateAvailable(version);

  async function checkForUpdates() {
    try {
      const response = await fetch('./version.json?cache=' + Date.now(), { cache: 'no-store' });
      if (!response.ok) return;
      const { version } = await response.json();
      if (version && version !== __BUILD_STAMP__) {
        notifyUpdateAvailable(version);
      }
    } catch (_) {
      // Offline, or a network error.
    }
  }

  // Check 3 s after the start, each 60 s, and when the tab becomes visible.
  setTimeout(checkForUpdates, 3000);
  setInterval(checkForUpdates, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForUpdates();
    }
  });

  // Show the current version in the footer of the drawer.
  const stamp = document.querySelector('.build-stamp');
  if (stamp) {
    const currentVersion = __BUILD_STAMP__.startsWith('v') ? __BUILD_STAMP__ : `v${__BUILD_STAMP__}`;
    stamp.textContent = currentVersion;
    stamp.setAttribute('title', `Ward-Beck Systems XTM-4 ${currentVersion}`);
  }
}
