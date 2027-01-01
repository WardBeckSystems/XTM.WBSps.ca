/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Runs work only while an element is on screen and the browser tab shows ("lazy").
 *
 * Why: the user asked for it (user, 2026-12-04: "be LAZY … if not on screen … not consuming things"). No poll finds
 * out what shows. An IntersectionObserver tells when an element comes on screen or goes. A view that does not show
 * has display: none, so it does not intersect. The visibilitychange event tells when the browser tab hides. Work
 * starts when its element shows and stops when it hides.
 *
 *   onShown(element, function)            Calls function(true | false) as element comes and goes. Returns an unsubscribe.
 *   isShown(element)                The last state of element. It is false until the observer answers. The first call watches element.
 *   new ShownTimer(milliseconds, function)     An interval that runs while ONE OR MORE of its elements show. function runs at once on show.
 *   new ShownFrames(function)        A requestAnimationFrame loop, the same.
 *   shownEvery / shownFrames   The timer / frame loop of one element.
 *   pauseFrames / framesPaused Stops every frame loop while the screen is dark (DARK, XTM (Ward-Beck XTM console) issue 448). Timers and onShown go on.
 *   putVariable / putText / putAttribute Writes that do nothing when the value is already there.
 *
 * Why a separate file: all racks, views and module faces use the same lazy loops. Used by: src/app.ts, the views,
 * the feeds, the insert racks and almost all module faces (web/).
 */

import { inputPending } from '../app/after-paint';

/** A callback for a change of show state. */
type ShownListener = (shown: boolean) => void;
/** The state of one watched element: on screen (seen), on screen and tab showing (on), and its callbacks. */
interface Watch { seen: boolean; on: boolean; listeners: Set<ShownListener>; box: Element }

/** All watched elements. */
const watched = new Map<Element, Watch>();
/** The watches of each observed box (a box serves itself and its display: contents wrappers). */
const byBox = new Map<Element, Set<Watch>>();
/**
 * Gives the element to observe for `element`: itself, or for a wrapper styled display: contents (inline), the nearest
 * parent with a box. Why: an element with no box never intersects, so its timers never ran (the LOUDSPEAKERS zones and
 * GEQ rack are such wrappers in one stage, XTM.WBSps.ca#139). The inline style only: no style recalc is forced.
 */
const boxOf = (element: Element): Element => {
  let box = element;
  while (box.parentElement && (box as HTMLElement).style?.display === 'contents') box = box.parentElement;
  return box;
};
/** True while the browser tab shows. */
let page = typeof document === 'undefined' ? true : !document.hidden;

/** Calculates the state of an element and calls its callbacks when the state changes. */
const settle = (watch: Watch): void => {
  const on = watch.seen && page;
  if (on === watch.on) return;
  watch.on = on;
  watch.listeners.forEach((listener) => listener(on));
};

/** The one IntersectionObserver of the page. */
let io: IntersectionObserver | null = null;
/** Gives the observer. The first call makes it and starts to listen for visibilitychange. Why: nothing runs until an element is watched. */
const observer = (): IntersectionObserver => {
  if (io) return io;
  io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      for (const watch of byBox.get(entry.target) ?? []) {
        watch.seen = entry.isIntersecting;
        settle(watch);
      }
    }
  });
  document.addEventListener('visibilitychange', () => {
    page = !document.hidden;
    watched.forEach(settle);
  });
  return io;
};

/**
 * Gives a redraw function for news that can wait. The redraw calls function at once when element is on screen. If element is hidden,
 * function runs one time when element shows again, however many redraws came.
 *
 * Why: before, each hidden rack drew again at each poll of the racks, and all of them drew when a view opened (#66).
 */
export function drawWhenShown(element: Element, draw: () => void): () => void {
  let owed = false;
  onShown(element, (on) => { if (on && owed) { owed = false; draw(); } });
  return () => { if (isShown(element)) { owed = false; draw(); } else owed = true; };
}

/**
 * Calls function(true) when element comes on screen (and the browser tab shows), and function(false) when it goes.
 * Returns an unsubscribe. If element shows, the unsubscribe calls function(false) first, so that counts of shown elements stay
 * correct.
 *
 * Why: this is the base of all lazy work. The timers and the frame loops use it.
 */
export function onShown(element: Element, listener: ShownListener): () => void {
  let watch = watched.get(element);
  if (!watch) {
    watch = { seen: false, on: false, listeners: new Set(), box: boxOf(element) };
    watched.set(element, watch);
    const set = byBox.get(watch.box);
    if (set) { set.add(watch); watch.seen = [...set].some((other) => other.seen); settle(watch); }
    else { byBox.set(watch.box, new Set([watch])); observer().observe(watch.box); }
  }
  watch.listeners.add(listener);
  if (watch.on) listener(true);
  const me = watch;
  return () => {
    if (!me.listeners.delete(listener)) return;
    if (me.on) listener(false);
    if (!me.listeners.size) {
      watched.delete(element);
      const set = byBox.get(me.box);
      set?.delete(me);
      if (set && !set.size) { byBox.delete(me.box); io?.unobserve(me.box); }
    }
  };
}

/** A callback that does nothing. Why: isShown watches an element without a callback. */
const idle = (): void => {};
/**
 * Returns true when element is on screen now, as the observer last told. The first call starts to watch element. It returns
 * false until the observer answers, one frame later.
 *
 * Why: a frame loop can ask this for an element that stays. It does not read offsetParent, which causes a layout.
 */
export const isShown = (element: Element | null | undefined): boolean => {
  if (!element) return false;
  const watch = watched.get(element);
  if (watch) return watch.on;
  onShown(element, idle);
  return false;
};

/** Counts the watched elements that show. It calls start() for the first and stop() after the last. Why: ShownTimer and ShownFrames share this count. */
abstract class WhileShown {
  private shownCount = 0;
  private running = false;
  /** Runs while element shows (and while each other watched element shows). Returns an unwatch. */
  watch(element: Element): () => void {
    return onShown(element, (on) => { this.shownCount += on ? 1 : -1; this.sync(); });
  }
  /** True while the work runs. */
  get active(): boolean { return this.running; }
  /** Starts or stops the work from the count. */
  private sync(): void {
    if (this.shownCount > 0 && !this.running) { this.running = true; this.start(); }
    else if (this.shownCount <= 0 && this.running) { this.running = false; this.stop(); }
  }
  protected abstract start(): void;
  protected abstract stop(): void;
}

/**
 * Runs setInterval(function, milliseconds) while one or more watched elements show. function runs at once when one comes on screen. A tick
 * when a click or a key waits for the page is skipped (#75: a poll in the frame of a click delays its paint); the
 * next tick comes `milliseconds` later. Why: the polls of the racks and views.
 */
export class ShownTimer extends WhileShown {
  private timer = 0;
  constructor(private milliseconds: number, private work: () => void) { super(); }
  /** One tick of the interval. Why: it runs function only when no click or key waits (#75). */
  private tick = (): void => { if (!inputPending()) this.work(); };
  protected start(): void { this.work(); this.timer = window.setInterval(this.tick, this.milliseconds); }
  protected stop(): void { window.clearInterval(this.timer); this.timer = 0; }
}

/**
 * The time in milliseconds above which a frame is slow. The loop then writes one warning in the console, with the element.
 *
 * Why: a trace showed two frames of 1.5 s from a loop that it could not name (#70).
 */
const SLOW_FRAME_MILLISECONDS = 50;
/** Runs a requestAnimationFrame loop while one or more watched elements show. Why: the meters and needles move each frame. */
export class ShownFrames extends WhileShown {
  private frameRequest = 0;
  private told = false;
  private firstElement: Element | null = null;
  constructor(private work: (now: number) => void) { super(); }
  /** Watches element, and keeps the first element for the slow-frame warning. */
  watch(element: Element): () => void { this.firstElement ??= element; return super.watch(element); }
  /** Runs one frame and measures it. */
  private frame = (now: number): void => {
    this.frameRequest = requestAnimationFrame(this.frame);
    const startedAt = performance.now();
    this.work(now);
    const milliseconds = performance.now() - startedAt;
    if (milliseconds > SLOW_FRAME_MILLISECONDS && !this.told) {
      this.told = true;
      const element = this.firstElement, what = element ? `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${element.classList.length ? `.${[...element.classList].join('.')}` : ''}` : '?';
      console.warn(`XTM: a frame of ${this.work.name || 'a loop'} on ${what} took ${milliseconds.toFixed(0)} ms (budget 4 ms)`, element);
    }
  };
  protected start(): void { runningFrames.add(this); if (!paused) this.resume(); }
  protected stop(): void { runningFrames.delete(this); this.halt(); }
  /** Asks for the next frame. Why: the start of the loop, and its return after a pause. */
  resume(): void { if (!this.frameRequest) this.frameRequest = requestAnimationFrame(this.frame); }
  /** Takes the asked frame back. Why: the stop of the loop, and a pause. */
  halt(): void { cancelAnimationFrame(this.frameRequest); this.frameRequest = 0; }
}

/** The frame loops whose elements show now. Why: a pause stops these, and the end of the pause starts them again. */
const runningFrames = new Set<ShownFrames>();
/** True while every frame loop is paused. */
let paused = false;
/**
 * Pauses or continues every `ShownFrames` loop of the page. The timers (`ShownTimer`) and `onShown` are not touched:
 * nothing is told that it is hidden, so the values are right when the drawing returns.
 *
 * Why: DARK (XTM issue 448) draws nothing, but the page is not hidden: a hidden page also stops work that must go on.
 */
export function pauseFrames(pause: boolean): void {
  if (pause === paused) return;
  paused = pause;
  runningFrames.forEach((loop) => (pause ? loop.halt() : loop.resume()));
}
/** True while the frame loops are paused. Why: the main frame loop and the loudness view ask it before they draw. */
export const framesPaused = (): boolean => paused;

/** Runs function each `milliseconds` while element shows, and at once when it comes. Returns a stop. Why: most racks poll with one element. */
export const shownEvery = (element: Element, milliseconds: number, work: () => void): (() => void) => new ShownTimer(milliseconds, work).watch(element);
/** Runs function each frame while element shows. Returns a stop. Why: most meters animate with one element. */
export const shownFrames = (element: Element, work: (now: number) => void): (() => void) => new ShownFrames(work).watch(element);

/**
 * Sets a CSS (Cascading Style Sheets) custom property only when its value changes.
 *
 * Why: the user asked for it (user, 2026-12-04: "Don't draw what we don't need to see over and over"). A frame loop
 * that writes the same value then causes no style or layout work.
 */
export const putVariable = (element: HTMLElement | SVGElement, name: string, value: string): void => { if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value); };
/**
 * Writes text into the existing text node of the element (its data), not into a new node. It writes only when the
 * text changes.
 *
 * Why: textContent = … inserts a node. An insertion starts each :has() above it, and the page calculates its styles
 * again each frame (30 % of the CPU (Central Processing Unit)).
 */
export const putText = (element: Element, text: string): void => {
  const firstChild = element.firstChild;
  if (firstChild && firstChild === element.lastChild && firstChild.nodeType === 3) { if ((firstChild as Text).data !== text) (firstChild as Text).data = text; }
  else if (element.textContent !== text) element.textContent = text;
};
/** Sets an attribute only when its value changes. Why: the same as putVariable, for attributes. */
export const putAttribute = (element: Element, name: string, value: string): void => { if (element.getAttribute(name) !== value) element.setAttribute(name, value); };
