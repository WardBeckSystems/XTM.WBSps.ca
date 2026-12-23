/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The box that brings a long script to the X772 PROMPTER (XTM.WBSps.ca#202).
 *
 * Why: the dot keyboard holds a name, not a script. Text is input, not a picture, so the control-only rule allows it:
 * paste it (or type it) here, or read it from a text file. KEEP sends it; CANCEL and Escape keep the old script.
 */

/** The longest script the box takes, in characters (about 30 000 words). */
const LONGEST_SCRIPT = 200_000;

/** What the caller gives to openScriptBox. */
export interface ScriptBox {
  /** What is being written, above the text. */
  title: string;
  /** The text now. */
  value: string;
  /** Keeps the text. */
  done: (text: string) => void;
}

/** The open box (one at a time). */
let openBox: HTMLElement | null = null;

/** Closes the box. Why: KEEP, CANCEL, Escape, or a second open. */
export function closeScriptBox(): void {
  openBox?.remove();
  openBox = null;
}

/** Opens the box for one script. */
export function openScriptBox(box: ScriptBox): void {
  closeScriptBox();
  const back = document.createElement('div');
  back.className = 'gfx-script-back';
  back.innerHTML = `<div class="gfx-script" role="dialog" aria-modal="true">
    <b class="gfx-script-title"></b>
    <textarea class="gfx-script-text" rows="16" spellcheck="true" maxlength="${LONGEST_SCRIPT}" aria-label="The script's text"></textarea>
    <input type="file" accept=".txt,.md,text/plain" hidden>
    <div class="gfx-script-keys">
      <button type="button" class="wbs-key" data-script="file">FILE</button>
      <button type="button" class="wbs-key" data-script="cancel">CANCEL</button>
      <button type="button" class="wbs-key" data-script="keep">KEEP</button>
    </div>
  </div>`;
  back.querySelector('.gfx-script-title')!.textContent = box.title;
  const text = back.querySelector('textarea')!;
  const file = back.querySelector<HTMLInputElement>('input[type="file"]')!;
  text.value = box.value;
  file.addEventListener('change', () => {
    void file.files?.[0]?.text().then((contents) => { text.value = contents.replace(/\r\n?/g, '\n').slice(0, LONGEST_SCRIPT); });
  });
  back.addEventListener('click', (clickEvent) => {
    const choice = (clickEvent.target as Element).closest<HTMLElement>('[data-script]')?.dataset.script;
    if (choice === 'file') file.click();
    else if (choice === 'keep') { closeScriptBox(); box.done(text.value); }
    else if (choice === 'cancel') closeScriptBox();
  });
  // the console's own keys must not act while the user types
  back.addEventListener('keydown', (keyEvent) => {
    keyEvent.stopPropagation();
    if (keyEvent.key === 'Escape') closeScriptBox();
  });
  document.body.appendChild(back);
  openBox = back;
  text.focus();
}
