/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The API (Application Programming Interface) hover: a card that shows how to operate a control through the Audio Tap.
 *
 * Why: the user asked for it (user, 2026-12-04: "when a user hovers too much over a fader or control … the device or
 * module starts selling itself and the API capabilities it has, the values and so on"; "the nerd information on how to
 * control it"). Keep the pointer on a control for a short time, and a card opens next to it. The card shows the
 * module, the control, its value and range, the call that sets it on the Audio Tap (the endpoint, the JSON (JavaScript Object Notation), a curl
 * line to copy), and the GET that reads it back.
 *
 * Why it is a separate file: it is a shell library (docs/DOCUMENTATION.md §4). The module faces import it. The lens,
 * the text and the card are the steps of one hover and share one state (hide() clears all of them), so they stay in
 * one file. Used by: most module faces (`web/index.ts`), the XTM (Ward-Beck XTM console) racks, xtm-face-api.ts and params-api-card.ts.
 *
 * Resolvers:
 * - Each rack tells what its controls are with registerApiHover(resolver). The first resolver that answers is used.
 * - When no rack's resolver answers, the fallbacks answer (registerApiFallback). params-api-card.ts gives each control
 *   of each rack a card from the Tap's parameter registry (/api/params). Thus each rack has a card.
 *
 * The steps of a hover (user, 2026-12-06: "first is hover... glows... then it should get larger for the user so they can
 * read it better... a zoom in, then after the alternate text, then below all that the API call out window"):
 * 1. At once: the control glows (the legend colour of the theme).
 * 2. After ZOOM_MILLISECONDS: a lens shows the control and the controls around it at 5 × (user: "I LOVE the zoom … extended to
 *    all the buttons around it … like 3 X the size"). This is for targets smaller than 1/20 of the window: keys, knobs,
 *    meters, screens. Nothing under it moves. The lens is live (user: "when mouse over the animation should scale up as
 *    well"): canvases, needles, lamps and words follow the real ones in each frame. A target too big for 5 × (a meter:
 *    user, "hover over should 10X these") gets a loupe: 10 × the area under the pointer, which follows the pointer.
 * 3. After TEXT_MILLISECONDS: the alternate text (title or aria-label), in large text, in a card under the control. The browser's own
 *    tooltip does not show.
 * 4. After API_MILLISECONDS: the API call-out comes below the text (when a rack tells what the control is). The card moves so
 *    that its COPY CURL key is under the pointer. A click copies the line. When the pointer leaves the key, the card closes.
 *
 * Each control with a title or a rack's resolver gets these steps. A whole module (larger than a control) only glows
 * and shows its text.
 */

/** What a resolver tells about a control. Why: the card shows these fields. */
import { tapBase } from '../core/tap-base';
export interface ApiTarget {
  /** The module: "POD16 AutoFader", "M462A Equalizer" … */
  module: string;
  /** One line about what the module does (optional). */
  does?: string;
  /** The control: "FADE TIME", "INPUT 2" … */
  control: string;
  /** The value now, as the face shows it. */
  value: string;
  /** The range: "0.01 … 2 s", "log | cross | v" … */
  range?: string;
  /** The call that sets it. LOCAL: the control is in this page (the browser's own audio), and no TAP call sets it. */
  method: 'POST' | 'GET' | 'LOCAL';
  path: string;
  body?: Record<string, unknown>;
  /** Where to read it back: the GET path, then the field. */
  read?: string;
  /**
   * For a control in the page: the call that does the same, to type in the browser's console (window.xtmWebRouter,
   * window.xtmCtx).
   */
  javascript?: string;
  /** Its parameter in the Tap's registry ("faders/3/level"). It is also an IS-07 tally and an IS-12 object of that path. */
  parameter?: string;
  /** The last changes of the parameter (REWINDLE, rewindle.ts), newest first: "-12 → -6 decibels  14:02:11  xtm#3f2c". */
  history?: string[];
}

/** Gives the ApiTarget of an element, or null when the element is not one of its controls. */
export type ApiResolver = (element: Element) => ApiTarget | null;

/** The address of the Tap in the curl lines. */
const DAEMON = tapBase();
/** The times of the steps (zoom, alternate text, API call-out), in milliseconds after the pointer comes. */
const ZOOM_MILLISECONDS = 600, TEXT_MILLISECONDS = 3000, API_MILLISECONDS = 4500;
/**
 * The localStorage key of the magnifier (step 2). The magnifier is off until SETTINGS turns it on (Display for
 * Meters → Magnifier). Why: user, 2026-12-08: "shut off the magnifier", "should be a setting to re enable".
 */
const LENS_KEY = 'xtm.hoverLens';
/** True when the magnifier is on. */
let lensOn = (() => { try { return localStorage.getItem(LENS_KEY) === '1'; } catch { return false; } })();
/** Connects the #chkHoverLens check box to lensOn, one time. Why: the drawer can be in the page later than this file. */
function wireLensSetting(): void {
  const checkbox = document.getElementById('chkHoverLens') as HTMLInputElement | null;
  if (!checkbox || checkbox.dataset.wired) return;
  checkbox.dataset.wired = '1';
  checkbox.checked = lensOn;
  checkbox.addEventListener('change', () => { lensOn = checkbox.checked; try { localStorage.setItem(LENS_KEY, lensOn ? '1' : '0'); } catch { /* A private window. */ } });
}

/** The resolvers of the racks. */
const resolvers: ApiResolver[] = [];
/** The fallbacks. They answer only when no rack's resolver answers for the element or any of its parents. */
const fallbacks: ApiResolver[] = [];
/** True after install(). */
let installed = false;
let timer = 0;
/** The timers of the steps. */
const timers: number[] = [];
/** The control in its steps, and its title, removed so that the browser does not show its own tooltip. */
let lit: HTMLElement | null = null;
let heldTitle: string | null = null;
/** The titles of its parents, also removed. Why: a module's own title shows as a browser tooltip over the lens. */
const heldUp: [Element, string][] = [];
/** The lens element, or null. */
let lens: HTMLElement | null = null;
/** The lens: its magnification and its size in pixels. */
// 5 × (user, 2026-12-06: "larger": the zoom, not the lens).
const LENS_MAGNIFICATION = 5, LENS_PIXELS = 420;
/** The loupe over a big target (the face of a meter): its magnification and its size in pixels. */
const LOUPE_MAGNIFICATION = 10, LOUPE_PIXELS = 520;
/** The pointer position, the frame request of the live lens, and the function that moves the loupe with the pointer. */
let pointerHorizontal = 0, pointerVertical = 0, live = 0;
let follow: ((horizontalPosition: number, verticalPosition: number) => void) | null = null;
/** The card element, or null. */
let card: HTMLElement | null = null;
/** The element in its steps now, or null. */
let over: Element | null = null;

/** Escapes text for HTML (HyperText Markup Language). Why: titles and values go into innerHTML. */
const escapeMarkup = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** Adds a rack's resolver and installs the listeners. Why: each rack tells the card what its controls are. */
export function registerApiHover(resolver: ApiResolver): void {
  resolvers.push(resolver);
  install();
}

/**
 * Adds a fallback resolver. It answers only when no rack's resolver answers for the element or any parent.
 * Why: params-api-card.ts gives a card to each control that has no rack resolver.
 */
export function registerApiFallback(resolver: ApiResolver): void {
  fallbacks.push(resolver);
  install();
}

/** Gives the first answer for `el` or its parents: first the rack resolvers, then the fallbacks. */
function resolve(element: Element): { at: Element; target: ApiTarget } | null {
  for (const list of [resolvers, fallbacks]) {
    for (let ancestor: Element | null = element; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      for (const resolver of list) {
        const found = resolver(ancestor);
        if (found) return { at: ancestor, target: found };
      }
    }
  }
  return null;
}

/** Gives the curl line of a target ('' for LOCAL). Why: the COPY CURL key copies it. */
function curl(target: ApiTarget): string {
  if (target.method === 'LOCAL') return '';
  return target.method === 'GET'
    ? `curl ${DAEMON}${target.path}`
    : `curl -X POST ${DAEMON}${target.path} -H 'Content-Type: application/json' -d '${JSON.stringify(target.body ?? {})}'`;
}

/** Removes the card and the lens, stops the timers and puts back the removed titles. Why: each step ends here. */
function hide(): void {
  clearTimeout(timer);
  timers.splice(0).forEach(clearTimeout);
  card?.remove();
  card = null;
  lens?.remove();
  lens = null;
  cancelAnimationFrame(live);
  follow = null;
  heldUp.splice(0).forEach(([titledElement, title]) => titledElement.setAttribute('title', title));
  if (lit) {
    lit.classList.remove('hv-glow', 'hv-zoom');
    lit.style.removeProperty('--hv-scale');
    if (heldTitle !== null) lit.setAttribute('title', heldTitle);
  }
  lit = null;
  heldTitle = null;
}

/** Gives the text of a control: its title, else its aria-label. */
const alternativeTextOf = (element: Element) => (element.getAttribute('title') || element.getAttribute('aria-label') || '').trim();

/** The big targets that are meters (the meter bridge). They get the loupe, though they are too big for the lens. */
const METERS = '.xtm-master-panel, [data-hv-loupe]';

/**
 * Shows the lens: a copy of the control and the controls around it, at LENS_MAGNIFICATION, with the control at its centre, over
 * the page.
 *
 * Why: step 2 of the hover. The lens takes no pointer events: the pointer stays on the real control, and a move to
 * the next control moves the lens. The copy keeps its place in the page structure (its ancestors copied shallow, with
 * display: contents), so that all the theme rules still apply. The canvases are painted from the real ones.
 */
function showLens(at: HTMLElement): void {
  const bounds = at.getBoundingClientRect();
  // Large enough for the whole control at 3 × (a meter is wider than a key), but never larger than the window.
  const whole = Math.min(Math.max(LENS_PIXELS, Math.max(bounds.width, bounds.height) * LENS_MAGNIFICATION * 1.3), 900, innerWidth - 8, innerHeight - 8);
  // LENS_MAGNIFICATION when the whole control fits. When it is too big (the face of a meter), use the loupe: LOUPE_MAGNIFICATION at the pointer.
  const loupe = at.matches(METERS) || (whole * 0.85) / Math.max(1, bounds.width, bounds.height) < LENS_MAGNIFICATION;
  const box = loupe ? Math.min(LOUPE_PIXELS, innerWidth - 8, innerHeight - 8) : whole;
  const magnification = loupe ? LOUPE_MAGNIFICATION : LENS_MAGNIFICATION, need = box / magnification;
  const inside = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value));
  const cx = loupe ? inside(pointerHorizontal, bounds.left, bounds.right) : bounds.left + bounds.width / 2, centerVertical = loupe ? inside(pointerVertical, bounds.top, bounds.bottom) : bounds.top + bounds.height / 2;
  // Find the smallest ancestor that holds the area that the lens shows.
  let source: Element = at;
  while (source.parentElement && source.parentElement !== document.body) {
    const sourceBounds = source.getBoundingClientRect();
    if (sourceBounds.width >= need * 1.5 && sourceBounds.height >= need * 1.5) break;
    source = source.parentElement;
  }
  // Copy an HTML box. An SVG (Scalable Vector Graphics) element has no layout size of its own.
  while (!(source instanceof HTMLElement) && source.parentElement) source = source.parentElement;
  if (!(source instanceof HTMLElement)) return;
  const sourceBounds = source.getBoundingClientRect();
  at.setAttribute('data-hv-at', '');
  const copy = source.cloneNode(true) as HTMLElement;
  at.removeAttribute('data-hv-at');
  // What the page hides stays hidden in the copy. A rule by id (APK.audio's #pod22Wrap { display: none }, the XTM-4
  // meters drawn hidden in #visualizerStage with opacity 0) does not apply when the ids are removed (user, 2026-12-06:
  // "i see some xtm 4 and pod 22").
  const hide = (real: Element, twin: Element) => {
    const cs = getComputedStyle(real);
    if (cs.display === 'none') { (twin as HTMLElement).style.setProperty('display', 'none', 'important'); return; }
    // Hidden but in place: opacity 0 keeps its space, so the copy keeps it too.
    if (cs.opacity === '0') { (twin as HTMLElement).style.setProperty('visibility', 'hidden', 'important'); return; }
    if (cs.visibility === 'hidden') (twin as HTMLElement).style.setProperty('visibility', 'hidden', 'important');
    for (let childIndex = 0; childIndex < real.children.length; childIndex++) if (twin.children[childIndex]) hide(real.children[childIndex], twin.children[childIndex]);
  };
  hide(source, copy);
  copy.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
  const reals = source.querySelectorAll('canvas'), fakes = copy.querySelectorAll('canvas');
  const paint = () => reals.forEach((real, childIndex) => {
    const fake = fakes[childIndex];
    if (!fake) return;
    if (fake.width !== real.width || fake.height !== real.height) { fake.width = real.width; fake.height = real.height; }
    try { const graphics = fake.getContext('2d'); graphics?.clearRect(0, 0, fake.width, fake.height); graphics?.drawImage(real, 0, 0); } catch { /* A tainted canvas. */ }
  });
  paint();
  // Keep the rest live: when the page changes a needle's transform, a lamp's class or a screen's words, the copy follows.
  const hidden = new Set<Element>();
  copy.querySelectorAll('[style*="important"]').forEach((element) => hidden.add(element));
  const realAll = [source, ...source.querySelectorAll('*')], twinAll = [copy, ...copy.querySelectorAll('*')];
  const pairs = realAll.map((element, childIndex) => [element, twinAll[childIndex]] as const).slice(1).filter(([, twin]) => twin && !hidden.has(twin) && !(twin instanceof HTMLCanvasElement));
  const sync = () => {
    for (const [element, twin] of pairs) {
      const transform = element.getAttribute('transform');
      if (transform !== twin.getAttribute('transform')) { if (transform === null) twin.removeAttribute('transform'); else twin.setAttribute('transform', transform); }
      const st = element.getAttribute('style') ?? '';
      if (st !== (twin.getAttribute('style') ?? '')) twin.setAttribute('style', st);
      const cl = element.getAttribute('class') ?? '';
      if (cl !== (twin.getAttribute('class') ?? '')) twin.setAttribute('class', cl);
      if (!element.firstElementChild && element.textContent !== twin.textContent) twin.textContent = element.textContent;
    }
  };
  let frame = 0;
  const tick = () => { if (!lens) return; paint(); if (++frame % 2 === 0) sync(); live = requestAnimationFrame(tick); };
  cancelAnimationFrame(live);
  live = requestAnimationFrame(tick);
  // The rack can be drawn smaller than its layout (the rack-ratio zoom). Copy at layout size and include that ratio.
  const scale = sourceBounds.width / Math.max(1, source.offsetWidth), zoom = magnification * scale;
  Object.assign(copy.style, { position: 'absolute', margin: '0', width: `${source.offsetWidth}px`, height: `${source.offsetHeight}px`,
    transform: `scale(${zoom})`, scale: 'none', zoom: '1' });
  // Copy the ancestors (shallow), so that the theme's selectors match.
  let inner: HTMLElement = copy;
  for (let ancestor = source.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
    const shell = ancestor.cloneNode(false) as HTMLElement;
    shell.removeAttribute('id');
    shell.style.display = 'contents';
    shell.appendChild(inner);
    inner = shell;
  }
  lens = document.createElement('div');
  lens.className = 'hv-lens';
  const left = Math.min(Math.max(4, cx - box / 2), innerWidth - box - 4), top = Math.min(Math.max(4, centerVertical - box / 2), innerHeight - box - 4);
  Object.assign(lens.style, { left: `${left}px`, top: `${top}px`, width: `${box}px`, height: `${box}px` });
  // Put the control's point in the copy (layout pixels) where the control is. Then the lens centres it.
  const ox = (cx - sourceBounds.left) / scale, originVertical = (centerVertical - sourceBounds.top) / scale;
  copy.style.transformOrigin = `${ox}px ${originVertical}px`;
  copy.style.left = `${cx - left - ox}px`;
  copy.style.top = `${centerVertical - top - originVertical}px`;
  copy.style.translate = `${box / 2 - (cx - left)}px ${box / 2 - (centerVertical - top)}px`;

  lens.appendChild(inner);
  document.body.appendChild(lens);
  // Measure, do not calculate: the racks are zoomed and transformed. Move the copied control to the middle.
  const twin = copy.matches('[data-hv-at]') ? copy : copy.querySelector('[data-hv-at]');
  let me = twin?.getBoundingClientRect();
  // Make it exactly X times the size on the screen.
  if (me && me.width > 0 && Math.abs(me.width / bounds.width - magnification) / magnification > 0.05) {
    copy.style.transform = `scale(${(zoom * magnification * bounds.width) / me.width})`;
    me = twin!.getBoundingClientRect();
  }
  if (!me) return;
  // Move the point of interest (the middle of the control; for the loupe, the pointer) to the middle of the lens.
  const aim = (horizontalPosition: number, verticalPosition: number) => {
    const twinBounds = twin!.getBoundingClientRect(), twinScale = twinBounds.width / Math.max(1, bounds.width);
    const dx = left + box / 2 - (twinBounds.left + (horizontalPosition - bounds.left) * twinScale), offsetVertical = top + box / 2 - (twinBounds.top + (verticalPosition - bounds.top) * twinScale);
    const [translateHorizontal, ty] = (copy.style.translate || '0px 0px').split(' ').map(parseFloat);
    copy.style.translate = `${(translateHorizontal || 0) + dx}px ${(ty || 0) + offsetVertical}px`;
  };
  aim(cx, centerVertical);
  if (loupe) follow = (horizontalPosition, verticalPosition) => aim(inside(horizontalPosition, bounds.left, bounds.right), inside(verticalPosition, bounds.top, bounds.bottom));
}

/**
 * Moves the card next to the lens, or under the control when there is no lens.
 * Why: the card must never cover the lens or the control. It stays in the window.
 */
function place(at: Element): void {
  if (!card) return;
  const bounds = at.getBoundingClientRect(), cardWidth = card.offsetWidth, cardHeight = card.offsetHeight;
  // Next to the lens when it shows (the card never covers the lens). Else under the control.
  const lensBounds = lens?.getBoundingClientRect();
  if (lensBounds) {
    const cardLeft = lensBounds.right + 10 + cardWidth <= innerWidth - 4 ? lensBounds.right + 10 : Math.max(4, lensBounds.left - cardWidth - 10);
    card.style.left = `${cardLeft}px`;
    card.style.top = `${Math.min(Math.max(4, lensBounds.top), innerHeight - cardHeight - 4)}px`;
    return;
  }
  let cardLeft = bounds.left + bounds.width / 2 - cardWidth / 2, verticalPosition = bounds.bottom + 10;
  cardLeft = Math.min(Math.max(4, cardLeft), innerWidth - cardWidth - 4);
  if (verticalPosition + cardHeight > innerHeight - 4) verticalPosition = Math.max(4, bounds.top - cardHeight - 10);
  card.style.left = `${cardLeft}px`;
  card.style.top = `${verticalPosition}px`;
}
/** Adds the alternate text in large text to the top of the card (step 3). Why: the user reads what the control is. */
function showText(at: Element, text: string): void {
  if (!text) return;
  if (!card) {
    card = document.createElement('div');
    card.className = 'api-hover';
    card.setAttribute('role', 'tooltip');
    card.addEventListener('pointerleave', (pointerEvent) => { if (!at.contains(pointerEvent.relatedTarget as Node)) { over = null; hide(); } });
    document.body.appendChild(card);
  }
  card.insertAdjacentHTML('afterbegin', `<div class="hv-alt">${escapeMarkup(text)}</div>`);
  place(at);
}

/** Adds the API call-out to the card (step 4) and moves the COPY key under the pointer. Why: the user copies the call. */
function show(at: Element, target: ApiTarget): void {
  if (!card) {
    card = document.createElement('div');
    card.className = 'api-hover';
    card.setAttribute('role', 'tooltip');
    document.body.appendChild(card);
  }
  const command = curl(target);
  const api = document.createElement('div');
  api.className = 'hv-api';
  card.append(api);
  api.innerHTML = `
    <div class="api-hover-mod">${escapeMarkup(target.module)}</div>
    ${target.does ? `<div class="api-hover-does">${escapeMarkup(target.does)}</div>` : ''}
    <div class="api-hover-row"><span>${escapeMarkup(target.control)}</span><b>${escapeMarkup(target.value)}</b></div>
    ${target.range ? `<div class="api-hover-range">${escapeMarkup(target.range)}</div>` : ''}
    ${target.method === 'LOCAL'
      ? `<div class="api-hover-api"><span class="api-hover-verb">IN THE PAGE</span> ${escapeMarkup(target.path)}</div>`
      : `<div class="api-hover-api"><span class="api-hover-verb">${target.method}</span> ${escapeMarkup(target.path)}</div>`}
    ${target.body ? `<pre class="api-hover-json">${escapeMarkup(JSON.stringify(target.body, null, 1))}</pre>` : ''}
    ${target.read ? `<div class="api-hover-read">read back: GET ${escapeMarkup(target.read)}</div>` : ''}
    ${target.parameter ? `<div class="api-hover-read">parameter ${escapeMarkup(target.parameter)}: IS-07 tally, IS-12 object, POST /api/params {"path", "value"}</div>` : ''}
    ${target.history?.length ? `<div class="api-hover-read">last changes (Ctrl+Z undoes yours):</div>${target.history.map((range) => `<div class="api-hover-range">${escapeMarkup(range)}</div>`).join('')}` : ''}
    ${target.javascript ? `<div class="api-hover-read">in the browser's console:</div><pre class="api-hover-json">${escapeMarkup(target.javascript)}</pre>` : ''}
    ${command ? `<button type="button" class="api-hover-copy" title="${escapeMarkup(command)}">COPY CURL</button>`
      : target.javascript ? `<button type="button" class="api-hover-copy" title="${escapeMarkup(target.javascript)}">COPY JS</button>` : ''}`;
  api.querySelector('button')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(command || target.javascript || '').then(() => { const copyButton = api.querySelector('button'); if (copyButton) copyButton.textContent = 'COPIED'; });
  });
  card.addEventListener('pointerleave', (pointerEvent) => { if (!at.contains(pointerEvent.relatedTarget as Node)) { over = null; hide(); } });
  place(at);
  // The copy key comes under the pointer (user, 2026-12-09: "the mouse should be always on the copy curl button …
  // click and you have it, move and the window goes away"). Move the card so that the middle of the key is at the
  // pointer. When the pointer leaves the key, the card closes.
  const key = api.querySelector<HTMLElement>('.api-hover-copy');
  if (key) {
    const keyBounds = key.getBoundingClientRect();
    const anchorHorizontal = parseFloat(card.style.left) + pointerHorizontal - (keyBounds.left + keyBounds.width / 2), anchorVertical = parseFloat(card.style.top) + pointerVertical - (keyBounds.top + keyBounds.height / 2);
    card.style.left = `${Math.min(Math.max(4, anchorHorizontal), innerWidth - card.offsetWidth - 4)}px`;
    card.style.top = `${Math.min(Math.max(4, anchorVertical), innerHeight - card.offsetHeight - 4)}px`;
    key.addEventListener('pointerleave', () => { over = null; hide(); });
  }
}

/** Gives the element under the pointer that gets the steps: a rack's control (with api: true), else the nearest element with a text. */
function target(element: Element): { at: Element; api: boolean } | null {
  const hit = resolve(element);
  if (hit) return { at: hit.at, api: true };
  const titled = element.closest('[title], [aria-label]');
  return titled && titled !== document.body && !titled.closest('.api-hover') ? { at: titled, api: false } : null;
}

/** Installs the document listeners one time. Why: the first register call starts the hover. */
function install(): void {
  if (installed) return;
  installed = true;
  wireLensSetting();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireLensSetting, { once: true });
  document.addEventListener('pointerover', (pointerEvent) => {
    const element = pointerEvent.target as Element;
    if (card?.contains(element)) return;
    const hit = target(element);
    if (hit?.at === over) return;
    over = hit?.at ?? null;
    hide();
    if (!hit) return;
    const at = hit.at as HTMLElement;
    const bounds = at.getBoundingClientRect();
    // A control, not a whole module, gets the lens. A control is smaller than 1/20 of the window: a key, a knob, a
    // meter, a screen. A larger element only glows and shows its text.
    const small = bounds.width * bounds.height < (innerWidth * innerHeight) / 20 && bounds.height > 0 && bounds.width < innerWidth / 4;
    const text = alternativeTextOf(at);
    // 1. The control glows. Remove its title, so that the browser's own tooltip does not cover the steps.
    lit = at;
    at.classList.add('hv-glow');
    if (at.hasAttribute('title')) { heldTitle = at.getAttribute('title'); at.removeAttribute('title'); }
    for (let ancestor = at.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      const titleText = ancestor.getAttribute('title');
      if (titleText !== null) { heldUp.push([ancestor, titleText]); ancestor.removeAttribute('title'); }
    }
    const still = () => over === at && at.isConnected;
    // 2. The lens: the control and the controls around it.
    if (lensOn && (small || at.matches(METERS))) timers.push(window.setTimeout(() => { if (still()) showLens(at); }, ZOOM_MILLISECONDS));
    // 3. The alternate text, in large text, under the control.
    timers.push(window.setTimeout(() => { if (still()) showText(at, text); }, TEXT_MILLISECONDS));
    // 4. The API call-out under the text. Resolve it at that time, so that the value is current.
    if (hit.api) timers.push(window.setTimeout(() => {
      if (!still()) return;
      const now = resolve(at);
      if (now) show(at, now.target);
    }, API_MILLISECONDS));
  });
  document.addEventListener('pointermove', (pointerEvent) => { pointerHorizontal = pointerEvent.clientX; pointerVertical = pointerEvent.clientY; follow?.(pointerHorizontal, pointerVertical); }, { passive: true });
  document.addEventListener('pointerout', (pointerEvent) => {
    const to = pointerEvent.relatedTarget as Node | null;
    if (over && !over.contains(to) && !card?.contains(to)) { over = null; hide(); }
  });
  // A press on the control means work, not reading. Close the card.
  document.addEventListener('pointerdown', (pointerEvent) => { if (!card?.contains(pointerEvent.target as Node)) { over = null; hide(); } }, true);
  document.addEventListener('wheel', () => hide(), { passive: true, capture: true });
  addEventListener('keydown', (keyboardEvent) => { if (keyboardEvent.key === 'Escape') hide(); });
}
