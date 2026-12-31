/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A screen that says NO TAP is the way to the download: a press on it opens SETTINGS at DOWNLOADS, with the key of this
 * computer's system lit (#151).
 *
 * - One watch finds each screen that says NO TAP, in all views and all module repositories: a dot screen (data-dm), a dot alarm
 *   (data-dm-alarm) and a line of text. Thus a module only writes NO TAP, and needs no code for the link.
 * - The screen gets the sign `offline` (inverted dots, XTM (Ward-Beck XTM console) #428), a place in the Tab order, and a name for a screen reader.
 * - When the Tap comes back, the screen shows a different text. The link goes away, and the screen gets its own role,
 *   name and press back.
 * - A press on the link reaches nothing else. The listeners of the first gesture (input-assign.ts, model-bindings.ts,
 *   mic-watchdog.ts) ignore it with onTapDownload(), because a share window or a permission window takes the press (#152).
 *
 * Used by: src/app.ts (initNoTapLinks), input-assign.ts, model-bindings.ts, mic-watchdog.ts (onTapDownload).
 */
import { mySystem, showDownloads } from './settings-modules';
import { setNoTapWords } from '../views/xtm/lib/dot-name';
import { setSign } from '../modules/module-behaviour';

/** NO TAP at the start of a text, not NO TAPE. The pickers write "no TAP". */
const NO_TAP = /^\s*no tap(?![a-z])/i;
/** The elements that can say NO TAP in markup that a view puts in whole. Why: a text in other markup is found as a text node. */
const SAYS = '[data-dm^="no tap" i], [data-dm-alarm^="no tap" i], .dm-name:not([data-dm], [data-dm-alarm]), .nmos-mode, .dv-name';
/** The attributes that the link changes, to put back when the Tap is there. */
const KEPT = ['role', 'tabindex', 'aria-label', 'aria-haspopup'] as const;

/** What a NO TAP screen says after NO TAP (user, 2026-12-17: "CLICK HERE TO INSTALL THE (OS TAP)", "it is a download"):
 *  a dot screen scrolls it (dot-name.ts), a line of text shows it under (data-no-tap-say, dot-name.css). */
const SAY = `CLICK HERE TO DOWNLOAD THE ${({ LINUX: 'LINUX', MACOS: 'MACOS', WINDOWS: 'WINDOWS' } as Record<string, string>)[mySystem()] ?? 'AUDIO'} TAP`;
setNoTapWords(SAY);

/** The name of the link for a screen reader. */
const NAME = ((os) => `NO TAP: get the Ward-Beck Audio Tap${os ? ` for ${os}` : ''}`)(
  ({ LINUX: 'Linux', MACOS: 'macOS', WINDOWS: 'Windows' } as Record<string, string>)[mySystem()]);

/** A link: the screen that says NO TAP, and the KEPT attributes of its element: before, and as the link. */
interface Link { screen: HTMLElement; had: (string | null)[]; set: (string | null)[] }
/** The links now, by the element that takes the press. */
const links = new Map<HTMLElement, Link>();

/** Tells if a screen says NO TAP now. */
const says = (element: HTMLElement): boolean => NO_TAP.test(element.dataset.dm ?? element.dataset.dmAlarm ?? element.textContent ?? '');

/**
 * Gives the element that takes the press of a screen: the key or the picker around it when that holds only this screen,
 * else the screen. A disabled key gets no press and no focus, so there the screen takes them.
 * Why: one screen must be one stop of the Tab key.
 */
function pressOf(screen: HTMLElement): HTMLElement {
  const key = screen.closest<HTMLElement>('button:enabled, [role="button"], [tabindex]');
  return key && key !== screen && (key.textContent ?? '').trim() === (screen.textContent ?? '').trim() ? key : screen;
}

/** Makes a screen that says NO TAP a link. */
function link(screen: HTMLElement): void {
  const element = pressOf(screen);
  const linkState = links.get(element);
  if (linkState) { linkState.screen = screen; return; }
  const now = () => KEPT.map((attribute) => element.getAttribute(attribute));
  const had = now();
  if (!(element instanceof HTMLButtonElement)) {
    if (!element.hasAttribute('role')) element.setAttribute('role', 'link');
    element.tabIndex = 0;
  }
  // Its own name first (`"CH 3 source"`): the user hears which control has no Tap.
  // A screen with no label has its name in its tooltip ("Pick the flow to send"), or only NO TAP.
  const own = element.getAttribute('aria-label') ?? (NO_TAP.test(element.title) ? '' : element.title);
  element.setAttribute('aria-label', own ? `${own}, ${NAME}` : NAME);
  element.removeAttribute('aria-haspopup');
  links.set(element, { screen, had, set: now() });
  element.dataset.noTap = '';
  // no Tap is offline, not an error: the window inverts and stays steady (XTM #428)
  setSign(screen, 'offline');
  // a line of text (not a dot screen, which scrolls the words itself): the words on a line under it
  if (!screen.matches('.dm-name, .dm-alarm, [data-dm], [data-dm-alarm]') && !screen.querySelector('svg, .dm-name')) screen.dataset.noTapSay = SAY;
}

/** Takes the links away from the screens that say a different text now, and forgets the screens that are gone. */
function tidy(): void {
  for (const [element, linkState] of links) {
    if (!element.isConnected) { links.delete(element); continue; }
    if (element.contains(linkState.screen) && says(linkState.screen)) continue;
    links.delete(element);
    delete element.dataset.noTap;
    delete linkState.screen.dataset.noTapSay;
    // a fault that came in the meantime keeps its own sign (dot-name.ts setDotAlarm)
    if (!linkState.screen.dataset.dmAlarm) setSign(linkState.screen, 'plain');
    // An attribute that the view wrote in the meantime is newer: it stays.
    KEPT.forEach((attribute, attributeIndex) => {
      const value = linkState.had[attributeIndex]!;
      if (element.getAttribute(attribute) !== linkState.set[attributeIndex]) return;
      if (value === null) element.removeAttribute(attribute); else element.setAttribute(attribute, value);
    });
  }
}

/** Finds the screens that say NO TAP in an element that came into the page. */
function find(root: Element): void {
  if (root instanceof SVGElement) return; // the dots of a screen
  if (root instanceof HTMLElement && root.matches(SAYS) && says(root)) link(root);
  if (root.childElementCount) root.querySelectorAll<HTMLElement>(SAYS).forEach((element) => { if (says(element)) link(element); });
}

/** Gives the link that a press or a key is on, or null. */
function linkAt(event: Event): HTMLElement | null {
  const element = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-no-tap]') : null;
  const linkState = element && links.get(element);
  return linkState && says(linkState.screen) ? element : null;
}

/**
 * Tells if a press or a key is on the way to the download: on a NO TAP screen, or in the DOWNLOADS module.
 *
 * Why: the first gesture on the page can open the browser's share window or ask for the microphone, and that takes the
 * press. The listeners of the first gesture ignore this press and wait for the next one.
 */
export function onTapDownload(event: Event): boolean {
  return !!linkAt(event) || (event.target instanceof Element && !!event.target.closest('.set-mod[data-find="DOWNLOADS"]'));
}

/** Starts the watch and the press. Why: src/app.ts calls it one time, before the views are drawn. */
export function initialiseNoTapLinks(): void {
  find(document.body);
  new MutationObserver((mutations) => {
    if (links.size) tidy();
    for (const mutation of mutations) {
      if (mutation.type === 'attributes') { const target = mutation.target as HTMLElement; if (says(target) && target.isConnected) link(target); continue; }
      for (const node of Array.from(mutation.addedNodes)) {
        if (!node.isConnected) continue;
        if (node instanceof Element) find(node);
        // a line of text on a face, or the text in a dot screen that a rack wrote in place (patch-in-place.ts)
        else if (node instanceof Text && NO_TAP.test(node.data) && node.parentElement instanceof HTMLElement && !node.parentElement.matches('option, style, script')) {
          const element = node.parentElement.closest<HTMLElement>('.dm-name, .dm-alarm') ?? node.parentElement;
          if (says(element)) link(element);
        }
      }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dm', 'data-dm-alarm'] });
  // On window, before all others: the screen's own press (a list, a keyboard) needs the Tap.
  const go = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    showDownloads();
  };
  addEventListener('click', (clickEvent) => { if (linkAt(clickEvent)) go(clickEvent); }, true);
  // The browser sends no click from a disabled key (the empty list of the carts), only the pointer events. The page
  // changes a moment after the release, so that the end of a touch does not press what comes in its place.
  let down: HTMLElement | null = null;
  const offKey = (event: Event) => { const element = linkAt(event); return element?.closest('button:disabled') ? element : null; };
  addEventListener('pointerdown', (pointerEvent) => { down = pointerEvent.button ? null : offKey(pointerEvent); }, true);
  addEventListener('pointercancel', () => { down = null; }, true);
  addEventListener('pointerup', (pointerEvent) => { if (down && offKey(pointerEvent) === down) setTimeout(showDownloads, 100); down = null; }, true);
  addEventListener('keydown', (keyEvent) => { if ((keyEvent.key === 'Enter' || keyEvent.key === ' ') && !keyEvent.repeat && linkAt(keyEvent)) go(keyEvent); }, true);
}
