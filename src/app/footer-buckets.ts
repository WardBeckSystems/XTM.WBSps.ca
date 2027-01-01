/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * M5218 FOOTER BUCKETS: a wink key for each of the footer's buckets (INPUTS … DOCUMENTATION), lit while the bucket shows on
 * the footer; a click winks it off and the bucket leaves the footer, a click again brings it back (user, 2026-12-19: "the
 * module next to the meter `config` should have click wink button m499 to enable buckets and disable them on the footer").
 *
 * - For a member only: the module and the hiding both need the cup filled (user, 2026-12-19: "this is then enabled only
 *   by filling the cup"; body.xtm-member, views/donate-cup.ts). Muggle mode shows every bucket again; the picks are kept.
 * - Only the footer: the side menus keep every bucket, so a hidden one is still one click away.
 * - The picks are kept in localStorage (xtm.footer.off: the hidden buckets' names); SAVE TO CONSOLE puts them (with the
 *   whole console) in the named console in the TAP (config/consoles.ts). The hiding is one <style> of
 *   data-group rules, so a footer drawn again stays as picked.
 *
 * Used by: settings-modules.ts (the M5218 face, on the METERS tab after M5217). Keys: SUB MODULE - Faders.WBSps.ca/web/faders.css (.mf-wink).
 */
import { viewGroups } from './lower-unit-switcher';
import { consoleName, saveConsole } from '../config/consoles';
import { currentBucketNames } from './nmos-menu';

const KEY = 'xtm.footer.off';

/** The names of the buckets taken off the footer. */
function hidden(): Set<string> {
  try { return new Set(currentBucketNames(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[])); } catch { return new Set(); }
}

/** Writes the hiding rules: for a member, each hidden bucket's footer group is not shown. */
export function applyFooterBuckets(): void {
  let st = document.getElementById('xtm-footer-buckets') as HTMLStyleElement | null;
  if (!st) { st = Object.assign(document.createElement('style'), { id: 'xtm-footer-buckets' }); document.head.append(st); }
  st.textContent = [...hidden()].map((group) => `body.xtm-member #footerViewMenu .fv-group[data-group="${CSS.escape(group)}"]`).join(',\n') +
    (hidden().size ? ' { display: none !important; }' : '');
  // the footer fits its rows again (lower-unit-switcher's fit listens to the window's size)
  dispatchEvent(new Event('resize'));
}

/** Shows or hides buckets on the footer. */
function set(groups: string | string[], on: boolean): void {
  const hiddenGroups = hidden();
  for (const group of [groups].flat()) { if (on) hiddenGroups.delete(group); else hiddenGroups.add(group); }
  try { localStorage.setItem(KEY, JSON.stringify([...hiddenGroups])); } catch { /* storage blocked: for this page only */ }
  applyFooterBuckets();
}

/** Fills the M5218's body: a silk name and a wink key per bucket, two columns. */
export function footerBucketsFace(body: HTMLElement): boolean {
  const groups = viewGroups().map(([name]) => name);
  if (!groups.length) return false;
  const grid = document.createElement('div');
  grid.className = 'fb-grid';
  const off = hidden();
  grid.innerHTML = groups.map((group) => `<span class="mf-silk">${group}</span><button type="button" class="mf-wink mf-wink-green${off.has(group) ? '' : ' lit'}" data-fb="${group}" aria-pressed="${!off.has(group)}" title="${group} on the footer: lit = shown"><span class="mf-lens"></span></button>`).join('');
  grid.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-fb]');
    if (!key) return;
    const on = !key.classList.contains('lit');
    key.classList.toggle('lit', on);
    key.setAttribute('aria-pressed', String(on));
    key.classList.remove('mf-wink-now'); void key.offsetWidth; key.classList.add('mf-wink-now');
    set(key.dataset.fb!, on);
  });
  body.append(grid);
  body.insertAdjacentHTML('beforeend', '<p class="set-says">Lit = on the footer. The side menus keep every bucket.</p>');
  // SAVE TO CONSOLE (user, 2026-12-19): the picks go into the named console in the TAP now, with the rest of the
  // console (the picks are page settings, so the console file holds them: config-whole.ts)
  const keys = Object.assign(document.createElement('div'), { className: 'set-keys' });
  const save = Object.assign(document.createElement('button'), { type: 'button', className: 'wbs-key', textContent: 'SAVE TO CONSOLE' });
  const says = Object.assign(document.createElement('p'), { className: 'set-says fb-saved' });
  save.title = 'Saves these buckets (and the whole console) to the console in use, in the TAP';
  save.addEventListener('click', async () => {
    const name = consoleName();
    if (!name) { says.textContent = 'NO CONSOLE YET: fill the cup and name one first'; return; }
    save.disabled = true; says.textContent = 'SAVING…';
    const failure = await saveConsole(name);
    save.disabled = false;
    says.textContent = failure ? `NOT SAVED: ${failure}` : `SAVED TO ${(consoleName() || name).toUpperCase()}`;
  });
  // ALL / NONE (user, 2026-12-19: "All / None need toggle keys"): every bucket on, or every bucket off
  const all = (on: boolean) => {
    grid.querySelectorAll<HTMLElement>('[data-fb]').forEach((key) => { key.classList.toggle('lit', on); key.setAttribute('aria-pressed', String(on)); });
    set(groups, on);
  };
  const allKey = Object.assign(document.createElement('button'), { type: 'button', className: 'wbs-key', textContent: 'ALL', title: 'Every bucket on the footer' });
  const noneKey = Object.assign(document.createElement('button'), { type: 'button', className: 'wbs-key', textContent: 'NONE', title: 'No bucket on the footer' });
  allKey.addEventListener('click', () => all(true));
  noneKey.addEventListener('click', () => all(false));
  keys.append(allKey, noneKey, save);
  body.append(keys, says);
  return true;
}

applyFooterBuckets();
// the cup filled (or emptied) while the page is open: the METERS rack lays out again with M5218 in it or out of it
addEventListener('xtm-member', () => dispatchEvent(new Event('resize')));
