/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The coffee cup of the preservation society, at the right of the 5.1 strip in the POD-22: the WBSps.ca site's cup
 * (tools/pipeline/wbs_scan.js), with the same shake when the pointer rests. A click opens "Make a donation to the WBSps
 * preservation society": HARDWARE, SOFTWARE, DOCUMENTATION (an offer on the society's GitHub), BUY A MUG and PAYPAL (both to PayPal).
 * A click always opens the card, never PayPal straight away (user, 2026-12-19: "the coffee cup should always display the
 * message not right to pay pal").
 *
 * Why: the user asked for it (user, 2026-12-14: "right here on the right side beside the vertical vu meters I would like
 * the coffee cup from the preservation society", "that jiggles and links to a 'Make a donation to the WBSps
 * preservation society'", "take donations in hardware, software, documentation and pay pal").
 * Used by: src/views/xtm-view.ts (beside the Surround51 strip). Style: css/components/meter-stack.css (.wbs-cup).
 */

import { configurationManager } from '../config/config-manager';

/** Where an offer of hardware, software or documentation goes: a new issue on the society's repository, its kind filled in. */
const offer = (kind: string): string =>
  `https://github.com/WardBeckSystems/preservation-society/issues/new?title=${encodeURIComponent(`Donation: ${kind}`)}` +
  `&body=${encodeURIComponent(`I would like to donate ${kind} to the WBSps preservation society.\n\nWhat it is:\n\nWhere it is:\n`)}`;

/** The society's PayPal page. Why: a gift of money and a mug are both paid there. */
export const PAYPAL = 'https://paypal.me/APKaudio';

/** A bug report: a new issue on the XTM (Ward-Beck XTM console)'s repository, the version and the page filled in (user, 2026-12-19: "there should also
 *  be a report a bug that goes to the git hub issues submission"). */
const bug = (): string => {
  const version = document.querySelector('.build-stamp')?.textContent?.trim() ?? '';
  return `https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/new?labels=bug&title=${encodeURIComponent('Bug: ')}` +
    `&body=${encodeURIComponent(`What happened:\n\nWhat I expected:\n\nSteps:\n1. \n\nVersion: ${version}\nPage: ${location.href}\nBrowser: ${navigator.userAgent}\n`)}`;
};

/** The five ways to give. BUY A MUG: the user asked for it (user, 2026-12-16: "buy a mug should be an option and it should go to the pay pal as well"). */
const WAYS: [string, string][] = [
  ['HARDWARE', offer('hardware')],
  ['SOFTWARE', offer('software')],
  ['DOCUMENTATION', offer('documentation')],
  ['BUY A MUG', PAYPAL],
  ['PAYPAL', PAYPAL],
  // a feature asked for goes with a gift, straight to PayPal (user, 2026-12-19: "request a feature should go right to
  // the pay pal")
  ['REQUEST A FEATURE', PAYPAL],
];

/** The site's cup: a mug, its handle, a saucer, three wisps of steam. */
export const CUP = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="#1f1e1c" stroke-width="2.2" stroke-linecap="round">' +
  '<path d="M9 16h19v9a8 8 0 0 1-8 8h-3a8 8 0 0 1-8-8z" fill="#fbfaf4"/><path class="cup-coffee" d="M9 16h19v9a8 8 0 0 1-8 8h-3a8 8 0 0 1-8-8z" fill="#6f4e37" stroke="none"/><path d="M28 18h3a4 4 0 0 1 0 8h-3"/><path d="M6 35h25"/>' +
  '<path d="M14 12c-2-2 2-3 0-6M19 12c-2-2 2-3 0-6M24 12c-2-2 2-3 0-6" stroke-width="1.6"/></g></svg>';

/** The links of the four ways. Why: this card and the card of a held maker name (src/app/module-pop.ts) show them. */
export const donateWays = (): string => [...WAYS, ['REPORT A BUG', bug()]].map(([name, href]) => `<a href="${escapeAttribute(href)}" data-way="${name}" target="_blank" rel="noopener noreferrer">${name}</a>`).join('');
/** Escapes an address for an attribute. Why: the bug report's body carries the page's address. */
const escapeAttribute = (value: string): string => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const TITLE = 'Make a donation to the WBSps preservation society';

/** The key that keeps the cup away once it is full. */
const FULL_KEY = 'xtm.cup.full';
/** How long `Ctrl` + `Alt` and a held press take to fill the cup, in milliseconds. */
const FILL_MILLISECONDS = 5000;
/** True when the cup was filled: it begs no more. Kept in the browser's memory when it is allowed, else for the tab. */
function cupFull(): boolean {
  try { return localStorage.getItem(FULL_KEY) === '1' || sessionStorage.getItem(FULL_KEY) === '1'; } catch { return false; }
}
/** True for a member of the society, MEMBER MODE: the cup was filled (the MEMBERS view and its key, members-view.ts; the
 *  clean screen, src/app/member-mode.ts). */
export function isMember(): boolean { return cupFull(); }
/** Marks the page for a member: the MEMBERS key shows (members.css), and an open MEMBERS view draws again. */
export function markMember(): void {
  document.body.classList.toggle('xtm-member', cupFull());
  window.dispatchEvent(new Event('xtm-member'));
}
/**
 * MUGGLE MODE again: `Ctrl` + `Alt` and a click on the computer (the strip's CPU (Central Processing Unit) RAM LOAD SWAP or the cores in the cup's
 * place) empties the cup. The member mark goes, the cup comes back to its place and begs again.
 * Why: the user asked for it (user, 2026-12-19: "`CTRL` + `alt` plus clicking the CPU should go back to the coffee cup
 * muggle mode").
 */
function emptyCup(): void {
  try { localStorage.removeItem(FULL_KEY); sessionStorage.removeItem(FULL_KEY); } catch { /* storage blocked */ }
  // the hidden cup is dropped: the view makes a new one, with its fill and its card, at the next frame
  document.querySelectorAll('.wbs-cup').forEach((cup) => { cup.parentElement?.classList.remove('cup-gone'); cup.remove(); });
  markMember();
}
let muggleWatch = false;
/**
 * Listens once, for the whole page, for `Ctrl` + `Alt` and a click on the computer (a Mac: Control + Option and a click,
 * which arrives as `contextmenu`, not `click`; user, 2026-12-23).
 */
function watchMuggle(): void {
  if (muggleWatch) return;
  muggleWatch = true;
  const empty = (clickEvent: MouseEvent): void => {
    if (!(clickEvent.ctrlKey && clickEvent.altKey) || !cupFull()) return;
    if (!(clickEvent.target as Element | null)?.closest?.('.p22-51, .p22-cores')) return;
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    emptyCup();
  };
  addEventListener('click', empty, true);
  addEventListener('contextmenu', empty, true);
}
function keepFull(): void {
  try {
    if (configurationManager.hasPersistentConsent()) localStorage.setItem(FULL_KEY, '1');
    else sessionStorage.setItem(FULL_KEY, '1');
  } catch { /* storage blocked: it goes away until the page loads again */ }
}

/**
 * The word under every cup card, filled or not (user, 2026-12-18: "Express how this is fan art by Tony Kuzub — and shall
 * not be trusted, guaranteed, warranted or supported by anyone by any means at any time. Thanks for the coffee").
 */
export const FAN_ART = '<div class="wbs-cup-fan" role="note"><b>FAN ART BY TONY KUZUB.</b> Not to be trusted, guaranteed, warranted or supported by anyone, by any means, at any time.<br><b>THANKS FOR THE COFFEE.</b></div>';

/** Puts the cup in the POD-22's wrapper and gives it back. Why: the XTM view makes one when the wrapper is there. */
export function donateCup(wrap: HTMLElement): HTMLElement {
  const cup = document.createElement('button');
  cup.type = 'button';
  cup.className = 'wbs-cup';
  cup.title = TITLE;
  cup.setAttribute('aria-label', TITLE);
  cup.innerHTML = CUP;
  wrap.appendChild(cup);
  // Filled once (`Ctrl` + `Alt` and a 5 s hold; user, 2026-12-17: "it fills up and goes away no more begging"): the cup is
  // kept in the page, hidden, so the view does not make it again.
  markMember();
  watchMuggle();
  if (cupFull()) { cup.hidden = true; wrap.classList.add('cup-gone'); return cup; }
  let fill: ReturnType<typeof setTimeout> | undefined, filled = false;
  const drain = (): void => { clearTimeout(fill); if (!filled) cup.classList.remove('filling'); };
  cup.addEventListener('pointerdown', (pointerEvent) => {
    if (!(pointerEvent.ctrlKey && pointerEvent.altKey)) return;
    pointerEvent.preventDefault();
    cup.setPointerCapture?.(pointerEvent.pointerId);
    cup.classList.add('filling');
    fill = setTimeout(() => { filled = true; fillCup(); }, FILL_MILLISECONDS);
  });
  // a Mac: Control + Option and a press would open the context menu over the hold
  cup.addEventListener('contextmenu', (menuEvent) => { if (menuEvent.ctrlKey && menuEvent.altKey) menuEvent.preventDefault(); });
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) cup.addEventListener(eventName, drain);

  // the shake: after the pointer rests 2.5 s, then every 7 s while it stays still (as on the site); none for reduced motion
  let idle: ReturnType<typeof setTimeout> | undefined;
  const shake = (): void => {
    if (!cup.isConnected) return;
    cup.classList.remove('shake'); void cup.offsetWidth; cup.classList.add('shake');
    idle = setTimeout(shake, 7000);
  };
  const still = (): void => {
    clearTimeout(idle);
    if (!cup.isConnected) { removeEventListener('pointermove', still); return; } // a rebuilt view makes a new cup
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) idle = setTimeout(shake, 2500);
  };
  addEventListener('pointermove', still, { passive: true });
  still();

  // a click always shows the message: the donation card with its ways and the fan-art word, never straight to PayPal
  // (user, 2026-12-19: "the coffee cup should always display the message not right to pay pal"); `Ctrl` + `Alt` fills it instead
  cup.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); if (!(clickEvent.ctrlKey && clickEvent.altKey)) toggle(cup); });
  return cup;
}

/**
 * Fills the cup: MEMBER MODE. The cup shows full a moment and goes, then the thanks. Why: the 5 s hold on the cup with
 * `Ctrl` + `Alt` (a computer) and the hold of two left meters and a tap of a third (a phone or tablet,
 * src/app/member-touch.ts) both fill it.
 */
export function fillCup(): void {
  if (cupFull()) return;
  keepFull();
  markMember();
  const cups = [...document.querySelectorAll<HTMLElement>('.wbs-cup')];
  cups.forEach((cup) => cup.classList.add('full'));
  setTimeout(() => {
    cups.forEach((cup) => { cup.hidden = true; cup.parentElement?.classList.add('cup-gone'); });
    document.querySelector('.wbs-cup-card')?.remove();
    thanks();
  }, 900);
}

/**
 * The thanks for a filled cup, then the wall of fame (SETTINGS ▸ QUOTES). Why: the user asked for it (user, 2026-12-17:
 * "after the `ctrl` `alt` coffee cup it should thank them for the donation and take them to the wall of fame").
 */
function thanks(): void {
  const tip = document.createElement('div');
  tip.className = 'wbs-cup-thanks';
  tip.setAttribute('role', 'status');
  // MEMBER MODE from here (user, 2026-12-19: "when the coffee cup is filled, call it member mode"; src/app/member-mode.ts)
  tip.innerHTML = '<div class="wbs-cup-title">THANK YOU FOR YOUR DONATION</div><div>to the WBSps preservation society</div><div class="wbs-cup-title">MEMBER MODE</div><div>Rest the mouse 10 s: the footer and the menus go, the console fills the screen.</div>' + FAN_ART;
  document.body.appendChild(tip);
  // then ENTER CONSOLE NAME: the console is saved under it in the TAP's database, like a project (user, 2026-12-17:
  // "there is a thank you and ENTER CONSOLE NAME", "this SHALL be a databased console"); then the wall of fame
  const wall = (): void => { void import('../app/settings-modules').then((settingsModules) => settingsModules.showWallOfFame()); };
  setTimeout(() => {
    tip.remove();
    void Promise.all([import('./xtm/lib/dot-keyboard'), import('../config/consoles')]).then(([keyboard, consoles]) => keyboard.openDotKeyboard({
      title: 'ENTER CONSOLE NAME', value: consoles.consoleName(), max: consoles.NAME_MAXIMUM,
      done: (name) => { if (name.trim()) void consoles.saveConsole(name.trim()).then((failure) => { if (failure) console.warn('console', failure); }); wall(); },
    }));
  }, 2600);
}

/** The donation card under the cup: the title, the ways and the fan-art word. A second click, the Escape key or a click outside
 *  closes it. */
export function toggle(cup: HTMLElement): void {
  const open = document.querySelector('.wbs-cup-card');
  if (open) { open.remove(); return; }
  const card = document.createElement('div');
  card.className = 'wbs-cup-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', TITLE);
  card.innerHTML = `<div class="wbs-cup-title">${TITLE}</div>` + donateWays() + FAN_ART;
  document.body.appendChild(card);
  const box = cup.getBoundingClientRect();
  // under the cup; over it when it would run off the bottom (the footer's cup); never off the left (a cup near that side)
  const under = box.bottom + 6;
  card.style.top = `${Math.round(under + card.offsetHeight <= innerHeight ? under : Math.max(6, box.top - card.offsetHeight - 6))}px`;
  card.style.right = `${Math.max(6, Math.round(Math.min(innerWidth - box.right, innerWidth - card.offsetWidth - 6)))}px`;
  const close = (closeEvent: Event): void => {
    if (closeEvent instanceof KeyboardEvent && closeEvent.key !== 'Escape') return;
    if (closeEvent.type === 'pointerdown' && card.contains(closeEvent.target as Node)) return;
    card.remove();
    removeEventListener('pointerdown', close, true); removeEventListener('keydown', close, true);
  };
  addEventListener('pointerdown', close, true); addEventListener('keydown', close, true);
  card.addEventListener('click', (clickEvent) => { if ((clickEvent.target as HTMLElement).closest('a')) close(new Event('done')); });
}
