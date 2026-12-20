/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Starts a suspended AudioContext when the browser allows it.
 *
 * Why: the browser's autoplay policy lets an AudioContext start only after a user gesture. A resume() before the
 * gesture fails, and Chrome logs "The AudioContext was not allowed to start". A separate file, because the engine,
 * the generators and the router obey the same rule.
 *
 * resumeAudio() resumes at once when the user already used the page. Else it waits for the first click, key or touch.
 *
 * Used by: src/audio/audio-engine.ts (and through it, the Generators repository), the source files in sources/.
 */

/** The contexts that wait for a gesture. Why: one context gets only one set of listeners. */
const armed = new WeakSet<AudioContext>();

/** True when the user already used the page (navigator.userActivation). True when the browser has no such API (Application Programming Interface). */
function hasUserActivation(): boolean {
  const userActivation = (navigator as any).userActivation;
  return userActivation ? !!userActivation.hasBeenActive : true; // no API (older Safari/Firefox): try the resume
}

/** Resumes `audioContext` on the user's next pointer, key or touch. Why: only a gesture lets the context start. */
function resumeOnGesture(audioContext: AudioContext): void {
  if (armed.has(audioContext)) return;
  armed.add(audioContext);
  const events = ['pointerdown', 'keydown', 'touchstart'] as const;
  const go = () => {
    events.forEach((eventName) => window.removeEventListener(eventName, go, true));
    armed.delete(audioContext);
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  };
  events.forEach((eventName) => window.addEventListener(eventName, go, { capture: true, passive: true }));
}

/** Resumes a suspended context now when the browser allows it, else on the user's first gesture. Why: callers do not need to know the policy. */
export function resumeAudio(audioContext: AudioContext | null | undefined): void {
  if (!audioContext || audioContext.state !== 'suspended') return;
  if (!hasUserActivation()) {
    resumeOnGesture(audioContext);
    return;
  }
  audioContext.resume().catch(() => resumeOnGesture(audioContext));
}

/** Calls `callback` once, on the user's next pointer or key. Why: a denied permission can be asked again only from a gesture. */
export function onNextGesture(callback: () => void): void {
  const events = ['pointerdown', 'keydown'] as const;
  const go = () => {
    events.forEach((eventName) => window.removeEventListener(eventName, go, true));
    callback();
  };
  events.forEach((eventName) => window.addEventListener(eventName, go, { capture: true, passive: true }));
}
