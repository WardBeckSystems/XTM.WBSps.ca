/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The registration of the service worker (sw.js). The service worker gives a cache-first app that operates offline.
 *
 * Why it is a separate file: the registration is one job, and src/app.ts starts it. Used by: src/app.ts.
 */
import { notifyUpdateAvailable } from './update-check';

/**
 * Registers sw.js and tells update-check.ts when a new version is stored. It does nothing in the Vite development server.
 *
 * Why: the page loads from the cache at once. The user sees an update notice when a new version is ready.
 */
export function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && !import.meta.env.DEV) { // Not in the Vite development server: the worker would cache the development modules.
    // Cache-first: the stored copy loads at once. sw.js compares it with the server in the background.
    // sw.js stores a new version for the next load.
    navigator.serviceWorker.addEventListener('message', (messageEvent: MessageEvent) => {
      if (messageEvent.data?.type === 'xtm-update-ready') {
        console.info('XTM: new version stored; update ready.');
        notifyUpdateAvailable();
      }
    });

    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((registration) => {
      if (registration.waiting) {
        notifyUpdateAvailable();
      }
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              notifyUpdateAvailable();
            }
          });
        }
      });
    }).catch((failure) => {
      console.warn('Service worker registration failed:', failure);
    });
  }
}
