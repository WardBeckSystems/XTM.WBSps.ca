/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lazy (user, 2026-12-04: "be LAZY … if not on screen … not consuming things"): work that runs only while an
 * element is on screen and the browser tab is showing. Nothing is polled to find out: an IntersectionObserver says
 * when an element comes on screen or goes (a view not shown is display: none, so it never intersects), and
 * visibilitychange when the browser tab hides. Things start when shown and stop when hidden.
 *
 *   onShown(el, fn)            fn(true | false) as el comes and goes; returns an unsubscribe
 *   isShown(el)                the last word for el (false until the observer has spoken; the first ask watches it)
 *   new ShownTimer(ms, fn)     an interval running while ANY of the elements it watches shows (fn at once on show)
 *   new ShownFrames(fn)        a requestAnimationFrame loop, the same
 *   shownEvery / shownFrames   one element's timer / frame loop
 */

type Fn = (shown: boolean) => void;
interface Watch { seen: boolean; on: boolean; fns: Set<Fn> }

const watched = new Map<Element, Watch>();
let page = typeof document === 'undefined' ? true : !document.hidden;

const settle = (w: Watch): void => {
  const on = w.seen && page;
  if (on === w.on) return;
  w.on = on;
  w.fns.forEach((fn) => fn(on));
};

let io: IntersectionObserver | null = null;
const observer = (): IntersectionObserver => {
  if (io) return io;
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const w = watched.get(e.target);
      if (!w) continue;
      w.seen = e.isIntersecting;
      settle(w);
    }
  });
  document.addEventListener('visibilitychange', () => {
    page = !document.hidden;
    watched.forEach(settle);
  });
  return io;
};

/** A redraw for news that can wait: fn now if el is on screen, else once when it next shows, however many came while
 *  it was hidden (#66: every hidden rack redrew on each poll of the racks, and all of them as a view opened). */
export function drawWhenShown(el: Element, fn: () => void): () => void {
  let owed = false;
  onShown(el, (on) => { if (on && owed) { owed = false; fn(); } });
  return () => { if (isShown(el)) { owed = false; fn(); } else owed = true; };
}

/** fn(true) when el comes on screen (and the browser tab shows), fn(false) when it goes. Returns an unsubscribe
 *  (which says fn(false) first, if el was showing, so counts kept on it stay right). */
export function onShown(el: Element, fn: Fn): () => void {
  let w = watched.get(el);
  if (!w) {
    w = { seen: false, on: false, fns: new Set() };
    watched.set(el, w);
    observer().observe(el);
  }
  w.fns.add(fn);
  if (w.on) fn(true);
  const me = w;
  return () => {
    if (!me.fns.delete(fn)) return;
    if (me.on) fn(false);
    if (!me.fns.size) { watched.delete(el); io?.unobserve(el); }
  };
}

const idle = (): void => {};
/** Whether el is on screen now, as the observer last said. The first ask starts watching el (false until the observer
 *  speaks, a frame later), so a frame loop can ask this of an element that lasts instead of reading offsetParent. */
export const isShown = (el: Element | null | undefined): boolean => {
  if (!el) return false;
  const w = watched.get(el);
  if (w) return w.on;
  onShown(el, idle);
  return false;
};

/** Counts the watched elements that show; start() on the first, stop() after the last */
abstract class WhileShown {
  private n = 0;
  private running = false;
  /** Run while el shows (as well as any other element watched); returns an unwatch */
  watch(el: Element): () => void {
    return onShown(el, (on) => { this.n += on ? 1 : -1; this.sync(); });
  }
  get active(): boolean { return this.running; }
  private sync(): void {
    if (this.n > 0 && !this.running) { this.running = true; this.start(); }
    else if (this.n <= 0 && this.running) { this.running = false; this.stop(); }
  }
  protected abstract start(): void;
  protected abstract stop(): void;
}

/** setInterval(fn, ms) while any watched element shows; fn runs at once when one comes on screen */
export class ShownTimer extends WhileShown {
  private t = 0;
  constructor(private ms: number, private fn: () => void) { super(); }
  protected start(): void { this.fn(); this.t = window.setInterval(this.fn, this.ms); }
  protected stop(): void { window.clearInterval(this.t); this.t = 0; }
}

/** A frame over this (ms) says so once, in the console, with what it draws (#70: a trace held two 1.5 s frames from
 *  a loop it could not name) */
const SLOW_FRAME_MS = 50;
/** A requestAnimationFrame loop while any watched element shows */
export class ShownFrames extends WhileShown {
  private raf = 0;
  private told = false;
  private el: Element | null = null;
  constructor(private fn: (now: number) => void) { super(); }
  watch(el: Element): () => void { this.el ??= el; return super.watch(el); }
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

/** One element's interval: fn every ms while el shows (and at once when it comes). Returns a stop. */
export const shownEvery = (el: Element, ms: number, fn: () => void): (() => void) => new ShownTimer(ms, fn).watch(el);
/** One element's frame loop: fn each frame while el shows. Returns a stop. */
export const shownFrames = (el: Element, fn: (now: number) => void): (() => void) => new ShownFrames(fn).watch(el);

/** "Don't draw what we don't need to see over and over" (user, 2026-12-04): writes that do nothing when the value is
 *  already there, so a frame loop writing the same thing costs no style or layout work. */
export const putVar = (el: HTMLElement | SVGElement, name: string, v: string): void => { if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v); };
/** Text written into the element's own text node (its data), not a new node: textContent = … inserts a node, and an
 *  insertion sets off every :has() above it (a style recalculation of the page each frame: 30 % of the CPU) */
export const putText = (el: Element, v: string): void => {
  const t = el.firstChild;
  if (t && t === el.lastChild && t.nodeType === 3) { if ((t as Text).data !== v) (t as Text).data = v; }
  else if (el.textContent !== v) el.textContent = v;
};
export const putAttr = (el: Element, name: string, v: string): void => { if (el.getAttribute(name) !== v) el.setAttribute(name, v); };
