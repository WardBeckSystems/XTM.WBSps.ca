/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SPECTRUM ANALYZER's PRESETS module (user, 2026-12-24: "a module for presets", "stored presets and presets the user
 * makes"). STORED: the library's own presets for the model, and the instrument's memory places. USER: what the person
 * keeps, captured from the instrument's present settings.
 */
import { ask, escapeText, typedValue, type LabDevice } from './host';
import { shownAnswer } from './instrument-link';

const MODULE = 'spectrum';

interface Presets {
  stored: { command: string; values: string[] | null; description: string | null }[];
  memory: number[];
  user: { name: string; steps: unknown[] }[];
}

export const PRESETS_HTML = `<div class="bench-presets">
  <span class="bench-label">STORED</span><ul class="bench-list" data-presets-stored></ul>
  <input data-presets-values aria-label="values of a stored preset" placeholder="values, by commas">
  <span class="bench-label">MEMORY · RECALL</span><div class="bench-memory" data-presets-memory></div>
  <span class="bench-label">USER</span><ul class="bench-list" data-presets-user></ul>
  <input data-presets-name aria-label="name of a new preset" placeholder="name" maxlength="64">
  <button type="button" class="wbs-key bench-key" data-presets-save title="keep what the instrument is set to now" disabled>SAVE</button>
  <output class="bench-answer" role="status">NO INSTRUMENT</output></div>`;

/** Drives the module on `stage`; gives back what hears the instrument picked. */
export function mountPresets(stage: HTMLElement): (device: LabDevice | undefined) => void {
  const find = <Element extends HTMLElement>(selector: string): Element => stage.querySelector<Element>(selector)!;
  const answer = find<HTMLOutputElement>('.bench-presets .bench-answer'), save = find<HTMLButtonElement>('[data-presets-save]');
  let device = '';

  const draw = (presets: Presets | undefined): void => {
    find('[data-presets-stored]').innerHTML = (presets?.stored ?? []).map((preset) => `<li><button type="button" class="wbs-key bench-key" data-rig="${escapeText(preset.command)}"
      title="${escapeText(`${preset.description ?? ''} (${(preset.values ?? []).join(', ')})`)}">${escapeText(preset.command.replace(/_/g, ' '))}</button></li>`).join('') || '<li class="bench-none">NONE FOR THIS MODEL</li>';
    find('[data-presets-memory]').innerHTML = (presets?.memory ?? []).map((place) => `<button type="button" class="wbs-key bench-key" data-recall="${place}" title="recall the instrument's memory ${place}">${place}</button>`).join('');
    find('[data-presets-user]').innerHTML = (presets?.user ?? []).map((preset) => `<li class="bench-preset" data-name="${escapeText(preset.name)}">
      <button type="button" class="wbs-key bench-key" data-apply title="${escapeText(`apply ${preset.steps.length} settings`)}">${escapeText(preset.name)}</button>
      <button type="button" class="wbs-key bench-key" data-delete title="${escapeText(`forget ${preset.name}`)}">✕</button></li>`).join('') || '<li class="bench-none">NONE YET</li>';
  };

  const refresh = async (): Promise<void> => draw(device ? (await ask(MODULE, { operation: 'presets', device })).value as Presets | undefined : undefined);

  const run = async (request: Record<string, unknown>): Promise<void> => {
    answer.textContent = '…';
    const answered = await ask(MODULE, { device, ...request });
    answer.textContent = answered.error ?? (request.operation === 'preset_save' ? 'SAVED' : shownAnswer(answered));
    await refresh();
  };

  find('.bench-presets').addEventListener('click', (clickEvent) => {
    const button = (clickEvent.target as Element).closest<HTMLButtonElement>('button');
    if (!button || !device) return;
    const name = button.closest<HTMLElement>('[data-name]')?.dataset.name;
    if (button.matches('[data-presets-save]')) void run({ operation: 'preset_save', name: find<HTMLInputElement>('[data-presets-name]').value.trim() });
    else if (button.matches('[data-rig]')) {
      const value = typedValue(find<HTMLInputElement>('[data-presets-values]').value);
      void run({ operation: 'rig', command: button.dataset.rig, value });
    } else if (button.matches('[data-recall]')) void run({ operation: 'memory_recall', value: Number(button.dataset.recall) });
    else if (button.matches('[data-apply]')) void run({ operation: 'preset_apply', name });
    else if (button.matches('[data-delete]')) void run({ operation: 'preset_delete', name });
  });

  draw(undefined);
  return (picked) => {
    if ((picked?.device ?? '') === device) return;
    device = picked?.device ?? '';
    save.disabled = !device;
    answer.textContent = device ? picked!.model : 'NO INSTRUMENT';
    void refresh();
  };
}
