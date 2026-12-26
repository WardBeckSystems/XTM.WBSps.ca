/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Starts the TIME module: the live time in the footer, the clicks that open the clock window, and Escape.
 *
 * Why: the clock window must open from the footer time, the NOW time of the dBFS scope and its time axis. A separate
 * file, because it connects the page to the clock and holds no drawing.
 *
 * Used by: src/app.ts (initialiseTimeModule, through index.ts).
 */

import type { AppContext } from '../app/app-context';
import type { clockModalController } from './clock-popup';
import { ntpService } from './ntp-service';

/** The timer of the footer time (1 s). Why: a second initialise stops the first timer. */
let footerTimer: any = null;

/** Gives the local time as hours:minutes:seconds. Why: the footer and the timeline show it. */
function formatFooterTime(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${ss}`;
}

/** Writes the local time into the timeline NOW text and the footer time. Why: the timer calls it each second. */
export function updateFooterClock(): void {
  const timeText = formatFooterTime();
  const timelineElement = document.getElementById('timelineNowTimeText');
  if (timelineElement) {
    timelineElement.textContent = timeText;
  }
  const footerElement = document.getElementById('footerCurrentTime');
  if (footerElement) {
    footerElement.textContent = timeText;
  }
}

/** The clock window, once a first press has loaded it; null before. */
let clockWindow: typeof clockModalController | null = null;
/**
 * Loads the clock window's code, one time, and puts the window in the page.
 *
 * Why: nobody sees the window at launch, and its code and elements were part of every launch (XTM (Ward-Beck XTM
 * console) issue 292).
 */
async function loadClockWindow(): Promise<typeof clockModalController> {
  const loaded = await import('./clock-popup');
  if (!clockWindow) { clockWindow = loaded.clockModalController; clockWindow.initialise(); }
  return clockWindow;
}

/** Opens the clock window. Why: the clicks and the window event open it. */
export function openClockModal(): void {
  void loadClockWindow().then((popup) => popup.open());
}

/** Closes the clock window. Why: the Escape key closes it. A window never loaded is not open. */
export function closeClockModal(): void {
  clockWindow?.close();
}

/** Opens or closes the clock window. Why: the key T toggles it, through xtm:toggle-clock. */
export function toggleClockModal(): void {
  void loadClockWindow().then((popup) => popup.toggle());
}

/**
 * Starts the clock window and the NTP (Network Time Protocol) check (each 45 s), and connects the clicks, the keys and the footer time.
 *
 * Why: the app calls it once at start. It also puts window.xtmClock and window.xtmNtp for the console.
 */
export function initialiseTimeModule(appContext?: AppContext): void {
  ntpService.startAutoSync(45000);

  // The NOW time key on the dBFS scope: check the time and open the clock.
  const timelineNowButton = document.getElementById('btnTimelineNowTime');
  if (timelineNowButton) {
    timelineNowButton.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      ntpService.syncNow();
      openClockModal();
    });
  }

  // The footer time elements, when they are on the page.
  const currentTimeButton = document.getElementById('btnCurrentTime');
  if (currentTimeButton) {
    currentTimeButton.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      openClockModal();
    });
  }
  const footerElement = document.getElementById('footerCurrentTime');
  if (footerElement) {
    footerElement.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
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

  // The window event xtm:toggle-clock opens or closes it: the key T (src/app/keyboard-shortcuts.ts).
  window.addEventListener('xtm:toggle-clock', () => {
    toggleClockModal();
  });

  // Escape closes the clock. Keys typed into a field are ignored.
  window.addEventListener('keydown', (clickEvent: KeyboardEvent) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes((clickEvent.target as HTMLElement)?.tagName)) return;
    if (clickEvent.key === 'Escape') {
      closeClockModal();
    }
  });

  // A click on the time axis of the dBFS scope opens the clock.
  const dbfsStage = document.getElementById('dbfsStage');
  if (dbfsStage) {
    dbfsStage.addEventListener('click', (clickEvent: MouseEvent) => {
      const stageBox = dbfsStage.getBoundingClientRect();
      const clickVertical = clickEvent.clientY - stageBox.top;
      const clickHorizontal = clickEvent.clientX - stageBox.left;
      const stageHeight = stageBox.height;
      const stageWidth = stageBox.width;

      // The time axis is at the bottom. Open the clock for a click in the bottom 40 pixels,
      // or in the bottom-right corner (100 pixels × 60 pixels) that shows the time now.
      if (clickVertical >= stageHeight - 40 || (clickHorizontal >= stageWidth - 100 && clickVertical >= stageHeight - 60)) {
        openClockModal();
      }
    });
  }

  // Put the clock and the NTP service on window, for the browser console and an embedded console.
  (window as any).xtmClock = {
    open: openClockModal,
    close: closeClockModal,
    toggle: toggleClockModal
  };
  (window as any).xtmNtp = ntpService;
}
