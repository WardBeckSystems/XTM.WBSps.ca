/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The audio notice: before the page asks the browser for a microphone, a sound card or a tab to share, it says why.
 *
 * Why: a visitor complained that the app opened the capture first thing, without asking or telling (user, 2026-12-18:
 * "This should be a landing page that has a prompt that explains this (with check to never show again)", "simple
 * warning screen before connection that can be ignored with choice"). Before it, the first click anywhere asked for
 * the microphone (bindAudioUnlock) and, with no Tap, opened the share picker (huntInput).
 *
 * - CONNECT AUDIO: the page may ask now (that press is the gesture the browser needs).
 * - NOT NOW: no capture until the user presses an INPUT key; the meters stay at rest.
 * - DON'T SHOW AGAIN: the choice is kept (xtm.audio.notice). The storage guard in index.html keeps this key even before
 *   ALLOW MEMORY: it is the answer to this question, as the consent is.
 * A pop-out never shows it: it follows the window that opened it.
 *
 * The opening screen (user, 2026-12-20: "this should be the loading screen above the opening do you want to allow for
 * audio", "and the message first thing"): index.html shows the cast badge of the look on a dark field from the first
 * paint (#xtmSplash, its light sweeping across the chrome). The question fades in directly under the badge; answered,
 * the whole screen fades and the page shows. With the answer kept, the badge shows while the page loads, then goes.
 *
 * Used by: src/app.ts (initialiseAudioNotice), model-bindings.ts and input-assign.ts (captureAllowed, onAudioNotice).
 */
import '../../css/components/audio-notice.css';
import { brandBadgeOfLook } from '../views/xtm/lib/brand-badges';
import { afterPaint } from './after-paint';

/** The kept choice. */
const KEY = 'xtm.audio.notice';
/** ask: the notice shows; go: the page may ask for audio; later: only an INPUT key asks. */
let state: 'ask' | 'go' | 'later' = 'ask';

/** The opening screen's shortest time on screen, from the start of the page, in milliseconds. Why: a flash of the
 *  badge reads as a glitch; this long, the light crosses it once. */
const OPENING_SCREEN_SHORTEST_MILLISECONDS = 1100;
/** The opening screen's fade, in milliseconds: the same as its transition in index.html's head. */
const OPENING_SCREEN_FADE_MILLISECONDS = 450;

/** True when the page may ask for a microphone, a sound card or a tab without a press on an INPUT key. */
export const captureAllowed = (): boolean => state === 'go';

/** The notice on the page, while it asks. */
let shown: HTMLElement | null = null;

/** The opening screen of index.html, while it is on the page. */
const openingScreen = (): HTMLElement | null => document.getElementById('xtmSplash');

/**
 * Takes the opening screen away: at once (a test browser, a pop-out), or once the page's stylesheets are in and the
 * badge has had its shortest time, with a fade. It lets presses through from the moment it starts to go.
 * Why: the page under it must be drawn when it goes, and a click just after an answer must reach the page.
 */
function closeOpeningScreen(atOnce: boolean): void {
  const screen = openingScreen();
  if (!screen) return;
  if (atOnce) { screen.remove(); return; }
  const fade = () => {
    screen.classList.add('xtm-splash-leaving');
    window.setTimeout(() => screen.remove(), OPENING_SCREEN_FADE_MILLISECONDS);
  };
  const stylesheetsReady: Promise<unknown> = (window as any).xtmCssReady ?? Promise.resolve();
  const waited = Math.max(0, OPENING_SCREEN_SHORTEST_MILLISECONDS - performance.now());
  void Promise.all([stylesheetsReady, new Promise((resolve) => window.setTimeout(resolve, waited))])
    .then(() => requestAnimationFrame(() => requestAnimationFrame(fade)));
}

/**
 * A press on an INPUT key: the user chose a source, so the page may ask for it (this session only); the notice goes.
 * Why: NOT NOW says "press an INPUT key when you want sound".
 */
export function captureByInputKey(): void {
  state = 'go';
  shown?.remove();
  shown = null;
  closeOpeningScreen(false);
}

/** True when a press or a key is on the notice, or on the opening screen while it asks. Why: the first-gesture
 *  listeners must not take it as their gesture. */
export function onAudioNotice(event: Event): boolean {
  return event.target instanceof Element && !!event.target.closest('#wbsAudioNotice, #xtmSplash.xtm-splash-asking');
}

/**
 * Shows the notice, unless a choice is kept or this is a pop-out. `connect` runs on CONNECT AUDIO, in that press.
 * Why: the page starts it once, before the first gesture can ask for audio.
 */
export function initialiseAudioNotice(connect: () => void, popOut: boolean): void {
  let kept: string | null = null;
  try { kept = localStorage.getItem(KEY); } catch { /* no storage: ask */ }
  // a member's monitor (?popout&screen=) keeps its opening screen until it is drawn (index.html); any other pop-out has none
  if (popOut) { state = 'go'; closeOpeningScreen(false); return; }
  // A headless test browser (the looks, the module faces, the launch performance …) clicks and photographs the page as it
  // was: no notice over it. A test of the notice asks for it (window.__wantAudioNotice).
  if (/HeadlessChrome/.test(navigator.userAgent) && !(window as any).__wantAudioNotice) { state = 'go'; closeOpeningScreen(true); return; }
  if (kept === 'go' || kept === 'later') { state = kept; closeOpeningScreen(false); return; }
  const notice = document.createElement('div');
  notice.id = 'wbsAudioNotice';
  notice.className = 'audio-notice';
  notice.setAttribute('role', 'dialog');
  notice.setAttribute('aria-modal', 'true');
  notice.setAttribute('aria-labelledby', 'wbsAudioNoticeTitle');
  notice.innerHTML = `
    <div class="audio-notice-card">
      <h2 id="wbsAudioNoticeTitle">THE METERS NEED SOUND</h2>
      <p>These meters measure audio this computer can hear. To read anything they need one of:</p>
      <ul>
        <li><b>A sound card or microphone</b>: the browser will ask to use it.</li>
        <li><b>The sound of a tab, window or screen</b>: the browser will ask which to share.</li>
        <li><b>The Ward-Beck Audio Tap</b> on this computer: no browser question.</li>
      </ul>
      <p>Nothing is recorded or sent anywhere. Without sound the meters stay at rest.</p>
      <label class="audio-notice-never"><input type="checkbox" id="wbsAudioNoticeNever"> Don't show this again</label>
      <div class="audio-notice-keys">
        <button type="button" class="audio-notice-key audio-notice-go" data-an="go">CONNECT AUDIO</button>
        <button type="button" class="audio-notice-key" data-an="later">NOT NOW</button>
      </div>
      <p class="audio-notice-later">NOT NOW: press an INPUT key when you want sound.</p>
    </div>`;
  const screen = openingScreen();
  if (screen) {
    // under the badge of the opening screen; it fades in once the badge has been seen alone
    notice.classList.add('audio-notice-under-badge', 'audio-notice-waiting');
    (screen.querySelector('.xtm-splash-stack') ?? screen).appendChild(notice);
    screen.classList.add('xtm-splash-asking');
    const waited = Math.max(0, OPENING_SCREEN_SHORTEST_MILLISECONDS - performance.now());
    window.setTimeout(() => requestAnimationFrame(() => notice.classList.remove('audio-notice-waiting')), waited);
  } else {
    // no opening screen (a page without it): the badge of the look over the question
    const badge = brandBadgeOfLook((window as any).xtmBootSkin?.());
    const card = notice.querySelector('.audio-notice-card') as HTMLElement;
    card.insertAdjacentHTML('afterbegin', `<img class="audio-notice-badge" src="${badge.cast}" alt="${badge.name}" width="400" height="160">`);
    document.body.appendChild(notice);
  }
  shown = notice;
  const answer = (choice: 'go' | 'later') => {
    state = choice;
    if ((notice.querySelector('#wbsAudioNoticeNever') as HTMLInputElement).checked) {
      try { localStorage.setItem(KEY, choice); } catch { /* not kept */ }
    }
    notice.remove();
    shown = null;
    screen?.classList.remove('xtm-splash-asking');
    closeOpeningScreen(false);
    if (choice === 'go') connect();
  };
  notice.addEventListener('click', (event) => {
    const key = (event.target as Element).closest<HTMLElement>('[data-an]');
    if (key) answer(key.dataset.an as 'go' | 'later');
  });
  notice.addEventListener('keydown', (event) => { if (event.key === 'Escape') answer('later'); });
  // after the next paint: focus() forces the style and layout of the whole page, in the middle of its first build
  afterPaint(() => { if (shown === notice) (notice.querySelector('.audio-notice-go') as HTMLElement).focus({ preventScroll: true }); });
}
