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
 *   putVar / putText / putAttr Writes that do nothing when the value is already there.
 *
 * Why a separate file: all racks, views and module faces use the same lazy loops. Used by: src/app.ts, the views,
 * the feeds, the insert racks and almost all module faces (web/).
 */

import { inputPending } from '../app/after-paint';

/** A callback for a change of show state. */
type Fn = (shown: boolean) => void;
/** The state of one watched element: on screen (seen), on screen and tab showing (on), and its callbacks. */
interface Watch { seen: boolean; on: boolean; fns: Set<Fn>; box: Element }

/** All watched elements. */
const watched = new Map<Element, Watch>();
/** The watches of each observed box (a box serves itself and its display: contents wrappers). */
const byBox = new Map<Element, Set<Watch>>();
/**
 * Gives the element to observe for `el`: itself, or for a wrapper styled display: contents (inline), the nearest
 * parent with a box. Why: an element with no box never intersects, so its timers never ran (the LOUDSPEAKERS zones and
 * GEQ rack are such wrappers in one stage, XTM.WBSps.ca#139). The inline style only: no style recalc is forced.
 */
const boxOf = (el: Element): Element => {
  let b = el;
  while (b.parentElement && (b as HTMLElement).style?.display === 'contents') b = b.parentElement;
  return b;
};
/** True while the browser tab shows. */
let page = typeof document === 'undefined' ? true : !document.hidden;

/** Calculates the state of an element and calls its callbacks when the state changes. */
const settle = (w: Watch): void => {
  const on = w.seen && page;
  if (on === w.on) return;
  w.on = on;
  w.fns.forEach((fn) => fn(on));
};

/** The one IntersectionObserver of the page. */
let io: IntersectionObserver | null = null;
/** Gives the observer. The first call makes it and starts to listen for visibilitychange. Why: nothing runs until an element is watched. */
const observer = (): IntersectionObserver => {
  if (io) return io;
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      for (const w of byBox.get(e.target) ?? []) {
        w.seen = e.isIntersecting;
        settle(w);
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
export function drawWhenShown(el: Element, fn: () => void): () => void {
  let owed = false;
  onShown(el, (on) => { if (on && owed) { owed = false; fn(); } });
  return () => { if (isShown(el)) { owed = false; fn(); } else owed = true; };
}

/**
 * Calls function(true) when element comes on screen (and the browser tab shows), and function(false) when it goes.
 * Returns an unsubscribe. If element shows, the unsubscribe calls function(false) first, so that counts of shown elements stay
 * correct.
 *
 * Why: this is the base of all lazy work. The timers and the frame loops use it.
 */
export function onShown(el: Element, fn: Fn): () => void {
  let w = watched.get(el);
  if (!w) {
    w = { seen: false, on: false, fns: new Set(), box: boxOf(el) };
    watched.set(el, w);
    const set = byBox.get(w.box);
    if (set) { set.add(w); w.seen = [...set].some((o) => o.seen); settle(w); }
    else { byBox.set(w.box, new Set([w])); observer().observe(w.box); }
  }
  w.fns.add(fn);
  if (w.on) fn(true);
  const me = w;
  return () => {
    if (!me.fns.delete(fn)) return;
    if (me.on) fn(false);
    if (!me.fns.size) {
      watched.delete(el);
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
export const isShown = (el: Element | null | undefined): boolean => {
  if (!el) return false;
  const w = watched.get(el);
  if (w) return w.on;
  onShown(el, idle);
  return false;
};

/** Counts the watched elements that show. It calls start() for the first and stop() after the last. Why: ShownTimer and ShownFrames share this count. */
abstract class WhileShown {
  private n = 0;
  private running = false;
  /** Runs while element shows (and while each other watched element shows). Returns an unwatch. */
  watch(el: Element): () => void {
    return onShown(el, (on) => { this.n += on ? 1 : -1; this.sync(); });
  }
  /** True while the work runs. */
  get active(): boolean { return this.running; }
  /** Starts or stops the work from the count. */
  private sync(): void {
    if (this.n > 0 && !this.running) { this.running = true; this.start(); }
    else if (this.n <= 0 && this.running) { this.running = false; this.stop(); }
  }
  protected abstract start(): void;
  protected abstract stop(): void;
}

/**
 * Runs setInterval(function, milliseconds) while one or more watched elements show. function runs at once when one comes on screen. A tick
 * when a click or a key waits for the page is skipped (#75: a poll in the frame of a click delays its paint); the
 * next tick comes `ms` later. Why: the polls of the racks and views.
 */
export class ShownTimer extends WhileShown {
  private t = 0;
  constructor(private ms: number, private fn: () => void) { super(); }
  /** One tick of the interval. Why: it runs function only when no click or key waits (#75). */
  private tick = (): void => { if (!inputPending()) this.fn(); };
  protected start(): void { this.fn(); this.t = window.setInterval(this.tick, this.ms); }
  protected stop(): void { window.clearInterval(this.t); this.t = 0; }
}

/**
 * The time in milliseconds above which a frame is slow. The loop then writes one warning in the console, with the element.
 *
 * Why: a trace showed two frames of 1.5 s from a loop that it could not name (#70).
 */
const SLOW_FRAME_MS = 50;
/** Runs a requestAnimationFrame loop while one or more watched elements show. Why: the meters and needles move each frame. */
export class ShownFrames extends WhileShown {
  private raf = 0;
  private told = false;
  private el: Element | null = null;
  constructor(private fn: (now: number) => void) { super(); }
  /** Watches element, and keeps the first element for the slow-frame warning. */
  watch(el: Element): () => void { this.el ??= el; return super.watch(el); }
  /** Runs one frame and measures it. */
  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const t0 = performance.now();
    this.fn(now);
    const ms = performance.now() - t0;
    if (ms > SLOW_FRAME_MS && !this.told) {
      this.told = true;
      const e = this.el, what = e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.classList.length ? `.${[...e.classList].join('.')}` : ''}` : '?';
      console.warn(`XTM: a frame of ${this.fn.name || 'a loop'} on ${what} took ${ms.toFixed(0)} ms (budget 4 ms)`, e);
    }
  };
  protected start(): void { this.raf = requestAnimationFrame(this.frame); }
  protected stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }
}

/** Runs function each `ms` while element shows, and at once when it comes. Returns a stop. Why: most racks poll with one element. */
export const shownEvery = (el: Element, ms: number, fn: () => void): (() => void) => new ShownTimer(ms, fn).watch(el);
/** Runs function each frame while element shows. Returns a stop. Why: most meters animate with one element. */
export const shownFrames = (el: Element, fn: (now: number) => void): (() => void) => new ShownFrames(fn).watch(el);

/**
 * Sets a CSS (Cascading Style Sheets) custom property only when its value changes.
 *
 * Why: the user asked for it (user, 2026-12-04: "Don't draw what we don't need to see over and over"). A frame loop
 * that writes the same value then causes no style or layout work.
 */
export const putVar = (el: HTMLElement | SVGElement, name: string, v: string): void => { if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v); };
/**
 * Writes text into the existing text node of the element (its data), not into a new node. It writes only when the
 * text changes.
 *
 * Why: textContent = … inserts a node. An insertion starts each :has() above it, and the page calculates its styles
 * again each frame (30 % of the CPU (Central Processing Unit)).
 */
export const putText = (el: Element, v: string): void => {
  const t = el.firstChild;
  if (t && t === el.lastChild && t.nodeType === 3) { if ((t as Text).data !== v) (t as Text).data = v; }
  else if (el.textContent !== v) el.textContent = v;
};
/** Sets an attribute only when its value changes. Why: the same as putVar, for attributes. */
export const putAttr = (el: Element, name: string, v: string): void => { if (el.getAttribute(name) !== v) el.setAttribute(name, v); };
