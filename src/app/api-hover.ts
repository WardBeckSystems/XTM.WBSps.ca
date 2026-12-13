/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The API hover: a card that shows how to operate a control through the Audio Tap.
 *
 * Why: the user asked for it (user, 2026-12-04: "when a user hovers too much over a fader or control … the device or
 * module starts selling itself and the API capabilities it has, the values etc"; "the nerd information on how to
 * control it"). Keep the pointer on a control for a short time, and a card opens next to it. The card shows the
 * module, the control, its value and range, the call that sets it on the Audio Tap (the endpoint, the JSON, a curl
 * line to copy), and the GET that reads it back.
 *
 * Why it is a separate file: it is a shell library (docs/DOCUMENTATION.md §4). The module faces import it. The lens,
 * the text and the card are the steps of one hover and share one state (hide() clears all of them), so they stay in
 * one file. Used by: most module faces (`web/index.ts`), the XTM racks, xtm-face-api.ts and params-api-card.ts.
 *
 * Resolvers:
 * - Each rack tells what its controls are with registerApiHover(resolver). The first resolver that answers is used.
 * - When no rack's resolver answers, the fallbacks answer (registerApiFallback). params-api-card.ts gives each control
 *   of each rack a card from the Tap's parameter registry (/api/params). Thus each rack has a card.
 *
 * The steps of a hover (user, 2026-12-06: "first is hover... glows... then it should get larger for the user so they can
 * read it better... a zoom in, then after the alt text, then below all that the API call out window"):
 * 1. At once: the control glows (the legend colour of the theme).
 * 2. After ZOOM_MS: a lens shows the control and the controls around it at 5 × (user: "I LOVE the zoom … extended to
 *    all the buttons around it … like 3 X the size"). This is for targets smaller than 1/20 of the window: keys, knobs,
 *    meters, screens. Nothing under it moves. The lens is live (user: "when mouse over the animation should scale up as
 *    well"): canvases, needles, lamps and words follow the real ones in each frame. A target too big for 5 × (a meter:
 *    user, "hover over should 10X these") gets a loupe: 10 × the area under the pointer, which follows the pointer.
 * 3. After TEXT_MS: the alt text (title or aria-label), in large text, in a card under the control. The browser's own
 *    tooltip does not show.
 * 4. After API_MS: the API call-out comes below the text (when a rack tells what the control is). The card moves so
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
  js?: string;
  /** Its parameter in the Tap's registry ("faders/3/level"). It is also an IS-07 tally and an IS-12 object of that path. */
  param?: string;
  /** The last changes of the parameter (REWINDLE, rewindle.ts), newest first: "-12 → -6 dB  14:02:11  xtm#3f2c". */
  history?: string[];
}

/** Gives the ApiTarget of an element, or null when the element is not one of its controls. */
export type ApiResolver = (el: Element) => ApiTarget | null;

/** The address of the Tap in the curl lines. */
const DAEMON = tapBase();
/** The times of the steps (zoom, alt text, API call-out), in ms after the pointer comes. */
const ZOOM_MS = 600, TEXT_MS = 3000, API_MS = 4500;
/**
 * The localStorage key of the magnifier (step 2). The magnifier is off until SETTINGS turns it on (Display for
 * Meters → Magnifier). Why: user, 2026-12-08: "shut off the magnifier", "should be a setting to re enable".
 */
const LENS_KEY = 'xtm.hoverLens';
/** True when the magnifier is on. */
let lensOn = (() => { try { return localStorage.getItem(LENS_KEY) === '1'; } catch { return false; } })();
/** Connects the #chkHoverLens check box to lensOn, one time. Why: the drawer can be in the page later than this file. */
function wireLensSetting(): void {
  const chk = document.getElementById('chkHoverLens') as HTMLInputElement | null;
  if (!chk || chk.dataset.wired) return;
  chk.dataset.wired = '1';
  chk.checked = lensOn;
  chk.addEventListener('change', () => { lensOn = chk.checked; try { localStorage.setItem(LENS_KEY, lensOn ? '1' : '0'); } catch { /* A private window. */ } });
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
/** The lens: its magnification and its size in px. */
// 5 × (user, 2026-12-06: "larger": the zoom, not the lens).
const LENS_X = 5, LENS_PX = 420;
/** The loupe over a big target (the face of a meter): its magnification and its size in px. */
const LOUPE_X = 10, LOUPE_PX = 520;
/** The pointer position, the frame request of the live lens, and the function that moves the loupe with the pointer. */
let px = 0, py = 0, live = 0;
let follow: ((x: number, y: number) => void) | null = null;
/** The card element, or null. */
let card: HTMLElement | null = null;
/** The element in its steps now, or null. */
let over: Element | null = null;

/** Escapes text for HTML. Why: titles and values go into innerHTML. */
const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Adds a rack's resolver and installs the listeners. Why: each rack tells the card what its controls are. */
export function registerApiHover(r: ApiResolver): void {
  resolvers.push(r);
  install();
}

/**
 * Adds a fallback resolver. It answers only when no rack's resolver answers for the element or any parent.
 * Why: params-api-card.ts gives a card to each control that has no rack resolver.
 */
export function registerApiFallback(r: ApiResolver): void {
  fallbacks.push(r);
  install();
}

/** Gives the first answer for `el` or its parents: first the rack resolvers, then the fallbacks. */
function resolve(el: Element): { at: Element; t: ApiTarget } | null {
  for (const list of [resolvers, fallbacks]) {
    for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
      for (const r of list) {
        const t = r(e);
        if (t) return { at: e, t };
      }
    }
  }
  return null;
}

/** Gives the curl line of a target ('' for LOCAL). Why: the COPY CURL key copies it. */
function curl(t: ApiTarget): string {
  if (t.method === 'LOCAL') return '';
  return t.method === 'GET'
    ? `curl ${DAEMON}${t.path}`
    : `curl -X POST ${DAEMON}${t.path} -H 'Content-Type: application/json' -d '${JSON.stringify(t.body ?? {})}'`;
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
  heldUp.splice(0).forEach(([e, t]) => e.setAttribute('title', t));
  if (lit) {
    lit.classList.remove('hv-glow', 'hv-zoom');
    lit.style.removeProperty('--hv-scale');
    if (heldTitle !== null) lit.setAttribute('title', heldTitle);
  }
  lit = null;
  heldTitle = null;
}

/** Gives the text of a control: its title, else its aria-label. */
const altOf = (el: Element) => (el.getAttribute('title') || el.getAttribute('aria-label') || '').trim();

/** The big targets that are meters (the meter bridge). They get the loupe, though they are too big for the lens. */
const METERS = '.xtm-master-panel, [data-hv-loupe]';

/**
 * Shows the lens: a copy of the control and the controls around it, at LENS_X, with the control at its centre, over
 * the page.
 *
 * Why: step 2 of the hover. The lens takes no pointer events: the pointer stays on the real control, and a move to
 * the next control moves the lens. The copy keeps its place in the page structure (its ancestors copied shallow, with
 * display: contents), so that all the theme rules still apply. The canvases are painted from the real ones.
 */
function showLens(at: HTMLElement): void {
  const r = at.getBoundingClientRect();
  // Large enough for the whole control at 3 × (a meter is wider than a key), but never larger than the window.
  const whole = Math.min(Math.max(LENS_PX, Math.max(r.width, r.height) * LENS_X * 1.3), 900, innerWidth - 8, innerHeight - 8);
  // LENS_X when the whole control fits. When it is too big (the face of a meter), use the loupe: LOUPE_X at the pointer.
  const loupe = at.matches(METERS) || (whole * 0.85) / Math.max(1, r.width, r.height) < LENS_X;
  const box = loupe ? Math.min(LOUPE_PX, innerWidth - 8, innerHeight - 8) : whole;
  const X = loupe ? LOUPE_X : LENS_X, need = box / X;
  const inside = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const cx = loupe ? inside(px, r.left, r.right) : r.left + r.width / 2, cy = loupe ? inside(py, r.top, r.bottom) : r.top + r.height / 2;
  // Find the smallest ancestor that holds the area that the lens shows.
  let src: Element = at;
  while (src.parentElement && src.parentElement !== document.body) {
    const q = src.getBoundingClientRect();
    if (q.width >= need * 1.5 && q.height >= need * 1.5) break;
    src = src.parentElement;
  }
  // Copy an HTML box. An SVG element has no layout size of its own.
  while (!(src instanceof HTMLElement) && src.parentElement) src = src.parentElement;
  if (!(src instanceof HTMLElement)) return;
  const q = src.getBoundingClientRect();
  at.setAttribute('data-hv-at', '');
  const copy = src.cloneNode(true) as HTMLElement;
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
    for (let i = 0; i < real.children.length; i++) if (twin.children[i]) hide(real.children[i], twin.children[i]);
  };
  hide(src, copy);
  copy.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
  const reals = src.querySelectorAll('canvas'), fakes = copy.querySelectorAll('canvas');
  const paint = () => reals.forEach((c, i) => {
    const f = fakes[i];
    if (!f) return;
    if (f.width !== c.width || f.height !== c.height) { f.width = c.width; f.height = c.height; }
    try { const g = f.getContext('2d'); g?.clearRect(0, 0, f.width, f.height); g?.drawImage(c, 0, 0); } catch { /* A tainted canvas. */ }
  });
  paint();
  // Keep the rest live: when the page changes a needle's transform, a lamp's class or a screen's words, the copy follows.
  const hidden = new Set<Element>();
  copy.querySelectorAll('[style*="important"]').forEach((e) => hidden.add(e));
  const realAll = [src, ...src.querySelectorAll('*')], twinAll = [copy, ...copy.querySelectorAll('*')];
  const pairs = realAll.map((e, i) => [e, twinAll[i]] as const).slice(1).filter(([, t]) => t && !hidden.has(t) && !(t instanceof HTMLCanvasElement));
  const sync = () => {
    for (const [e, t] of pairs) {
      const tf = e.getAttribute('transform');
      if (tf !== t.getAttribute('transform')) { if (tf === null) t.removeAttribute('transform'); else t.setAttribute('transform', tf); }
      const st = e.getAttribute('style') ?? '';
      if (st !== (t.getAttribute('style') ?? '')) t.setAttribute('style', st);
      const cl = e.getAttribute('class') ?? '';
      if (cl !== (t.getAttribute('class') ?? '')) t.setAttribute('class', cl);
      if (!e.firstElementChild && e.textContent !== t.textContent) t.textContent = e.textContent;
    }
  };
  let frame = 0;
  const tick = () => { if (!lens) return; paint(); if (++frame % 2 === 0) sync(); live = requestAnimationFrame(tick); };
  cancelAnimationFrame(live);
  live = requestAnimationFrame(tick);
  // The rack can be drawn smaller than its layout (the rack-ratio zoom). Copy at layout size and include that ratio.
  const k = q.width / Math.max(1, src.offsetWidth), Z = X * k;
  Object.assign(copy.style, { position: 'absolute', margin: '0', width: `${src.offsetWidth}px`, height: `${src.offsetHeight}px`,
    transform: `scale(${Z})`, scale: 'none', zoom: '1' });
  // Copy the ancestors (shallow), so that the theme's selectors match.
  let inner: HTMLElement = copy;
  for (let a = src.parentElement; a && a !== document.body; a = a.parentElement) {
    const s = a.cloneNode(false) as HTMLElement;
    s.removeAttribute('id');
    s.style.display = 'contents';
    s.appendChild(inner);
    inner = s;
  }
  lens = document.createElement('div');
  lens.className = 'hv-lens';
  const left = Math.min(Math.max(4, cx - box / 2), innerWidth - box - 4), top = Math.min(Math.max(4, cy - box / 2), innerHeight - box - 4);
  Object.assign(lens.style, { left: `${left}px`, top: `${top}px`, width: `${box}px`, height: `${box}px` });
  // Put the control's point in the copy (layout px) where the control is. Then the lens centres it.
  const ox = (cx - q.left) / k, oy = (cy - q.top) / k;
  copy.style.transformOrigin = `${ox}px ${oy}px`;
  copy.style.left = `${cx - left - ox}px`;
  copy.style.top = `${cy - top - oy}px`;
  copy.style.translate = `${box / 2 - (cx - left)}px ${box / 2 - (cy - top)}px`;

  lens.appendChild(inner);
  document.body.appendChild(lens);
  // Measure, do not calculate: the racks are zoomed and transformed. Move the copied control to the middle.
  const twin = copy.matches('[data-hv-at]') ? copy : copy.querySelector('[data-hv-at]');
  let me = twin?.getBoundingClientRect();
  // Make it exactly X times the size on the screen.
  if (me && me.width > 0 && Math.abs(me.width / r.width - X) / X > 0.05) {
    copy.style.transform = `scale(${(Z * X * r.width) / me.width})`;
    me = twin!.getBoundingClientRect();
  }
  if (!me) return;
  // Move the point of interest (the middle of the control; for the loupe, the pointer) to the middle of the lens.
  const aim = (x: number, y: number) => {
    const m = twin!.getBoundingClientRect(), k2 = m.width / Math.max(1, r.width);
    const dx = left + box / 2 - (m.left + (x - r.left) * k2), dy = top + box / 2 - (m.top + (y - r.top) * k2);
    const [tx, ty] = (copy.style.translate || '0px 0px').split(' ').map(parseFloat);
    copy.style.translate = `${(tx || 0) + dx}px ${(ty || 0) + dy}px`;
  };
  aim(cx, cy);
  if (loupe) follow = (x, y) => aim(inside(x, r.left, r.right), inside(y, r.top, r.bottom));
}

/**
 * Moves the card next to the lens, or under the control when there is no lens.
 * Why: the card must never cover the lens or the control. It stays in the window.
 */
function place(at: Element): void {
  if (!card) return;
  const r = at.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
  // Next to the lens when it shows (the card never covers the lens). Else under the control.
  const l = lens?.getBoundingClientRect();
  if (l) {
    const x = l.right + 10 + w <= innerWidth - 4 ? l.right + 10 : Math.max(4, l.left - w - 10);
    card.style.left = `${x}px`;
    card.style.top = `${Math.min(Math.max(4, l.top), innerHeight - h - 4)}px`;
    return;
  }
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 10;
  x = Math.min(Math.max(4, x), innerWidth - w - 4);
  if (y + h > innerHeight - 4) y = Math.max(4, r.top - h - 10);
  card.style.left = `${x}px`;
  card.style.top = `${y}px`;
}
/** Adds the alt text in large text to the top of the card (step 3). Why: the user reads what the control is. */
function showText(at: Element, text: string): void {
  if (!text) return;
  if (!card) {
    card = document.createElement('div');
    card.className = 'api-hover';
    card.setAttribute('role', 'tooltip');
    card.addEventListener('pointerleave', (e) => { if (!at.contains(e.relatedTarget as Node)) { over = null; hide(); } });
    document.body.appendChild(card);
  }
  card.insertAdjacentHTML('afterbegin', `<div class="hv-alt">${esc(text)}</div>`);
  place(at);
}

/** Adds the API call-out to the card (step 4) and moves the COPY key under the pointer. Why: the user copies the call. */
function show(at: Element, t: ApiTarget): void {
  if (!card) {
    card = document.createElement('div');
    card.className = 'api-hover';
    card.setAttribute('role', 'tooltip');
    document.body.appendChild(card);
  }
  const c = curl(t);
  const api = document.createElement('div');
  api.className = 'hv-api';
  card.append(api);
  api.innerHTML = `
    <div class="api-hover-mod">${esc(t.module)}</div>
    ${t.does ? `<div class="api-hover-does">${esc(t.does)}</div>` : ''}
    <div class="api-hover-row"><span>${esc(t.control)}</span><b>${esc(t.value)}</b></div>
    ${t.range ? `<div class="api-hover-range">${esc(t.range)}</div>` : ''}
    ${t.method === 'LOCAL'
      ? `<div class="api-hover-api"><span class="api-hover-verb">IN THE PAGE</span> ${esc(t.path)}</div>`
      : `<div class="api-hover-api"><span class="api-hover-verb">${t.method}</span> ${esc(t.path)}</div>`}
    ${t.body ? `<pre class="api-hover-json">${esc(JSON.stringify(t.body, null, 1))}</pre>` : ''}
    ${t.read ? `<div class="api-hover-read">read back: GET ${esc(t.read)}</div>` : ''}
    ${t.param ? `<div class="api-hover-read">parameter ${esc(t.param)}: IS-07 tally, IS-12 object, POST /api/params {"path", "value"}</div>` : ''}
    ${t.history?.length ? `<div class="api-hover-read">last changes (Ctrl+Z undoes yours):</div>${t.history.map((h) => `<div class="api-hover-range">${esc(h)}</div>`).join('')}` : ''}
    ${t.js ? `<div class="api-hover-read">in the browser's console:</div><pre class="api-hover-json">${esc(t.js)}</pre>` : ''}
    ${c ? `<button type="button" class="api-hover-copy" title="${esc(c)}">COPY CURL</button>`
      : t.js ? `<button type="button" class="api-hover-copy" title="${esc(t.js)}">COPY JS</button>` : ''}`;
  api.querySelector('button')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(c || t.js || '').then(() => { const b = api.querySelector('button'); if (b) b.textContent = 'COPIED'; });
  });
  card.addEventListener('pointerleave', (e) => { if (!at.contains(e.relatedTarget as Node)) { over = null; hide(); } });
  place(at);
  // The copy key comes under the pointer (user, 2026-12-09: "the mouse should be always on the copy curl button …
  // click and you have it, move and the window goes away"). Move the card so that the middle of the key is at the
  // pointer. When the pointer leaves the key, the card closes.
  const key = api.querySelector<HTMLElement>('.api-hover-copy');
  if (key) {
    const k = key.getBoundingClientRect();
    const x = parseFloat(card.style.left) + px - (k.left + k.width / 2), y = parseFloat(card.style.top) + py - (k.top + k.height / 2);
    card.style.left = `${Math.min(Math.max(4, x), innerWidth - card.offsetWidth - 4)}px`;
    card.style.top = `${Math.min(Math.max(4, y), innerHeight - card.offsetHeight - 4)}px`;
    key.addEventListener('pointerleave', () => { over = null; hide(); });
  }
}

/** Gives the element under the pointer that gets the steps: a rack's control (with api: true), else the nearest element with a text. */
function target(el: Element): { at: Element; api: boolean } | null {
  const hit = resolve(el);
  if (hit) return { at: hit.at, api: true };
  const t = el.closest('[title], [aria-label]');
  return t && t !== document.body && !t.closest('.api-hover') ? { at: t, api: false } : null;
}

/** Installs the document listeners one time. Why: the first register call starts the hover. */
function install(): void {
  if (installed) return;
  installed = true;
  wireLensSetting();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireLensSetting, { once: true });
  document.addEventListener('pointerover', (e) => {
    const el = e.target as Element;
    if (card?.contains(el)) return;
    const hit = target(el);
    if (hit?.at === over) return;
    over = hit?.at ?? null;
    hide();
    if (!hit) return;
    const at = hit.at as HTMLElement;
    const r = at.getBoundingClientRect();
    // A control, not a whole module, gets the lens. A control is smaller than 1/20 of the window: a key, a knob, a
    // meter, a screen. A larger element only glows and shows its text.
    const small = r.width * r.height < (innerWidth * innerHeight) / 20 && r.height > 0 && r.width < innerWidth / 4;
    const text = altOf(at);
    // 1. The control glows. Remove its title, so that the browser's own tooltip does not cover the steps.
    lit = at;
    at.classList.add('hv-glow');
    if (at.hasAttribute('title')) { heldTitle = at.getAttribute('title'); at.removeAttribute('title'); }
    for (let a = at.parentElement; a && a !== document.body; a = a.parentElement) {
      const t = a.getAttribute('title');
      if (t !== null) { heldUp.push([a, t]); a.removeAttribute('title'); }
    }
    const still = () => over === at && at.isConnected;
    // 2. The lens: the control and the controls around it.
    if (lensOn && (small || at.matches(METERS))) timers.push(window.setTimeout(() => { if (still()) showLens(at); }, ZOOM_MS));
    // 3. The alt text, in large text, under the control.
    timers.push(window.setTimeout(() => { if (still()) showText(at, text); }, TEXT_MS));
    // 4. The API call-out under the text. Resolve it at that time, so that the value is current.
    if (hit.api) timers.push(window.setTimeout(() => {
      if (!still()) return;
      const now = resolve(at);
      if (now) show(at, now.t);
    }, API_MS));
  });
  document.addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; follow?.(px, py); }, { passive: true });
  document.addEventListener('pointerout', (e) => {
    const to = e.relatedTarget as Node | null;
    if (over && !over.contains(to) && !card?.contains(to)) { over = null; hide(); }
  });
  // A press on the control means work, not reading. Close the card.
  document.addEventListener('pointerdown', (e) => { if (!card?.contains(e.target as Node)) { over = null; hide(); } }, true);
  document.addEventListener('wheel', () => hide(), { passive: true, capture: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
}
