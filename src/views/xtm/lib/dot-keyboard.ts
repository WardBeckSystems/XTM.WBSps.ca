/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The keyboard that names a red dot-matrix screen (user, 2026-12-04: "if the user clicks on a LED dot matrix where it can be renamed
 * … the QWERTY keyboard should show up with Square white keys … to name the channels of the intercom").
 *
 * Why: names on modules come from the user, and many panels have no text field. One keyboard serves all screens.
 * Used by: the faces of COMS, NDI, Cart-Library, Distribution, PLACE.STAGE, PreMix and Stream-Deck, WebRouter/src/rx8.ts,
 * modules/venue/view.ts, views/data-stream-view.ts, styleguide/controls.ts.
 *
 * QWERTY:
 * - A red screen shows the name while the user types. A QWERTY of square white keys is below it.
 * - The keyboard of the computer also types. Enter keeps the name. Escape keeps the old name.
 * - ← → move the cursor. Ctrl+← and Ctrl+→ go to the name before and after.
 * - Ctrl+Enter keeps the name and starts the next name with its number one higher.
 * - An empty name gives the screen its default name again.
 *
 * T9 (user, 2026-12-04: "an option lower right that turns this into a t9 console … 123 456 789 0 and ✱ and #
 * … panel names should show up when clicking"):
 * - The key at the lower right changes the QWERTY to a phone keypad and back. The browser keeps the choice.
 * - Each press keeps only the panel names (those of the caller, then the usual broadcast names) that its keys spell.
 *   They show below the screen; a click takes one.
 * - ✱ goes to the next name (when there is none, it changes the last letter to the next letter of its key).
 * - # changes between letters and numbers. 0 is a space.
 *
 * #☺ (user, 2026-12-04: "a few special characters … an extension that has emojis"): the letter rows change to the
 * marks and the pictographs that the screen can draw (♥ ★ ♪ ☺ ✓ ✕ → ← ↑ ↓ ● ☎ ⚠, and the broadcast ones: MIC, CAM, LX,
 * SPEAKER, TALLY, HEADPHONES, ON AIR, AUDIO, FADER, MONITOR, PERSON, TALENT, PLACE, THING, DANGER, HIGH VOLTAGE,
 * CLOCK, ALERT, LOCK, HOME; the dot glyphs are in font-5x7.ts). Each key shows its own dots.
 * The look is in css/components/dot-name.css (.dm-kbd).
 */
import { renderDotMatrix } from './dot-matrix';
import { DM_RED, DM_RED_OFF } from './dot-name';
import { FONT_5X7 } from './font-5x7';

/** The letter rows of the QWERTY. */
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM/.+'];
/** The number keypad beside the letters (user, 2026-12-05: "the keypad should be numbers with the qwerty keyboard"). */
const NUM_ROWS = ['123', '456', '789', ' 0 '];
/** The T9 keypad: each key and its letters (1 = the marks, 0 = space). */
const PAD: Record<string, string> = { '1': '.-/+', '2': 'ABC', '3': 'DEF', '4': 'GHI', '5': 'JKL', '6': 'MNO', '7': 'PQRS', '8': 'TUV', '9': 'WXYZ', '0': ' ' };
/** The #☺ rows: the marks in place of the letters. */
const SYM_ROWS = ["!?#&()'*=_", '<>@,;:%-/+', 'ZXCVBNM/.+'];
/** The pictographs: always below the keys (user, 2026-12-09: "the emoji should always be there"). */
const PIC_ROWS = ['♥★♪☺✓✕●☎⚠→←', '⚲◙☼◄◎ΩΨ∿╪▣↑', '♙♔⌖◫☠⚡◷⍾⚿⌂↓'];
/** The name of each broadcast pictograph (the tooltip of its key). */
const PIC_NAME: Record<string, string> = { '⚲': 'MIC', '◙': 'CAM', '☼': 'LX', '◄': 'SPEAKER', '◎': 'TALLY', 'Ω': 'HEADPHONES', 'Ψ': 'ON AIR', '∿': 'AUDIO', '╪': 'FADER', '▣': 'MONITOR',
  '♙': 'PERSON', '♔': 'TALENT', '⌖': 'PLACE', '◫': 'THING', '☠': 'DANGER', '⚡': 'HIGH VOLTAGE', '◷': 'CLOCK', '⍾': 'ALERT', '⚿': 'LOCK', '⌂': 'HOME' };
/** Gives the dots of a pictograph for its key, as the screen draws them. Why: the computer needs no font for them. */
const glyph = (c: string) => `<svg class="dm-kbd-glyph" viewBox="-0.8 -0.8 5.6 7.6" aria-hidden="true">${renderDotMatrix(c, 0, 0, 1, 'currentColor', 'transparent')}</svg>`;
/** Escapes text for an HTML attribute. */
const attr = (c: string) => c.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]!));
/** The rows of the T9 keypad. */
const PAD_ROWS = ['123', '456', '789', '*0#'];
/** The usual names of a panel. T9 offers them after the names of the caller. */
const USUAL = ['PRODUCER', 'DIRECTOR', 'TD', 'AUDIO', 'A1', 'A2', 'FLOOR', 'STAGE', 'LIGHTS', 'GFX', 'VIDEO', 'REPLAY', 'HOST', 'TALENT',
  'CAM 1', 'CAM 2', 'CAM 3', 'CAM 4', 'CAM 5', 'CAM 6', 'CCU', 'RF', 'MCR', 'ENG', 'IFB', 'PL', 'PGM', 'PROGRAM', 'PARTY', 'CUE', 'SLATE',
  'OPERATOR', 'TB', 'MIX', 'PTZ', 'EVS', 'TRUCK', 'BOOTH', 'ANNOUNCE', 'SPOTTER', 'STATS', 'TELCO', 'CALLER', 'SATELLITE', 'NEWS'];
/** Gives the T9 key of a character. */
const keyOf = (c: string) => (/[0-9]/.test(c) ? c : Object.keys(PAD).find((k) => PAD[k]!.includes(c)) ?? '1');
/** Gives the T9 keys that spell a name. */
const spell = (s: string) => [...s].map(keyOf).join('');
/** The localStorage key of the T9 choice. */
const T9_KEY = 'xtm.kbd.t9';
/** The open keyboard (one at a time) and its keydown listener. */
let open: HTMLDivElement | null = null;
let typing: ((e: KeyboardEvent) => void) | null = null;

/** What the caller gives to openDotKeyboard. Why: the keyboard does not know the panel; the caller gives the name and keeps it. */
export interface DotKeyboard {
  /** What the user names, above the screen (for example "LINE 1"). */
  title: string;
  /** The name now. */
  value: string;
  /** The number of characters that the screen holds. */
  max: number;
  /** The names on the panel now (T9 offers these first). */
  words?: string[];
  /** Keeps the name ("" = back to the default). */
  done: (name: string) => void;
  /**
   * Gives the name before (-1) or after (+1) this one, to type next, or null when there is none (user, 2026-12-09:
   * "CTRL left and CTRL right should go to the next name and last name", "ctrl and enter selects the next channel
   * and adds 1 to the last digit").
   */
  neighbour?: (dir: 1 | -1) => DotKeyboard | null;
}

/** Gives the next name in a series: its last number one higher (MIC 1 → MIC 2), else " 2" added. Why: Ctrl+Enter. */
export const bumpName = (s: string): string => {
  const m = /^(.*?)(\d+)(\D*)$/.exec(s);
  return m ? `${m[1]}${String(+m[2]! + 1).padStart(m[2]!.length, '0')}${m[3]}` : s ? `${s} 2` : '';
};

/** Tells if the font has the character. Why: the screen shows only what the font can draw. */
const fits = (c: string) => !!FONT_5X7[c.toUpperCase()];

/** Closes the keyboard and removes its key listener. Why: Enter, Escape, a click elsewhere, or a caller. */
export function closeDotKeyboard(): void {
  open?.remove();
  open = null;
  if (typing) document.removeEventListener('keydown', typing, true);
  typing = null;
}

/** Opens the keyboard for one name. Why: a click on a screen that the user can name. */
export function openDotKeyboard(o: DotKeyboard): void {
  closeDotKeyboard();
  const clean = (s: string) => [...s.toUpperCase()].filter(fits).join('').slice(0, o.max);
  let v = clean(o.value);
  /** The position of the next character (user, 2026-12-09: "this needs left right backspace and a cursor"). */
  let cur = v.length;
  let t9 = (() => { try { return localStorage.getItem(T9_KEY) === '1'; } catch { return false; } })();
  let nums = false; // The # of T9: the keys type their numbers.
  let sym = false; // #☺: the marks and pictographs in place of the letter rows.
  let typed = spell(v); // The T9 keys of the name.
  let ci = 0; // The index of the matching name.
  const dict = [...new Set([...(o.words ?? []), ...USUAL].map(clean).filter(Boolean))];
  /** Gives the names that the typed T9 keys spell. */
  const matches = () => (typed ? dict.filter((w) => spell(w).startsWith(typed)) : []);

  const k = document.createElement('div');
  k.className = 'dm-kbd-back';
  /** Gives the HTML of a pictograph key, of the pictograph rows, of the QWERTY and of the T9 keypad. */
  const picKey = (c: string) => `<button type="button" class="dm-kbd-key dm-kbd-pic" data-k="${attr(c)}" aria-label="${PIC_NAME[c] ?? attr(c)}" title="${PIC_NAME[c] ?? attr(c)}">${glyph(c)}</button>`;
  const pics = () => `<div class="dm-kbd-pics" role="group" aria-label="Pictographs">${PIC_ROWS.map((r) => `<div class="dm-kbd-row">${[...r].map(picKey).join('')}</div>`).join('')}</div>`;
  const qwerty = () => `<div class="dm-kbd-main"><div class="dm-kbd-letters">${(sym ? SYM_ROWS : ROWS).map((r) => `<div class="dm-kbd-row">${[...r].map((c) => `<button type="button" class="dm-kbd-key" data-k="${attr(c)}">${attr(c)}</button>`).join('')}</div>`).join('')}
    <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="CLEAR">CLEAR</button><button type="button" class="dm-kbd-key dm-kbd-space" data-k=" ">SPACE</button><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="BKSP" aria-label="Back space">⌫</button><button type="button" class="dm-kbd-key" data-k="LEFT" aria-label="Cursor left" title="Cursor left (Ctrl+←: the name before)">◀</button><button type="button" class="dm-kbd-key" data-k="RIGHT" aria-label="Cursor right" title="Cursor right (Ctrl+→: the next name)">▶</button></div></div>
    <div class="dm-kbd-num" role="group" aria-label="Numbers">${NUM_ROWS.join('').split('').map((c) => (c === ' ' ? '<i></i>' : `<button type="button" class="dm-kbd-key" data-k="${c}">${c}</button>`)).join('')}</div></div>${pics()}`;
  const pad = () => `<div class="dm-kbd-pad">${PAD_ROWS.map((r) => [...r].map((c) => {
    const sub = c === '*' ? 'NEXT' : c === '#' ? (nums ? 'ABC' : '123') : c === '0' ? '␣' : PAD[c];
    return `<button type="button" class="dm-kbd-key dm-kbd-pkey" data-k="T${c}">${c === '*' ? '✱' : c}<small>${sub}</small></button>`;
  }).join('')).join('')}</div>
    <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="CLEAR">CLEAR</button><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="BKSP" aria-label="Back space">⌫</button></div>${pics()}`;
  /** Draws the whole keyboard again. Why: a change of mode (T9, #☺, numbers). */
  const build = () => {
    k.innerHTML = `<div class="dm-kbd${t9 ? ' dm-kbd-t9' : ''}" role="dialog" aria-label="Name ${o.title}">
      <b class="dm-kbd-title">NAME · ${o.title}</b>
      <div class="dm-kbd-scr" aria-live="polite"></div>
      ${t9 ? '<div class="dm-kbd-names"></div>' : ''}
      ${t9 ? pad() : qwerty()}
      <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="ESC">CANCEL</button><button type="button" class="dm-kbd-key dm-kbd-wide dm-kbd-enter" data-k="ENTER">ENTER</button><button type="button" class="dm-kbd-key dm-kbd-mode" data-k="COPY" title="Copy the name (Ctrl+C)">COPY</button><button type="button" class="dm-kbd-key dm-kbd-mode" data-k="PASTE" title="Paste at the cursor (Ctrl+V)">PASTE</button>${t9 ? '' : `<button type="button" class="dm-kbd-key dm-kbd-mode${sym ? ' on' : ''}" data-k="SYM" title="${sym ? 'Back to the letters' : 'The marks'}">${sym ? 'ABC' : '#!'}</button>`}<button type="button" class="dm-kbd-key dm-kbd-mode" data-k="MODE" title="${t9 ? 'Back to the QWERTY' : 'A T9 keypad: the panel names as you press'}">${t9 ? 'ABC' : 'T9'}</button></div>
    </div>`;
    paint();
    k.querySelector<HTMLElement>('.dm-kbd-enter')?.focus();
  };
  /** Draws the screen and the T9 names again. Why: each key press. */
  const paint = () => {
    const scr = k.querySelector<HTMLElement>('.dm-kbd-scr')!;
    // The cursor: its character blinks (user, 2026-12-09: "for editing the selected char blinks"). After the end,
    // a _ blinks.
    const at = Math.min(cur, o.max - 1);
    const shown = [...v.padEnd(o.max)].map((c, i) => (i === at ? ' ' : c)).join('');
    const blink = ' '.repeat(at) + (v[at] && v[at] !== ' ' ? v[at] : '_');
    scr.innerHTML = `<svg viewBox="-0.8 -0.8 ${(o.max * 6.2 + 0.4).toFixed(1)} 7.6" preserveAspectRatio="xMidYMid meet">${renderDotMatrix(shown, 0, 0, 1, DM_RED, DM_RED_OFF)}<g class="dm-kbd-cur">${renderDotMatrix(blink, 0, 0, 1, DM_RED, 'transparent')}</g></svg>`;
    const list = k.querySelector<HTMLElement>('.dm-kbd-names');
    if (list) {
      const m = matches();
      list.innerHTML = m.slice(0, 12).map((w, i) => `<button type="button" class="dm-kbd-name${i === ci ? ' on' : ''}" data-name="${w}">${w}</button>`).join('');
    }
  };
  /** Handles a keypad key: the letters of the matching name up to now, else the first letter of the key. ✱ = the next name or letter. */
  const padKey = (c: string) => {
    if (c === '#') { nums = !nums; build(); return; }
    if (c === '*') {
      const m = matches();
      if (m.length > 1) { ci = (ci + 1) % m.length; v = m[ci]!.slice(0, typed.length); }
      else if (v) { const last = v.slice(-1), ls = PAD[keyOf(last)] ?? ''; if (ls.length > 1) v = v.slice(0, -1) + ls[(ls.indexOf(last) + 1) % ls.length]; }
      cur = v.length;
      return paint();
    }
    if (v.length >= o.max) return;
    typed += c;
    ci = 0;
    const m = matches();
    if (nums) v += c;
    else if (m.length) v = m[0]!.slice(0, typed.length);
    else v += PAD[c]![0]!;
    cur = v.length;
    paint();
  };
  /** Handles one key (a character or a command such as ENTER, BKSP, LEFT). Why: the on-screen keys and the computer keys share it. */
  const key = (c: string) => {
    if (c === 'ENTER') { closeDotKeyboard(); o.done(v.trim()); return; }
    // Keep this name, then open the name after or before it. Ctrl+Enter starts it with the number of this name plus one.
    if (c === 'NEXTNUM' || c === 'PREV' || c === 'NEXT') {
      if (!o.neighbour) return;
      const kept = v.trim();
      closeDotKeyboard();
      o.done(kept);
      const n = o.neighbour(c === 'PREV' ? -1 : 1);
      if (n) openDotKeyboard(c === 'NEXTNUM' ? { ...n, value: bumpName(kept) || n.value } : n);
      return;
    }
    if (c === 'COPY') { void navigator.clipboard?.writeText(v.trim()).catch(() => {}); return; }
    if (c === 'PASTE') {
      void navigator.clipboard?.readText().then((t) => {
        const add = [...t.toUpperCase().replace(/\s+/g, ' ')].filter(fits).join('').slice(0, o.max - v.length);
        v = v.slice(0, cur) + add + v.slice(cur); cur += add.length; typed = spell(v); ci = 0; paint();
      }).catch(() => {});
      return;
    }
    if (c === 'LEFT') { cur = Math.max(0, cur - 1); return paint(); }
    if (c === 'RIGHT') { cur = Math.min(v.length, cur + 1); return paint(); }
    if (c === 'HOME') { cur = 0; return paint(); }
    if (c === 'END') { cur = v.length; return paint(); }
    if (c === 'ESC') { closeDotKeyboard(); return; }
    if (c === 'SYM') { sym = !sym; build(); return; }
    if (c === 'MODE') { t9 = !t9; try { localStorage.setItem(T9_KEY, t9 ? '1' : '0'); } catch {} build(); return; }
    if (c.length === 2 && c[0] === 'T') return padKey(c[1]!);
    if (c === 'BKSP') { if (cur > 0) { v = v.slice(0, cur - 1) + v.slice(cur); cur--; } typed = spell(v); ci = 0; }
    else if (c === 'DEL') { v = v.slice(0, cur) + v.slice(cur + 1); typed = spell(v); ci = 0; }
    else if (c === 'CLEAR') { v = ''; cur = 0; typed = ''; ci = 0; }
    else if (c.length === 1 && fits(c) && v.length < o.max) { v = v.slice(0, cur) + c.toUpperCase() + v.slice(cur); cur++; typed = spell(v); ci = 0; }
    paint();
  };
  k.addEventListener('click', (e) => {
    if (e.target === k) return key('ESC'); // A click outside the keyboard: keep the old name.
    const n = (e.target as Element).closest<HTMLElement>('[data-name]');
    if (n) { v = n.dataset.name!; cur = v.length; typed = spell(v); ci = 0; paint(); return; }
    const b = (e.target as Element).closest<HTMLElement>('[data-k]');
    if (b) key(b.dataset.k!);
  });
  // The keyboard of the computer types while the keyboard is open, wherever the focus is (user: "i should be able to type").
  typing = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const cm: Record<string, string> = { Enter: 'NEXTNUM', ArrowLeft: 'PREV', ArrowRight: 'NEXT', c: 'COPY', C: 'COPY', v: 'PASTE', V: 'PASTE' };
      if (!cm[e.key]) return;
      e.preventDefault();
      e.stopPropagation();
      return key(cm[e.key]!);
    }
    if (e.altKey) return;
    const m: Record<string, string> = { Enter: 'ENTER', Escape: 'ESC', Backspace: 'BKSP', Delete: 'DEL', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Home: 'HOME', End: 'END' };
    let c = m[e.key] ?? (e.key.length === 1 ? e.key : '');
    if (!c) return;
    // On the keypad, the digits, * and # of the computer are its keys.
    if (t9 && /^[0-9*#]$/.test(c)) c = `T${c}`;
    e.preventDefault();
    e.stopPropagation();
    key(c);
  };
  document.addEventListener('keydown', typing, true);
  document.body.appendChild(k);
  open = k;
  build();
}
