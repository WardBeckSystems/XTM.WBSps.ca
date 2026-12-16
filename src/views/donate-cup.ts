/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The coffee cup of the preservation society, at the right of the 5.1 strip in the POD-22: the WBSps.ca site's cup
 * (tools/pipeline/wbs_scan.js), with the same shake when the pointer rests. A click opens "Make a donation to the WBSps
 * preservation society": HARDWARE, SOFTWARE, DOCUMENTATION (an offer on the society's GitHub), BUY A MUG and PAYPAL (both to PayPal).
 *
 * Why: the user asked for it (user, 2026-12-14: "right here on the right side beside the vertical vu meters I would like
 * the coffee cup from the preservation society", "that jiggles and links to a 'Make a donation to the WBSps
 * preservation society'", "take donations in hardware, software, documentation and pay pal").
 * Used by: src/views/xtm-view.ts (beside the Surround51 strip). Style: css/components/meter-stack.css (.wbs-cup).
 */

/** Where an offer of hardware, software or documentation goes: a new issue on the society's repo, its kind filled in. */
const offer = (kind: string): string =>
  `https://github.com/WardBeckSystems/preservation-society/issues/new?title=${encodeURIComponent(`Donation: ${kind}`)}` +
  `&body=${encodeURIComponent(`I would like to donate ${kind} to the WBSps preservation society.\n\nWhat it is:\n\nWhere it is:\n`)}`;

/** The society's PayPal page. Why: a gift of money and a mug are both paid there. */
const PAYPAL = 'https://paypal.me/APKaudio';

/** The five ways to give. BUY A MUG: the user asked for it (user, 2026-12-16: "buy a mug should be an option and it should go to the pay pal as well"). */
const WAYS: [string, string][] = [
  ['HARDWARE', offer('hardware')],
  ['SOFTWARE', offer('software')],
  ['DOCUMENTATION', offer('documentation')],
  ['BUY A MUG', PAYPAL],
  ['PAYPAL', PAYPAL],
];

/** The site's cup: a mug, its handle, a saucer, three wisps of steam. */
export const CUP = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="#1f1e1c" stroke-width="2.2" stroke-linecap="round">' +
  '<path d="M9 16h19v9a8 8 0 0 1-8 8h-3a8 8 0 0 1-8-8z" fill="#fbfaf4"/><path d="M28 18h3a4 4 0 0 1 0 8h-3"/><path d="M6 35h25"/>' +
  '<path d="M14 12c-2-2 2-3 0-6M19 12c-2-2 2-3 0-6M24 12c-2-2 2-3 0-6" stroke-width="1.6"/></g></svg>';

/** The links of the four ways. Why: this card and the card of a held maker name (src/app/module-pop.ts) show them. */
export const donateWays = (): string => WAYS.map(([name, href]) => `<a href="${href}" data-way="${name}" target="_blank" rel="noopener noreferrer">${name}</a>`).join('');

const TITLE = 'Make a donation to the WBSps preservation society';

/** Puts the cup in the POD-22's wrapper and gives it back. Why: the XTM view makes one when the wrapper is there. */
export function donateCup(wrap: HTMLElement): HTMLElement {
  const cup = document.createElement('button');
  cup.type = 'button';
  cup.className = 'wbs-cup';
  cup.title = TITLE;
  cup.setAttribute('aria-label', TITLE);
  cup.innerHTML = CUP;
  wrap.appendChild(cup);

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

  cup.addEventListener('click', (e) => { e.stopPropagation(); toggle(cup); });
  return cup;
}

/** The donation card under the cup: the title and the five ways. A second click, Esc or a click outside closes it. */
function toggle(cup: HTMLElement): void {
  const open = document.querySelector('.wbs-cup-card');
  if (open) { open.remove(); return; }
  const card = document.createElement('div');
  card.className = 'wbs-cup-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', TITLE);
  card.innerHTML = `<div class="wbs-cup-title">${TITLE}</div>` + donateWays();
  document.body.appendChild(card);
  const r = cup.getBoundingClientRect();
  card.style.top = `${Math.round(r.bottom + 6)}px`;
  card.style.right = `${Math.max(6, Math.round(innerWidth - r.right))}px`;
  const close = (ev: Event): void => {
    if (ev instanceof KeyboardEvent && ev.key !== 'Escape') return;
    if (ev.type === 'pointerdown' && card.contains(ev.target as Node)) return;
    card.remove();
    removeEventListener('pointerdown', close, true); removeEventListener('keydown', close, true);
  };
  addEventListener('pointerdown', close, true); addEventListener('keydown', close, true);
  card.addEventListener('click', (ev) => { if ((ev.target as HTMLElement).closest('a')) close(new Event('done')); });
}
