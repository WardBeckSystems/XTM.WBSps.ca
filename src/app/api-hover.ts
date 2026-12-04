/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * The module sells itself (user, 2026-12-04: "when a user hovers too much over a fader or control … the device or
 * module starts selling itself and the API capabilities it has, the values etc"; "the nerd information on how to
 * control it"). Rest the pointer on a control for a moment and a card opens beside it: the module, the control,
 * its value and range, and the call that sets it on the Audio Tap (the endpoint, the JSON, a curl line to copy),
 * with the GET that reads it back.
 *
 * Each rack says what its controls are with registerApiHover(resolver); the first resolver to answer wins.
 */

export interface ApiTarget {
  /** the module: "POD16 Stereo Audio Fader", "M462A Equalizer" … */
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
}

export type ApiResolver = (el: Element) => ApiTarget | null;

const DAEMON = 'http://localhost:8467';
/** how long the pointer rests on a control before the module speaks */
const DWELL_MS = 1200;

const resolvers: ApiResolver[] = [];
let installed = false;
let timer = 0;
let card: HTMLElement | null = null;
let over: Element | null = null;

const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function registerApiHover(r: ApiResolver): void {
  resolvers.push(r);
  install();
}

function resolve(el: Element): { at: Element; t: ApiTarget } | null {
  for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
    for (const r of resolvers) {
      const t = r(e);
      if (t) return { at: e, t };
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
  card?.remove();
  card = null;
}

function show(at: Element, t: ApiTarget): void {
  hide();
  card = document.createElement('div');
  card.className = 'api-hover';
  card.setAttribute('role', 'tooltip');
  const c = curl(t);
  card.innerHTML = `
    <div class="api-hover-mod">${esc(t.module)}</div>
    ${t.does ? `<div class="api-hover-does">${esc(t.does)}</div>` : ''}
    <div class="api-hover-row"><span>${esc(t.control)}</span><b>${esc(t.value)}</b></div>
    ${t.range ? `<div class="api-hover-range">${esc(t.range)}</div>` : ''}
    ${t.method === 'LOCAL'
      ? `<div class="api-hover-api"><span class="api-hover-verb">IN THE PAGE</span> ${esc(t.path)}</div>`
      : `<div class="api-hover-api"><span class="api-hover-verb">${t.method}</span> ${esc(t.path)}</div>`}
    ${t.body ? `<pre class="api-hover-json">${esc(JSON.stringify(t.body, null, 1))}</pre>` : ''}
    ${t.read ? `<div class="api-hover-read">read back: GET ${esc(t.read)}</div>` : ''}
    ${t.js ? `<div class="api-hover-read">in the browser's console:</div><pre class="api-hover-json">${esc(t.js)}</pre>` : ''}
    ${c ? `<button type="button" class="api-hover-copy" title="${esc(c)}">COPY CURL</button>`
      : t.js ? `<button type="button" class="api-hover-copy" title="${esc(t.js)}">COPY JS</button>` : ''}`;
  card.querySelector('button')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(c || t.js || '').then(() => { const b = card?.querySelector('button'); if (b) b.textContent = 'COPIED'; });
  });
  card.addEventListener('pointerleave', (e) => { if (!at.contains(e.relatedTarget as Node)) hide(); });
  document.body.appendChild(card);
  // beside the control, inside the window
  const r = at.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
  let x = r.right + 8, y = r.top;
  if (x + w > innerWidth - 4) x = Math.max(4, r.left - w - 8);
  if (y + h > innerHeight - 4) y = Math.max(4, innerHeight - h - 4);
  card.style.left = `${x}px`;
  card.style.top = `${y}px`;
}

function install(): void {
  if (installed) return;
  installed = true;
  document.addEventListener('pointerover', (e) => {
    const el = e.target as Element;
    if (card?.contains(el)) return;
    const hit = resolve(el);
    if (hit?.at === over) return;
    over = hit?.at ?? null;
    hide();
    if (!hit) return;
    // read the target when the card opens, so the value is the value then
    timer = window.setTimeout(() => {
      if (over !== hit.at || !hit.at.isConnected) return;
      const now = resolve(hit.at);
      if (now) show(hit.at, now.t);
    }, DWELL_MS);
  });
  document.addEventListener('pointerout', (e) => {
    const to = e.relatedTarget as Node | null;
    if (over && !over.contains(to) && !card?.contains(to)) { over = null; hide(); }
  });
  // a hand on the control means work, not reading
  document.addEventListener('pointerdown', (e) => { if (!card?.contains(e.target as Node)) { over = null; hide(); } }, true);
  document.addEventListener('wheel', () => hide(), { passive: true, capture: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
}
