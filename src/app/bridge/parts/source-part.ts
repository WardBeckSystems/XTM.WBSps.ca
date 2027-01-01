/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The part `source` of a meter bridge: INPUT 1 to 4 for the meters of its bridge (XTM (Ward-Beck XTM console)
 * issue 454).
 *
 * A press picks which of the four flows the `meters` parts of the same bridge show. **It never changes sound**, and
 * it sends nothing to the Tap. The page's own INPUT 1-4 (src/app/input-assign.ts) belongs to one browser and picks
 * what the page hears; two bridges would fight over it, so each bridge has its own, kept for each monitor outside the
 * layout (bridge-live.ts).
 *
 * An input with no flow in its setting is off and cannot be pressed.
 */
import { escapeMarkup } from '../../../core/escape-markup';
import type { MountPart } from '../bridge-parts';

/** Draws the four keys in `host`. */
export const mountSource: MountPart = (host, context) => {
  host.classList.add('bridge-source');
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Input of the meters of this bridge');
  const paint = (): void => {
    const inputs = context.source.inputs();
    host.innerHTML = [1, 2, 3, 4].map((input) => {
      const flow = inputs[input - 1] ?? '';
      const on = !!flow && context.source.chosen() === input;
      return `<button type="button" class="wbs-key bridge-source-key${on ? ' active' : ''}" data-input="${input}" aria-pressed="${on}"${flow ? '' : ' disabled'} title="${escapeMarkup(flow ? `The meters of this bridge show ${flow}. The sound does not change` : `INPUT ${input} has no flow: set one in the builder`)}">INPUT ${input}</button>`;
    }).join('');
  };
  const onClick = (clickEvent: Event): void => {
    const key = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('[data-input]');
    if (key && host.contains(key) && !key.disabled) context.source.choose(+key.dataset.input!);
  };
  host.addEventListener('click', onClick);
  const stop = context.source.onChange(paint);
  paint();
  return () => { stop(); host.removeEventListener('click', onClick); host.innerHTML = ''; host.classList.remove('bridge-source'); };
};
