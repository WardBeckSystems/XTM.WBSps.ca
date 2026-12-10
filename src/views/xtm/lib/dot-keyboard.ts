/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Name a red dot-matrix screen (user, 2026-12-04: "if the user clicks on a LED dot matrix where it can be renamed
 * … the QWERTY keyboard should show up with Square white keys … to name the channels of the intercom"): a red
 * screen showing the name as it is typed, a QWERTY of square white keys under it. The computer's own keyboard
 * types too; Enter keeps the name, Escape leaves it as it was; ← → move the cursor, Ctrl+← → the name before / after,
 * Ctrl+Enter keeps it and starts the next name one number up. An empty name gives the screen back its default.
 *
 * T9 (user, 2026-12-04: "an option lower right that turns this into a t9 console … 123 456 789 0 and ✱ and #
 * … panel names should show up when clicking"): the key at the lower right swaps the QWERTY for a phone keypad
 * (and back; remembered). Each press narrows the panel names (the caller's, then the usual broadcast ones) to those
 * its keys spell; they show under the screen, a click takes one. ✱ steps to the next name (with none, turns the
 * last letter over its key's letters), # letters / numbers, 0 a space.
 * #☺ (user, 2026-12-04: "a few special characters … an extension that has emojis"): the letter rows swap for the
 * marks and the pictographs the screen can draw (♥ ★ ♪ ☺ ✓ ✕ → ← ↑ ↓ ● ☎ ⚠, and the broadcast ones: MIC, CAM, LX,
 * SPEAKER, TALLY, HEADPHONES, ON AIR, AUDIO, FADER, MONITOR, PERSON, TALENT, PLACE, THING, DANGER, HIGH VOLTAGE,
 * CLOCK, ALERT, LOCK, HOME; dot glyphs in font-5x7.ts), each key drawn in its dots.
 * The look is css/components/dot-name.css (.dm-kbd).
 */
import { renderDotMatrix } from './dot-matrix';
import { DM_RED, DM_RED_OFF } from './dot-name';
import { FONT_5X7 } from './font-5x7';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM/.+'];
/** the numbers on a keypad beside the letters (user, 2026-12-05: "the keypad should be numbers with the qwerty keyboard") */
const NUM_ROWS = ['123', '456', '789', ' 0 '];
/** the keypad: key → its letters (1: the marks, 0: space) */
const PAD: Record<string, string> = { '1': '.-/+', '2': 'ABC', '3': 'DEF', '4': 'GHI', '5': 'JKL', '6': 'MNO', '7': 'PQRS', '8': 'TUV', '9': 'WXYZ', '0': ' ' };
/** #☺: the marks, then the pictographs */
const SYM_ROWS = ["!?#&()'*=_", '<>@,;:%-/+', 'ZXCVBNM/.+'];
/** the pictographs: always under the keys (user, 2026-12-09: "the emoji should always be there") */
const PIC_ROWS = ['♥★♪☺✓✕●☎⚠→←', '⚲◙☼◄◎ΩΨ∿╪▣↑', '♙♔⌖◫☠⚡◷⍾⚿⌂↓'];
/** what each broadcast pictograph is (its key's tooltip) */
const PIC_NAME: Record<string, string> = { '⚲': 'MIC', '◙': 'CAM', '☼': 'LX', '◄': 'SPEAKER', '◎': 'TALLY', 'Ω': 'HEADPHONES', 'Ψ': 'ON AIR', '∿': 'AUDIO', '╪': 'FADER', '▣': 'MONITOR',
  '♙': 'PERSON', '♔': 'TALENT', '⌖': 'PLACE', '◫': 'THING', '☠': 'DANGER', '⚡': 'HIGH VOLTAGE', '◷': 'CLOCK', '⍾': 'ALERT', '⚿': 'LOCK', '⌂': 'HOME' };
/** a pictograph's key shows its own dots, as the screen draws them (no font on the computer needed) */
const glyph = (c: string) => `<svg class="dm-kbd-glyph" viewBox="-0.8 -0.8 5.6 7.6" aria-hidden="true">${renderDotMatrix(c, 0, 0, 1, 'currentColor', 'transparent')}</svg>`;
const attr = (c: string) => c.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]!));
const PAD_ROWS = ['123', '456', '789', '*0#'];
/** names a panel is usually given, after the caller's own */
const USUAL = ['PRODUCER', 'DIRECTOR', 'TD', 'AUDIO', 'A1', 'A2', 'FLOOR', 'STAGE', 'LIGHTS', 'GFX', 'VIDEO', 'REPLAY', 'HOST', 'TALENT',
  'CAM 1', 'CAM 2', 'CAM 3', 'CAM 4', 'CAM 5', 'CAM 6', 'CCU', 'RF', 'MCR', 'ENG', 'IFB', 'PL', 'PGM', 'PROGRAM', 'PARTY', 'CUE', 'SLATE',
  'OPERATOR', 'TB', 'MIX', 'PTZ', 'EVS', 'TRUCK', 'BOOTH', 'ANNOUNCE', 'SPOTTER', 'STATS', 'TELCO', 'CALLER', 'SATELLITE', 'NEWS'];
const keyOf = (c: string) => (/[0-9]/.test(c) ? c : Object.keys(PAD).find((k) => PAD[k]!.includes(c)) ?? '1');
const spell = (s: string) => [...s].map(keyOf).join('');
const T9_KEY = 'xtm.kbd.t9';
let open: HTMLDivElement | null = null;
let typing: ((e: KeyboardEvent) => void) | null = null;

export interface DotKeyboard {
  /** what is being named, over the screen (e.g. "LINE 1") */
  title: string;
  /** the name now */
  value: string;
  /** characters the screen holds */
  max: number;
  /** the names on the panel now (T9 offers these first) */
  words?: string[];
  /** the name kept ("" = back to the default) */
  done: (name: string) => void;
  /** the name before (-1) or after (+1) this one, to type next (user, 2026-12-09: "CTRL left and CTRL right should go to
   *  the next name and last name", "ctrl and enter selects the next channel and adds 1 to the last digit"); null: none */
  neighbour?: (dir: 1 | -1) => DotKeyboard | null;
}

/** the next name in a run: its last number one up (MIC 1 → MIC 2), else " 2" added */
export const bumpName = (s: string): string => {
  const m = /^(.*?)(\d+)(\D*)$/.exec(s);
  return m ? `${m[1]}${String(+m[2]! + 1).padStart(m[2]!.length, '0')}${m[3]}` : s ? `${s} 2` : '';
};

const fits = (c: string) => !!FONT_5X7[c.toUpperCase()];

export function closeDotKeyboard(): void {
  open?.remove();
  open = null;
  if (typing) document.removeEventListener('keydown', typing, true);
  typing = null;
}

export function openDotKeyboard(o: DotKeyboard): void {
  closeDotKeyboard();
  const clean = (s: string) => [...s.toUpperCase()].filter(fits).join('').slice(0, o.max);
  let v = clean(o.value);
  /** where the next character goes (user, 2026-12-09: "this needs left right backspace and a cursor") */
  let cur = v.length;
  let t9 = (() => { try { return localStorage.getItem(T9_KEY) === '1'; } catch { return false; } })();
  let nums = false; // T9's #: the keys type their numbers
  let sym = false; // #☺: the marks and pictographs for the letter rows
  let typed = spell(v); // the T9 keys behind the name
  let ci = 0; // which matching name
  const dict = [...new Set([...(o.words ?? []), ...USUAL].map(clean).filter(Boolean))];
  const matches = () => (typed ? dict.filter((w) => spell(w).startsWith(typed)) : []);

  const k = document.createElement('div');
  k.className = 'dm-kbd-back';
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
  const paint = () => {
    const scr = k.querySelector<HTMLElement>('.dm-kbd-scr')!;
    // the cursor: the character it is on blinks (user, 2026-12-09: "for editing the selected char blinks"); past the
    // end, a blinking _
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
  /** a keypad key: the matching name's letters so far, else its first letter; ✱ the next name or letter */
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
  const key = (c: string) => {
    if (c === 'ENTER') { closeDotKeyboard(); o.done(v.trim()); return; }
    // keep this one, then the name after or before it: CTRL+ENTER starts it as this one's number one up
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
    if (e.target === k) return key('ESC'); // a click off the keyboard: leave it as it was
    const n = (e.target as Element).closest<HTMLElement>('[data-name]');
    if (n) { v = n.dataset.name!; cur = v.length; typed = spell(v); ci = 0; paint(); return; }
    const b = (e.target as Element).closest<HTMLElement>('[data-k]');
    if (b) key(b.dataset.k!);
  });
  // the computer's keyboard types wherever the focus is while the keyboard is open (user: "i should be able to type")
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
    // on the keypad the computer's digits, * and # are its keys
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
