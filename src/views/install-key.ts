/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The install key under the coffee cup (user, 2026-12-17: "this should be BELOW the coffee cup", "Install the (OS
 * DETECTED) audio TAP"). A touch opens its card:
 *   INSTALL THE <OS> AUDIO TAP   the Tap's latest release for this computer (Windows, macOS, Linux), while no Tap
 *                                answers; OTHER SYSTEMS gives the release page
 *   INSTALL PAGE AS APP          while the browser offers it (src/app/pwa-install.ts)
 *   ALLOW MEMORY                 while nobody chose: keep the settings in this browser (src/app/consent-banner.ts;
 *                                user, 2026-12-17: no banners on arrival, the memory question "under the cup")
 * With nothing to offer (the Tap answers, the page is an app or cannot be one, the memory chosen) the key is hidden.
 *
 * Used by: src/views/xtm-view.ts (beside the coffee cup). Style: css/components/meter-stack.css (.wbs-install).
 */
import { canInstallApp, installApp, onInstallOffer } from '../app/pwa-install';
import { onTapVersion } from '../core/tap-version';
import { servedByTap } from '../core/tap-base';
import { allowMemory, memoryUnasked, onConsent } from '../app/consent-banner';

const RELEASES = 'https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';

/** This computer's system and the Tap's release file for it, or null (a phone or tablet: no Tap). */
export function tapForThisOs(ua = navigator.userAgent, platform = (navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? ''): { os: string; file: string } | null {
  const s = `${platform} ${ua}`;
  if (/Android|iPhone|iPad|iPod/i.test(s)) return null;
  if (/Win/i.test(s)) return { os: 'WINDOWS', file: 'ward-beck-audio-tap-windows.zip' };
  if (/Mac/i.test(s)) return { os: 'macOS', file: 'ward-beck-audio-tap-macos.zip' };
  if (/Linux|X11|CrOS/i.test(s)) return { os: 'LINUX', file: 'ward-beck-audio-tap-linux.tar.gz' };
  return null;
}

/** A tray with an arrow down into it: install. */
const ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="#1f1e1c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M20 7v17M13 17l7 7 7-7"/><path d="M8 25v6h24v-6"/></g></svg>';

/** True while the Tap answers. */
let tapUp = servedByTap();

/** Puts the install key in the POD-22's wrapper, under the cup, and gives it back. */
export function installKey(wrap: HTMLElement): HTMLElement {
  const key = document.createElement('button');
  key.type = 'button';
  key.className = 'wbs-install';
  wrap.appendChild(key);
  const tap = tapForThisOs();
  const offers = (): Offers => ({ tap: !!tap && !tapUp, app: canInstallApp(), mem: memoryUnasked() });
  const show = (): void => {
    if (!key.isConnected) { stopTap(); stopApp(); stopMem(); return; }
    const o = offers();
    key.hidden = !o.tap && !o.app && !o.mem;
    wrap.classList.toggle('has-install', !key.hidden); // the cup rises to make room
    // every offer in the name, memory too (#172: the memory question hid behind "Install the LINUX audio TAP")
    const title = [o.tap ? `Install the ${tap!.os} audio TAP` : '', o.app ? 'Install page as app' : '',
      o.mem ? 'Allow memory: keep your settings in this browser' : ''].filter(Boolean).join(' · ');
    key.title = title;
    key.setAttribute('aria-label', title);
  };
  key.innerHTML = ICON;
  const stopTap = onTapVersion((st) => { tapUp = servedByTap() || st !== null; show(); });
  const stopApp = onInstallOffer(show);
  const stopMem = onConsent(show);
  show();
  key.addEventListener('click', (e) => { e.stopPropagation(); toggle(key, offers(), tap); });
  return key;
}

/** The card under the key. A second click, Esc, a click outside or a pick closes it. */
/** What the card offers. */
interface Offers { tap: boolean; app: boolean; mem: boolean }

function toggle(key: HTMLElement, o: Offers, tap: { os: string; file: string } | null): void {
  const open = document.querySelector('.wbs-cup-card.wbs-install-card');
  if (open) { open.remove(); return; }
  document.querySelector('.wbs-cup-card')?.remove(); // the cup's card, if open
  const card = document.createElement('div');
  card.className = 'wbs-cup-card wbs-install-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', o.tap || o.app ? 'Install' : 'Memory');
  card.innerHTML = `<div class="wbs-cup-title">${o.tap || o.app ? 'INSTALL' : 'MEMORY'}</div>` +
    (o.tap && tap ? `<a href="${RELEASES}/download/${tap.file}" data-install="tap">INSTALL THE ${tap.os} AUDIO TAP</a><a href="${RELEASES}" target="_blank" rel="noopener noreferrer" data-install="other">OTHER SYSTEMS</a>` : '') +
    (o.app ? '<a href="#" data-install="app">INSTALL PAGE AS APP</a>' : '') +
    (o.mem ? '<a href="#" data-install="mem" title="Keep your calibration, meter ballistics, input routing and last settings in this browser">ALLOW MEMORY</a>' +
      '<div class="wbs-install-note">UNTIL THEN NOTHING IS KEPT BUT LOGIC PROGRAMS</div>' : '');
  document.body.appendChild(card);
  const r = key.getBoundingClientRect();
  card.style.top = `${Math.round(r.bottom + 6)}px`;
  card.style.right = `${Math.max(6, Math.round(innerWidth - r.right))}px`;
  const close = (ev: Event): void => {
    if (ev instanceof KeyboardEvent && ev.key !== 'Escape') return;
    if (ev.type === 'pointerdown' && card.contains(ev.target as Node)) return;
    card.remove();
    removeEventListener('pointerdown', close, true); removeEventListener('keydown', close, true);
  };
  addEventListener('pointerdown', close, true); addEventListener('keydown', close, true);
  card.addEventListener('click', (ev) => {
    const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a');
    if (!a) return;
    if (a.dataset.install === 'app') { ev.preventDefault(); void installApp(); }
    if (a.dataset.install === 'mem') { ev.preventDefault(); allowMemory(); }
    close(new Event('done'));
  });
}
