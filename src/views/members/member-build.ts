/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * BUILD: a member's own build (XTM (Ward-Beck XTM console)#184). The recipe (build.wbs.json) as a checklist: the footer's buckets, the looks,
 * the languages, and extra modules by model number. It also names the parts of the console's meter bridges (XTM#454):
 * they are read from the layout, not picked, so a build has only the parts that its bridges use. SAVE keeps it in this page (xtm.member.build, so a named console
 * holds it: config/consoles.ts) and saves the named console in the TAP; DOWNLOAD gives the recipe file with the one
 * line that builds it (tools/member-build.sh). No build runs in the browser.
 *
 * - For a member only (the cup filled, donate-cup.ts isMember): the BUILD key is on the PRESERVATIONALISTS face, which
 *   a non-member never sees, and the panel itself refuses a non-member.
 * - The names are the page's own: the buckets of the footer (viewGroups), the looks of the THEME choice
 *   (#selectConsoleBackground), the Rosetta languages, the models of module-cards.json; tools/member-recipe.mjs reads
 *   the same names.
 *
 * Why: the user asked for it (XTM#184: "Under the cup, member only: BUILD shows the recipe ..., SAVE writes it,
 * DOWNLOAD gives the recipe plus the one-line command. No build runs in the browser").
 * Used by: members-view.ts (the BUILD key). Style: members.css (.mb-build).
 */
import { viewGroups } from '../../app/lower-unit-switcher';
import { currentBucketNames } from '../../app/nmos-menu';
import { LANGUAGES } from '../../../SUB MODULE - Rosetta.WBSps.ca/web/locales';
import { consoleName, saveConsole } from '../../config/consoles';
import { isMember } from '../donate-cup';
import { escapeMarkup } from '../../core/escape-markup';
import { BRIDGE_PARTS, bridgePart } from '../../app/bridge/bridge-parts';
import { readLayout } from './console-page';
import { readScreens } from './screen-layout';

/** A recipe (tools/member-recipe.mjs). */
export interface Recipe { name: string; buckets: string[]; modules: string[]; looks: string[]; languages: string[]; bridge: string[]; build?: string }

/** Where the recipe is kept in the page: a named console holds every page setting, so it holds this too. */
export const RECIPE_KEY = 'xtm.member.build';
/** The one line that builds a recipe (in the XTM's folder, the Tap's checkout beside it). */
export const COMMAND = 'tools/member-build.sh build.wbs.json';


/** The looks the THEME choice offers: [value, its name]. */
const looks = (): [string, string][] =>
  [...document.querySelectorAll<HTMLOptionElement>('#selectConsoleBackground option')].map((option) => [option.value, option.textContent?.trim() || option.value]);

/** A new recipe's buckets: this page's own when it is a member build, else those on the footer now (M5218's picks). */
function startBuckets(): string[] {
  const built = (window as unknown as { XTM_MEMBER_BUILD?: { buckets?: string[] } }).XTM_MEMBER_BUILD;
  if (built?.buckets?.length) return [...built.buckets];
  let off: string[] = [];
  try { off = JSON.parse(localStorage.getItem('xtm.footer.off') ?? '[]') as string[]; } catch { /* none hidden */ }
  const hidden = currentBucketNames(off);
  return viewGroups().map(([group]) => group).filter((group) => !hidden.includes(group));
}

/**
 * The parts of the meter bridges of the visitor's own layout, each one time, in the catalogue's order (XTM#454). The
 * recipe names them, so that a build has only the parts that its bridges use. Parts that this version does not know
 * are left out: tools/member-recipe.mjs refuses an unknown name.
 */
export function bridgePartsInUse(): string[] {
  const used = new Set(readScreens(readLayout(true)).flatMap((monitor) => monitor.bridge?.cells.map((cell) => cell.part) ?? []));
  return BRIDGE_PARTS.map((part) => part.identifier).filter((identifier) => used.has(identifier));
}

/** The recipe kept in this page; a new one: the buckets on the footer now, the look and the language shown. */
export function loadRecipe(): Recipe {
  try {
    const stored = JSON.parse(localStorage.getItem(RECIPE_KEY) ?? sessionStorage.getItem(RECIPE_KEY) ?? '') as Partial<Recipe>;
    if (stored && Array.isArray(stored.buckets)) {
      return { name: String(stored.name || consoleName() || 'MEMBER'), buckets: currentBucketNames(stored.buckets), modules: stored.modules ?? [], looks: stored.looks ?? [], languages: stored.languages ?? [], bridge: bridgePartsInUse() };
    }
  } catch { /* none yet */ }
  const mode = [...document.body.classList].find((className) => className.startsWith('theme-'))?.slice(6);
  return {
    name: consoleName() || 'MEMBER',
    buckets: startBuckets(),
    modules: [],
    looks: mode && looks().some(([value]) => value === mode) ? [mode] : [],
    languages: [...new Set(['en', (document.documentElement.lang || 'en').split('-')[0]!])],
    bridge: bridgePartsInUse(),
  };
}

/** The recipe as the file build.wbs.json: its fields, then the line that builds it. */
export function recipeFile(recipe: Recipe): string {
  return JSON.stringify({ name: recipe.name, buckets: recipe.buckets, modules: recipe.modules, looks: recipe.looks, languages: recipe.languages, bridge: recipe.bridge, build: COMMAND }, null, 2) + '\n';
}

/** Opens the BUILD panel over `host` (the PRESERVATIONALISTS stage). A non-member gets nothing. */
export function openMemberBuild(host: HTMLElement): void {
  if (!isMember()) return;
  host.querySelector('.mb-build')?.remove();
  const recipe = loadRecipe();
  const panel = document.createElement('div');
  panel.className = 'mb-build';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Your own build');
  const pick = (kind: string, value: string, label: string, on: boolean, title = '') =>
    `<button type="button" class="mb-pick" data-bk="${kind}" data-bv="${escapeMarkup(value)}" aria-pressed="${on}" title="${escapeMarkup(title)}"><i class="mb-tick"></i>${escapeMarkup(label)}</button>`;
  const built = (window as unknown as { XTM_MEMBER_BUILD?: { name: string } }).XTM_MEMBER_BUILD;
  const draw = () => {
    panel.innerHTML = `<div class="mb-pbar"><b>BUILD ${escapeMarkup(recipe.name)}</b><span class="mb-bnote">${built ? `THIS PAGE IS THE BUILD OF ${escapeMarkup(built.name)}` : 'THE WHOLE CONSOLE'}</span>
        <button type="button" class="wbs-key" data-bsave title="SAVE: keeps this recipe with the console, and saves the console in the TAP">SAVE</button>
        <button type="button" class="wbs-key" data-bdown title="DOWNLOAD: build.wbs.json, with the line that builds it">DOWNLOAD</button>
        <button type="button" class="wbs-key" data-bclose>DONE</button></div>
      <div class="mb-plist">
        <div class="mb-pgroup"><div class="mb-head">BUCKETS</div>${viewGroups().map(([group, vs]) => pick('buckets', group, group, recipe.buckets.includes(group), vs.join(' · '))).join('')}</div>
        <div class="mb-pgroup"><div class="mb-head">LOOKS</div>${looks().map(([value, name]) => pick('looks', value, name, recipe.looks.includes(value))).join('')}</div>
        <div class="mb-pgroup"><div class="mb-head">LANGUAGES</div>${LANGUAGES.map((language) => pick('languages', language.code, `${language.code} ${language.en}`, language.code === 'en' || recipe.languages.includes(language.code))).join('')}</div>
        <div class="mb-pgroup"><div class="mb-head">MODULES</div><input class="mb-find mb-bmods" type="text" placeholder="M466, M425 …" value="${escapeMarkup(recipe.modules.join(', '))}" aria-label="Extra modules by model number">
          <div class="mb-head">BRIDGE PARTS</div><p class="mb-note mb-bparts">${recipe.bridge.length ? escapeMarkup(recipe.bridge.map((identifier) => bridgePart(identifier)?.name ?? identifier).join(' · ')) : 'NO METER BRIDGE IN THIS CONSOLE'}</p>
          <div class="mb-head">BUILD</div><code class="mb-bcmd">${escapeMarkup(COMMAND)}</code>
          <p class="mb-note">Run it in the XTM's folder, the Tap's checkout beside it: the page and the Tap with only these buckets, then their modules' tests. Nothing builds in the browser.</p></div>
      </div><p class="mb-status" role="status"></p>`;
  };
  const say = (text: string) => { const statusElement = panel.querySelector('.mb-status'); if (statusElement) statusElement.textContent = text; };
  const keep = () => {
    recipe.modules = (panel.querySelector<HTMLInputElement>('.mb-bmods')?.value ?? '').split(/[\s,]+/).map((model) => model.trim().toUpperCase()).filter(Boolean);
    try { localStorage.setItem(RECIPE_KEY, JSON.stringify(recipe)); } catch { /* storage blocked: for this page only */ }
  };
  panel.addEventListener('click', async (clickEvent) => {
    clickEvent.stopPropagation();
    const target = clickEvent.target as HTMLElement;
    const key = target.closest<HTMLElement>('[data-bk]');
    if (key) {
      const list = recipe[key.dataset.bk as 'buckets' | 'looks' | 'languages'], value = key.dataset.bv!;
      if (key.dataset.bk === 'languages' && value === 'en') return; // English is always in
      const on = !list.includes(value);
      if (on) list.push(value); else list.splice(list.indexOf(value), 1);
      key.setAttribute('aria-pressed', String(on));
      return;
    }
    if (target.closest('[data-bclose]')) { keep(); panel.remove(); return; }
    if (target.closest('[data-bdown]')) {
      keep();
      if (!recipe.buckets.length && !recipe.modules.length) { say('PICK A BUCKET OR A MODULE FIRST'); return; }
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([recipeFile(recipe)], { type: 'application/json' })), download: 'build.wbs.json' });
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      say(`DOWNLOADED build.wbs.json: ${COMMAND}`);
      return;
    }
    if (target.closest('[data-bsave]')) {
      keep();
      const name = consoleName();
      if (!name) { say('KEPT IN THIS PAGE. NAME THE CONSOLE TO SAVE IT IN THE TAP'); return; }
      say('SAVING…');
      const saveError = await saveConsole(name);
      say(saveError ? `KEPT IN THIS PAGE, NOT IN THE TAP: ${saveError}` : `SAVED WITH ${(consoleName() || name).toUpperCase()}`);
    }
  });
  panel.addEventListener('keydown', (keyEvent) => { if (keyEvent.key === 'Escape') { keep(); panel.remove(); } });
  draw();
  host.append(panel);
}
