/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * Name a red dot-matrix screen (user, 2026-12-04: "if the user clicks on a LED dot matrix where it can be renamed
 * … the QWERTY keyboard should show up with Square white keys … to name the channels of the intercom"): a red
 * screen showing the name as it is typed, a QWERTY of square white keys under it. The computer's own keyboard
 * types too; Enter keeps the name, Escape leaves it as it was. An empty name gives the screen back its default.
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
const SYM_ROWS = ["!?#&()'*=_", '<>@,;:%-/+', '♥★♪☺✓✕●☎⚠', '⚲◙☼◄◎ΩΨ∿╪▣', '♙♔⌖◫☠⚡◷⍾⚿⌂', '→←↑↓.'];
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
}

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
  let t9 = (() => { try { return localStorage.getItem(T9_KEY) === '1'; } catch { return false; } })();
  let nums = false; // T9's #: the keys type their numbers
  let sym = false; // #☺: the marks and pictographs for the letter rows
  let typed = spell(v); // the T9 keys behind the name
  let ci = 0; // which matching name
  const dict = [...new Set([...(o.words ?? []), ...USUAL].map(clean).filter(Boolean))];
  const matches = () => (typed ? dict.filter((w) => spell(w).startsWith(typed)) : []);

  const k = document.createElement('div');
  k.className = 'dm-kbd-back';
  const qwerty = () => `<div class="dm-kbd-main"><div class="dm-kbd-letters">${(sym ? SYM_ROWS : ROWS).map((r) => `<div class="dm-kbd-row">${[...r].map((c) => (sym && /[^\x20-\x7e]/.test(c) ? `<button type="button" class="dm-kbd-key dm-kbd-pic" data-k="${attr(c)}" aria-label="${PIC_NAME[c] ?? attr(c)}" title="${PIC_NAME[c] ?? attr(c)}">${glyph(c)}</button>` : `<button type="button" class="dm-kbd-key" data-k="${attr(c)}">${attr(c)}</button>`)).join('')}</div>`).join('')}
    <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="CLEAR">CLEAR</button><button type="button" class="dm-kbd-key dm-kbd-space" data-k=" ">SPACE</button><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="BKSP" aria-label="Back space">⌫</button></div></div>
    <div class="dm-kbd-num" role="group" aria-label="Numbers">${NUM_ROWS.join('').split('').map((c) => (c === ' ' ? '<i></i>' : `<button type="button" class="dm-kbd-key" data-k="${c}">${c}</button>`)).join('')}</div></div>`;
  const pad = () => `<div class="dm-kbd-pad">${PAD_ROWS.map((r) => [...r].map((c) => {
    const sub = c === '*' ? 'NEXT' : c === '#' ? (nums ? 'ABC' : '123') : c === '0' ? '␣' : PAD[c];
    return `<button type="button" class="dm-kbd-key dm-kbd-pkey" data-k="T${c}">${c === '*' ? '✱' : c}<small>${sub}</small></button>`;
  }).join('')).join('')}</div>
    <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="CLEAR">CLEAR</button><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="BKSP" aria-label="Back space">⌫</button></div>`;
  const build = () => {
    k.innerHTML = `<div class="dm-kbd${t9 ? ' dm-kbd-t9' : ''}" role="dialog" aria-label="Name ${o.title}">
      <b class="dm-kbd-title">NAME · ${o.title}</b>
      <div class="dm-kbd-scr" aria-live="polite"></div>
      ${t9 ? '<div class="dm-kbd-names"></div>' : ''}
      ${t9 ? pad() : qwerty()}
      <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="ESC">CANCEL</button><button type="button" class="dm-kbd-key dm-kbd-wide dm-kbd-enter" data-k="ENTER">ENTER</button>${t9 ? '' : `<button type="button" class="dm-kbd-key dm-kbd-mode${sym ? ' on' : ''}" data-k="SYM" title="${sym ? 'Back to the letters' : 'Marks and pictographs'}">${sym ? 'ABC' : '#☺'}</button>`}<button type="button" class="dm-kbd-key dm-kbd-mode" data-k="MODE" title="${t9 ? 'Back to the QWERTY' : 'A T9 keypad: the panel names as you press'}">${t9 ? 'ABC' : 'T9'}</button></div>
    </div>`;
    paint();
    k.querySelector<HTMLElement>('.dm-kbd-enter')?.focus();
  };
  const paint = () => {
    const scr = k.querySelector<HTMLElement>('.dm-kbd-scr')!;
    const shown = (v + (v.length < o.max ? '_' : '')).padEnd(o.max);
    scr.innerHTML = `<svg viewBox="-0.8 -0.8 ${(o.max * 6.2 + 0.4).toFixed(1)} 7.6" preserveAspectRatio="xMidYMid meet">${renderDotMatrix(shown, 0, 0, 1, DM_RED, DM_RED_OFF)}</svg>`;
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
      return paint();
    }
    if (v.length >= o.max) return;
    typed += c;
    ci = 0;
    const m = matches();
    if (nums) v += c;
    else if (m.length) v = m[0]!.slice(0, typed.length);
    else v += PAD[c]![0]!;
    paint();
  };
  const key = (c: string) => {
    if (c === 'ENTER') { closeDotKeyboard(); o.done(v.trim()); return; }
    if (c === 'ESC') { closeDotKeyboard(); return; }
    if (c === 'SYM') { sym = !sym; build(); return; }
    if (c === 'MODE') { t9 = !t9; try { localStorage.setItem(T9_KEY, t9 ? '1' : '0'); } catch {} build(); return; }
    if (c.length === 2 && c[0] === 'T') return padKey(c[1]!);
    if (c === 'BKSP') { v = v.slice(0, -1); typed = typed.slice(0, -1); ci = 0; }
    else if (c === 'CLEAR') { v = ''; typed = ''; ci = 0; }
    else if (c.length === 1 && fits(c) && v.length < o.max) { v += c.toUpperCase(); typed += keyOf(c.toUpperCase()); ci = 0; }
    paint();
  };
  k.addEventListener('click', (e) => {
    if (e.target === k) return key('ESC'); // a click off the keyboard: leave it as it was
    const n = (e.target as Element).closest<HTMLElement>('[data-name]');
    if (n) { v = n.dataset.name!; typed = spell(v); ci = 0; paint(); return; }
    const b = (e.target as Element).closest<HTMLElement>('[data-k]');
    if (b) key(b.dataset.k!);
  });
  // the computer's keyboard types wherever the focus is while the keyboard is open (user: "i should be able to type")
  typing = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const m: Record<string, string> = { Enter: 'ENTER', Escape: 'ESC', Backspace: 'BKSP', Delete: 'CLEAR' };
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
