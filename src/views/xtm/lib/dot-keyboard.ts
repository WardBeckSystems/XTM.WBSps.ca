/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The keyboard that names a red dot-matrix screen (user, 2026-12-04: "if the user clicks on a LED dot matrix where it can be renamed
 * … the QWERTY keyboard should show up with Square white keys … to name the channels of the intercom").
 *
 * Why: names on modules come from the user, and many panels have no text field. One keyboard serves all screens.
 * Used by: the faces of COMS, NDI (Network Device Interface), Cart-Library, Distribution, PLACE.STAGE, PreMix and Stream-Deck, WebRouter/src/rx8.ts,
 * modules/venue/view.ts, views/data-stream-view.ts, styleguide/controls.ts.
 *
 * QWERTY:
 * - A red screen shows the name while the user types. A QWERTY of square white keys is below it.
 * - The keyboard of the computer also types. Enter keeps the name. Escape keeps the old name.
 * - ← → move the cursor. Control+← and Control+→ go to the name before and after.
 * - Control+Enter keeps the name and starts the next name with its number one higher.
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
 * marks and the pictographs that the screen can draw (♥ ★ ♪ ☺ ✓ ✕ → ← ↑ ↓ ● ☎ ⚠, and the broadcast ones: `MIC`, `CAM`, LX,
 * SPEAKER, TALLY, HEADPHONES, ON AIR, AUDIO, FADER, MONITOR, PERSON, TALENT, PLACE, THING, DANGER, HIGH VOLTAGE,
 * CLOCK, ALERT, LOCK, HOME; the dot glyphs are in font-5x7.ts). Each key shows its own dots.
 * The look is in css/components/dot-name.css (.dm-kbd).
 */
import { renderDotMatrix } from './dot-matrix';
import { DOT_MATRIX_RED, DOT_MATRIX_RED_OFF } from './dot-name';
import { FONT_5X7 } from './font-5x7';

/** The letter rows of the QWERTY. */
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM/.+'];
/** The number keypad beside the letters (user, 2026-12-05: "the keypad should be numbers with the qwerty keyboard"). */
const NUMBER_ROWS = ['123', '456', '789', ' 0 '];
/** The T9 keypad: each key and its letters (1 = the marks, 0 = space). */
const PAD: Record<string, string> = { '1': '.-/+', '2': 'ABC', '3': 'DEF', '4': 'GHI', '5': 'JKL', '6': 'MNO', '7': 'PQRS', '8': 'TUV', '9': 'WXYZ', '0': ' ' };
/** The #☺ rows: the marks in place of the letters. */
const SYMBOL_ROWS = ["!?#&()'*=_", '<>@,;:%-/+', 'ZXCVBNM/.+'];
/** The pictographs: always below the keys (user, 2026-12-09: "the emoji should always be there"). */
const PICTURE_ROWS = ['♥★♪☺✓✕●☎⚠→←', '⚲◙☼◄◎ΩΨ∿╪▣↑', '♙♔⌖◫☠⚡◷⍾⚿⌂↓'];
/** The name of each broadcast pictograph (the tooltip of its key). */
const PICTURE_NAME: Record<string, string> = { '⚲': 'MIC', '◙': 'CAM', '☼': 'LX', '◄': 'SPEAKER', '◎': 'TALLY', 'Ω': 'HEADPHONES', 'Ψ': 'ON AIR', '∿': 'AUDIO', '╪': 'FADER', '▣': 'MONITOR',
  '♙': 'PERSON', '♔': 'TALENT', '⌖': 'PLACE', '◫': 'THING', '☠': 'DANGER', '⚡': 'HIGH VOLTAGE', '◷': 'CLOCK', '⍾': 'ALERT', '⚿': 'LOCK', '⌂': 'HOME' };
/** Gives the dots of a pictograph for its key, as the screen draws them. Why: the computer needs no font for them. */
const glyph = (character: string) => `<svg class="dm-kbd-glyph" viewBox="-0.8 -0.8 5.6 7.6" aria-hidden="true">${renderDotMatrix(character, 0, 0, 1, 'currentColor', 'transparent')}</svg>`;
/** Escapes text for an HTML (HyperText Markup Language) attribute. */
const attributeText = (character: string) => character.replace(/[&<>"]/g, (special) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[special]!));
/** The rows of the T9 keypad. */
const PAD_ROWS = ['123', '456', '789', '*0#'];
/** The usual names of a panel. T9 offers them after the names of the caller. */
const USUAL = ['PRODUCER', 'DIRECTOR', 'TD', 'AUDIO', 'A1', 'A2', 'FLOOR', 'STAGE', 'LIGHTS', 'GFX', 'VIDEO', 'REPLAY', 'HOST', 'TALENT',
  'CAM 1', 'CAM 2', 'CAM 3', 'CAM 4', 'CAM 5', 'CAM 6', 'CCU', 'RF', 'MCR', 'ENG', 'IFB', 'PL', 'PGM', 'PROGRAM', 'PARTY', 'CUE', 'SLATE',
  'OPERATOR', 'TB', 'MIX', 'PTZ', 'EVS', 'TRUCK', 'BOOTH', 'ANNOUNCE', 'SPOTTER', 'STATS', 'TELCO', 'CALLER', 'SATELLITE', 'NEWS'];
/** Gives the T9 key of a character. */
const keyOf = (character: string) => (/[0-9]/.test(character) ? character : Object.keys(PAD).find((padKey) => PAD[padKey]!.includes(character)) ?? '1');
/** Gives the T9 keys that spell a name. */
const spell = (text: string) => [...text].map(keyOf).join('');
/** The localStorage key of the T9 choice. */
const T9_KEY = 'xtm.kbd.t9';
/** The open keyboard (one at a time) and its keydown listener. */
let open: HTMLDivElement | null = null;
let typing: ((keyEvent: KeyboardEvent) => void) | null = null;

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
  /**
   * Keeps capitals and small letters as typed, with a SHIFT key (XTM (Ward-Beck XTM console) issue 202: the text of a graphic on air). Without it
   * every name is in capitals. T9 spells panel names in capitals, so it is not offered then.
   */
  anyCase?: boolean;
  /** Keeps the name ("" = back to the default). */
  done: (name: string) => void;
  /**
   * Gives the name before (-1) or after (+1) this one, to type next, or null when there is none (user, 2026-12-09:
   * `CTRL left and CTRL right should go to the next name and last name`, `ctrl and enter selects the next channel
   * and adds 1 to the last digit`).
   */
  neighbour?: (direction: 1 | -1) => DotKeyboard | null;
}

/** Gives the next name in a series: its last number one higher (`MIC 1` → `MIC 2`), else " 2" added. Why: Control+Enter. */
export const bumpName = (text: string): string => {
  const match = /^(.*?)(\d+)(\D*)$/.exec(text);
  return match ? `${match[1]}${String(+match[2]! + 1).padStart(match[2]!.length, '0')}${match[3]}` : text ? `${text} 2` : '';
};

/** Tells if the font has the character. Why: the screen shows only what the font can draw. */
const fits = (character: string) => !!FONT_5X7[character.toUpperCase()];

/** Closes the keyboard and removes its key listener. Why: Enter, Escape, a click elsewhere, or a caller. */
export function closeDotKeyboard(): void {
  open?.remove();
  open = null;
  if (typing) document.removeEventListener('keydown', typing, true);
  typing = null;
}

/** Opens the keyboard for one name. Why: a click on a screen that the user can name. */
export function openDotKeyboard(keyboard: DotKeyboard): void {
  closeDotKeyboard();
  const inCase = (text: string) => (keyboard.anyCase ? text : text.toUpperCase());
  const clean = (text: string) => [...inCase(text)].filter(fits).join('').slice(0, keyboard.max);
  let typedValue = clean(keyboard.value);
  /** The position of the next character (user, 2026-12-09: "this needs left right backspace and a cursor"). */
  let cursor = typedValue.length;
  let predictive = !keyboard.anyCase && (() => { try { return localStorage.getItem(T9_KEY) === '1'; } catch { return false; } })();
  let numberMode = false; // The # of T9: the keys type their numbers.
  let symbolMode = false; // #☺: the marks and pictographs in place of the letter rows.
  let smallLetters = false; // SHIFT of `anyCase`: the letter keys type small letters.
  let typed = spell(typedValue); // The T9 keys of the name.
  let ci = 0; // The index of the matching name.
  const dict = [...new Set([...(keyboard.words ?? []), ...USUAL].map(clean).filter(Boolean))];
  /** Gives the character of a letter key as SHIFT shows it. */
  const shifted = (character: string) => (smallLetters ? character.toLowerCase() : character);
  /** Gives the names that the typed T9 keys spell. */
  const matches = () => (typed ? dict.filter((word) => spell(word).startsWith(typed)) : []);

  const keyboardElement = document.createElement('div');
  keyboardElement.className = 'dm-kbd-back';
  /** Gives the HTML of a pictograph key, of the pictograph rows, of the QWERTY and of the T9 keypad. */
  const pictureKey = (character: string) => `<button type="button" class="dm-kbd-key dm-kbd-pic" data-k="${attributeText(character)}" aria-label="${PICTURE_NAME[character] ?? attributeText(character)}" title="${PICTURE_NAME[character] ?? attributeText(character)}">${glyph(character)}</button>`;
  const pictures = () => `<div class="dm-kbd-pics" role="group" aria-label="Pictographs">${PICTURE_ROWS.map((row) => `<div class="dm-kbd-row">${[...row].map(pictureKey).join('')}</div>`).join('')}</div>`;
  const qwerty = () => `<div class="dm-kbd-main"><div class="dm-kbd-letters">${(symbolMode ? SYMBOL_ROWS : ROWS).map((row) => `<div class="dm-kbd-row">${[...row].map(shifted).map((character) => `<button type="button" class="dm-kbd-key" data-k="${attributeText(character)}">${attributeText(character)}</button>`).join('')}</div>`).join('')}
    <div class="dm-kbd-row">${keyboard.anyCase ? `<button type="button" class="dm-kbd-key dm-kbd-wide" data-k="SHIFT" aria-pressed="${smallLetters}" title="SHIFT: capitals or small letters">${smallLetters ? '⇧ abc' : '⇧ ABC'}</button>` : ''}<button type="button" class="dm-kbd-key dm-kbd-wide" data-k="CLEAR">CLEAR</button><button type="button" class="dm-kbd-key dm-kbd-space" data-k=" ">SPACE</button><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="BKSP" aria-label="Back space">⌫</button><button type="button" class="dm-kbd-key" data-k="LEFT" aria-label="Cursor left" title="Cursor left (Ctrl+←: the name before)">◀</button><button type="button" class="dm-kbd-key" data-k="RIGHT" aria-label="Cursor right" title="Cursor right (Ctrl+→: the next name)">▶</button></div></div>
    <div class="dm-kbd-num" role="group" aria-label="Numbers">${NUMBER_ROWS.join('').split('').map((character) => (character === ' ' ? '<i></i>' : `<button type="button" class="dm-kbd-key" data-k="${character}">${character}</button>`)).join('')}</div></div>${pictures()}`;
  const pad = () => `<div class="dm-kbd-pad">${PAD_ROWS.map((row) => [...row].map((character) => {
    const sub = character === '*' ? 'NEXT' : character === '#' ? (numberMode ? 'ABC' : '123') : character === '0' ? '␣' : PAD[character];
    return `<button type="button" class="dm-kbd-key dm-kbd-pkey" data-k="T${character}">${character === '*' ? '✱' : character}<small>${sub}</small></button>`;
  }).join('')).join('')}</div>
    <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="CLEAR">CLEAR</button><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="BKSP" aria-label="Back space">⌫</button></div>${pictures()}`;
  /** Draws the whole keyboard again. Why: a change of mode (T9, #☺, numbers). */
  const build = () => {
    keyboardElement.innerHTML = `<div class="dm-kbd${predictive ? ' dm-kbd-t9' : ''}" role="dialog" aria-label="Name ${keyboard.title}">
      <b class="dm-kbd-title">NAME · ${keyboard.title}</b>
      <div class="dm-kbd-scr" aria-live="polite"></div>
      ${predictive ? '<div class="dm-kbd-names"></div>' : ''}
      ${predictive ? pad() : qwerty()}
      <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="ESC">CANCEL</button><button type="button" class="dm-kbd-key dm-kbd-wide dm-kbd-enter" data-k="ENTER">ENTER</button><button type="button" class="dm-kbd-key dm-kbd-mode" data-k="COPY" title="Copy the name (Ctrl+C)">COPY</button><button type="button" class="dm-kbd-key dm-kbd-mode" data-k="PASTE" title="Paste at the cursor (Ctrl+V)">PASTE</button>${predictive ? '' : `<button type="button" class="dm-kbd-key dm-kbd-mode${symbolMode ? ' on' : ''}" data-k="SYM" title="${symbolMode ? 'Back to the letters' : 'The marks'}">${symbolMode ? 'ABC' : '#!'}</button>`}${keyboard.anyCase ? '' : `<button type="button" class="dm-kbd-key dm-kbd-mode" data-k="MODE" title="${predictive ? 'Back to the QWERTY' : 'A T9 keypad: the panel names as you press'}">${predictive ? 'ABC' : 'T9'}</button>`}</div>
    </div>`;
    paint();
    keyboardElement.querySelector<HTMLElement>('.dm-kbd-enter')?.focus();
  };
  /** Draws the screen and the T9 names again. Why: each key press. */
  const paint = () => {
    const screen = keyboardElement.querySelector<HTMLElement>('.dm-kbd-scr')!;
    // The cursor: its character blinks (user, 2026-12-09: "for editing the selected char blinks"). After the end,
    // a _ blinks.
    const at = Math.min(cursor, keyboard.max - 1);
    const shown = [...typedValue.padEnd(keyboard.max)].map((character, index) => (index === at ? ' ' : character)).join('');
    const blink = ' '.repeat(at) + (typedValue[at] && typedValue[at] !== ' ' ? typedValue[at] : '_');
    screen.innerHTML = `<svg viewBox="-0.8 -0.8 ${(keyboard.max * 6.2 + 0.4).toFixed(1)} 7.6" preserveAspectRatio="xMidYMid meet">${renderDotMatrix(shown, 0, 0, 1, DOT_MATRIX_RED, DOT_MATRIX_RED_OFF)}<g class="dm-kbd-cur">${renderDotMatrix(blink, 0, 0, 1, DOT_MATRIX_RED, 'transparent')}</g></svg>`;
    const list = keyboardElement.querySelector<HTMLElement>('.dm-kbd-names');
    if (list) {
      const candidates = matches();
      list.innerHTML = candidates.slice(0, 12).map((word, index) => `<button type="button" class="dm-kbd-name${index === ci ? ' on' : ''}" data-name="${word}">${word}</button>`).join('');
    }
  };
  /** Handles a keypad key: the letters of the matching name up to now, else the first letter of the key. ✱ = the next name or letter. */
  const padKey = (character: string) => {
    if (character === '#') { numberMode = !numberMode; build(); return; }
    if (character === '*') {
      const candidates = matches();
      if (candidates.length > 1) { ci = (ci + 1) % candidates.length; typedValue = candidates[ci]!.slice(0, typed.length); }
      else if (typedValue) { const last = typedValue.slice(-1), ls = PAD[keyOf(last)] ?? ''; if (ls.length > 1) typedValue = typedValue.slice(0, -1) + ls[(ls.indexOf(last) + 1) % ls.length]; }
      cursor = typedValue.length;
      return paint();
    }
    if (typedValue.length >= keyboard.max) return;
    typed += character;
    ci = 0;
    const currentCandidates = matches();
    if (numberMode) typedValue += character;
    else if (currentCandidates.length) typedValue = currentCandidates[0]!.slice(0, typed.length);
    else typedValue += PAD[character]![0]!;
    cursor = typedValue.length;
    paint();
  };
  /** Handles one key (a character or a command such as ENTER, BKSP, LEFT). Why: the on-screen keys and the computer keys share it. */
  const key = (character: string) => {
    if (character === 'ENTER') { closeDotKeyboard(); keyboard.done(typedValue.trim()); return; }
    // Keep this name, then open the name after or before it. Control+Enter starts it with the number of this name plus one.
    if (character === 'NEXTNUM' || character === 'PREV' || character === 'NEXT') {
      if (!keyboard.neighbour) return;
      const kept = typedValue.trim();
      closeDotKeyboard();
      keyboard.done(kept);
      const neighbour = keyboard.neighbour(character === 'PREV' ? -1 : 1);
      if (neighbour) openDotKeyboard(character === 'NEXTNUM' ? { ...neighbour, value: bumpName(kept) || neighbour.value } : neighbour);
      return;
    }
    if (character === 'COPY') { void navigator.clipboard?.writeText(typedValue.trim()).catch(() => {}); return; }
    if (character === 'PASTE') {
      void navigator.clipboard?.readText().then((pasted) => {
        const add = [...inCase(pasted).replace(/\s+/g, ' ')].filter(fits).join('').slice(0, keyboard.max - typedValue.length);
        typedValue = typedValue.slice(0, cursor) + add + typedValue.slice(cursor); cursor += add.length; typed = spell(typedValue); ci = 0; paint();
      }).catch(() => {});
      return;
    }
    if (character === 'LEFT') { cursor = Math.max(0, cursor - 1); return paint(); }
    if (character === 'RIGHT') { cursor = Math.min(typedValue.length, cursor + 1); return paint(); }
    if (character === 'HOME') { cursor = 0; return paint(); }
    if (character === 'END') { cursor = typedValue.length; return paint(); }
    if (character === 'ESC') { closeDotKeyboard(); return; }
    if (character === 'SHIFT') { smallLetters = !smallLetters; build(); return; }
    if (character === 'SYM') { symbolMode = !symbolMode; build(); return; }
    if (character === 'MODE') { predictive = !predictive; try { localStorage.setItem(T9_KEY, predictive ? '1' : '0'); } catch {} build(); return; }
    if (character.length === 2 && character[0] === 'T') return padKey(character[1]!);
    if (character === 'BKSP') { if (cursor > 0) { typedValue = typedValue.slice(0, cursor - 1) + typedValue.slice(cursor); cursor--; } typed = spell(typedValue); ci = 0; }
    else if (character === 'DEL') { typedValue = typedValue.slice(0, cursor) + typedValue.slice(cursor + 1); typed = spell(typedValue); ci = 0; }
    else if (character === 'CLEAR') { typedValue = ''; cursor = 0; typed = ''; ci = 0; }
    else if (character.length === 1 && fits(character) && typedValue.length < keyboard.max) { typedValue = typedValue.slice(0, cursor) + inCase(character) + typedValue.slice(cursor); cursor++; typed = spell(typedValue); ci = 0; }
    paint();
  };
  keyboardElement.addEventListener('click', (clickEvent) => {
    if (clickEvent.target === keyboardElement) return key('ESC'); // A click outside the keyboard: keep the old name.
    const nameButton = (clickEvent.target as Element).closest<HTMLElement>('[data-name]');
    if (nameButton) { typedValue = nameButton.dataset.name!; cursor = typedValue.length; typed = spell(typedValue); ci = 0; paint(); return; }
    const keyButton = (clickEvent.target as Element).closest<HTMLElement>('[data-k]');
    if (keyButton) key(keyButton.dataset.k!);
  });
  // The keyboard of the computer types while the keyboard is open, wherever the focus is (user: "i should be able to type").
  typing = (keyEvent: KeyboardEvent) => {
    if ((keyEvent.ctrlKey || keyEvent.metaKey) && !keyEvent.altKey) {
      const cm: Record<string, string> = { Enter: 'NEXTNUM', ArrowLeft: 'PREV', ArrowRight: 'NEXT', c: 'COPY', C: 'COPY', v: 'PASTE', V: 'PASTE' };
      if (!cm[keyEvent.key]) return;
      keyEvent.preventDefault();
      keyEvent.stopPropagation();
      return key(cm[keyEvent.key]!);
    }
    if (keyEvent.altKey) return;
    const keyNames: Record<string, string> = { Enter: 'ENTER', Escape: 'ESC', Backspace: 'BKSP', Delete: 'DEL', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Home: 'HOME', End: 'END' };
    let character = keyNames[keyEvent.key] ?? (keyEvent.key.length === 1 ? keyEvent.key : '');
    if (!character) return;
    // On the keypad, the digits, * and # of the computer are its keys.
    if (predictive && /^[0-9*#]$/.test(character)) character = `T${character}`;
    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    key(character);
  };
  document.addEventListener('keydown', typing, true);
  document.body.appendChild(keyboardElement);
  open = keyboardElement;
  build();
}
