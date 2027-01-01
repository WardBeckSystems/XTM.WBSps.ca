/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The STREAM MANAGER: the red list of a long pick of flows (user, 2026-12-06: `group all things that are 4-6 chars the same
 * … all things that are separated by a . … if it is decorated with an EQ or a compressor or filter that should be
 * decorated as an output … then search, just start typing and it filters`).
 *
 * - A family: the flows whose names start with the same 4 to 6 characters, under one heading (their common words).
 *   A click on a heading folds its family and opens it again.
 * - An output: "<source>.<DECORATION>" (EQUALIZED, FILTERED, COMPRESSED, GATED …) shows below its source, indented.
 *   Its name is only the process that made it.
 * - Search: type anywhere in the open list to filter it. Each word that you type must be in the name.
 * - Two columns in the POOL MANAGER (user, 2026-12-16: "the groups should be a column, then when a group is selected a
 *   second column displays the things in the groups"): the groups, then the streams of the one that is picked. While a
 *   search runs, the second column has each stream that matches, and a group narrows it.
 *
 * Why: a flat list of hundreds of flows is too long to read. This file is separate from dot-select.ts because only
 * long lists of flows use it.
 * Used by: views/xtm/lib/dot-select.ts.
 */
import type { DotChoice } from './dot-select';

/** A list of this length or more (and not grouped by its view) opens as the STREAM MANAGER. */
export const STREAM_MANAGER_MINIMUM = 10;

/** The channel count at the end of a label: " (n)". */
const CHANNEL_SUFFIX = /\s*\(([^()]*)\)\s*$/;
/** Splits "name.DECORATION (n)" into the name of the source, the decoration ("" if none) and the channel count. */
function split(label: string): { base: string; deco: string; ch: string } {
  const match = label.match(CHANNEL_SUFFIX);
  const channel = match ? match[1] : '';
  const name = match ? label.slice(0, match.index) : label;
  const decoration = name.match(/^(.*?\S)((?:\.[A-Za-z][A-Za-z-]*)+)$/);
  return decoration ? { base: decoration[1], deco: decoration[2].slice(1).replace(/\./g, ' → '), ch: channel } : { base: name, deco: '', ch: channel };
}

/** Gives the words at the start that all names share (the heading of the family). */
function common(names: string[]): string {
  const wordLists = names.map((name) => name.split(/\s+/));
  const out: string[] = [];
  for (let wordIndex = 0; ; wordIndex++) {
    const word = wordLists[0][wordIndex];
    if (!word || wordLists.some((entry) => entry[wordIndex]?.toUpperCase() !== word.toUpperCase())) break;
    out.push(word);
  }
  return out.join(' ');
}

/** Gives what made an output (the id of a rack module: wbs-rack-m466.2 → M466.2), else the end of the flow id. */
const who = (value: string): string => (value.match(/^wbs-rack-(.+)$/)?.[1] ?? value.replace(/^wbs-(flow|rack)-/, '')).toUpperCase();

/** A source in the list, with its decorated outputs. */
interface Row { c: DotChoice; outs: { c: DotChoice; deco: string }[] }

/** Gives the choices as families of sources, each source with its decorated outputs. Why: the list draws from it. */
export function streamFamilies(choices: DotChoice[]): { head: string; rows: Row[] }[] {
  const rows: Row[] = [];
  const bySource = new Map<string, Row>();
  const later: { c: DotChoice; base: string; deco: string; ch: string }[] = [];
  for (const choice of choices) {
    const parts = split(choice.label);
    if (parts.deco && choice.value) { later.push({ c: choice, ...parts }); continue; }
    const row: Row = { c: choice, outs: [] };
    rows.push(row);
    bySource.set(`${parts.base.toUpperCase()}|${parts.ch}`, row);
  }
  for (const output of later) {
    const source = bySource.get(`${output.base.toUpperCase()}|${output.ch}`) ?? bySource.get(`${output.base.toUpperCase()}|`)
      ?? [...bySource.entries()].find(([familyKey]) => familyKey.startsWith(`${output.base.toUpperCase()}|`))?.[1];
    if (source) source.outs.push({ c: output.c, deco: output.deco });
    else rows.push({ c: output.c, outs: [] });
  }
  // Families: the first 6 characters. A family of one joins another family with the same first 4 characters.
  const key = (row: Row, keyLength: number) => (row.c.value ? split(row.c.label).base.toUpperCase().slice(0, keyLength) : '');
  const familiesByKey = new Map<string, Row[]>();
  for (const row of rows) familiesByKey.set(key(row, 6), [...(familiesByKey.get(key(row, 6)) ?? []), row]);
  for (const [familyKey, rs] of [...familiesByKey]) {
    if (rs.length > 1 || !familyKey) continue;
    const to = [...familiesByKey.keys()].find((otherKey) => otherKey !== familyKey && otherKey && otherKey.slice(0, 4) === familyKey.slice(0, 4) && familiesByKey.get(otherKey)!.length);
    if (to) { familiesByKey.get(to)!.push(...rs); familiesByKey.delete(familyKey); }
  }
  // In a family, use the reading order: A before B, 2 before 10.
  const byLabel = (first: Row, second: Row) => first.c.label.localeCompare(second.c.label, undefined, { numeric: true });
  for (const rs of familiesByKey.values()) rs.sort(byLabel);
  return [...familiesByKey.entries()].map(([familyKey, rs]) => ({ head: familyKey && rs.length > 1 ? common(rs.map((row) => split(row.c.label).base)) || familyKey : '', rows: rs }));
}

/** The flows ticked for several at once: which are ticked, and the change of some. Why: the POOL MANAGER holds them. */
export interface Ticks { has(value: string): boolean; set(vs: string[], on: boolean): void }

/** The two columns: the group of a stream when it is not its name family (BY BUCKET, BY MASKING TAPE), and what to do when a group is picked. */
export interface Columns { groupOf(value: string): string | undefined; picked(head: string): void }
/** What the owner of the list can do: show the ticks, draw it again (the groups changed), open a group. */
export interface StreamList { mark(): void; redraw(): void; open(head: string): void }
/** The group of the streams that have no family. */
const REST = 'OTHER';

/**
 * Fills `m` (the open .dm-menu) with the STREAM MANAGER. With `cols`, the groups and the streams are two columns.
 *
 * Why: dot-select.ts calls it for a long list of flows, pool-manager.ts for its columns.
 */
export function buildStreamManager(menu: HTMLElement, choices: DotChoice[], current: string, choose: (value: string) => void, ticks?: Ticks, columns?: Columns): StreamList {
  menu.classList.add('sm-menu');
  const top = document.createElement('div');
  top.className = 'sm-top';
  top.innerHTML = '<span class="sm-title">STREAM MANAGER</span>';
  const find = document.createElement('input');
  find.className = 'sm-find';
  find.type = 'search';
  find.placeholder = 'type to find';
  find.setAttribute('aria-label', 'find a stream');
  find.spellcheck = false;
  top.appendChild(find);
  menu.appendChild(top);
  const list = document.createElement('div');
  list.className = 'sm-list';
  const groups = document.createElement('div');
  if (columns) {
    menu.classList.add('sm-cols');
    groups.className = 'sm-groups';
    const two = document.createElement('div');
    two.className = 'sm-two';
    two.append(groups, list);
    menu.appendChild(two);
  } else menu.appendChild(list);

  const folded = new Set<string>();
  const optionButton = (entry: DotChoice, text: string, className: string) => {
    const button = document.createElement('button');
    button.type = 'button';
    const on = entry.value === current;
    button.className = `dm-opt ${className}${on ? ' dm-on' : ''}`;
    button.dataset.value = entry.value;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(on));
    button.disabled = !!entry.disabled;
    button.textContent = text;
    button.title = [entry.label, entry.title].filter(Boolean).join(' · ');
    button.addEventListener('click', (domEvent) => {
      if (ticks && entry.value && !entry.disabled && (domEvent.ctrlKey || domEvent.metaKey)) { ticks.set([entry.value], !ticks.has(entry.value)); last = entry.value; return; }
      if (ticks && entry.value && !entry.disabled && domEvent.shiftKey) { range(entry.value); return; }
      choose(entry.value);
    });
    if (!ticks) return button;
    const row = document.createElement('div');
    row.className = 'sm-row';
    row.append(tick(entry.value && !entry.disabled ? [entry.value] : [], entry.label), button);
    return row;
  };
  // Several at once (user, 2026-12-14: "a user should be able to select multiple"): a tick box on each row and on each
  // family; Control+click on a name ticks it, Shift+click ticks all from the last one to it.
  let last = '';
  const tick = (vs: string[], name: string) => {
    const tickButton = document.createElement('button');
    tickButton.type = 'button';
    tickButton.className = 'sm-tick';
    tickButton.dataset.tick = JSON.stringify(vs);
    tickButton.disabled = !vs.length;
    tickButton.setAttribute('role', 'checkbox');
    tickButton.setAttribute('aria-label', `tick ${name}`);
    tickButton.addEventListener('click', (domEvent) => {
      if (domEvent.shiftKey && vs.length === 1) { range(vs[0]!); return; }
      ticks!.set(vs, !vs.every((value) => ticks!.has(value)));
      last = vs[vs.length - 1]!;
    });
    return tickButton;
  };
  const range = (to: string) => {
    const all = [...list.querySelectorAll<HTMLElement>('.sm-row .sm-tick:not(:disabled)')].map((tickElement) => (JSON.parse(tickElement.dataset.tick!) as string[])[0]!);
    const first = all.indexOf(last), second = all.indexOf(to);
    ticks!.set(first < 0 ? [to] : all.slice(Math.min(first, second), Math.max(first, second) + 1), true);
    last = to;
  };
  /** Shows which rows are ticked. */
  const mark = () => menu.querySelectorAll<HTMLElement>('.sm-tick').forEach((tickElement) => {
    const vs = JSON.parse(tickElement.dataset.tick!) as string[], count = vs.filter((value) => ticks!.has(value)).length;
    tickElement.setAttribute('aria-checked', !count ? 'false' : count === vs.length ? 'true' : 'mixed');
  });
  const families = streamFamilies(choices);
  let shownFamilies = families;
  /** The families, or the groups of the owner's view in their place. Two columns: each stream is in a named group. */
  const regroup = () => {
    if (!columns) return;
    const by = new Map<string, Row[]>();
    for (const family of families) for (const row of family.rows) {
      if (!row.c.value) continue;
      const groupName = columns.groupOf(row.c.value) ?? (family.head || REST);
      by.set(groupName, [...(by.get(groupName) ?? []), row]);
    }
    shownFamilies = [...by].map(([head, rows]) => ({ head, rows })).sort((first, second) => +(first.head === REST) - +(second.head === REST) || first.head.localeCompare(second.head, undefined, { numeric: true }));
    if (group && !by.has(group)) group = '';
  };
  /** The group that is picked ('' none). It starts as the group of the stream now in use. */
  let group = '';
  const sizeOf = (rows: { outs: unknown[] }[]) => rows.reduce((total, entry) => total + 1 + entry.outs.length, 0);
  const pickGroup = (groupName: string) => { group = group === groupName ? '' : groupName; draw(); columns!.picked(group); };
  const groupRow = (head: string, rows: { r: Row; outs: Row['outs'] }[], hit: (choice: DotChoice) => boolean) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `sm-group${head === group ? ' sm-open' : ''}`;
    button.setAttribute('aria-pressed', String(head === group));
    button.title = head;
    button.innerHTML = '<span></span><i></i>';
    button.firstElementChild!.textContent = head;
    button.lastElementChild!.textContent = String(sizeOf(rows));
    button.addEventListener('click', () => { pickGroup(head); groups.querySelector<HTMLElement>('.sm-open')?.focus(); });
    const row = document.createElement('div');
    row.className = 'sm-famrow';
    if (ticks) row.append(tick(rows.map((entry) => entry.r.c).filter((choice) => !choice.disabled && hit(choice)).map((choice) => choice.value), `all of ${head}`));
    row.append(button);
    return row;
  };
  const draw = () => {
    const words = find.value.toUpperCase().split(/\s+/).filter(Boolean);
    const hit = (choice: DotChoice) => words.every((word) => choice.label.toUpperCase().includes(word));
    list.replaceChildren();
    const at = groups.scrollTop;
    groups.replaceChildren();
    if (columns) {
      const none = choices.find((choice) => !choice.value);
      if (none) groups.appendChild(optionButton(none, none.label, ''));
      list.hidden = !group && !words.length;
    }
    let shown = 0;
    for (const family of shownFamilies) {
      const rows = family.rows.map((row) => ({ r: row, outs: row.outs.filter((output) => hit(output.c)) }))
        .filter(({ r: row, outs: outputs }) => !words.length || hit(row.c) || outputs.length);
      if (!rows.length) continue;
      if (columns) {
        groups.appendChild(groupRow(family.head, rows, hit));
        if (group ? family.head !== group : !words.length) continue;
      }
      const fold = !columns && !words.length && family.head && folded.has(family.head) && !rows.some(({ r: row, outs: outputs }) => row.c.value === current || outputs.some((output) => output.c.value === current));
      if (family.head && columns) {
        const heading = document.createElement('b');
        heading.className = 'sm-head';
        heading.textContent = family.head;
        list.appendChild(heading);
      } else if (family.head) {
        const heading = document.createElement('button');
        heading.type = 'button';
        heading.className = 'sm-fam';
        heading.textContent = `${fold ? '▸' : '▾'} ${family.head} (${sizeOf(rows)})`;
        heading.addEventListener('click', () => { folded.has(family.head) ? folded.delete(family.head) : folded.add(family.head); draw(); });
        if (ticks) {
          const row = document.createElement('div');
          row.className = 'sm-famrow';
          row.append(tick(rows.map((entry) => entry.r.c).filter((choice) => choice.value && !choice.disabled && (!words.length || hit(choice))).map((choice) => choice.value), `all of ${family.head}`), heading);
          list.appendChild(row);
        } else list.appendChild(heading);
      }
      if (fold) continue;
      for (const { r: row, outs: outputs } of rows) {
        const lead = family.head && /\s/.test(row.c.label.charAt(family.head.length)) && row.c.label.toUpperCase().startsWith(family.head.toUpperCase()) ? row.c.label.slice(family.head.length).trim() : '';
        const text = lead || row.c.label;
        // Two flows with the same name: show their ids to tell them apart.
        const twin = row.c.value && family.rows.some((entry) => entry !== row && entry.c.label === row.c.label);
        list.appendChild(optionButton(row.c, twin ? `${text} · ${who(row.c.value)}` : text, family.head ? 'sm-in' : ''));
        shown++;
        for (const output of (words.length && !hit(row.c) ? outputs : row.outs)) {
          list.appendChild(optionButton(output.c, `↳ ${output.deco} · ${who(output.c.value)}`, `sm-out${family.head ? ' sm-in' : ''}`));
          shown++;
        }
      }
    }
    groups.scrollTop = at;
    if (!shown && !list.hidden) { const noneNote = document.createElement('i'); noneNote.className = 'sm-none'; noneNote.textContent = 'nothing called that'; list.appendChild(noneNote); }
    if (ticks) mark();
  };
  regroup();
  if (columns && current) group = shownFamilies.find((family) => family.rows.some((row) => row.c.value === current || row.outs.some((output) => output.c.value === current)))?.head ?? '';
  draw();
  menu.querySelector('.sm-open')?.scrollIntoView({ block: 'center' });
  let typed = false;
  find.addEventListener('input', () => {
    if (columns && !typed && find.value) group = ''; // a search looks in each group
    typed = !!find.value;
    draw();
  });
  find.addEventListener('keydown', (domEvent) => {
    if (domEvent.key === 'ArrowDown') { domEvent.preventDefault(); (columns && list.hidden ? groups : list).querySelector<HTMLButtonElement>('.dm-opt, .sm-group')?.focus(); }
    // Enter with nothing typed picks nothing: the first row is not what the user asked for (XTM (Ward-Beck XTM console) issue 444)
    if (domEvent.key === 'Enter' && find.value.trim()) { const only = list.querySelectorAll<HTMLButtonElement>('.dm-opt:not(:disabled)'); if (only.length) only[0].click(); }
  });
  // Keys in the list: the arrows move through it. A letter goes to the search.
  menu.addEventListener('keydown', (domEvent) => {
    const target = domEvent.target as HTMLElement;
    if (target === find) return;
    if (columns && (domEvent.key === 'ArrowRight' || domEvent.key === 'ArrowLeft')) {
      domEvent.preventDefault();
      (domEvent.key === 'ArrowRight' ? list.querySelector<HTMLElement>('.dm-opt:not(:disabled)') : groups.querySelector<HTMLElement>('.sm-open, .sm-group'))?.focus();
      return;
    }
    const all = [...(groups.contains(target) ? groups : list).querySelectorAll<HTMLElement>('.dm-opt:not(:disabled), .sm-fam, .sm-group')];
    const tickIndex = all.indexOf(target);
    if (domEvent.key === 'ArrowDown' || domEvent.key === 'ArrowUp') {
      domEvent.preventDefault();
      (domEvent.key === 'ArrowUp' && tickIndex <= 0 ? find : all[Math.min(all.length - 1, Math.max(0, tickIndex + (domEvent.key === 'ArrowDown' ? 1 : -1)))])?.focus();
    } else if (domEvent.key.length === 1 && !domEvent.ctrlKey && !domEvent.metaKey && !domEvent.altKey && domEvent.key !== ' ') {
      domEvent.preventDefault();
      find.value += domEvent.key;
      find.focus();
      find.dispatchEvent(new Event('input'));
    } else if (domEvent.key === 'Backspace') {
      domEvent.preventDefault();
      find.value = find.value.slice(0, -1);
      find.focus();
      find.dispatchEvent(new Event('input'));
    }
  });
  return {
    mark: () => { if (ticks) mark(); },
    redraw: () => { regroup(); draw(); },
    open: (groupName) => { group = groupName; draw(); groups.querySelector('.sm-open')?.scrollIntoView({ block: 'nearest' }); },
  };
}
