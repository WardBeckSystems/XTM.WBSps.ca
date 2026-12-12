/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */

import { DYMO_VIEW, dymoId, ensureDymoSprite } from './dymo-glyphs';
import { onState } from '../state/statebase';/**
 * MASKING TAPE (user, 2026-12-07: "these should look like randomly torn piece of MASKING TAPE", "the same on the
 * intercom", "COLOURS", "TEXT", "maybe a pencil so people can draw their own things").
 *
 * A label on a module is a piece of masking tape: its ends torn, each piece its own tear (from its id, so it is the
 * same piece every time it is drawn), a little crooked. A click writes on it: the TEXT in marker, the COLOURS of
 * the tape under it, and a PENCIL to draw your own marks on it (CLEAR rubs them off). Kept in this browser.
 *
 * Used by the TURRET's fader strips (P160.WBSps.ca FADER.ts) and the INTERCOM's strips (COMS.WBSps.ca index.ts);
 * the look is css/components/masking-tape.css.
 */

/** the tapes' colours: masking tape first, then the coloured tapes */
export const TAPE_COLOURS: [string, string][] = [
  ['MASKING', '#e8d9a0'], ['YELLOW', '#f3d53a'], ['RED', '#e8432e'], ['ORANGE', '#f08a24'], ['GREEN', '#4fbf4a'],
  ['BLUE', '#4a8fe0'], ['VIOLET', '#9a6ad8'], ['WHITE', '#f2f2ee'],
];

/** what is on a set of tapes: the text, the colour and the pencil marks of each, by its id */
export interface TapeStore {
  text: Record<string, string>;
  col: Record<string, string>;
  ink: Record<string, string>;
  save(): void;
}

const load = (k: string): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(k) ?? '{}') ?? {}; } catch { return {}; }
};

/** The tapes of one rack, kept as `<prefix>.tapes`, `.tapecols` and `.tapeink`. */
/** an object kept in storage read again in place (a change from the statebase) */
export const refill = (o: Record<string, unknown>, key: string) => {
  let v: Record<string, unknown> = {};
  try { v = JSON.parse(localStorage.getItem(key) || '{}'); } catch { /* none */ }
  for (const k of Object.keys(o)) delete o[k];
  Object.assign(o, v);
};

export function tapeStore(prefix: string): TapeStore {
  const s: TapeStore = {
    text: load(`${prefix}.tapes`), col: load(`${prefix}.tapecols`), ink: load(`${prefix}.tapeink`),
    save() {
      try {
        localStorage.setItem(`${prefix}.tapes`, JSON.stringify(s.text));
        localStorage.setItem(`${prefix}.tapecols`, JSON.stringify(s.col));
        localStorage.setItem(`${prefix}.tapeink`, JSON.stringify(s.ink));
      } catch { /* private window: this page only */ }
    },
  };
  // one copy, in the statebase (src/state/statebase.ts): another window's or machine's writing read in here
  onState((k) => k.startsWith(`${prefix}.tape`), () => { refill(s.text, `${prefix}.tapes`); refill(s.col, `${prefix}.tapecols`); refill(s.ink, `${prefix}.tapeink`); });
  return s;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/* ── TAPE STYLE (user, 2026-12-10: "an option of masking tape types"): one setting for every tape on the page, an
   attribute on <html> (data-tape-style) the CSS reads, so no rack draws its tapes any differently.
   - HANDWRITTEN: torn masking tape, marker lettering (the default);
   - MYDO: 1960s embossed plastic label tape, green / red / black / blue vinyl, raised white capitals off a hand-turned
     wheel (each letter a touch off the line), cut square;
   - SISTER: a desktop label printer's tape, white laminate, crisp black machine print, rounded corners.
   Settings → Display for Meters → Tape Style (index.html #tapeStyleKeys); kept as xtm.tapeSkin (a "look" setting
   in the whole-console .WBS, config-whole.ts). ── */
export const TAPE_STYLES = ['HANDWRITTEN', 'MYDO', 'SISTER'] as const;
export type TapeStyle = (typeof TAPE_STYLES)[number];
const STYLE_KEY = 'xtm.tapeSkin';
/** what each key's sample piece says */
const TAPE_SAMPLE: Record<TapeStyle, string> = { HANDWRITTEN: 'HOST MIC', MYDO: 'PGM OUT', SISTER: 'CAM 1' };

const asStyle = (v: string | null | undefined): TapeStyle => {
  const u = (v ?? '').toUpperCase();
  return (TAPE_STYLES as readonly string[]).includes(u) ? (u as TapeStyle) : 'HANDWRITTEN';
};

/** the tape style picked (HANDWRITTEN unless SETTINGS says otherwise) */
export function tapeStyle(): TapeStyle {
  try { return asStyle(localStorage.getItem(STYLE_KEY)); } catch { return 'HANDWRITTEN'; }
}

function showTapeStyle(s: TapeStyle): void {
  document.documentElement.dataset.tapeStyle = s.toLowerCase();
  document.querySelectorAll<HTMLElement>('#tapeStyleKeys [data-tape-key]').forEach((b) => {
    const on = b.dataset.tapeKey === s;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

/** every tape on the page in style `s`, kept */
export function setTapeStyle(s: TapeStyle): void {
  try { localStorage.setItem(STYLE_KEY, s); } catch { /* private window: this page only */ }
  showTapeStyle(s);
}

/** the three latching keys in SETTINGS, and the style worn from the first frame */
function initTapeStyle(): void {
  if (typeof document === 'undefined') return;
  showTapeStyle(tapeStyle());
  const wire = () => {
    const keys = document.getElementById('tapeStyleKeys');
    if (keys && !keys.dataset.wired) {
      keys.dataset.wired = '1';
      // each key shows its own piece (user, 2026-12-12: "there should be examples here to choose from"): a sample in
      // that style whatever style the page wears (masking-tape.css scopes each style to its nearest data-tape-style)
      // (a microtask: this module's own consts below are not yet made when it wires itself at load)
      queueMicrotask(() => keys.querySelectorAll<HTMLElement>('[data-tape-key]').forEach((b) => {
        const s = asStyle(b.dataset.tapeKey);
        b.innerHTML = `<span class="tape-eg" data-tape-style="${s.toLowerCase()}" aria-hidden="true">${
          maskingTape(null, '', TAPE_SAMPLE[s], { seed: s })}</span><span class="tape-eg-name">${s}</span>`;
      }));
      keys.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tape-key]');
        if (b) setTapeStyle(asStyle(b.dataset.tapeKey));
      });
    }
    showTapeStyle(tapeStyle());
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire, { once: true });
  else wire();
  // another window of this console picked one
  window.addEventListener('storage', (e) => { if (e.key === STYLE_KEY) showTapeStyle(tapeStyle()); });
}
initTapeStyle();

/* ── THE LETTERING FILLS THE TAPE (user, 2026-12-12: "this should consume the masking tape no matter the size",
   "biggest possible"): every tape's text set at the largest size its piece holds, one line or two (words kept whole),
   whatever the rack made the piece. Fitted when a tape appears, when its piece changes size, when the tape style or
   the fonts change; a piece whose height comes from its text (nothing to fill) keeps its rack's size. ── */
const fitKey = new WeakMap<HTMLElement, string>();

function fitTape(el: HTMLElement): void {
  const text = el.querySelector<HTMLElement>(':scope > .mtape-text');
  if (!text || el.querySelector('.mtape-in')) { el.classList.remove('mtape-fitting'); return; }
  const cs = getComputedStyle(el);
  const W = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let H = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (W < 4 || H < 4) return;
  const key = `${text.textContent}|${W.toFixed(1)}|${H.toFixed(1)}|${document.documentElement.dataset.tapeStyle ?? ''}`;
  if (fitKey.get(el) === key) { el.classList.remove('mtape-fitting'); return; }
  // is the piece's height its own? (without the text it keeps it; a piece sized by its text has nothing to fill)
  const was = text.style.cssText;
  text.style.display = 'none';
  const bare = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  text.style.cssText = was;
  if (bare < H * 0.6) { fitKey.set(el, key); el.classList.remove('mtape-fitting'); return; }
  H = bare;
  // largest size whose layout fits: words whole, at most two lines (the tape's own clamp)
  text.style.cssText = `${was};-webkit-line-clamp:unset;line-clamp:none;overflow-wrap:normal;word-break:normal;overflow:visible;max-width:${W}px;display:block`;
  const fits = (f: number): boolean => {
    text.style.fontSize = `${f}px`;
    const lh = parseFloat(getComputedStyle(text).lineHeight) || f * 1.1;
    return text.scrollWidth <= W + 0.5 && text.scrollHeight <= H + 0.5 && text.scrollHeight <= lh * 2 + 1;
  };
  let lo = 4, hi = Math.max(5, H);
  if (!fits(lo)) hi = lo;
  else for (let i = 0; i < 9 && hi - lo > 0.4; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
  text.style.cssText = was;
  // words whole as measured (user, 2026-12-12: "PANTR / Y"), and a little under the largest that fit, so the tape's own
  // layout (its tilt, its letters' spacing) never tips a word onto a line of its own
  text.style.overflowWrap = 'normal'; text.style.wordBreak = 'normal';
  text.style.fontSize = `${Math.floor(lo * 0.97 * 10) / 10}px`;
  fitKey.set(el, key);
  el.classList.remove('mtape-fitting');
}

function initTapeFit(): void {
  if (typeof document === 'undefined' || typeof ResizeObserver === 'undefined') return;
  const pending = new Set<HTMLElement>();
  let raf = 0;
  const flush = () => { raf = 0; const all = [...pending]; pending.clear(); all.forEach((t) => { if (t.isConnected) fitTape(t); }); };
  const queue = (t: HTMLElement) => { pending.add(t); if (!raf) raf = requestAnimationFrame(flush); };
  const ro = new ResizeObserver((es) => es.forEach((e) => queue(e.target as HTMLElement)));
  const seen = new WeakSet<HTMLElement>();
  const take = (root: ParentNode) => {
    const list = root instanceof HTMLElement && root.matches('.mtape') ? [root] : [];
    root.querySelectorAll?.<HTMLElement>('.mtape').forEach((t) => list.push(t));
    // a new piece's lettering waits, unseen, until it is fitted (user, 2026-12-12: "these get drawn twice small THEN
    // expanded", "just wait until everything is drawn... then overlay the expanded")
    for (const t of list) { if (!seen.has(t)) { seen.add(t); ro.observe(t); if (!fitKey.has(t)) { t.classList.add('mtape-fitting'); setTimeout(() => t.classList.remove('mtape-fitting'), 1500); } } queue(t); }
  };
  const start = () => {
    take(document.body);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((n) => { if (n instanceof HTMLElement) take(n); });
          // the text written again inside a tape that stays
          const t = (m.target as HTMLElement).closest?.<HTMLElement>('.mtape');
          if (t) queue(t);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
    // another tape style or the marker font arriving: every tape again
    const all = () => document.querySelectorAll<HTMLElement>('.mtape').forEach((t) => { fitKey.delete(t); queue(t); });
    new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tape-style'] });
    document.fonts?.ready.then(all).catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
initTapeFit();

/** a tape colour's name ('red'), for the styles that make their own colours of it (MYDO's vinyl, SISTER's laminate) */
const colourName = (hex: string | undefined): string => {
  const c = hex ? TAPE_COLOURS.find(([, h]) => h.toLowerCase() === hex.toLowerCase()) : undefined;
  return c ? c[0].toLowerCase() : 'masking';
};

/** the lettering, a span a letter: MYDO's wheel sets each letter a touch off the line (masking-tape.css nth-child),
 *  and draws it as its own embossed SVG (dymo-glyphs.ts; the type stays under it, hidden, for reading and copying) */
const letters = (t: string): string => {
  ensureDymoSprite();
  return [...t].map((c) => {
    if (c === ' ') return ' ';
    const g = dymoId(c);
    return g ? `<span class="mtape-ch mtape-dy">${esc(c)}<svg class="mtape-dyg" viewBox="${DYMO_VIEW}" aria-hidden="true"><use href="#${g}"/></svg></span>` : `<span class="mtape-ch">${esc(c)}</span>`;
  }).join('');
};

/** A piece's tear: both ends ragged, the long edges straight (the roll's), a slight tilt. The same id, the same piece. */
export function tornStyle(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rnd = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const end = (right: boolean) => {
    const n = 5 + Math.floor(rnd() * 4);
    const pts: string[] = [];
    for (let i = 0; i <= n; i++) {
      const y = right ? (i / n) * 100 : 100 - (i / n) * 100;
      const x = rnd() * 6 + (i % 2 ? 1.5 : 0);
      pts.push(`${(right ? 100 - x : x).toFixed(1)}% ${y.toFixed(1)}%`);
    }
    return pts;
  };
  const poly = [...end(true), ...end(false)].join(',');
  const tilt = ((rnd() - 0.5) * 2.4).toFixed(2);
  // a skew of up to 2 % either way, its own per piece (user, 2026-12-10: "a skew of 2% a bit or randomeness is key here")
  const skew = ((rnd() - 0.5) * 2 * 1.15).toFixed(2);
  // --tilt too: MYDO stands its piece nearly straight (a fraction of the tilt), SISTER flat; both keep --skew
  return `--tilt:${tilt}deg;--skew:${skew}deg;clip-path:polygon(${poly});transform:rotate(${tilt}deg) skewX(${skew}deg)`;
}

const INK_VIEW = 'viewBox="0 0 100 30" preserveAspectRatio="none"';

/** A piece of tape: its text (or `fallback`, the number it shows unwritten), colour and pencil marks. `id` empty:
 *  a plain piece, not written on. */
export function maskingTape(store: TapeStore | null, id: string, fallback: string, o: { cls?: string; attrs?: string; seed?: string } = {}): string {
  // a blank piece says so (user, 2026-12-10: "if the label is blank of the masking tape is blank put ------")
  const text = (id && store?.text[id]) || fallback || '------';
  const col = id ? store?.col[id] : undefined;
  const ink = id ? store?.ink[id] : undefined;
  const style = `${tornStyle(o.seed ?? (id || fallback))}${col ? `;--tape:${col}` : ''}`;
  const own = id && store?.text[id] ? ' mtape-own' : '';
  const edit = id ? ` data-mtape="${esc(id)}" data-num="${esc(fallback)}" role="button" tabindex="0" title="Click: write on it, colour it or draw on it"` : '';
  const tc = colourName(col);
  return `<span class="mtape${own}${o.cls ? ` ${o.cls}` : ''}"${edit}${tc !== 'masking' ? ` data-tc="${tc}"` : ''}${o.attrs ?? ''} style="${style}"><span class="mtape-text">${letters(text)}</span>${
    ink ? `<svg class="mtape-ink" ${INK_VIEW} aria-hidden="true"><path d="${esc(ink)}"/></svg>` : ''}</span>`;
}

/** The tape `el` clicked: write on it (Enter or a click away keeps it, Escape leaves it), its colours and the pencil
 *  in a bar under it. `done` draws the rack again. */
export function editTape(el: HTMLElement, store: TapeStore, done: () => void, max = 12, unstack?: () => void): void {
  if (el.querySelector('.mtape-in')) return;
  const id = el.dataset.mtape!;
  const before = { text: store.text[id], col: store.col[id], ink: store.ink[id] };
  const inp = document.createElement('input');
  inp.className = 'mtape-in';
  inp.value = store.text[id] ?? '';
  inp.placeholder = el.dataset.num ?? '';
  inp.maxLength = max;
  inp.setAttribute('aria-label', 'Label');
  el.querySelector('.mtape-text')?.replaceWith(inp);

  // the pencil's marks: one path in a 100 × 30 box over the tape, stretched to it
  let svg = el.querySelector<SVGSVGElement>('.mtape-ink');
  if (!svg) {
    el.insertAdjacentHTML('beforeend', `<svg class="mtape-ink" ${INK_VIEW} aria-hidden="true"><path d=""/></svg>`);
    svg = el.querySelector<SVGSVGElement>('.mtape-ink')!;
  }
  const path = svg.querySelector('path')!;
  let pencil = false;

  // the bar under the tape: on the page, not in the tape (the tear would cut it off)
  const bar = document.createElement('div');
  bar.className = 'mtape-tools';
  for (const [name, hex] of TAPE_COLOURS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = name;
    b.style.background = hex;
    b.dataset.tc = name.toLowerCase(); // MYDO / SISTER show their own colour of it
    if ((store.col[id] ?? TAPE_COLOURS[0]![1]) === hex) b.className = 'on';
    b.addEventListener('click', () => {
      if (hex === TAPE_COLOURS[0]![1]) delete store.col[id]; else store.col[id] = hex;
      el.style.setProperty('--tape', hex);
      if (hex === TAPE_COLOURS[0]![1]) delete el.dataset.tc; else el.dataset.tc = name.toLowerCase();
      bar.querySelectorAll('button[title]').forEach((x) => x.classList.toggle('on', x === b));
      if (!pencil) inp.focus();
    });
    bar.append(b);
  }
  const pen = document.createElement('button');
  pen.type = 'button';
  pen.className = 'mtape-word';
  pen.textContent = 'PENCIL';
  pen.addEventListener('click', () => {
    pencil = !pencil;
    pen.classList.toggle('on', pencil);
    el.classList.toggle('mtape-drawing', pencil);
    if (!pencil) inp.focus();
  });
  const rub = document.createElement('button');
  rub.type = 'button';
  rub.className = 'mtape-word';
  rub.textContent = 'CLEAR';
  rub.addEventListener('click', () => { path.setAttribute('d', ''); });
  bar.append(pen, rub);
  // a tape over older ones (an M470F's sources, stacked): UNSTACK peels the old ones off from under it (user,
  // 2026-12-10: "if they want it off the stack they clear it in the label maker")
  if (unstack) {
    const peel = document.createElement('button');
    peel.type = 'button';
    peel.className = 'mtape-word';
    peel.textContent = 'UNSTACK';
    peel.title = 'Peel the older tapes (the sources before) off from under this one';
    peel.addEventListener('click', () => { unstack(); peel.disabled = true; });
    bar.append(peel);
  }
  bar.addEventListener('pointerdown', (p) => p.preventDefault()); // the label keeps its caret
  document.body.append(bar);
  const place = () => {
    const r = el.getBoundingClientRect();
    bar.style.left = `${r.left + r.width / 2}px`;
    bar.style.top = `${r.bottom + 4}px`;
  };
  place();

  // drawing: a stroke per press, its points in the tape's 100 × 30
  let stroke = false;
  const at = (e: PointerEvent) => {
    const r = svg!.getBoundingClientRect();
    return `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)} ${(((e.clientY - r.top) / r.height) * 30).toFixed(1)}`;
  };
  svg.addEventListener('pointerdown', (e) => {
    if (!pencil) return;
    e.preventDefault();
    e.stopPropagation();
    stroke = true;
    svg!.setPointerCapture(e.pointerId);
    path.setAttribute('d', `${path.getAttribute('d') ?? ''}M${at(e)} `);
  });
  svg.addEventListener('pointermove', (e) => { if (stroke) path.setAttribute('d', `${path.getAttribute('d')}L${at(e)} `); });
  svg.addEventListener('pointerup', () => { stroke = false; });

  let finished = false;
  const end = (keep: boolean) => {
    if (finished) return;
    finished = true;
    document.removeEventListener('pointerdown', away, true);
    window.removeEventListener('resize', place);
    bar.remove();
    if (keep) {
      const t = inp.value.trim();
      if (t) store.text[id] = t; else delete store.text[id];
      const d = (path.getAttribute('d') ?? '').trim();
      if (d) store.ink[id] = d; else delete store.ink[id];
    } else {
      for (const [k, v] of Object.entries(before) as ['text' | 'col' | 'ink', string | undefined][]) {
        if (v === undefined) delete store[k][id]; else store[k][id] = v;
      }
    }
    store.save();
    // the field gone before the rack draws again (a rack does not draw over a tape being written: tapeBusy)
    const span = document.createElement('span');
    span.className = 'mtape-text';
    span.innerHTML = letters(store.text[id] ?? el.dataset.num ?? '');
    inp.replaceWith(span);
    el.classList.remove('mtape-drawing');
    done();
  };
  const away = (e: Event) => {
    const t = e.target as Node;
    if (!el.contains(t) && !bar.contains(t)) end(true);
  };
  document.addEventListener('pointerdown', away, true);
  window.addEventListener('resize', place);
  inp.addEventListener('keydown', (k) => {
    k.stopPropagation();
    if (k.key === 'Enter') end(true);
    else if (k.key === 'Escape') end(false);
  });
  inp.addEventListener('click', (c) => c.stopPropagation());
  inp.focus();
}

/** A tape in `root` is being written on: the rack waits to draw again (it would take the field from under the hand). */
export const tapeBusy = (root: ParentNode): boolean => !!root.querySelector('.mtape-in');

/* ── A meter's chin (user, 2026-12-08: "If the user clicks here they can Add a piece of Masking tape to the meter",
   "ditto this"): the black of a meter's case under its window holds a piece of tape. A click on the bare black
   sticks a piece on and writes on it; written empty (no text, colour or pencil) it comes off again. `fallback`:
   a piece the meter always carries (the POD-33's REF n). The host places the chin box over the black. ── */

/** The tape on a chin, or nothing while it is bare. */
export function chinTapeHtml(store: TapeStore, id: string, fallback = '', always = false): string {
  return always || fallback || store.text[id] || store.ink[id] || store.col[id] ? maskingTape(store, id, fallback, { cls: 'mtape-chin' }) : '';
}

/** A chin box: `cls` places it over the black (the meter's own CSS). */
/** `always`: a piece always stuck on, blank until written (the POD02's VU: user, 2026-12-09: "masking tape on the VU") */
export function chinHtml(store: TapeStore, id: string, fallback = '', cls = '', always = false): string {
  return `<div class="mtape-chinbox${cls ? ` ${cls}` : ''}" data-chin="${esc(id)}" data-chin-num="${esc(fallback)}"${always ? ' data-chin-always=""' : ''} title="Click: a piece of masking tape on the meter">${chinTapeHtml(store, id, fallback, always)}</div>`;
}

/** A click (capture it on the rack) on a chin: a piece stuck on and written on. True when it was a chin's. */
export function chinClick(e: Event, store: TapeStore, max = 12): boolean {
  const chin = (e.target as HTMLElement).closest<HTMLElement>('[data-chin]');
  if (!chin || (e.target as HTMLElement).closest('.mtape-in, .mtape-tools')) return false;
  e.preventDefault();
  e.stopPropagation();
  const id = chin.dataset.chin!, fb = chin.dataset.chinNum ?? '';
  if (!chin.querySelector('.mtape')) chin.innerHTML = maskingTape(store, id, fb, { cls: 'mtape-chin' });
  editTape(chin.querySelector<HTMLElement>('.mtape')!, store, () => { chin.innerHTML = chinTapeHtml(store, id, fb, chin.hasAttribute('data-chin-always')); }, max);
  return true;
}
