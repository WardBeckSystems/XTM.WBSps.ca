/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Hold the maker name of a module (WBS (Ward-Beck Systems), MXL (Media eXchange Layer), MR …, top left of its face): the coffee cup shakes for a contribution, and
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
import { CUP, donateWays, isMember, FAN_ART } from '../views/donate-cup';
import { consoleName } from '../config/consoles';
import { escapeMarkup } from '../core/escape-markup';
import { popOutRack, popOutUrl } from './lower-unit-switcher';
import { placeOf, REFERENCE_WIDTH, REFERENCE_HEIGHT } from './rack-ratio';

/** The hold time in milliseconds. Why: the same as the hold of the model number. */
const HOLD_MILLISECONDS = 600;
/** The maker name of a module. Why: .ir-pcb is the board behind a module; its first name is the model number. */
const BRAND = ':is(.wbs-mod-top, .dv-m498-top) > span:first-child';
const NOT = '.pcb-host, .rack-blank, .rack-gap';

/** Closes the open card, or null. */
let shut: (() => void) | null = null;

/** The FLOAT key: the module alone in a small window that stays on top of every other window and moves anywhere on the
 * screen, a floating clock (user, 2026-12-19: "i want to be able to pop this out and move it anywhere on the screen like
 * a floating clock"). Chrome and Edge keep it on top (Document Picture-in-Picture); other browsers get a small window. */
async function float(url: string, width: number, height: number, name: string): Promise<void> {
  const pip = (window as { documentPictureInPicture?: { requestWindow(options: { width: number; height: number }): Promise<Window> } }).documentPictureInPicture;
  if (!pip) {
    window.open(url, `xtm-float-${name}`, `popup,resizable=yes,width=${Math.round(width)},height=${Math.round(height)}`)?.focus();
    return;
  }
  const popWindow = await pip.requestWindow({ width: Math.round(width), height: Math.round(height) });
  popWindow.document.title = `${name} · XTM`;
  popWindow.document.body.style.cssText = 'margin:0;background:#000;overflow:hidden;';
  const frame = popWindow.document.createElement('iframe');
  frame.src = url;
  frame.title = name;
  frame.style.cssText = 'border:0;width:100vw;height:100vh;display:block;';
  popWindow.document.body.append(frame);
}

/** The AS AN APP keys: the module or its bucket popped out as an app of its own, to install on this computer or on a
 * phone's home screen (user, 2026-12-19: "Each Panel should offer to install as an app when the WBS logo is pushed",
 * "POP OUT AS APP ON PHONE"). */
function appRow(module: boolean, model: string): string {
  const appKey = (what: string, name: string, title: string) => `<button type="button" class="wbs-key" data-pop="${what}" data-app title="${escapeMarkup(title)}">${name}</button>`;
  return `<div class="pop-keys">${module ? `<button type="button" class="wbs-key" data-pop="module" data-float title="${escapeMarkup(model)} in a small window on top of everything: move it anywhere on the screen">FLOAT ON TOP</button>` : ''}</div>
    <div class="wbs-cup-title">AS AN APP</div>
    <div class="pop-keys">${module ? appKey('module', 'THIS MODULE', `${model} as an app of its own: install it on this computer or a phone`) : ''}${appKey('rack', 'THE BUCKET', 'The bucket as an app of its own: install it on this computer or a phone')}</div>`;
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
    ? `<div class="pop-ask"><span class="pop-cup" aria-hidden="true">${CUP}</span><div class="wbs-cup-title">THANK YOU</div></div>
    <div class="wbs-cup-title">POP OUT</div>
    <div class="pop-keys">${place ? key('module', 'THIS MODULE', 'This module alone in a window of its own, any size') : ''}${key('rack', 'THE BUCKET', 'The bucket in a window of its own, any size')}</div>
    ${appRow(place !== null, model)}
    <div class="pop-keys">${`<button type="button" class="wbs-key pop-add" data-add title="${escapeMarkup(named ? `Add ${model} to the console ${named}, saved in the Tap` : `Add ${model} to a console: name it first`)}">ADD TO CONSOLE</button>`}</div>
    <div class="pop-said" role="status"></div>${FAN_ART}`
    : `<div class="pop-ask"><span class="pop-cup" aria-hidden="true">${CUP}</span><div class="wbs-cup-title">BUY A COFFEE CUP FROM THE PRESERVATION SOCIETY?</div></div>
    <div class="pop-ways">${donateWays()}</div>
    <div class="wbs-cup-title">POP OUT</div>
    <div class="pop-keys">${place ? key('module', 'THIS MODULE', 'This module alone in a window of its own, any size') : ''}${key('rack', 'THE BUCKET', 'The bucket in a window of its own, any size')}</div>
    ${appRow(place !== null, model)}${FAN_ART}`;
  card.querySelector('[data-pop="module"]')?.setAttribute('aria-label', `Pop out ${model}`);
  document.body.append(card);
  const box = brand.getBoundingClientRect();
  card.style.left = `${Math.max(6, Math.min(innerWidth - card.offsetWidth - 6, box.left))}px`;
  card.style.top = `${Math.max(6, Math.min(innerHeight - card.offsetHeight - 6, box.bottom + 6))}px`;
  const close = (event?: Event): void => {
    if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
    if (event?.type === 'pointerdown' && card.contains(event.target as Node)) return;
    card.remove();
    removeEventListener('pointerdown', close, true); removeEventListener('keydown', close, true);
    shut = null;
  };
  shut = close;
  addEventListener('pointerdown', close, true); addEventListener('keydown', close, true);
  card.addEventListener('click', (clickEvent) => {
    if ((clickEvent.target as Element).closest('[data-add]')) {
      const said = card.querySelector<HTMLElement>('.pop-said')!;
      // the MEMBERS view's code only when it is used (the launch code stays small)
      void import('../views/members/members-view').then(({ addToConsole }) => addToConsole(model, (title) => { said.textContent = title; }));
      return;
    }
    const button = (clickEvent.target as Element).closest<HTMLElement>('[data-pop]');
    const what = button?.dataset.pop, app = button?.hasAttribute('data-app') ?? false, floating = button?.hasAttribute('data-float') ?? false;
    if (!what) return; // a way to give: the card stays, so that the module can still come out
    const stage = brand.closest<HTMLElement>('.meter-unit, #dbfsStage');
    close();
    if (!stage) return;
    const bucket = stage.querySelector<HTMLElement>('.rack-title, .lower-unit-title')?.textContent?.trim() || '';
    if (!place) popOutRack(stage, null, model, 1800, 760, app);
    else {
      const [from, to, units] = what === 'module' ? [place.at, place.at, place.units] : place.rack;
      if (floating) {
        // a small window the shape of the module: 360 pixels high
        const url = popOutUrl(stage, [from, to, place.part], model);
        if (url) void float(url, (360 * REFERENCE_WIDTH * units) / REFERENCE_HEIGHT, 360, model);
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
export function initialiseModulePop(): void {
  document.addEventListener('pointerdown', (pointerEvent) => {
    const brand = (pointerEvent.target as Element).closest<HTMLElement>(BRAND);
    if (pointerEvent.button !== 0 || !brand || brand.closest(NOT)) return;
    const startLeft = pointerEvent.clientX, startTop = pointerEvent.clientY;
    brand.classList.add('pop-holding');
    const stop = () => { clearTimeout(timer); brand.classList.remove('pop-holding'); document.removeEventListener('pointermove', move); };
    const move = (moveEvent: PointerEvent) => { if (Math.hypot(moveEvent.clientX - startLeft, moveEvent.clientY - startTop) > 6) stop(); };
    const timer = window.setTimeout(() => {
      stop();
      // The click at the end of the hold is not a click on the module. A finger sends none: then nothing waits for one.
      const eat = (clickEvent: Event) => { clickEvent.stopPropagation(); clickEvent.preventDefault(); };
      document.addEventListener('click', eat, { capture: true, once: true });
      document.addEventListener('pointerup', () => setTimeout(() => document.removeEventListener('click', eat, { capture: true }), 60), { once: true });
      ask(brand);
    }, HOLD_MILLISECONDS);
    document.addEventListener('pointermove', move, { passive: true });
    for (const eventName of ['pointerup', 'pointercancel'] as const) document.addEventListener(eventName, stop, { once: true });
  }, true);
  document.addEventListener('contextmenu', (menuEvent) => { if ((menuEvent.target as Element).closest?.(BRAND)) menuEvent.preventDefault(); });
}
