/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Hold the maker name of a module (WBS, MXL, MR …, top left of its face): the coffee cup shakes for a contribution, and
 * the module, or the rack that it is in, comes out into a window of its own that can have any size.
 *
 * Why: the user asked for it (user, 2026-12-16: "on the module face when a user touches and holds the maker name like WBS
 * or MXL or MR it should ask the user to buy a coffee cup, then it can make that module pop out to a new screen and be
 * sizable. One rack pop out, or pop out module only"). It asks; it does not lock: the plug-ins and the console are free.
 * The model number at the other end of the same strip has its own hold (src/modules/module-page.ts).
 *
 * Why a separate file: one listener on the document serves all modules. The window is lower-unit-switcher.ts popOutRack,
 * the fit of only those modules rack-ratio.ts (ONLY).
 * Used by: src/app.ts.
 */
import { CUP, donateWays, isMember, FAN_ART, PAYPAL } from '../views/donate-cup';
import { consoleName } from '../config/consoles';
import { popOutRack, popOutUrl } from './lower-unit-switcher';
import { placeOf, REF_W, REF_H } from './rack-ratio';

/** The hold time in ms. Why: the same as the hold of the model number. */
const HOLD_MS = 600;
/** The maker name of a module. Why: .ir-pcb is the board behind a module; its first name is the model number. */
const BRAND = ':is(.wbs-mod-top, .dv-m498-top) > span:first-child';
const NOT = '.pcb-host, .rack-blank, .rack-gap';

/** Closes the open card, or null. */
let shut: (() => void) | null = null;

/** The FLOAT key: the module alone in a small window that stays on top of every other window and moves anywhere on the
 * screen, a floating clock (user, 2026-12-19: "i want to be able to pop this out and move it anywhere on the screen like
 * a floating clock"). Chrome and Edge keep it on top (Document Picture-in-Picture); other browsers get a small window. */
async function float(url: string, w: number, h: number, name: string): Promise<void> {
  const pip = (window as { documentPictureInPicture?: { requestWindow(o: { width: number; height: number }): Promise<Window> } }).documentPictureInPicture;
  if (!pip) {
    window.open(url, `xtm-float-${name}`, `popup,resizable=yes,width=${Math.round(w)},height=${Math.round(h)}`)?.focus();
    return;
  }
  const win = await pip.requestWindow({ width: Math.round(w), height: Math.round(h) });
  win.document.title = `${name} · XTM`;
  win.document.body.style.cssText = 'margin:0;background:#000;overflow:hidden;';
  const frame = win.document.createElement('iframe');
  frame.src = url;
  frame.title = name;
  frame.style.cssText = 'border:0;width:100vw;height:100vh;display:block;';
  win.document.body.append(frame);
}

/** The AS AN APP keys: the module or its bucket popped out as an app of its own, to install on this computer or on a
 * phone's home screen (user, 2026-12-19: "Each Panel should offer to install as an app when the WBS logo is pushed",
 * "POP OUT AS APP ON PHONE"). */
function appRow(module: boolean, model: string): string {
  const k = (what: string, name: string, title: string) => `<button type="button" class="wbs-key" data-pop="${what}" data-app title="${title}">${name}</button>`;
  return `<div class="pop-keys">${module ? `<button type="button" class="wbs-key" data-pop="module" data-float title="${model} in a small window on top of everything: move it anywhere on the screen">FLOAT ON TOP</button>` : ''}</div>
    <div class="wbs-cup-title">AS AN APP</div>
    <div class="pop-keys">${module ? k('module', 'THIS MODULE', `${model} as an app of its own: install it on this computer or a phone`) : ''}${k('rack', 'THE BUCKET', 'The bucket as an app of its own: install it on this computer or a phone')}</div>`;
}

/** Opens the card for the module of `brand`. Why: the hold calls it. */
function ask(brand: HTMLElement): void {
  shut?.();
  const place = placeOf(brand);
  const model = brand.parentElement!.querySelector('span:last-child')?.textContent?.trim() || 'MODULE';
  const card = document.createElement('div');
  card.className = 'wbs-cup-card pop-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Buy a coffee and pop out');
  const key = (what: string, name: string, title: string) => `<button type="button" class="wbs-key" data-pop="${what}" title="${title}">${name}</button>`;
  // a member (the cup filled) is not asked for a coffee again: THANK YOU, POP OUT, and ADD TO CONSOLE (user, 2026-12-18:
  // "i filled the cup pop out should be this module the bucket and ADD to Console")
  const member = isMember();
  const named = consoleName();
  card.innerHTML = member
    ? `<div class="pop-ask"><a class="pop-cup" href="${PAYPAL}" target="_blank" rel="noopener noreferrer" title="Buy a coffee: PayPal">${CUP}</a><div class="wbs-cup-title">THANK YOU</div></div>
    <div class="wbs-cup-title">POP OUT</div>
    <div class="pop-keys">${place ? key('module', 'THIS MODULE', 'This module alone in a window of its own, any size') : ''}${key('rack', 'THE BUCKET', 'The bucket in a window of its own, any size')}</div>
    ${appRow(place !== null, model)}
    <div class="pop-keys">${`<button type="button" class="wbs-key pop-add" data-add title="${named ? `Add ${model} to the console ${named}, saved in the Tap` : `Add ${model} to a console: name it first`}">ADD TO CONSOLE</button>`}</div>
    <div class="pop-said" role="status"></div>${FAN_ART}`
    : `<div class="pop-ask"><a class="pop-cup" href="${PAYPAL}" target="_blank" rel="noopener noreferrer" title="Buy a coffee: PayPal">${CUP}</a><div class="wbs-cup-title">BUY A COFFEE CUP FROM THE PRESERVATION SOCIETY?</div></div>
    <div class="pop-ways">${donateWays()}</div>
    <div class="wbs-cup-title">POP OUT</div>
    <div class="pop-keys">${place ? key('module', 'THIS MODULE', 'This module alone in a window of its own, any size') : ''}${key('rack', 'THE BUCKET', 'The bucket in a window of its own, any size')}</div>
    ${appRow(place !== null, model)}${FAN_ART}`;
  card.querySelector('[data-pop="module"]')?.setAttribute('aria-label', `Pop out ${model}`);
  document.body.append(card);
  const r = brand.getBoundingClientRect();
  card.style.left = `${Math.max(6, Math.min(innerWidth - card.offsetWidth - 6, r.left))}px`;
  card.style.top = `${Math.max(6, Math.min(innerHeight - card.offsetHeight - 6, r.bottom + 6))}px`;
  const close = (e?: Event): void => {
    if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
    if (e?.type === 'pointerdown' && card.contains(e.target as Node)) return;
    card.remove();
    removeEventListener('pointerdown', close, true); removeEventListener('keydown', close, true);
    shut = null;
  };
  shut = close;
  addEventListener('pointerdown', close, true); addEventListener('keydown', close, true);
  card.addEventListener('click', (e) => {
    if ((e.target as Element).closest('[data-add]')) {
      const said = card.querySelector<HTMLElement>('.pop-said')!;
      // the MEMBERS view's code only when it is used (the launch code stays small)
      void import('../views/members/members-view').then(({ addToConsole }) => addToConsole(model, (t) => { said.textContent = t; }));
      return;
    }
    const btn = (e.target as Element).closest<HTMLElement>('[data-pop]');
    const what = btn?.dataset.pop, app = btn?.hasAttribute('data-app') ?? false, floating = btn?.hasAttribute('data-float') ?? false;
    if (!what) return; // a way to give: the card stays, so that the module can still come out
    const stage = brand.closest<HTMLElement>('.meter-unit, #dbfsStage');
    close();
    if (!stage) return;
    const bucket = stage.querySelector<HTMLElement>('.rack-title, .lower-unit-title')?.textContent?.trim() || '';
    if (!place) popOutRack(stage, null, model, 1800, 760, app);
    else {
      const [from, to, u] = what === 'module' ? [place.at, place.at, place.u] : place.rack;
      if (floating) {
        // a small window the shape of the module: 360 px high
        const url = popOutUrl(stage, [from, to, place.part], model);
        if (url) void float(url, (360 * REF_W * u) / REF_H, 360, model);
        return;
      }
      // the whole screen: the module, or the bucket in rows (rack-ratio.ts popRows), as large as the window lets it
      // (user, 2026-12-19: "pop out full screen … and sized to window", "make the same bucket take up the screen space")
      popOutRack(stage, what === 'module' ? [from, to, place.part] : [from, to, -1], what === 'module' ? model : bucket, screen.availWidth, screen.availHeight, app);
    }
  });
  card.querySelector<HTMLElement>('[data-pop]')?.focus();
}

/** Starts the hold on the maker names. Why: src/app.ts calls it one time. */
export function initModulePop(): void {
  document.addEventListener('pointerdown', (e) => {
    const brand = (e.target as Element).closest<HTMLElement>(BRAND);
    if (e.button !== 0 || !brand || brand.closest(NOT)) return;
    const x = e.clientX, y = e.clientY;
    brand.classList.add('pop-holding');
    const stop = () => { clearTimeout(timer); brand.classList.remove('pop-holding'); document.removeEventListener('pointermove', move); };
    const move = (m: PointerEvent) => { if (Math.hypot(m.clientX - x, m.clientY - y) > 6) stop(); };
    const timer = window.setTimeout(() => {
      stop();
      // The click at the end of the hold is not a click on the module. A finger sends none: then nothing waits for one.
      const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      document.addEventListener('click', eat, { capture: true, once: true });
      document.addEventListener('pointerup', () => setTimeout(() => document.removeEventListener('click', eat, { capture: true }), 60), { once: true });
      ask(brand);
    }, HOLD_MS);
    document.addEventListener('pointermove', move, { passive: true });
    for (const ev of ['pointerup', 'pointercancel'] as const) document.addEventListener(ev, stop, { once: true });
  }, true);
  document.addEventListener('contextmenu', (e) => { if ((e.target as Element).closest?.(BRAND)) e.preventDefault(); });
}
