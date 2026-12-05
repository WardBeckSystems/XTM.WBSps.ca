/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * Name a red dot-matrix screen (user, 2026-12-04: "if the user clicks on a LED dot matrix where it can be renamed
 * … the QWERTY keyboard should show up with Square white keys … to name the channels of the intercom"): a red
 * screen showing the name as it is typed, a QWERTY of square white keys under it. The computer's own keyboard
 * types too; Enter keeps the name, Escape leaves it as it was. An empty name gives the screen back its default.
 * The look is css/components/dot-name.css (.dm-kbd).
 */
import { renderDotMatrix } from './dot-matrix';
import { DM_RED, DM_RED_OFF } from './dot-name';
import { FONT_5X7 } from './font-5x7';

const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM/.+'];
let open: HTMLDivElement | null = null;

export interface DotKeyboard {
  /** what is being named, over the screen (e.g. "LINE 1") */
  title: string;
  /** the name now */
  value: string;
  /** characters the screen holds */
  max: number;
  /** the name kept ("" = back to the default) */
  done: (name: string) => void;
}

const fits = (c: string) => !!FONT_5X7[c.toUpperCase()];

export function closeDotKeyboard(): void { open?.remove(); open = null; }

export function openDotKeyboard(o: DotKeyboard): void {
  closeDotKeyboard();
  let v = [...o.value.toUpperCase()].filter(fits).join('').slice(0, o.max);
  const k = document.createElement('div');
  k.className = 'dm-kbd-back';
  k.innerHTML = `<div class="dm-kbd" role="dialog" aria-label="Name ${o.title}">
    <b class="dm-kbd-title">NAME · ${o.title}</b>
    <div class="dm-kbd-scr" aria-live="polite"></div>
    ${ROWS.map((r) => `<div class="dm-kbd-row">${[...r].map((c) => `<button type="button" class="dm-kbd-key" data-k="${c}">${c}</button>`).join('')}</div>`).join('')}
    <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="CLEAR">CLEAR</button><button type="button" class="dm-kbd-key dm-kbd-space" data-k=" ">SPACE</button><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="BKSP" aria-label="Back space">⌫</button></div>
    <div class="dm-kbd-row"><button type="button" class="dm-kbd-key dm-kbd-wide" data-k="ESC">CANCEL</button><button type="button" class="dm-kbd-key dm-kbd-wide dm-kbd-enter" data-k="ENTER">ENTER</button></div>
  </div>`;
  const scr = k.querySelector<HTMLElement>('.dm-kbd-scr')!;
  const paint = () => {
    const shown = (v + (v.length < o.max ? '_' : '')).padEnd(o.max);
    scr.innerHTML = `<svg viewBox="-0.8 -0.8 ${(o.max * 6.2 + 0.4).toFixed(1)} 7.6" preserveAspectRatio="xMidYMid meet">${renderDotMatrix(shown, 0, 0, 1, DM_RED, DM_RED_OFF)}</svg>`;
  };
  const key = (c: string) => {
    if (c === 'ENTER') { closeDotKeyboard(); o.done(v.trim()); return; }
    if (c === 'ESC') { closeDotKeyboard(); return; }
    if (c === 'BKSP') v = v.slice(0, -1);
    else if (c === 'CLEAR') v = '';
    else if (c.length === 1 && fits(c) && v.length < o.max) v += c.toUpperCase();
    paint();
  };
  k.addEventListener('click', (e) => {
    if (e.target === k) return key('ESC'); // a click off the keyboard: leave it as it was
    const b = (e.target as Element).closest<HTMLElement>('[data-k]');
    if (b) key(b.dataset.k!);
  });
  k.addEventListener('keydown', (e) => {
    const m: Record<string, string> = { Enter: 'ENTER', Escape: 'ESC', Backspace: 'BKSP', Delete: 'CLEAR' };
    const c = m[e.key] ?? (e.key.length === 1 ? e.key : '');
    if (!c) return;
    e.preventDefault();
    e.stopPropagation();
    key(c);
  });
  document.body.appendChild(k);
  open = k;
  paint();
  k.querySelector<HTMLElement>('.dm-kbd-enter')?.focus();
}
