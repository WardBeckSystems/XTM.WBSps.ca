/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MASKING TAPE: the labels on the modules, as pieces of tape that the user can write on.
 *
 * Why: the user asked for it (user, 2026-12-07: "these should look like randomly torn piece of MASKING TAPE", "the
 * same on the intercom", "COLOURS", "TEXT", "maybe a pencil so people can draw their own things").
 *
 * A label on a module is a piece of masking tape. Its ends are torn, and each piece has its own tear (from its id,
 * so it is the same piece each time it is drawn). It is a little crooked. A click opens the editor: the TEXT in
 * marker, the COLOURS of the tape, and a PENCIL to draw marks on it (CLEAR takes its own text, colour and marks off:
 * it shows what it inherits again). This browser keeps the
 * tapes, and the statebase shares them.
 *
 * This file holds the colours, the store, the drawing of a piece, its editor and the tape on the chin of a meter.
 * tape-style.ts holds the TAPE STYLE setting, and tape-fit.ts fits the letters. This file starts both and
 * re-exports the public items of tape-style.ts.
 *
 * Used by: the fader strips of the TURRET (P160.WBSps.ca FADER.ts), the strips of the INTERCOM (COMS.WBSps.ca
 * index.ts), the faces of Faders, A566, Compressor, PreMix, Reverb, Sprockets, PLACE.STAGE, WebRouter and Generators,
 * and src/views/xtm/meter/meter-shell.ts. The look is css/components/masking-tape.css.
 */

import { DYMO_VIEW, dymoId, ensureDymoSprite } from './dymo-glyphs';
import { onState } from '../state/statebase';
import { initTapeStyle } from './tape-style';
import { initTapeFit } from './tape-fit';

export { TAPE_STYLES, tapeStyle, setTapeStyle, type TapeStyle } from './tape-style';

/**
 * The named colours of the tapes: masking tape first, then the full resistor colour code in its order: BLACK 0 …
 * WHITE 9, GOLD ±5 %, SILVER ±10 %. The hex values of the old tapes stay the same.
 *
 * Why: the user asked for it (user, 2026-12-12: "need all the resistor code and then some"). pg-fader.ts gives the
 * fader cap the same colour.
 */
export const TAPE_COLOURS: [string, string][] = [
  ['MASKING', '#e8d9a0'],
  ['BLACK', '#1c1c1c'], ['BROWN', '#7b4a24'], ['RED', '#e8432e'], ['ORANGE', '#f08a24'], ['YELLOW', '#f3d53a'],
  ['GREEN', '#4fbf4a'], ['BLUE', '#4a8fe0'], ['VIOLET', '#9a6ad8'], ['GREY', '#8d9095'], ['WHITE', '#f2f2ee'],
  ['GOLD', '#cfa63c'], ['SILVER', '#c3c7cc'],
];
/** The value of each resistor band, for the titles of the swatches. */
const BAND: Record<string, string> = { BLACK: '0', BROWN: '1', RED: '2', ORANGE: '3', YELLOW: '4', GREEN: '5', BLUE: '6', VIOLET: '7', GREY: '8', WHITE: '9', GOLD: '±5 %', SILVER: '±10 %' };
/**
 * The palette below the named colours: the usual ten-by-eight palette. It has the greys, the pure colours, then four
 * tints and three shades of each colour.
 *
 * Why: the user asked for "and then some" (user, 2026-12-12: "i want this colour pallet").
 */
export const TAPE_PALETTE: string[] = [
  '#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff',
  '#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff', '#9900ff', '#ff00ff',
  '#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3', '#d9d2e9', '#ead1dc',
  '#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8', '#b4a7d6', '#d5a6bd',
  '#cc4125', '#e06666', '#f6b26b', '#ffd966', '#93c47d', '#76a5af', '#6d9eeb', '#6fa8dc', '#8e7cc3', '#c27ba0',
  '#a61c00', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3c78d8', '#3d85c6', '#674ea7', '#a64d79',
  '#85200c', '#990000', '#b45f06', '#bf9000', '#38761d', '#134f5c', '#1155cc', '#0b5394', '#351c75', '#741b47',
  '#5b0f00', '#660000', '#783f04', '#7f6000', '#274e13', '#0c343d', '#1c4587', '#073763', '#20124d', '#4c1130',
];
/** Returns true for a dark tape. Why: a dark tape gets light marker and pencil. */
const isDark = (hex: string | undefined): boolean => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? '');
  if (!m) return false;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x!, 16) / 255) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.42;
};

/** The contents of a set of tapes: the text, the colour and the pencil marks of each tape, by its id. Why: each rack keeps its own set. */
export interface TapeStore {
  text: Record<string, string>;
  col: Record<string, string>;
  ink: Record<string, string>;
  save(): void;
}

/** Reads one record from localStorage. A bad or missing value gives {}. */
const load = (k: string): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(k) ?? '{}') ?? {}; } catch { return {}; }
};

/**
 * Reads an object from localStorage again, into the same object (after a change from the statebase).
 *
 * Why: the tape stores and other modules (venue/client.ts, WebRouter, PLACE.STAGE) keep a reference to the object,
 * so the object must stay the same.
 */
export const refill = (o: Record<string, unknown>, key: string) => {
  let v: Record<string, unknown> = {};
  try { v = JSON.parse(localStorage.getItem(key) || '{}'); } catch { /* none */ }
  for (const k of Object.keys(o)) delete o[k];
  Object.assign(o, v);
};

/**
 * Gives the tapes of one rack, kept as `<prefix>.tapes`, `.tapecols` and `.tapeink`.
 *
 * Why: each rack that shows tapes makes one store. The statebase keeps the store the same in each window.
 */
export function tapeStore(prefix: string): TapeStore {
  const s: TapeStore = {
    text: load(`${prefix}.tapes`), col: load(`${prefix}.tapecols`), ink: load(`${prefix}.tapeink`),
    save() {
      try {
        localStorage.setItem(`${prefix}.tapes`, JSON.stringify(s.text));
        localStorage.setItem(`${prefix}.tapecols`, JSON.stringify(s.col));
        localStorage.setItem(`${prefix}.tapeink`, JSON.stringify(s.ink));
      } catch { /* A private window: this page only. */ }
    },
  };
  // One copy, in the statebase (src/state/statebase.ts). Read in what another window or machine writes.
  onState((k) => k.startsWith(`${prefix}.tape`), () => { refill(s.text, `${prefix}.tapes`); refill(s.col, `${prefix}.tapecols`); refill(s.ink, `${prefix}.tapeink`); });
  return s;
}

/** Escapes text for HTML. Why: the user's text goes into the markup. */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// Start the page-wide tape setting and the fit of the letters, in this order (tape-style.ts, tape-fit.ts).
initTapeStyle((text, seed) => maskingTape(null, '', text, { seed }));
initTapeFit();

/** Gives the name of a tape colour ('red'). Why: MYDO (vinyl) and SISTER (laminate) make their own colour from the name. */
const colourName = (hex: string | undefined): string => {
  const c = hex ? TAPE_COLOURS.find(([, h]) => h.toLowerCase() === hex.toLowerCase()) : undefined;
  return c ? c[0].toLowerCase() : hex ? 'any' : 'masking';
};

/**
 * Gives the letters, one span for each letter, the letters of each word in one span (.mtape-w).
 *
 * Why: the MYDO wheel puts each letter a little off the line (masking-tape.css nth-child) and draws it as an embossed
 * SVG (dymo-glyphs.ts). The text stays below the SVG, hidden, so that the user can read it and copy it. In MYDO each
 * letter is a box as tall as the line, so that its glyph is on the middle of the line; the word span keeps those boxes
 * on one line (user, 2026-12-13: "the label should not be so random in height").
 */
const letters = (t: string): string => {
  ensureDymoSprite();
  const ch = (c: string) => {
    const g = dymoId(c);
    return g ? `<span class="mtape-ch mtape-dy">${esc(c)}<svg class="mtape-dyg" viewBox="${DYMO_VIEW}" aria-hidden="true"><use href="#${g}"/></svg></span>` : `<span class="mtape-ch">${esc(c)}</span>`;
  };
  return t.split(' ').map((w) => (w ? `<span class="mtape-w">${[...w].map(ch).join('')}</span>` : '')).join(' ');
};

/**
 * Gives the style of the tear of a piece: two rough ends, straight long edges (from the roll), a small tilt.
 *
 * Why: each piece must look different, but the same seed always gives the same piece.
 */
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
  // A skew of up to 2 % in each direction, different for each piece (user, 2026-12-10: "a skew of 2% a bit or randomeness is key here").
  const skew = ((rnd() - 0.5) * 2 * 1.15).toFixed(2);
  // Also give --tilt. MYDO uses a small part of the tilt, and SISTER uses no tilt. Both keep --skew.
  return `--tilt:${tilt}deg;--skew:${skew}deg;clip-path:polygon(${poly});transform:rotate(${tilt}deg) skewX(${skew}deg)`;
}

/** The viewBox of the pencil marks: 100 × 30, stretched to the tape. */
const INK_VIEW = 'viewBox="0 0 100 30" preserveAspectRatio="none"';

/**
 * Gives the HTML of a piece of tape: its text (or `fallback`, the number that it shows when it has no text), its
 * colour and its pencil marks. An empty `id` gives a plain piece that the user cannot write on.
 *
 * Why: each rack that shows labels draws them with this function.
 */
export function maskingTape(store: TapeStore | null, id: string, fallback: string, o: { cls?: string; attrs?: string; seed?: string; col?: string } = {}): string {
  // A blank piece shows dashes (user, 2026-12-10: "if the label is blank of the masking tape is blank put ------").
  const text = (id && store?.text[id]) || fallback || '------';
  // `o.col`: the colour of a tape that this one inherits (a turret's tape carried down its rack), unless it has its own.
  const col = (id ? store?.col[id] : undefined) || o.col;
  const ink = id ? store?.ink[id] : undefined;
  const style = `${tornStyle(o.seed ?? (id || fallback))}${col ? `;--tape:${col}` : ''}`;
  const own = id && store?.text[id] ? ' mtape-own' : '';
  const edit = id ? ` data-mtape="${esc(id)}" data-num="${esc(fallback)}" role="button" tabindex="0" title="Click: write on it, colour it or draw on it"` : '';
  const tc = colourName(col);
  return `<span class="mtape${own}${o.cls ? ` ${o.cls}` : ''}"${edit}${tc !== 'masking' ? ` data-tc="${tc}"` : ''}${isDark(col) ? ' data-dark=""' : ''}${o.attrs ?? ''} style="${style}"><span class="mtape-text">${letters(text)}</span>${
    ink ? `<svg class="mtape-ink" ${INK_VIEW} aria-hidden="true"><path d="${esc(ink)}"/></svg>` : ''}</span>`;
}

/**
 * Opens the editor on tape `el`: the user types on it, and a bar below it holds the colours and the pencil. Enter or
 * a click away keeps the change. Escape cancels it. `done` draws the rack again.
 *
 * Why: a click on a tape calls it, from the rack that owns the tape.
 */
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

  // The pencil marks: one path in a 100 × 30 box over the tape, stretched to the tape.
  let svg = el.querySelector<SVGSVGElement>('.mtape-ink');
  if (!svg) {
    el.insertAdjacentHTML('beforeend', `<svg class="mtape-ink" ${INK_VIEW} aria-hidden="true"><path d=""/></svg>`);
    svg = el.querySelector<SVGSVGElement>('.mtape-ink')!;
  }
  const path = svg.querySelector('path')!;
  let pencil = false;

  // The bar below the tape is on the page, not in the tape, because the tear would cut it off.
  const bar = document.createElement('div');
  bar.className = 'mtape-tools';
  // The named colours (masking, the resistor code) in a row, and the palette below them.
  const row = document.createElement('div');
  row.className = 'mtape-row';
  const grid = document.createElement('div');
  grid.className = 'mtape-palette';
  const now = (store.col[id] ?? TAPE_COLOURS[0]![1]).toLowerCase();
  const swatch = (hex: string, tc: string, title: string, into: HTMLElement) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = title;
    b.className = 'mtape-sw';
    b.style.background = hex;
    b.style.setProperty('--tape', hex);
    b.dataset.tc = tc; // MYDO / SISTER show their own colour for it.
    if (isDark(hex)) b.dataset.dark = '';
    if (now === hex.toLowerCase()) b.classList.add('on');
    b.addEventListener('click', () => {
      const masking = hex === TAPE_COLOURS[0]![1];
      if (masking) delete store.col[id]; else store.col[id] = hex;
      el.style.setProperty('--tape', hex);
      if (masking) delete el.dataset.tc; else el.dataset.tc = tc;
      if (isDark(hex)) el.dataset.dark = ''; else delete el.dataset.dark;
      bar.querySelectorAll('.mtape-sw').forEach((x) => x.classList.toggle('on', x === b));
      if (!pencil) inp.focus();
    });
    into.append(b);
  };
  for (const [name, hex] of TAPE_COLOURS) swatch(hex, name.toLowerCase(), BAND[name] ? `${name} (${BAND[name]})` : name, row);
  for (const hex of TAPE_PALETTE) swatch(hex, 'any', hex, grid);
  bar.append(row);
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
  rub.title = 'CLEAR: its own text, colour and pencil off; it shows what it inherits again (the name of its source)';
  // CLEAR takes everything of its own off (user, 2026-12-19: "clear should clear the downstream ones to inherit the
  // source name"): a tape down a chain (an EQ, a compressor, a meter after a turret) shows ~<its source> again, in the
  // source's colour; a tape of its own shows its number. It keeps at once (end(true) below draws the rack again).
  rub.addEventListener('click', () => {
    path.setAttribute('d', '');
    inp.value = '';
    delete store.col[id];
    el.style.removeProperty('--tape');
    delete el.dataset.tc;
    delete el.dataset.dark;
    end(true);
  });
  row.append(pen, rub);
  // A tape on top of older tapes (the stacked sources of an M470F): UNSTACK removes the older tapes below it (user,
  // 2026-12-10: "if they want it off the stack they clear it in the label maker").
  if (unstack) {
    const peel = document.createElement('button');
    peel.type = 'button';
    peel.className = 'mtape-word';
    peel.textContent = 'UNSTACK';
    peel.title = 'Peel the older tapes (the sources before) off from under this one';
    peel.addEventListener('click', () => { unstack(); peel.disabled = true; });
    row.append(peel);
  }
  bar.append(grid);
  bar.addEventListener('pointerdown', (p) => p.preventDefault()); // The label keeps its caret.
  document.body.append(bar);
  const place = () => {
    const r = el.getBoundingClientRect(), w = bar.offsetWidth, h = bar.offsetHeight;
    // Keep the bar on screen: centred below the tape, moved in from an edge, or above the tape if there is no space below.
    bar.style.left = `${Math.min(Math.max(r.left + r.width / 2, w / 2 + 4), innerWidth - w / 2 - 4)}px`;
    bar.style.top = `${r.bottom + 4 + h > innerHeight - 4 ? Math.max(4, r.top - 4 - h) : r.bottom + 4}px`;
  };
  place();

  // Drawing: one stroke for each press, with its points in the 100 × 30 box of the tape.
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
    // Remove the field before the rack draws again (a rack does not draw over a tape while the user writes: tapeBusy).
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

/** Returns true while the user writes on a tape in `root`. Why: the rack waits to draw again, so it does not remove the field. */
export const tapeBusy = (root: ParentNode): boolean => !!root.querySelector('.mtape-in');

/* ── The chin of a meter (user, 2026-12-08: "If the user clicks here they can Add a piece of Masking tape to the
   meter", "ditto this"). The black of the meter case below its window holds a piece of tape. A click on the bare
   black puts a piece on and opens the editor. A piece with no text, colour or pencil comes off again. `fallback`:
   a piece that the meter always has (REF n on the POD-33). The host puts the chin box over the black. ── */

/** Gives the tape on a chin, or '' when the chin is bare. Why: chinHtml and chinClick draw the chin with it. */
export function chinTapeHtml(store: TapeStore, id: string, fallback = '', always = false): string {
  return always || fallback || store.text[id] || store.ink[id] || store.col[id] ? maskingTape(store, id, fallback, { cls: 'mtape-chin' }) : '';
}

/**
 * Gives a chin box. `cls` puts it over the black (the CSS of the meter). `always`: a piece is always on it, blank
 * until the user writes (the VU of the POD02: user, 2026-12-09: "masking tape on the VU").
 *
 * Why: meter faces put tape on their chins with it.
 */
export function chinHtml(store: TapeStore, id: string, fallback = '', cls = '', always = false): string {
  return `<div class="mtape-chinbox${cls ? ` ${cls}` : ''}" data-chin="${esc(id)}" data-chin-num="${esc(fallback)}"${always ? ' data-chin-always=""' : ''} title="Click: a piece of masking tape on the meter">${chinTapeHtml(store, id, fallback, always)}</div>`;
}

/**
 * Handles a click on a chin: it puts a piece on and opens the editor. Returns true when the click was on a chin.
 * Listen in the capture phase on the rack.
 *
 * Why: the rack sends each click to it first, so a click on a chin does not reach the meter.
 */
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
