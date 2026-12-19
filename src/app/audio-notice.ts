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
 * Used by: src/app.ts (initAudioNotice), model-bindings.ts and input-assign.ts (captureAllowed, onAudioNotice).
 */
import '../../css/components/audio-notice.css';

/** The kept choice. */
const KEY = 'xtm.audio.notice';
/** ask: the notice shows; go: the page may ask for audio; later: only an INPUT key asks. */
let state: 'ask' | 'go' | 'later' = 'ask';

/** True when the page may ask for a microphone, a sound card or a tab without a press on an INPUT key. */
export const captureAllowed = (): boolean => state === 'go';

/** The notice on the page, while it asks. */
let shown: HTMLElement | null = null;

/**
 * A press on an INPUT key: the user chose a source, so the page may ask for it (this session only); the notice goes.
 * Why: NOT NOW says "press an INPUT key when you want sound".
 */
export function captureByInputKey(): void {
  state = 'go';
  shown?.remove();
  shown = null;
}

/** True when a press or a key is on the notice. Why: the first-gesture listeners must not take it as their gesture. */
export function onAudioNotice(e: Event): boolean {
  return e.target instanceof Element && !!e.target.closest('#wbsAudioNotice');
}

/**
 * Shows the notice, unless a choice is kept or this is a pop-out. `connect` runs on CONNECT AUDIO, in that press.
 * Why: the page starts it once, before the first gesture can ask for audio.
 */
export function initAudioNotice(connect: () => void, popOut: boolean): void {
  let kept: string | null = null;
  try { kept = localStorage.getItem(KEY); } catch { /* no storage: ask */ }
  if (popOut) { state = 'go'; return; }
  // A headless test browser (the looks, the module faces, the launch perf …) clicks and photographs the page as it was:
  // no notice over it. A test of the notice asks for it (window.__wantAudioNotice, tools/check-no-input.mjs).
  if (/HeadlessChrome/.test(navigator.userAgent) && !(window as any).__wantAudioNotice) { state = 'go'; return; }
  if (kept === 'go' || kept === 'later') { state = kept; return; }
  const el = document.createElement('div');
  el.id = 'wbsAudioNotice';
  el.className = 'audio-notice';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'wbsAudioNoticeTitle');
  el.innerHTML = `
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
  document.body.appendChild(el);
  shown = el;
  const answer = (choice: 'go' | 'later') => {
    state = choice;
    if ((el.querySelector('#wbsAudioNoticeNever') as HTMLInputElement).checked) {
      try { localStorage.setItem(KEY, choice); } catch { /* not kept */ }
    }
    el.remove();
    shown = null;
    if (choice === 'go') connect();
  };
  el.addEventListener('click', (e) => {
    const k = (e.target as Element).closest<HTMLElement>('[data-an]');
    if (k) answer(k.dataset.an as 'go' | 'later');
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') answer('later'); });
  (el.querySelector('.audio-notice-go') as HTMLElement).focus();
}
