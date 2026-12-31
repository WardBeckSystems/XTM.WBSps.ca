/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The way into the help: the ? key, the ? on each module, FIND, and the text of the manual in the hover card.
 *
 * - ? with the pointer on a module (or the focus in it): the manual of that module.
 * - ? elsewhere, or MANUAL in FIND: a ? stands on each module of the bucket; a press opens its manual.
 * - ? again or Escape: back.
 *
 * Why a separate file: this is all that loads at launch. The panel and the texts (module-manual.ts) load on the first use.
 * Used by: src/app.ts (initialiseModuleHelp).
 */
import { registerHelpText } from '../app/api-hover';
import { MODULE, footOf, modelOf, textOf } from './module-page';

const manual = () => import('./module-manual');
/** The module under the pointer. */
let pointed: HTMLElement | null = null;
/** The ? keys on the modules, while the user picks one. */
let picker: HTMLElement | null = null;

const moduleAt = (target: EventTarget | null): HTMLElement | null => (target instanceof Element ? target.closest<HTMLElement>(MODULE) : null);

/** Takes the ? keys away. */
function closePicker(): void { picker?.remove(); picker = null; }

/** Puts a ? on each module that shows. */
function openPicker(): void {
  closePicker();
  picker = document.createElement('div');
  picker.className = 'mh-picker';
  for (const face of document.querySelectorAll<HTMLElement>(MODULE)) {
    const bounds = face.getBoundingClientRect();
    if (face.parentElement?.closest(MODULE) || bounds.width < 20 || bounds.right < 0 || bounds.bottom < 0 || bounds.left > innerWidth || bounds.top > innerHeight) continue;
    const key = document.createElement('button'), foot = footOf(face);
    key.type = 'button';
    key.textContent = '?';
    key.setAttribute('aria-label', `Manual: ${`${modelOf(face)} ${foot ? textOf(foot) : ''}`.trim()}`);
    Object.assign(key.style, { left: `${bounds.left + bounds.width / 2}px`, top: `${bounds.top + Math.min(bounds.height, innerHeight - bounds.top) / 2}px` });
    key.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); closePicker(); void manual().then((loaded) => loaded.openHelp(face)); });
    picker.append(key);
  }
  if (!picker.childElementCount) { picker = null; return; }
  document.body.append(picker);
  picker.querySelector('button')!.focus({ preventScroll: true });
}

/** Does what the ? key does. */
async function toggle(face: HTMLElement | null): Promise<void> {
  if (picker) { closePicker(); return; }
  const loaded = await manual(), shown = loaded.helpFace();
  if (shown && (!face || face === shown)) { loaded.closeHelp(); return; }
  if (face) await loaded.openHelp(face); else openPicker();
}

/** True when the key press writes text. */
const isTyping = (target: EventTarget | null): boolean => target instanceof HTMLElement && (target.isContentEditable || (target.matches('input, textarea, select') && !target.matches('[type=range], [type=checkbox], [type=radio]')));

/** Starts the listeners, and the entry that FIND lists. Why: src/app.ts calls it one time. */
export function initialiseModuleHelp(): void {
  registerHelpText(async (element) => { const face = moduleAt(element); return face ? (await manual()).controlHelp(face, element) : ''; });
  document.addEventListener('pointerover', (pointerEvent) => { pointed = moduleAt(pointerEvent.target); }, { passive: true });
  document.addEventListener('keydown', (keyboardEvent) => {
    if (keyboardEvent.key === 'Escape') {
      if (picker) closePicker(); else void (document.querySelector('.mh-panel') && manual().then((loaded) => loaded.closeHelp()));
      return;
    }
    if (keyboardEvent.key !== '?' || keyboardEvent.ctrlKey || keyboardEvent.metaKey || keyboardEvent.altKey || keyboardEvent.defaultPrevented || isTyping(keyboardEvent.target)) return;
    keyboardEvent.preventDefault();
    void toggle(moduleAt(document.activeElement) ?? (pointed?.isConnected ? pointed : null));
  });
  addEventListener('hashchange', closePicker);
  addEventListener('resize', closePicker);
  // the footer's key, for a finger; its click does not reach the console
  document.getElementById('btnModuleManuals')?.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); void toggle(null); });
  const entry = Object.assign(document.createElement('span'), { className: 'set-find-alias', hidden: true, title: 'MODULE MANUALS: press ? on a module for its manual' });
  entry.dataset.find = 'MODULE MANUALS';
  entry.dataset.findMore = 'manual help guide how to question mark';
  entry.dataset.findIn = 'HELP';
  entry.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); setTimeout(openPicker, 0); });
  document.body.append(entry);
}
