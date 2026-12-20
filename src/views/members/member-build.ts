/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * BUILD: a member's own build (XTM#184). The recipe (build.wbs.json) as a checklist: the footer's buckets, the looks,
 * the languages, and extra modules by model number. SAVE keeps it in this page (xtm.member.build, so a named console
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
import { LANGUAGES } from '../../../Rosetta.WBSps.ca/web/locales';
import { consoleName, saveConsole } from '../../config/consoles';
import { isMember } from '../donate-cup';

/** A recipe (tools/member-recipe.mjs). */
export interface Recipe { name: string; buckets: string[]; modules: string[]; looks: string[]; languages: string[]; build?: string }

/** Where the recipe is kept in the page: a named console holds every page setting, so it holds this too. */
export const RECIPE_KEY = 'xtm.member.build';
/** The one line that builds a recipe (in the XTM's folder, the Tap's checkout beside it). */
export const COMMAND = 'tools/member-build.sh build.wbs.json';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The looks the THEME choice offers: [value, its name]. */
const looks = (): [string, string][] =>
  [...document.querySelectorAll<HTMLOptionElement>('#selectConsoleBackground option')].map((o) => [o.value, o.textContent?.trim() || o.value]);

/** A new recipe's buckets: this page's own when it is a member build, else those on the footer now (M499's picks). */
function startBuckets(): string[] {
  const built = (window as unknown as { XTM_MEMBER_BUILD?: { buckets?: string[] } }).XTM_MEMBER_BUILD;
  if (built?.buckets?.length) return [...built.buckets];
  let off: string[] = [];
  try { off = JSON.parse(localStorage.getItem('xtm.footer.off') ?? '[]') as string[]; } catch { /* none hidden */ }
  return viewGroups().map(([g]) => g).filter((g) => !off.includes(g));
}

/** The recipe kept in this page; a new one: the buckets on the footer now, the look and the language shown. */
export function loadRecipe(): Recipe {
  try {
    const r = JSON.parse(localStorage.getItem(RECIPE_KEY) ?? sessionStorage.getItem(RECIPE_KEY) ?? '') as Partial<Recipe>;
    if (r && Array.isArray(r.buckets)) {
      return { name: String(r.name || consoleName() || 'MEMBER'), buckets: r.buckets, modules: r.modules ?? [], looks: r.looks ?? [], languages: r.languages ?? [] };
    }
  } catch { /* none yet */ }
  const mode = [...document.body.classList].find((c) => c.startsWith('theme-'))?.slice(6);
  return {
    name: consoleName() || 'MEMBER',
    buckets: startBuckets(),
    modules: [],
    looks: mode && looks().some(([v]) => v === mode) ? [mode] : [],
    languages: [...new Set(['en', (document.documentElement.lang || 'en').split('-')[0]!])],
  };
}

/** The recipe as the file build.wbs.json: its fields, then the line that builds it. */
export function recipeFile(r: Recipe): string {
  return JSON.stringify({ name: r.name, buckets: r.buckets, modules: r.modules, looks: r.looks, languages: r.languages, build: COMMAND }, null, 2) + '\n';
}

/** Opens the BUILD panel over `host` (the PRESERVATIONALISTS stage). A non-member gets nothing. */
export function openMemberBuild(host: HTMLElement): void {
  if (!isMember()) return;
  host.querySelector('.mb-build')?.remove();
  const r = loadRecipe();
  const panel = document.createElement('div');
  panel.className = 'mb-build';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Your own build');
  const pick = (kind: string, value: string, label: string, on: boolean, title = '') =>
    `<button type="button" class="mb-pick" data-bk="${kind}" data-bv="${esc(value)}" aria-pressed="${on}" title="${esc(title)}"><i class="mb-tick"></i>${esc(label)}</button>`;
  const built = (window as unknown as { XTM_MEMBER_BUILD?: { name: string } }).XTM_MEMBER_BUILD;
  const draw = () => {
    panel.innerHTML = `<div class="mb-pbar"><b>BUILD ${esc(r.name)}</b><span class="mb-bnote">${built ? `THIS PAGE IS THE BUILD OF ${esc(built.name)}` : 'THE WHOLE CONSOLE'}</span>
        <button type="button" class="wbs-key" data-bsave title="SAVE: keeps this recipe with the console, and saves the console in the TAP">SAVE</button>
        <button type="button" class="wbs-key" data-bdown title="DOWNLOAD: build.wbs.json, with the line that builds it">DOWNLOAD</button>
        <button type="button" class="wbs-key" data-bclose>DONE</button></div>
      <div class="mb-plist">
        <div class="mb-pgroup"><div class="mb-head">BUCKETS</div>${viewGroups().map(([g, vs]) => pick('buckets', g, g, r.buckets.includes(g), vs.join(' · '))).join('')}</div>
        <div class="mb-pgroup"><div class="mb-head">LOOKS</div>${looks().map(([v, n]) => pick('looks', v, n, r.looks.includes(v))).join('')}</div>
        <div class="mb-pgroup"><div class="mb-head">LANGUAGES</div>${LANGUAGES.map((l) => pick('languages', l.code, `${l.code} ${l.en}`, l.code === 'en' || r.languages.includes(l.code))).join('')}</div>
        <div class="mb-pgroup"><div class="mb-head">MODULES</div><input class="mb-find mb-bmods" type="text" placeholder="M466, M425 …" value="${esc(r.modules.join(', '))}" aria-label="Extra modules by model number">
          <div class="mb-head">BUILD</div><code class="mb-bcmd">${esc(COMMAND)}</code>
          <p class="mb-note">Run it in the XTM's folder, the Tap's checkout beside it: the page and the Tap with only these buckets, then their modules' tests. Nothing builds in the browser.</p></div>
      </div><p class="mb-status" role="status"></p>`;
  };
  const say = (s: string) => { const p = panel.querySelector('.mb-status'); if (p) p.textContent = s; };
  const keep = () => {
    r.modules = (panel.querySelector<HTMLInputElement>('.mb-bmods')?.value ?? '').split(/[\s,]+/).map((m) => m.trim().toUpperCase()).filter(Boolean);
    try { localStorage.setItem(RECIPE_KEY, JSON.stringify(r)); } catch { /* storage blocked: for this page only */ }
  };
  panel.addEventListener('click', async (e) => {
    e.stopPropagation();
    const t = e.target as HTMLElement;
    const k = t.closest<HTMLElement>('[data-bk]');
    if (k) {
      const list = r[k.dataset.bk as 'buckets' | 'looks' | 'languages'], v = k.dataset.bv!;
      if (k.dataset.bk === 'languages' && v === 'en') return; // English is always in
      const on = !list.includes(v);
      if (on) list.push(v); else list.splice(list.indexOf(v), 1);
      k.setAttribute('aria-pressed', String(on));
      return;
    }
    if (t.closest('[data-bclose]')) { keep(); panel.remove(); return; }
    if (t.closest('[data-bdown]')) {
      keep();
      if (!r.buckets.length && !r.modules.length) { say('PICK A BUCKET OR A MODULE FIRST'); return; }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([recipeFile(r)], { type: 'application/json' })), download: 'build.wbs.json' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      say(`DOWNLOADED build.wbs.json: ${COMMAND}`);
      return;
    }
    if (t.closest('[data-bsave]')) {
      keep();
      const name = consoleName();
      if (!name) { say('KEPT IN THIS PAGE. NAME THE CONSOLE TO SAVE IT IN THE TAP'); return; }
      say('SAVING…');
      const err = await saveConsole(name);
      say(err ? `KEPT IN THIS PAGE, NOT IN THE TAP: ${err}` : `SAVED WITH ${name.toUpperCase()}`);
    }
  });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { keep(); panel.remove(); } });
  draw();
  host.append(panel);
}
