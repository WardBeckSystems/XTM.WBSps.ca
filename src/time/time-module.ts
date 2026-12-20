/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Starts the TIME module: the live time in the footer, the clicks that open the clock window, and the key T.
 *
 * Why: the clock window must open from the footer time, the NOW time of the dBFS scope and its time axis. A separate
 * file, because it connects the page to the clock and holds no drawing.
 *
 * Used by: src/app.ts (initTimeModule, through index.ts).
 */

import type { AppContext } from '../app/app-context';
import { clockModalController } from './clock-popup';
import { ntpService } from './ntp-service';

/** The timer of the footer time (1 s). Why: a second initialise stops the first timer. */
let footerTimer: any = null;

/** Gives the local time as HH:MM:SS. Why: the footer and the timeline show it. */
function formatFooterTime(d: Date = new Date()): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/** Writes the local time into the timeline NOW text and the footer time. Why: the timer calls it each second. */
export function updateFooterClock(): void {
  const timeStr = formatFooterTime();
  const timelineEl = document.getElementById('timelineNowTimeText');
  if (timelineEl) {
    timelineEl.textContent = timeStr;
  }
  const footerEl = document.getElementById('footerCurrentTime');
  if (footerEl) {
    footerEl.textContent = timeStr;
  }
}

/** Opens the clock window. Why: the clicks and the window event open it. */
export function openClockModal(): void {
  clockModalController.open();
}

/** Closes the clock window. Why: the Escape key closes it. */
export function closeClockModal(): void {
  clockModalController.close();
}

/** Opens or closes the clock window. Why: the key T toggles it. */
export function toggleClockModal(): void {
  clockModalController.toggle();
}

/**
 * Starts the clock window and the NTP (Network Time Protocol) check (each 45 s), and connects the clicks, the keys and the footer time.
 *
 * Why: the app calls it once at start. It also puts window.xtmClock and window.xtmNtp for the console.
 */
export function initTimeModule(ctx?: AppContext): void {
  clockModalController.init();
  ntpService.startAutoSync(45000);

  // The NOW time key on the dBFS scope: check the time and open the clock.
  const btnTimelineNow = document.getElementById('btnTimelineNowTime');
  if (btnTimelineNow) {
    btnTimelineNow.addEventListener('click', (e) => {
      e.stopPropagation();
      ntpService.syncNow();
      openClockModal();
    });
  }

  // The footer time elements, when they are on the page.
  const btnCurrentTime = document.getElementById('btnCurrentTime');
  if (btnCurrentTime) {
    btnCurrentTime.addEventListener('click', (e) => {
      e.stopPropagation();
      openClockModal();
    });
  }
  const footerEl = document.getElementById('footerCurrentTime');
  if (footerEl) {
    footerEl.addEventListener('click', (e) => {
      e.stopPropagation();
      openClockModal();
    });
  }

  // Write the time now, then each 1 s.
  updateFooterClock();
  if (footerTimer) clearInterval(footerTimer);
  footerTimer = setInterval(updateFooterClock, 1000);

  // The window event xtm:open-clock opens the clock.
  window.addEventListener('xtm:open-clock', () => {
    openClockModal();
  });

  // Escape closes the clock. T opens or closes it. Keys typed into a field are ignored.
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
    if (e.key === 'Escape') {
      closeClockModal();
    } else if (e.key.toUpperCase() === 'T' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      toggleClockModal();
    }
  });

  // A click on the time axis of the dBFS scope opens the clock.
  const dbfsStage = document.getElementById('dbfsStage');
  if (dbfsStage) {
    dbfsStage.addEventListener('click', (e: MouseEvent) => {
      const rect = dbfsStage.getBoundingClientRect();
      const clickY = e.clientY - rect.top;
      const clickX = e.clientX - rect.left;
      const h = rect.height;
      const w = rect.width;

      // The time axis is at the bottom. Open the clock for a click in the bottom 40 pixels,
      // or in the bottom-right corner (100 pixels × 60 pixels) that shows the time now.
      if (clickY >= h - 40 || (clickX >= w - 100 && clickY >= h - 60)) {
        openClockModal();
      }
    });
  }

  // Put the clock and the NTP service on window, for the browser console and an embedded console.
  (window as any).xtmClock = {
    open: openClockModal,
    close: closeClockModal,
    toggle: toggleClockModal,
    controller: clockModalController
  };
  (window as any).xtmNtp = ntpService;
}
