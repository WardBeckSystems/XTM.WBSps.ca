/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * "Install page as app": keeps the browser's install offer (or the iOS Add to Home Screen steps) for the install key
 * under the coffee cup (src/views/install-key.ts). It was a banner over the footer; the user moved it (user,
 * 2026-12-17: "this should be BELOW the coffee cup").
 *
 * Why it is a separate file: the browser's install offer is one job, and src/app.ts starts it at once, because the
 * browser sends beforeinstallprompt only once, maybe before the view draws the key.
 */
import { tell as sayInPage } from './ask';
import { escapeMarkup } from '../core/escape-markup';

/** The browser's held install offer (Android and desktop Chrome), or null. */
let deferred: { prompt(): void; userChoice: Promise<{ outcome: string }> } | null = null;
/** The listeners of a change of the offer (the install key shows or hides). */
const listeners = new Set<() => void>();
const tell = (): void => listeners.forEach((listener) => listener());

const isIos = (): boolean => /iPad|iPhone|iPod/.test(navigator.userAgent);
const isStandalone = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Starts to listen for the browser's offer. Why: src/app.ts calls it at start. */
export function initialiseProgressiveWebAppInstall(): void {
  addEventListener('beforeinstallprompt', (promptEvent) => { promptEvent.preventDefault(); deferred = promptEvent as unknown as typeof deferred; tell(); });
  addEventListener('appinstalled', () => { deferred = null; tell(); });
}

/** True when this page can be installed as an app now (the browser's offer, or iOS Safari's steps). */
export function canInstallApp(): boolean {
  return !isStandalone() && (deferred !== null || isIos());
}

/** Installs the page as an app: the browser's prompt, or the iOS steps. */
export async function installApp(): Promise<void> {
  if (deferred) {
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    tell();
  } else if (isIos()) {
    void sayInPage('To install this app on iOS:\n1. Tap the Share button in Safari (box with up arrow).\n2. Scroll down and tap "Add to Home Screen".');
  }
}

/** Calls `fn` when the offer comes or goes. Gives the stop. */
export function onInstallOffer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * A pop-out opened AS AN APP (popOutRack app, ?popout&app&name=): a card INSTALL <NAME> AS AN APP over it until it is
 * installed or shut. index.html has given the window its own manifest (named, starting at this address), so the module
 * or bucket installs as an app of its own, and on a phone lands on its home screen (user, 2026-12-19: "each module COULD
 * be an application", "POP OUT AS APP ON PHONE"). Why here: the install offer is this file's.
 */
export function initialisePopApp(): void {
  const query = new URLSearchParams(location.search);
  if (!query.has('popout') || !query.has('app') || isStandalone()) return;
  const name = (query.get('name') || 'XTM').toUpperCase();
  const card = document.createElement('div');
  card.className = 'wbs-cup-card pop-card pop-app-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', `Install ${name} as an app`);
  const draw = (): void => {
    const can = canInstallApp();
    card.innerHTML = `<div class="wbs-cup-title">${escapeMarkup(name)}</div>
      <div class="pop-keys"><button type="button" class="wbs-key" data-install${can ? '' : ' disabled'}>INSTALL</button>
      <button type="button" class="wbs-key" data-shut>NOT NOW</button></div>
      ${can ? '' : '<div class="pop-said">OR THE BROWSER MENU: INSTALL APP / ADD TO HOME SCREEN</div>'}`;
  };
  draw();
  const stop = onInstallOffer(() => { if (isStandalone() || (!deferred && !isIos() && card.isConnected && card.dataset.done)) card.remove(); else draw(); });
  card.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as Element;
    if (target.closest('[data-shut]')) { card.remove(); stop(); return; }
    if (target.closest('[data-install]')) void installApp().then(() => { card.dataset.done = '1'; if (!isIos()) { card.remove(); stop(); } });
  });
  card.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:9999;';
  const put = () => document.body.append(card);
  if (document.body) put(); else addEventListener('DOMContentLoaded', put, { once: true });
}
