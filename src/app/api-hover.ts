/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The module sells itself (user, 2026-12-04: "when a user hovers too much over a fader or control … the device or
 * module starts selling itself and the API capabilities it has, the values etc"; "the nerd information on how to
 * control it"). Rest the pointer on a control for a moment and a card opens beside it: the module, the control,
 * its value and range, and the call that sets it on the Audio Tap (the endpoint, the JSON, a curl line to copy),
 * with the GET that reads it back.
 *
 * Each rack says what its controls are with registerApiHover(resolver); the first resolver to answer wins. Where no
 * rack's resolver answers, the fallbacks do (registerApiFallback): params-api-card.ts gives every control in every
 * rack a card from the Tap's parameter registry (/api/params), so every rack has one.
 *
 * The hover in steps (user, 2026-12-06: "first is hover... glows... then it should get larger for the user so they can
 * read it better... a zoom in, then after the alt text, then below all that the API call out window"):
 *   1. at once        the control glows (the theme's legend colour)
 *   2. ZOOM_MS        (any target smaller than a twentieth of the window: keys, knobs, meters, screens) a lens 5 × over it and the controls around it (user: "I LOVE the zoom … extended to all the
 *                     buttons around it … like 3 X the size"), nothing under it moves. Live (user: "when mouse over the
 *                     animation should scale up as well"): canvases, needles, lamps and words follow the real ones every
 *                     frame. Too big for 5 × whole (a meter: user, "hover over should 10X these") it is a loupe: 10 ×
 *                     what is under the pointer, following it
 *   3. TEXT_MS        (after the zoom has been read) its alt text (its title / aria-label), big, in a card under it; the browser's own tooltip held back
 *   4. API_MS         the API call-out joins the card, below the text (when a rack says what the control is), the card
 *                     moved so its COPY CURL key is under the pointer: click and it is copied; off the key, the card goes
 * Any control with a title or a rack's resolver takes part; a whole module (bigger than a control) only glows and talks.
 */

export interface ApiTarget {
  /** the module: "POD16 AutoFader", "M462A Equalizer" … */
  module: string;
  /** a line on what the module does (optional) */
  does?: string;
  /** the control: "FADE TIME", "INPUT 2" … */
  control: string;
  /** the value now, as shown */
  value: string;
  /** what it can be: "0.01 … 2 s", "log | cross | v" … */
  range?: string;
  /** the call that sets it; LOCAL: the control lives in this page (the browser's own audio), no TAP call sets it */
  method: 'POST' | 'GET' | 'LOCAL';
  path: string;
  body?: Record<string, unknown>;
  /** where to read it back: GET path, then the field */
  read?: string;
  /** a control in the page: the call that does what it does, typed in the browser's console (window.xtmWebRouter,
   *  window.xtmCtx) */
  js?: string;
  /** its parameter in the Tap's registry ("faders/3/level"): also an IS-07 tally and an IS-12 object of that path */
  param?: string;
}

export type ApiResolver = (el: Element) => ApiTarget | null;

const DAEMON = 'http://localhost:8467';
/** the steps: grow, its alt text, the API call-out (ms after the pointer arrives) */
const ZOOM_MS = 600, TEXT_MS = 3000, API_MS = 4500;
/** the magnifier (step 2) is off unless SETTINGS turns it on (user, 2026-12-08: "shut off the magnifier", "should be
 *  a setting to re enable"): Display for Meters → Magnifier, kept in localStorage */
const LENS_KEY = 'xtm.hoverLens';
let lensOn = (() => { try { return localStorage.getItem(LENS_KEY) === '1'; } catch { return false; } })();
function wireLensSetting(): void {
  const chk = document.getElementById('chkHoverLens') as HTMLInputElement | null;
  if (!chk || chk.dataset.wired) return;
  chk.dataset.wired = '1';
  chk.checked = lensOn;
  chk.addEventListener('change', () => { lensOn = chk.checked; try { localStorage.setItem(LENS_KEY, lensOn ? '1' : '0'); } catch { /* private window */ } });
}

const resolvers: ApiResolver[] = [];
/** asked only when no rack's resolver answers anywhere up the tree */
const fallbacks: ApiResolver[] = [];
let installed = false;
let timer = 0;
const timers: number[] = [];
/** the control in its steps, and its title held back from the browser's own tooltip */
let lit: HTMLElement | null = null;
let heldTitle: string | null = null;
/** the titles of the ones around it held back too (a module's own title is a browser tooltip over the lens) */
const heldUp: [Element, string][] = [];
let lens: HTMLElement | null = null;
/** the lens: how much it magnifies, how big it is */
// 5 × (user, 2026-12-06: "larger": the zoom, not the lens)
const LENS_X = 5, LENS_PX = 420;
/** the loupe over a big target (a meter's face) */
const LOUPE_X = 10, LOUPE_PX = 520;
/** where the pointer is; the lens's live copy (pairs of real and copied), the loupe's pointer-follow */
let px = 0, py = 0, live = 0;
let follow: ((x: number, y: number) => void) | null = null;
let card: HTMLElement | null = null;
let over: Element | null = null;

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function registerApiHover(r: ApiResolver): void {
  resolvers.push(r);
  install();
}

/** A resolver of the last resort: asked only after every rack's resolver said no, all the way up. */
export function registerApiFallback(r: ApiResolver): void {
  fallbacks.push(r);
  install();
}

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

function curl(t: ApiTarget): string {
  if (t.method === 'LOCAL') return '';
  return t.method === 'GET'
    ? `curl ${DAEMON}${t.path}`
    : `curl -X POST ${DAEMON}${t.path} -H 'Content-Type: application/json' -d '${JSON.stringify(t.body ?? {})}'`;
}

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

/** the words a control carries: its title, else its aria-label */
const altOf = (el: Element) => (el.getAttribute('title') || el.getAttribute('aria-label') || '').trim();

/**
 * The lens: a still copy of the control and the ones around it, LENS_X times, centred on it, over the page (no
 * pointer: the hand stays on the real control, and moving to the next one moves the lens). The copy keeps its place
 * in the page's structure (its ancestors copied shallow, display: contents) so every theme rule still reaches it;
 * canvases are painted over from the real ones.
 */
/** big targets that are meters (the meter bridge): the loupe over them, though too big for the lens */
const METERS = '.xtm-master-panel, [data-hv-loupe]';

function showLens(at: HTMLElement): void {
  const r = at.getBoundingClientRect();
  // big enough for the whole control three times (a meter is wider than a key), never past the window
  const whole = Math.min(Math.max(LENS_PX, Math.max(r.width, r.height) * LENS_X * 1.3), 900, innerWidth - 8, innerHeight - 8);
  // LENS_X when it fits whole; too big for that (a meter's face), the loupe: LOUPE_X over the pointer
  const loupe = at.matches(METERS) || (whole * 0.85) / Math.max(1, r.width, r.height) < LENS_X;
  const box = loupe ? Math.min(LOUPE_PX, innerWidth - 8, innerHeight - 8) : whole;
  const X = loupe ? LOUPE_X : LENS_X, need = box / X;
  const inside = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const cx = loupe ? inside(px, r.left, r.right) : r.left + r.width / 2, cy = loupe ? inside(py, r.top, r.bottom) : r.top + r.height / 2;
  // the smallest ancestor that holds the neighbourhood the lens shows
  let src: Element = at;
  while (src.parentElement && src.parentElement !== document.body) {
    const q = src.getBoundingClientRect();
    if (q.width >= need * 1.5 && q.height >= need * 1.5) break;
    src = src.parentElement;
  }
  // an HTML box to copy (an SVG has no layout size of its own)
  while (!(src instanceof HTMLElement) && src.parentElement) src = src.parentElement;
  if (!(src instanceof HTMLElement)) return;
  const q = src.getBoundingClientRect();
  at.setAttribute('data-hv-at', '');
  const copy = src.cloneNode(true) as HTMLElement;
  at.removeAttribute('data-hv-at');
  // what the page hides stays hidden in the copy: a rule by id (APK.audio's #pod22Wrap { display: none }, the XTM-4
  // meters drawn unseen in #visualizerStage, opacity 0) no longer reaches it once its ids go (user, 2026-12-06: "i see
  // some xtm 4 and pod 22")
  const hide = (real: Element, twin: Element) => {
    const cs = getComputedStyle(real);
    if (cs.display === 'none') { (twin as HTMLElement).style.setProperty('display', 'none', 'important'); return; }
    // unseen but in place (opacity 0 keeps its room, so the copy keeps it too)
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
    try { const g = f.getContext('2d'); g?.clearRect(0, 0, f.width, f.height); g?.drawImage(c, 0, 0); } catch { /* tainted */ }
  });
  paint();
  // the rest kept live: what the page moves (a needle's transform, a lamp's class, a screen's words) the copy moves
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
  // the rack may be drawn smaller than its layout (rack-ratio zoom): the copy at layout size, that ratio folded in
  const k = q.width / Math.max(1, src.offsetWidth), Z = X * k;
  Object.assign(copy.style, { position: 'absolute', margin: '0', width: `${src.offsetWidth}px`, height: `${src.offsetHeight}px`,
    transform: `scale(${Z})`, scale: 'none', zoom: '1' });
  // the copy's ancestors, shallow, so the theme's selectors match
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
  // the control's point in the copy (layout px) sits where the control is, then the lens centres it
  const ox = (cx - q.left) / k, oy = (cy - q.top) / k;
  copy.style.transformOrigin = `${ox}px ${oy}px`;
  copy.style.left = `${cx - left - ox}px`;
  copy.style.top = `${cy - top - oy}px`;
  copy.style.translate = `${box / 2 - (cx - left)}px ${box / 2 - (cy - top)}px`;

  lens.appendChild(inner);
  document.body.appendChild(lens);
  // measured, not reckoned (racks are zoomed and transformed on the way down): the copied control to the middle
  const twin = copy.matches('[data-hv-at]') ? copy : copy.querySelector('[data-hv-at]');
  let me = twin?.getBoundingClientRect();
  // exactly X times what is on screen
  if (me && me.width > 0 && Math.abs(me.width / r.width - X) / X > 0.05) {
    copy.style.transform = `scale(${(Z * X * r.width) / me.width})`;
    me = twin!.getBoundingClientRect();
  }
  if (!me) return;
  // the point looked at (the control's middle; the loupe: under the pointer) to the lens's middle
  const aim = (x: number, y: number) => {
    const m = twin!.getBoundingClientRect(), k2 = m.width / Math.max(1, r.width);
    const dx = left + box / 2 - (m.left + (x - r.left) * k2), dy = top + box / 2 - (m.top + (y - r.top) * k2);
    const [tx, ty] = (copy.style.translate || '0px 0px').split(' ').map(parseFloat);
    copy.style.translate = `${(tx || 0) + dx}px ${(ty || 0) + dy}px`;
  };
  aim(cx, cy);
  if (loupe) follow = (x, y) => aim(inside(x, r.left, r.right), inside(y, r.top, r.bottom));
}

/** The card under the control: its alt text big (step 3), the API call-out below it (step 4). */
function place(at: Element): void {
  if (!card) return;
  const r = at.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
  // beside the lens when it shows (the lens is the context, the card never covers it), else under the control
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
    ${t.js ? `<div class="api-hover-read">in the browser's console:</div><pre class="api-hover-json">${esc(t.js)}</pre>` : ''}
    ${c ? `<button type="button" class="api-hover-copy" title="${esc(c)}">COPY CURL</button>`
      : t.js ? `<button type="button" class="api-hover-copy" title="${esc(t.js)}">COPY JS</button>` : ''}`;
  api.querySelector('button')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(c || t.js || '').then(() => { const b = api.querySelector('button'); if (b) b.textContent = 'COPIED'; });
  });
  card.addEventListener('pointerleave', (e) => { if (!at.contains(e.relatedTarget as Node)) { over = null; hide(); } });
  place(at);
  // the copy key comes up under the hand (user, 2026-12-09: "the mouse should be always on the copy curl button …
  // click and you have it, move and the window goes away"): the card moved so the key's middle is the pointer, and
  // off the key it is gone
  const key = api.querySelector<HTMLElement>('.api-hover-copy');
  if (key) {
    const k = key.getBoundingClientRect();
    const x = parseFloat(card.style.left) + px - (k.left + k.width / 2), y = parseFloat(card.style.top) + py - (k.top + k.height / 2);
    card.style.left = `${Math.min(Math.max(4, x), innerWidth - card.offsetWidth - 4)}px`;
    card.style.top = `${Math.min(Math.max(4, y), innerHeight - card.offsetHeight - 4)}px`;
    key.addEventListener('pointerleave', () => { over = null; hide(); });
  }
}

/** What the pointer is over that takes the steps: a rack's control (its resolver), else the nearest element with words. */
function target(el: Element): { at: Element; api: boolean } | null {
  const hit = resolve(el);
  if (hit) return { at: hit.at, api: true };
  const t = el.closest('[title], [aria-label]');
  return t && t !== document.body && !t.closest('.api-hover') ? { at: t, api: false } : null;
}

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
    // a control, not a whole module: it grows; anything over a fifth of the window only glows and talks
    // anything a hand rests on that is smaller than a twentieth of the window: a key, a knob, a meter, a screen
    const small = r.width * r.height < (innerWidth * innerHeight) / 20 && r.height > 0 && r.width < innerWidth / 4;
    const text = altOf(at);
    // 1. it glows; its title held back so the browser's own tooltip never covers the steps
    lit = at;
    at.classList.add('hv-glow');
    if (at.hasAttribute('title')) { heldTitle = at.getAttribute('title'); at.removeAttribute('title'); }
    for (let a = at.parentElement; a && a !== document.body; a = a.parentElement) {
      const t = a.getAttribute('title');
      if (t !== null) { heldUp.push([a, t]); a.removeAttribute('title'); }
    }
    const still = () => over === at && at.isConnected;
    // 2. the lens: it and the controls around it, three times
    if (lensOn && (small || at.matches(METERS))) timers.push(window.setTimeout(() => { if (still()) showLens(at); }, ZOOM_MS));
    // 3. its alt text, big, under it
    timers.push(window.setTimeout(() => { if (still()) showText(at, text); }, TEXT_MS));
    // 4. the API call-out below the text, read now so the value is the value then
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
  // a hand on the control means work, not reading
  document.addEventListener('pointerdown', (e) => { if (!card?.contains(e.target as Node)) { over = null; hide(); } }, true);
  document.addEventListener('wheel', () => hide(), { passive: true, capture: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
}
