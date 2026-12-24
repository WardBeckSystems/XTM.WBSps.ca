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
import { initialiseTapeStyle } from './tape-style';
import { initialiseTapeFit } from './tape-fit';

export { TAPE_STYLES, tapeStyle, setTapeStyle, type TapeStyle } from './tape-style';

/**
 * The named colours of the tapes: masking tape first, then the full resistor colour code in its order: BLACK 0 …
 * WHITE 9, GOLD ±5 %, SILVER ±10 %. The hexadecimal values of the old tapes stay the same.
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
const isDark = (colour: string | undefined): boolean => {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour ?? '');
  if (!match) return false;
  const [red, green, blue] = [match[1], match[2], match[3]].map((pair) => parseInt(pair!, 16) / 255) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 0.42;
};

/** The contents of a set of tapes: the text, the colour and the pencil marks of each tape, by its id. Why: each rack keeps its own set. */
export interface TapeStore {
  text: Record<string, string>;
  col: Record<string, string>;
  ink: Record<string, string>;
  save(): void;
}

/** Reads one record from localStorage. A bad or missing value gives {}. */
const load = (key: string): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}; } catch { return {}; }
};

/**
 * Reads an object from localStorage again, into the same object (after a change from the statebase).
 *
 * Why: the tape stores and other modules (venue/client.ts, WebRouter, PLACE.STAGE) keep a reference to the object,
 * so the object must stay the same.
 */
export const refill = (target: Record<string, unknown>, key: string) => {
  let saved: Record<string, unknown> = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch { /* none */ }
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, saved);
};

/**
 * Gives the tapes of one rack, kept as `<prefix>.tapes`, `.tapecols` and `.tapeink`.
 *
 * Why: each rack that shows tapes makes one store. The statebase keeps the store the same in each window.
 */
export function tapeStore(prefix: string): TapeStore {
  const store: TapeStore = {
    text: load(`${prefix}.tapes`), col: load(`${prefix}.tapecols`), ink: load(`${prefix}.tapeink`),
    save() {
      try {
        localStorage.setItem(`${prefix}.tapes`, JSON.stringify(store.text));
        localStorage.setItem(`${prefix}.tapecols`, JSON.stringify(store.col));
        localStorage.setItem(`${prefix}.tapeink`, JSON.stringify(store.ink));
      } catch { /* A private window: this page only. */ }
    },
  };
  // One copy, in the statebase (src/state/statebase.ts). Read in what another window or machine writes.
  onState((key) => key.startsWith(`${prefix}.tape`), () => { refill(store.text, `${prefix}.tapes`); refill(store.col, `${prefix}.tapecols`); refill(store.ink, `${prefix}.tapeink`); });
  return store;
}

/** Escapes text for HTML (HyperText Markup Language). Why: the user's text goes into the markup. */
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

// Start the page-wide tape setting and the fit of the letters, in this order (tape-style.ts, tape-fit.ts).
initialiseTapeStyle((text, seed) => maskingTape(null, '', text, { seed }));
initialiseTapeFit();

/** Gives the name of a tape colour ('red'). Why: MYDO (vinyl) and SISTER (laminate) make their own colour from the name. */
const colourName = (colour: string | undefined): string => {
  const named = colour ? TAPE_COLOURS.find(([, namedColour]) => namedColour.toLowerCase() === colour.toLowerCase()) : undefined;
  return named ? named[0].toLowerCase() : colour ? 'any' : 'masking';
};

/**
 * Gives the letters, one span for each letter, the letters of each word in one span (.mtape-w).
 *
 * Why: the MYDO wheel puts each letter a little off the line (masking-tape.css nth-child) and draws it as an embossed
 * SVG (dymo-glyphs.ts). The text stays below the SVG (Scalable Vector Graphics), hidden, so that the user can read it and copy it. In MYDO each
 * letter is a box as tall as the line, so that its glyph is on the middle of the line; the word span keeps those boxes
 * on one line (user, 2026-12-13: "the label should not be so random in height").
 */
const letters = (text: string): string => {
  ensureDymoSprite();
  const characterHtml = (character: string) => {
    const glyph = dymoId(character);
    return glyph ? `<span class="mtape-ch mtape-dy">${escapeHtml(character)}<svg class="mtape-dyg" viewBox="${DYMO_VIEW}" aria-hidden="true"><use href="#${glyph}"/></svg></span>` : `<span class="mtape-ch">${escapeHtml(character)}</span>`;
  };
  return text.split(' ').map((word) => (word ? `<span class="mtape-w">${[...word].map(characterHtml).join('')}</span>` : '')).join(' ');
};

/**
 * Gives the style of the tear of a piece: two rough ends, straight long edges (from the roll), a small tilt.
 *
 * Why: each piece must look different, but the same seed always gives the same piece.
 */
export function tornStyle(seed: string): string {
  let hash = 2166136261;
  for (let characterIndex = 0; characterIndex < seed.length; characterIndex++) hash = Math.imul(hash ^ seed.charCodeAt(characterIndex), 16777619);
  const random = () => {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
    return ((hash ^= hash >>> 16) >>> 0) / 4294967296;
  };
  const end = (right: boolean) => {
    const pointCount = 5 + Math.floor(random() * 4);
    const points: string[] = [];
    for (let pointIndex = 0; pointIndex <= pointCount; pointIndex++) {
      const down = right ? (pointIndex / pointCount) * 100 : 100 - (pointIndex / pointCount) * 100;
      const across = random() * 6 + (pointIndex % 2 ? 1.5 : 0);
      points.push(`${(right ? 100 - across : across).toFixed(1)}% ${down.toFixed(1)}%`);
    }
    return points;
  };
  const polygon = [...end(true), ...end(false)].join(',');
  const tilt = ((random() - 0.5) * 2.4).toFixed(2);
  // A skew of up to 2 % in each direction, different for each piece (user, 2026-12-10: "a skew of 2% a bit or randomeness is key here").
  const skew = ((random() - 0.5) * 2 * 1.15).toFixed(2);
  // Also give --tilt. MYDO uses a small part of the tilt, and SISTER uses no tilt. Both keep --skew.
  return `--tilt:${tilt}deg;--skew:${skew}deg;clip-path:polygon(${polygon});transform:rotate(${tilt}deg) skewX(${skew}deg)`;
}

/** The viewBox of the pencil marks: 100 × 30, stretched to the tape. */
const INK_VIEW = 'viewBox="0 0 100 30" preserveAspectRatio="none"';

/**
 * Gives the HTML of a piece of tape: its text (or `fallback`, the number that it shows when it has no text), its
 * colour and its pencil marks. An empty `id` gives a plain piece that the user cannot write on.
 *
 * Why: each rack that shows labels draws them with this function.
 */
export function maskingTape(store: TapeStore | null, id: string, fallback: string, options: { cls?: string; attributes?: string; seed?: string; colour?: string } = {}): string {
  // A blank piece shows dashes (user, 2026-12-10: "if the label is blank of the masking tape is blank put ------").
  const text = (id && store?.text[id]) || fallback || '------';
  // `o.col`: the colour of a tape that this one inherits (a turret's tape carried down its rack), unless it has its own.
  const colour = (id ? store?.col[id] : undefined) || options.colour;
  const ink = id ? store?.ink[id] : undefined;
  const style = `${tornStyle(options.seed ?? (id || fallback))}${colour ? `;--tape:${colour}` : ''}`;
  const own = id && store?.text[id] ? ' mtape-own' : '';
  const edit = id ? ` data-mtape="${escapeHtml(id)}" data-num="${escapeHtml(fallback)}" role="button" tabindex="0" title="Click: write on it, colour it or draw on it"` : '';
  const tc = colourName(colour);
  return `<span class="mtape${own}${options.cls ? ` ${options.cls}` : ''}"${edit}${tc !== 'masking' ? ` data-tc="${tc}"` : ''}${isDark(colour) ? ' data-dark=""' : ''}${options.attributes ?? ''} style="${style}"><span class="mtape-text">${letters(text)}</span>${
    ink ? `<svg class="mtape-ink" ${INK_VIEW} aria-hidden="true"><path d="${escapeHtml(ink)}"/></svg>` : ''}</span>`;
}

/**
 * Opens the editor on tape `el`: the user types on it, and a bar below it holds the colours and the pencil. Enter or
 * a click away keeps the change. Escape cancels it. `done` draws the rack again.
 *
 * Why: a click on a tape calls it, from the rack that owns the tape.
 */
export function editTape(label: HTMLElement, store: TapeStore, done: () => void, maximumLength = 12, unstack?: () => void): void {
  if (label.querySelector('.mtape-in')) return;
  const id = label.dataset.mtape!;
  const before = { text: store.text[id], col: store.col[id], ink: store.ink[id] };
  const input = document.createElement('input');
  input.className = 'mtape-in';
  input.value = store.text[id] ?? '';
  input.placeholder = label.dataset.num ?? '';
  input.maxLength = maximumLength;
  input.setAttribute('aria-label', 'Label');
  label.querySelector('.mtape-text')?.replaceWith(input);

  // The pencil marks: one path in a 100 × 30 box over the tape, stretched to the tape.
  let svg = label.querySelector<SVGSVGElement>('.mtape-ink');
  if (!svg) {
    label.insertAdjacentHTML('beforeend', `<svg class="mtape-ink" ${INK_VIEW} aria-hidden="true"><path d=""/></svg>`);
    svg = label.querySelector<SVGSVGElement>('.mtape-ink')!;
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
  const swatch = (colour: string, tc: string, title: string, into: HTMLElement) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = title;
    button.className = 'mtape-sw';
    button.style.background = colour;
    button.style.setProperty('--tape', colour);
    button.dataset.tc = tc; // MYDO / SISTER show their own colour for it.
    if (isDark(colour)) button.dataset.dark = '';
    if (now === colour.toLowerCase()) button.classList.add('on');
    button.addEventListener('click', () => {
      const masking = colour === TAPE_COLOURS[0]![1];
      if (masking) delete store.col[id]; else store.col[id] = colour;
      label.style.setProperty('--tape', colour);
      if (masking) delete label.dataset.tc; else label.dataset.tc = tc;
      if (isDark(colour)) label.dataset.dark = ''; else delete label.dataset.dark;
      bar.querySelectorAll('.mtape-sw').forEach((other) => other.classList.toggle('on', other === button));
      if (!pencil) input.focus();
    });
    into.append(button);
  };
  for (const [name, colour] of TAPE_COLOURS) swatch(colour, name.toLowerCase(), BAND[name] ? `${name} (${BAND[name]})` : name, row);
  for (const colour of TAPE_PALETTE) swatch(colour, 'any', colour, grid);
  bar.append(row);
  const pen = document.createElement('button');
  pen.type = 'button';
  pen.className = 'mtape-word';
  pen.textContent = 'PENCIL';
  pen.addEventListener('click', () => {
    pencil = !pencil;
    pen.classList.toggle('on', pencil);
    label.classList.toggle('mtape-drawing', pencil);
    if (!pencil) input.focus();
  });
  const rub = document.createElement('button');
  rub.type = 'button';
  rub.className = 'mtape-word';
  rub.textContent = 'CLEAR';
  rub.title = 'CLEAR: its own text, colour and pencil off; it shows what it inherits again (the name of its source)';
  // CLEAR takes everything of its own off (user, 2026-12-19: "clear should clear the downstream ones to inherit the
  // source name"): a tape down a chain (an EQUALISER, a compressor, a meter after a turret) shows ~<its source> again, in the
  // source's colour; a tape of its own shows its number. It keeps at once (end(true) below draws the rack again).
  rub.addEventListener('click', () => {
    path.setAttribute('d', '');
    input.value = '';
    delete store.col[id];
    label.style.removeProperty('--tape');
    delete label.dataset.tc;
    delete label.dataset.dark;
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
  bar.addEventListener('pointerdown', (pointerEvent) => pointerEvent.preventDefault()); // The label keeps its caret.
  document.body.append(bar);
  const place = () => {
    const labelBox = label.getBoundingClientRect(), barWidth = bar.offsetWidth, barHeight = bar.offsetHeight;
    // Keep the bar on screen: centred below the tape, moved in from an edge, or above the tape if there is no space below.
    bar.style.left = `${Math.min(Math.max(labelBox.left + labelBox.width / 2, barWidth / 2 + 4), innerWidth - barWidth / 2 - 4)}px`;
    bar.style.top = `${labelBox.bottom + 4 + barHeight > innerHeight - 4 ? Math.max(4, labelBox.top - 4 - barHeight) : labelBox.bottom + 4}px`;
  };
  place();

  // Drawing: one stroke for each press, with its points in the 100 × 30 box of the tape.
  let stroke = false;
  const at = (pointerEvent: PointerEvent) => {
    const box = svg!.getBoundingClientRect();
    return `${(((pointerEvent.clientX - box.left) / box.width) * 100).toFixed(1)} ${(((pointerEvent.clientY - box.top) / box.height) * 30).toFixed(1)}`;
  };
  svg.addEventListener('pointerdown', (pointerEvent) => {
    if (!pencil) return;
    pointerEvent.preventDefault();
    pointerEvent.stopPropagation();
    stroke = true;
    svg!.setPointerCapture(pointerEvent.pointerId);
    path.setAttribute('d', `${path.getAttribute('d') ?? ''}M${at(pointerEvent)} `);
  });
  svg.addEventListener('pointermove', (pointerEvent) => { if (stroke) path.setAttribute('d', `${path.getAttribute('d')}L${at(pointerEvent)} `); });
  svg.addEventListener('pointerup', () => { stroke = false; });

  let finished = false;
  const end = (keep: boolean) => {
    if (finished) return;
    finished = true;
    document.removeEventListener('pointerdown', away, true);
    window.removeEventListener('resize', place);
    bar.remove();
    if (keep) {
      const text = input.value.trim();
      if (text) store.text[id] = text; else delete store.text[id];
      const drawing = (path.getAttribute('d') ?? '').trim();
      if (drawing) store.ink[id] = drawing; else delete store.ink[id];
    } else {
      for (const [field, value] of Object.entries(before) as ['text' | 'col' | 'ink', string | undefined][]) {
        if (value === undefined) delete store[field][id]; else store[field][id] = value;
      }
    }
    store.save();
    // Remove the field before the rack draws again (a rack does not draw over a tape while the user writes: tapeBusy).
    const span = document.createElement('span');
    span.className = 'mtape-text';
    span.innerHTML = letters(store.text[id] ?? label.dataset.num ?? '');
    input.replaceWith(span);
    label.classList.remove('mtape-drawing');
    done();
  };
  const away = (pageEvent: Event) => {
    const target = pageEvent.target as Node;
    if (!label.contains(target) && !bar.contains(target)) end(true);
  };
  document.addEventListener('pointerdown', away, true);
  window.addEventListener('resize', place);
  input.addEventListener('keydown', (keyEvent) => {
    keyEvent.stopPropagation();
    if (keyEvent.key === 'Enter') end(true);
    else if (keyEvent.key === 'Escape') end(false);
  });
  input.addEventListener('click', (clickEvent) => clickEvent.stopPropagation());
  input.focus();
}

/** Returns true while the user writes on a tape in `root`. Why: the rack waits to draw again, so it does not remove the field. */
export const tapeBusy = (root: ParentNode): boolean => !!root.querySelector('.mtape-in');

/* ── The chin of a meter (user, 2026-12-08: "If the user clicks here they can Add a piece of Masking tape to the
   meter", "ditto this"). The black of the meter case below its window holds a piece of tape. A click on the bare
   black puts a piece on and opens the editor. A piece with no text, colour or pencil comes off again. `fallback`:
   a piece that the meter always has (`REF n` on the POD-33). The host puts the chin box over the black. ── */

/** Gives the tape on a chin, or '' when the chin is bare. Why: chinHtml and chinClick draw the chin with it. */
export function chinTapeHtml(store: TapeStore, id: string, fallback = '', always = false): string {
  return always || fallback || store.text[id] || store.ink[id] || store.col[id] ? maskingTape(store, id, fallback, { cls: 'mtape-chin' }) : '';
}

/**
 * Gives a chin box. `cls` puts it over the black (the CSS (Cascading Style Sheets) of the meter). `always`: a piece is always on it, blank
 * until the user writes (the VU (Volume Unit) of the POD02: user, 2026-12-09: "masking tape on the VU").
 *
 * Why: meter faces put tape on their chins with it.
 */
export function chinHtml(store: TapeStore, id: string, fallback = '', className = '', always = false): string {
  return `<div class="mtape-chinbox${className ? ` ${className}` : ''}" data-chin="${escapeHtml(id)}" data-chin-num="${escapeHtml(fallback)}"${always ? ' data-chin-always=""' : ''} title="Click: a piece of masking tape on the meter">${chinTapeHtml(store, id, fallback, always)}</div>`;
}

/**
 * Handles a click on a chin: it puts a piece on and opens the editor. Returns true when the click was on a chin.
 * Listen in the capture phase on the rack.
 *
 * Why: the rack sends each click to it first, so a click on a chin does not reach the meter.
 */
export function chinClick(clickEvent: Event, store: TapeStore, maximumLength = 12): boolean {
  const chin = (clickEvent.target as HTMLElement).closest<HTMLElement>('[data-chin]');
  if (!chin || (clickEvent.target as HTMLElement).closest('.mtape-in, .mtape-tools')) return false;
  clickEvent.preventDefault();
  clickEvent.stopPropagation();
  const id = chin.dataset.chin!, fallback = chin.dataset.chinNum ?? '';
  if (!chin.querySelector('.mtape')) chin.innerHTML = maskingTape(store, id, fallback, { cls: 'mtape-chin' });
  editTape(chin.querySelector<HTMLElement>('.mtape')!, store, () => { chin.innerHTML = chinTapeHtml(store, id, fallback, chin.hasAttribute('data-chin-always')); }, maximumLength);
  return true;
}
