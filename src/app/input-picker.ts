/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The input picker: the small list of all inputs that opens on a hold or a right-click of an INPUT 1-4 key.
 *
 * Why it is a separate file: it is the menu (DOM) part of the input assignment. input-assign.ts holds the assignments
 * and plays the inputs; this file only shows the list. input-assign.ts re-exports openInputPicker, so the callers
 * import it from there. Used by: input-assign.ts (model-bindings.ts calls it).
 */

import { assignedId, inputChoices } from './input-assign';

/**
 * Gives the state of a generator input from the router: frequency, level, channel mode, on. It gives '' for other inputs.
 *
 * Why: the picker shows how each generator is set and whether it runs.
 */
function liveDetail(id: string): string {
  const r = (window as any).xtmWebRouter;
  if (!r) return '';
  const lvl = (db: number | null | undefined) => (db === null || db === undefined || db <= -100 ? 'off' : `${db} dBFS`);
  const hz = (f: number) => (f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`);
  if (id.startsWith('pod33')) {
    const n = id === 'pod33' ? 0 : Number(id.split(':')[1]) - 1;
    const o = r.pod33Outputs?.[n] ?? r.pod33Config;
    if (!o) return '';
    const f = !o.freq ? 'silence' : o.freqR && o.freqR !== o.freq ? `${hz(o.freq)} / ${hz(o.freqR)}` : hz(o.freq);
    const beep = o.beep ? ` · beep 1/${o.beep} s${o.beepLeft ? ' L' : ''}` : '';
    const on = r.pod33On[n] ? ' · on' : '';
    return `${f} · ${lvl(o.levelDb)} · ${o.channelMode}${beep}${on}`;
  }
  if (id === 'bitbuddy') {
    const b = r.bitBuddyConfig;
    if (!b) return '';
    const src = b.pattern === 'tone' ? hz(b.tone) : b.pattern === 'file' ? (b.fileName || 'file') : b.pattern;
    const fault = b.fault && b.fault !== 'clean' ? ` · ${b.fault}` : '';
    return `${src} · ${lvl(b.level)} · ${b.ext ? 'EXT' : `${b.sampleRate / 1000} kHz`}${fault}${r.bitBuddyEngaged ? ' · on' : ''}`;
  }
  return '';
}

/**
 * Opens the small list of all inputs for button n at (x, y). A click on an item calls `onPick` with its id.
 * Escape or a click outside closes the list.
 *
 * Why: the user holds or right-clicks an INPUT key to select what it plays (model-bindings.ts).
 */
export function openInputPicker(n: number, x: number, y: number, onPick: (id: string) => void): void {
  document.getElementById('xtmInputPicker')?.remove();
  const menu = document.createElement('div');
  menu.id = 'xtmInputPicker';
  menu.className = 'xtm-input-picker';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', `Input ${n}`);
  const cur = assignedId(n);
  let group = '';
  for (const c of inputChoices()) {
    if (c.group !== group) {
      group = c.group;
      const h = document.createElement('div');
      h.className = 'xtm-input-pick-group';
      h.textContent = group;
      menu.appendChild(h);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', c.id === cur ? 'true' : 'false');
    b.className = 'xtm-input-pick' + (c.id === cur ? ' active' : '');
    // Generators show how they are set and whether they run: "POD-33 REF 1 (1 kHz · -18 dBFS · stereo · on)".
    const how = liveDetail(c.id);
    b.textContent = how ? `${c.name} (${how})` : c.name;
    b.title = b.textContent;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.remove();
      onPick(c.id);
    });
    menu.appendChild(b);
  }
  document.body.appendChild(menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
  const close = (e: Event) => {
    if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
    if (e.type === 'pointerdown' && menu.contains(e.target as Node)) return;
    menu.remove();
    document.removeEventListener('pointerdown', close, true);
    document.removeEventListener('keydown', close, true);
  };
  setTimeout(() => {
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('keydown', close, true);
  });
}
