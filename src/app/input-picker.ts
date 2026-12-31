/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The input picker: the small list of all inputs that opens on a hold or a right-click of an INPUT 1-4 key.
 *
 * Why it is a separate file: it is the menu (DOM (Document Object Model)) part of the input assignment. input-assign.ts holds the assignments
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
  const webRouter = (window as any).xtmWebRouter;
  if (!webRouter) return '';
  const levelText = (decibels: number | null | undefined) => (decibels === null || decibels === undefined || decibels <= -100 ? 'off' : `${decibels} dBFS`);
  const hertzText = (frequency: number) => (frequency >= 1000 ? `${frequency / 1000} kHz` : `${frequency} Hz`);
  if (id.startsWith('pod33')) {
    const inputIndex = id === 'pod33' ? 0 : Number(id.split(':')[1]) - 1;
    const output = webRouter.pod33Outputs?.[inputIndex] ?? webRouter.pod33Configuration;
    if (!output) return '';
    const frequencyText = !output.freq ? 'silence' : output.freqR && output.freqR !== output.freq ? `${hertzText(output.freq)} / ${hertzText(output.freqR)}` : hertzText(output.freq);
    // under an identity pattern the beeps do nothing: the line names the pattern as the BEEP knob does (XTM (Ward-Beck XTM console) issue 434)
    const pattern = output.identity === 'glits' ? ' · L1R2' : output.identity === 'ebu_stereo' ? ' · L1' : '';
    const beep = pattern || (output.beep ? ` · beep 1/${output.beep} s${output.beepLeft ? ' L' : ''}` : '');
    const on = webRouter.pod33On[inputIndex] ? ' · on' : '';
    return `${frequencyText} · ${levelText(output.levelDb)} · ${output.channelMode}${beep}${on}`;
  }
  if (id === 'bitbuddy') {
    const bitBuddy = webRouter.bitBuddyConfiguration;
    if (!bitBuddy) return '';
    const source = bitBuddy.pattern === 'tone' ? hertzText(bitBuddy.tone) : bitBuddy.pattern === 'file' ? (bitBuddy.fileName || 'file') : bitBuddy.pattern;
    const fault = bitBuddy.fault && bitBuddy.fault !== 'clean' ? ` · ${bitBuddy.fault}` : '';
    return `${source} · ${levelText(bitBuddy.level)} · ${bitBuddy.ext ? 'EXT' : `${bitBuddy.sampleRate / 1000} kHz`}${fault}${webRouter.bitBuddyEngaged ? ' · on' : ''}`;
  }
  return '';
}

/**
 * Opens the small list of all inputs for button n at (x, y). A click on an item calls `onPick` with its id.
 * Escape or a click outside closes the list.
 *
 * Why: the user holds or right-clicks an INPUT key to select what it plays (model-bindings.ts).
 */
export function openInputPicker(inputIndex: number, left: number, top: number, onPick: (id: string) => void): void {
  document.getElementById('xtmInputPicker')?.remove();
  const menu = document.createElement('div');
  menu.id = 'xtmInputPicker';
  menu.className = 'xtm-input-picker';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', `Input ${inputIndex}`);
  const current = assignedId(inputIndex);
  let group = '';
  for (const choice of inputChoices()) {
    if (choice.group !== group) {
      group = choice.group;
      const heading = document.createElement('div');
      heading.className = 'xtm-input-pick-group';
      heading.textContent = group;
      menu.appendChild(heading);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'menuitemradio');
    button.setAttribute('aria-checked', choice.id === current ? 'true' : 'false');
    button.className = 'xtm-input-pick' + (choice.id === current ? ' active' : '');
    // Generators show how they are set and whether they run: `"POD-33 REF 1 (1 kHz · -18 dBFS · stereo · on)"`.
    const how = liveDetail(choice.id);
    button.textContent = how ? `${choice.name} (${how})` : choice.name;
    button.title = button.textContent;
    button.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      menu.remove();
      onPick(choice.id);
    });
    menu.appendChild(button);
  }
  document.body.appendChild(menu);
  const box = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(left, innerWidth - box.width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(top, innerHeight - box.height - 8))}px`;
  const close = (pointerEvent: Event) => {
    if (pointerEvent instanceof KeyboardEvent && pointerEvent.key !== 'Escape') return;
    if (pointerEvent.type === 'pointerdown' && menu.contains(pointerEvent.target as Node)) return;
    menu.remove();
    document.removeEventListener('pointerdown', close, true);
    document.removeEventListener('keydown', close, true);
  };
  setTimeout(() => {
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('keydown', close, true);
  });
}
