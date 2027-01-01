/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The console's own questions in the page: `tell` (a message and OK), `ask` (yes or CANCEL), `askText` (a line of
 * text) and `choose` (one of several keys, or CANCEL).
 *
 * Why: the browser's alert, confirm and prompt stop the whole page until they are answered: the meters, the clocks and
 * the Tap's flow stand still (XTM.WBSps.ca#358). These wait for the answer while the page runs on.
 * - The look: the runtime prompts' (.pg-fix, css/components/routing-console.css, as version-prompt.ts).
 * - Escape and a press beside the box answer "no"; Enter in the line of text answers "yes". The focus goes back to
 *   the key that asked. One question shows at a time: a new one answers the one before with "no".
 *
 * Used by: src/app/pwa-install.ts, src/modules/logic, src/tap/cbc-checks.ts, src/config/console-conflict.ts and module repositories
 * (as `../../src/app/ask`).
 */

/** Ends the question that shows, as answered "no". */
let dismiss: (() => void) | null = null;

/** Shows the box; gives the text of the line (or '' with no line) for "yes", the words of a key of `more`, null for "no". */
function show(words: string, yes: string, no: string | null, line: string | null, more: string[] = []): Promise<string | null> {
  dismiss?.();
  return new Promise((resolve) => {
    const before = document.activeElement as HTMLElement | null;
    const box = document.createElement('div');
    box.className = 'pg-fix-backdrop';
    box.innerHTML = `<div class="pg-fix" role="alertdialog" aria-modal="true" aria-describedby="askWords" aria-label="Ward-Beck XTM">
      <div class="pg-fix-kicker">Ward-Beck XTM</div>
      <p class="pg-fix-why" id="askWords" style="white-space: pre-line"></p>
      ${line === null ? '' : '<input type="text" class="pg-fix-line" aria-describedby="askWords">'}
      <div class="pg-fix-actions"><button type="button" data-ask="yes"></button>${more.map(() => '<button type="button" data-ask="more"></button>').join('')}${no === null ? '' : '<button type="button" data-ask="no"></button>'}</div>
    </div>`;
    // the words and the names of the keys as text, never as markup: they carry names from programs and the network
    box.querySelector('#askWords')!.textContent = words;
    box.querySelector('[data-ask="yes"]')!.textContent = yes;
    box.querySelectorAll('[data-ask="more"]').forEach((moreKey, position) => { moreKey.textContent = more[position]!; });
    const noKey = box.querySelector('[data-ask="no"]');
    if (noKey) noKey.textContent = no;
    const input = box.querySelector('input');
    if (input) input.value = line!;
    const answer = (value: string | null) => {
      if (!box.isConnected) return;
      box.remove();
      dismiss = null;
      before?.focus();
      resolve(value);
    };
    dismiss = () => answer(null);
    box.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      const target = clickEvent.target as HTMLElement;
      const pressed = target.closest<HTMLElement>('[data-ask]'), key = pressed?.dataset.ask;
      if (key === 'yes') answer(input?.value ?? '');
      else if (key === 'more') answer(pressed!.textContent);
      else if (key === 'no' || target === box) answer(null);
    });
    box.addEventListener('keydown', (keyEvent) => {
      keyEvent.stopPropagation(); // the console's keys do not act while a question shows
      if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); answer(null); }
      else if (keyEvent.key === 'Enter' && keyEvent.target === input) { keyEvent.preventDefault(); answer(input!.value); }
      else if (keyEvent.key === 'Tab') {
        // the focus stays in the box
        const stops = Array.from(box.querySelectorAll<HTMLElement>('input, button')), at = stops.indexOf(document.activeElement as HTMLElement);
        keyEvent.preventDefault();
        stops[(at + (keyEvent.shiftKey ? -1 : 1) + stops.length) % stops.length]!.focus();
      }
    });
    document.body.append(box);
    // a question that changes or removes something starts on "no", so that Enter alone does nothing
    (input ?? box.querySelector<HTMLElement>('[data-ask="no"]') ?? box.querySelector<HTMLElement>('[data-ask="yes"]')!).focus();
    input?.select();
  });
}

/** Says `words` with OK. */
export const tell = (words: string): Promise<void> => show(words, 'OK', null, null).then(() => {});
/** Asks `words`; true when the key named `yes` is pressed. */
export const ask = (words: string, yes = 'OK'): Promise<boolean> => show(words, yes, 'CANCEL', null).then((value) => value !== null);
/** Asks `words` with a line of text that starts as `text`; null for CANCEL. */
export const askText = (words: string, text = ''): Promise<string | null> => show(words, 'OK', 'CANCEL', text);
/** Asks `words` with a key for each of `choices`; gives the words of the key that is pressed, null for CANCEL. */
export const choose = (words: string, choices: string[]): Promise<string | null> =>
  show(words, choices[0]!, 'CANCEL', null, choices.slice(1)).then((value) => (value === '' ? choices[0]! : value));
