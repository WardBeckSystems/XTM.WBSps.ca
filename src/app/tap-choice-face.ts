/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * M8468 TAP MODULES: what the Tap carries, changed after the install (Ward-Beck-Audio-Tap#84). On the left a wink key
 * for each bucket; a click on a bucket's name lists its modules on the right, each with its own key. A module that
 * another one needs is lit and cannot be taken away; the line says for which. The cost line sums what the ticked
 * modules took at rest when they were measured. APPLY sends the choice to the Tap, which starts and stops only what
 * changed.
 *
 * Read: GET /api/modules when the face comes on screen (no poll). Written: POST /api/modules (this machine only).
 * Used by: settings-modules.ts. Rules: tap-choice.ts. Keys: SUB MODULE - Faders.WBSps.ca/web/faders.css (.mf-wink).
 */
import { escapeMarkup } from '../core/escape-markup';
import { fetchConfirmed } from '../core/tap-confirm';
import { tapBase } from '../core/tap-base';
import { readTapVersion } from '../core/tap-version';
import { onShown } from '../modules/visible-loop';
import { litClass, partlyTitle, pressedOf, type Lit } from '../modules/partly-lit';
import { bucketLit, bucketsOf, costOf, namesIn, namesToSave, neededBy, pickedFrom, type CatalogueRow, type Cost } from './tap-choice';

/** The answer of GET /api/modules. */
interface Answer { catalogue: CatalogueRow[]; costs: Record<string, Cost>; asked: string[]; fixed_by_environment: boolean }

/** Gives the Tap's answer, or why there is none. */
async function read(): Promise<Answer | string> {
  try {
    const response = await fetch(`${tapBase()}/api/modules`, { cache: 'no-store' });
    if (response.status === 404) return 'This Tap has no module choice: install a newer Tap.';
    return response.ok ? await response.json() as Answer : `The Tap says HTTP ${response.status}.`;
  } catch {
    return 'No Audio Tap answers.';
  }
}

/** Sends the choice. Gives the words for the face. */
async function write(modules: string[]): Promise<{ ok: boolean; says: string }> {
  try {
    const response = await fetchConfirmed(`${tapBase()}/api/modules`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modules }) });
    const reply = await response.json().catch(() => ({})) as { error?: string; restart_needed?: boolean };
    if (response.status === 403) return { ok: false, says: 'NOT CHANGED: only on the computer that runs the Tap' };
    if (!response.ok) return { ok: false, says: `NOT CHANGED: ${reply.error ?? `HTTP ${response.status}`}` };
    return { ok: true, says: reply.restart_needed ? 'SAVED: restart the Tap to apply it' : 'SAVED: the Tap is changing its processes' };
  } catch {
    return { ok: false, says: 'NOT CHANGED: no Audio Tap answers' };
  }
}

/**
 * A silk name and a wink key, lit when `on`. 'partly': some of the modules of a bucket are carried, so the key is lit
 * with a cut corner and says PARTLY (partly-lit.ts, XTM (Ward-Beck XTM console) #409).
 */
function line(name: string, on: Lit, held: string, select: boolean, title = `${name}: lit = the Tap carries it`): string {
  return `<button type="button" class="mf-silk tc-name" data-tc-${select ? 'bucket' : 'module'}="${name}">${name.toUpperCase()}</button>`
    + `<button type="button" class="mf-wink mf-wink-green ${litClass(on, 'lit')}" data-tc-toggle="${name}" data-tc-kind="${select ? 'bucket' : 'module'}" aria-pressed="${pressedOf(on)}"`
    + `${held ? ` disabled title="needed by ${held}"` : ` title="${escapeMarkup(title)}"`}><span class="mf-lens"></span></button>`;
}

/** Fills the module's body. */
export function tapChoiceFace(body: HTMLElement): void {
  body.insertAdjacentHTML('beforeend', '<div class="tc-lists"><div class="tc-grid tc-buckets"></div><div class="tc-grid tc-modules"></div></div>'
    + '<p class="set-says tc-cost"></p><div class="set-keys"><button type="button" class="wbs-key tc-apply" disabled>APPLY</button></div><p class="set-says tc-says" role="status"></p>');
  const buckets = body.querySelector<HTMLElement>('.tc-buckets')!;
  const modules = body.querySelector<HTMLElement>('.tc-modules')!;
  const cost = body.querySelector<HTMLElement>('.tc-cost')!;
  const says = body.querySelector<HTMLElement>('.tc-says')!;
  const apply = body.querySelector<HTMLButtonElement>('.tc-apply')!;
  let answer: Answer | null = null;
  let picked = new Set<string>();
  let shown = '';
  let changed = false;

  const paint = (): void => {
    if (!answer) return;
    const { catalogue, costs } = answer;
    const needed = neededBy(catalogue, picked);
    buckets.innerHTML = bucketsOf(catalogue).map((bucket) => {
      const { lit, carried, all } = bucketLit(catalogue, bucket, picked);
      const title = lit === 'partly' ? partlyTitle(`${bucket}: lit = the Tap carries it`, carried, all) : undefined;
      return line(bucket, lit, '', true, title).replace('tc-name', `tc-name${bucket === shown ? ' tc-shown' : ''}`);
    }).join('');
    modules.innerHTML = namesIn(catalogue, shown).map((name) => {
      const held = picked.has(name) ? '' : needed.get(name) ?? '';
      return line(name, picked.has(name) || !!held, held, false) + (held ? `<span class="tc-why">needed by ${held}</span>` : '');
    }).join('');
    const total = costOf(catalogue, costs, picked);
    cost.textContent = `${total.processes} PROCESSES · ${Math.round(total.megabytes)} MB · ${total.asleep_percent.toFixed(1)} % ASLEEP · ${total.awake_percent.toFixed(1)} % AWAKE (one core, at rest)`;
    apply.disabled = !changed || answer.fixed_by_environment || !picked.size;
  };

  const load = async (): Promise<void> => {
    const reply = await read();
    if (typeof reply === 'string') { answer = null; says.textContent = reply; apply.disabled = true; return; }
    answer = reply;
    picked = pickedFrom(reply.catalogue, reply.asked);
    shown ||= bucketsOf(reply.catalogue)[0] ?? '';
    changed = false;
    says.textContent = reply.fixed_by_environment ? 'WBS_MODULES sets the choice of this Tap: it cannot be changed here.' : '';
    paint();
  };

  body.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-tc-bucket], [data-tc-toggle]');
    if (!key || !answer) return;
    if (key.dataset.tcBucket) { shown = key.dataset.tcBucket; paint(); return; }
    const name = key.dataset.tcToggle;
    if (!name) return;
    const names = key.dataset.tcKind === 'bucket' ? namesIn(answer.catalogue, name) : [name];
    const on = !names.every((each) => picked.has(each));
    for (const each of names) { if (on) picked.add(each); else picked.delete(each); }
    if (key.dataset.tcKind === 'bucket') shown = name;
    changed = true;
    says.textContent = picked.size ? '' : 'Tick at least one module.';
    paint();
  });

  apply.addEventListener('click', async () => {
    if (!answer) return;
    apply.disabled = true;
    says.textContent = 'SENDING…';
    const result = await write(namesToSave(answer.catalogue, picked));
    says.textContent = result.says;
    changed = !result.ok;
    apply.disabled = result.ok;
    // the footer's keys follow once the Tap's processes have changed
    if (result.ok) window.setTimeout(() => void readTapVersion(), 8000);
  });

  // lazy: the Tap is read each time the face comes on screen, never while it is off screen; a change not yet applied stays
  onShown(body, (on) => { if (on && !changed) void load(); });
}
