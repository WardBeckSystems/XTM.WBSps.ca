/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A screen that says NO TAP is the way to the download: a press on it opens SETTINGS at DOWNLOADS, with the key of this
 * computer's system lit (#151).
 *
 * - One watch finds each screen that says NO TAP, in all views and all module repos: a dot screen (data-dm), a dot alarm
 *   (data-dm-alarm) and a line of text. Thus a module only writes NO TAP, and needs no code for the link.
 * - The screen keeps its look. It gets a place in the Tab order, and a name for a screen reader.
 * - When the Tap comes back, the screen shows a different text. The link goes away, and the screen gets its own role,
 *   name and press back.
 * - A press on the link reaches nothing else. The listeners of the first gesture (input-assign.ts, model-bindings.ts,
 *   mic-watchdog.ts) ignore it with onTapDownload(), because a share window or a permission window takes the press (#152).
 *
 * Used by: src/app.ts (initNoTapLinks), input-assign.ts, model-bindings.ts, mic-watchdog.ts (onTapDownload).
 */
import { mySystem, showDownloads } from './settings-modules';
import { setNoTapWords } from '../views/xtm/lib/dot-name';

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
const says = (el: HTMLElement): boolean => NO_TAP.test(el.dataset.dm ?? el.dataset.dmAlarm ?? el.textContent ?? '');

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
  const el = pressOf(screen);
  const l = links.get(el);
  if (l) { l.screen = screen; return; }
  const now = () => KEPT.map((a) => el.getAttribute(a));
  const had = now();
  if (!(el instanceof HTMLButtonElement)) {
    if (!el.hasAttribute('role')) el.setAttribute('role', 'link');
    el.tabIndex = 0;
  }
  // Its own name first ("CH 3 source"): the user hears which control has no Tap.
  // A screen with no label has its name in its tooltip ("Pick the flow to send"), or only NO TAP.
  const own = el.getAttribute('aria-label') ?? (NO_TAP.test(el.title) ? '' : el.title);
  el.setAttribute('aria-label', own ? `${own}, ${NAME}` : NAME);
  el.removeAttribute('aria-haspopup');
  links.set(el, { screen, had, set: now() });
  el.dataset.noTap = '';
  // a line of text (not a dot screen, which scrolls the words itself): the words on a line under it
  if (!screen.matches('.dm-name, .dm-alarm, [data-dm], [data-dm-alarm]') && !screen.querySelector('svg, .dm-name')) screen.dataset.noTapSay = SAY;
}

/** Takes the links away from the screens that say a different text now, and forgets the screens that are gone. */
function tidy(): void {
  for (const [el, l] of links) {
    if (!el.isConnected) { links.delete(el); continue; }
    if (el.contains(l.screen) && says(l.screen)) continue;
    links.delete(el);
    delete el.dataset.noTap;
    delete l.screen.dataset.noTapSay;
    // An attribute that the view wrote in the meantime is newer: it stays.
    KEPT.forEach((a, i) => {
      const v = l.had[i]!;
      if (el.getAttribute(a) !== l.set[i]) return;
      if (v === null) el.removeAttribute(a); else el.setAttribute(a, v);
    });
  }
}

/** Finds the screens that say NO TAP in an element that came into the page. */
function find(root: Element): void {
  if (root instanceof SVGElement) return; // the dots of a screen
  if (root instanceof HTMLElement && root.matches(SAYS) && says(root)) link(root);
  if (root.childElementCount) root.querySelectorAll<HTMLElement>(SAYS).forEach((el) => { if (says(el)) link(el); });
}

/** Gives the link that a press or a key is on, or null. */
function linkAt(e: Event): HTMLElement | null {
  const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-no-tap]') : null;
  const l = el && links.get(el);
  return l && says(l.screen) ? el : null;
}

/**
 * Tells if a press or a key is on the way to the download: on a NO TAP screen, or in the DOWNLOADS module. The TONE key
 * beside NO INPUT (src/views/no-input.ts) counts too: it has its own answer to a missing source (#162).
 *
 * Why: the first gesture on the page can open the browser's share window or ask for the microphone, and that takes the
 * press. The listeners of the first gesture ignore this press and wait for the next one.
 */
export function onTapDownload(e: Event): boolean {
  return !!linkAt(e) || (e.target instanceof Element && !!e.target.closest('.set-mod[data-find="DOWNLOADS"], .no-input-key'));
}

/** Starts the watch and the press. Why: src/app.ts calls it one time, before the views are drawn. */
export function initNoTapLinks(): void {
  find(document.body);
  new MutationObserver((ms) => {
    if (links.size) tidy();
    for (const m of ms) {
      if (m.type === 'attributes') { const t = m.target as HTMLElement; if (says(t) && t.isConnected) link(t); continue; }
      for (const n of Array.from(m.addedNodes)) {
        if (!n.isConnected) continue;
        if (n instanceof Element) find(n);
        // a line of text on a face, or the text in a dot screen that a rack wrote in place (patch-in-place.ts)
        else if (n instanceof Text && NO_TAP.test(n.data) && n.parentElement instanceof HTMLElement && !n.parentElement.matches('option, style, script')) {
          const el = n.parentElement.closest<HTMLElement>('.dm-name, .dm-alarm') ?? n.parentElement;
          if (says(el)) link(el);
        }
      }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dm', 'data-dm-alarm'] });
  // On window, before all others: the screen's own press (a list, a keyboard) needs the Tap.
  const go = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    showDownloads();
  };
  addEventListener('click', (e) => { if (linkAt(e)) go(e); }, true);
  // The browser sends no click from a disabled key (the empty list of the carts), only the pointer events. The page
  // changes a moment after the release, so that the end of a touch does not press what comes in its place.
  let down: HTMLElement | null = null;
  const offKey = (e: Event) => { const el = linkAt(e); return el?.closest('button:disabled') ? el : null; };
  addEventListener('pointerdown', (e) => { down = e.button ? null : offKey(e); }, true);
  addEventListener('pointercancel', () => { down = null; }, true);
  addEventListener('pointerup', (e) => { if (down && offKey(e) === down) setTimeout(showDownloads, 100); down = null; }, true);
  addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && linkAt(e)) go(e); }, true);
}
