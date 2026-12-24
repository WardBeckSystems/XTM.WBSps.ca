/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * DOCUMENTATION ▸ REFERENCE: every group, view, button, knob, list, storage key, Tap address and file's logic, in one
 * window with a search box (user, 2026-12-24: "all buttons all logic for pages for strage groups for lists for anything
 * shall be in the documentation"). The text is public/reference.json, written by tools/build-reference.mjs.
 *
 * A section draws its rows when it is opened: the whole reference is large.
 * Used by: app/lower-unit-switcher.ts (loaded the first time it shows).
 */
import './reference-view.css';

/** One control of a view, as tools/reference-collect.js gives it. */
interface Control { model: string; module: string; group: string; kind: string; name: string; about: string; count: number; choices: string[] }
interface View { view: string; name?: string; about?: string; pages?: string[]; controls: Control[] }
interface Reference {
  rules: string;
  groups: { name: string; views: string[] }[];
  views: View[];
  chrome: View[];
  storage: { name: string; group: string; files: string[] }[];
  addresses: { name: string; files: string[] }[];
  files: { file: string; words: string }[];
}
/** One section: its title and its rows of text. */
interface Section { title: string; head: string[]; rows: string[][] }

const escapeText = (value: unknown): string => String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
/** The most rows a section draws at once: a search narrows the rest. */
const ROW_LIMIT = 600;

/** Gives the sections of the reference. */
function sectionsOf(reference: Reference): Section[] {
  const rules = reference.rules.split(/\n## /).slice(1).map((part): Section => {
    const [title = '', ...lines] = part.split('\n');
    return { title: `Rules · ${title}`, head: [], rows: lines.filter((line) => line.trim() && !/^\|[-|\s]+\|$/.test(line))
      .map((line) => (line.startsWith('|') ? line.slice(1, -1).split('|').map((cell) => cell.trim()) : [line.replace(/^- /, '')])) };
  });
  return [
    ...rules,
    { title: 'Groups', head: ['Group', 'Views'], rows: reference.groups.map((group) => [group.name, group.views.join(', ')]) },
    ...[...reference.views, ...reference.chrome].map((view): Section => ({
      title: `View · ${view.name ?? view.view}${view.pages?.length ? ` (pages: ${view.pages.join(', ')})` : ''}`,
      head: ['Module', 'Group', 'Kind', 'Name', 'What it does', 'Count'],
      rows: view.controls.map((control) => [[control.model, control.module].filter(Boolean).join(' · '), control.group, control.kind, control.name,
        `${control.about}${control.choices.length ? ` Choices: ${control.choices.join(', ')}.` : ''}`, String(control.count)]),
    })),
    { title: 'Storage keys (this browser)', head: ['Group', 'Key', 'Files'], rows: reference.storage.map((entry) => [entry.group, entry.name, entry.files.join(', ')]) },
    { title: 'Tap addresses', head: ['Address', 'Files'], rows: reference.addresses.map((entry) => [entry.name, entry.files.join(', ')]) },
    ...reference.files.map((entry): Section => ({ title: `Logic · ${entry.file}`, head: [], rows: [[entry.words]] })),
  ];
}

/** Gives the table of `rows`. */
function tableHtml(section: Section, rows: string[][]): string {
  const head = section.head.length ? `<thead><tr>${section.head.map((cell) => `<th>${escapeText(cell)}</th>`).join('')}</tr></thead>` : '';
  const body = rows.slice(0, ROW_LIMIT).map((row) => `<tr>${row.map((cell) => `<td>${escapeText(cell)}</td>`).join('')}</tr>`).join('');
  const more = rows.length > ROW_LIMIT ? `<p>${rows.length - ROW_LIMIT} more rows: search to narrow.</p>` : '';
  return `<table>${head}<tbody>${body}</tbody></table>${more}`;
}

/** Draws the reference in `stage`, and leaves by the CLOSE key to the address shown before it. */
export function mount(stage: HTMLElement): void {
  stage.innerHTML = `<div class="ref-bar"><b>REFERENCE</b><input type="search" class="ref-find" placeholder="find a button, key, list, address, file" aria-label="find in the reference" spellcheck="false">
    <span class="ref-count" aria-live="polite"></span><button type="button" class="wbs-key ref-close">CLOSE</button></div><div class="ref-body">loading…</div>`;
  const body = stage.querySelector<HTMLElement>('.ref-body')!, find = stage.querySelector<HTMLInputElement>('.ref-find')!, count = stage.querySelector<HTMLElement>('.ref-count')!;
  let sections: Section[] = [];
  const draw = (): void => {
    const words = find.value.toLowerCase().trim();
    const holds = (text: string) => text.toLowerCase().includes(words);
    const shown = sections.map((section, place) => ({ section, place, rows: words && !holds(section.title) ? section.rows.filter((row) => holds(row.join(' '))) : section.rows }))
      .filter((entry) => !words || entry.rows.length);
    count.textContent = `${shown.length} sections`;
    body.innerHTML = shown.map((entry) => `<details data-ref="${entry.place}"><summary>${escapeText(entry.section.title)} <i>${entry.rows.length}</i></summary></details>`).join('');
    body.querySelectorAll<HTMLDetailsElement>('details').forEach((details, order) => {
      const fill = () => { if (details.open && details.children.length === 1) details.insertAdjacentHTML('beforeend', tableHtml(shown[order]!.section, shown[order]!.rows)); };
      details.addEventListener('toggle', fill);
      if (words && shown.length <= 8) { details.open = true; fill(); }
    });
  };
  find.addEventListener('input', draw);
  find.addEventListener('keydown', (keyEvent) => keyEvent.stopPropagation()); // the console's own keys do not hear the typing
  // CLOSE and Escape: back to the address shown before the reference (the faders when the page opened on it)
  let before = '#faders';
  window.addEventListener('hashchange', (change) => { const old = new URL(change.oldURL).hash; if (old && !old.startsWith('#reference')) before = old; });
  const leave = (): void => { location.hash = before; };
  stage.querySelector('.ref-close')!.addEventListener('click', leave);
  document.addEventListener('keydown', (keyEvent) => { if (keyEvent.key === 'Escape' && stage.offsetParent !== null) leave(); });
  fetch('reference.json').then((response) => response.json()).then((reference: Reference) => { sections = sectionsOf(reference); draw(); })
    .catch(() => { body.textContent = 'The reference did not load.'; });
}
