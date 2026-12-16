/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The STREAM MANAGER: the red list of a long pick of flows (user, 2026-12-06: "group all things that are 4-6 chars the same
 * … all things that are separated by a . … if it is decorated with an EQ or a compressor or filter that should be
 * decorated as an output … then search, just start typing and it filters").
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
export const STREAM_MANAGER_MIN = 10;

/** The channel count at the end of a label: " (n)". */
const CH = /\s*\(([^()]*)\)\s*$/;
/** Splits "name.DECORATION (n)" into the name of the source, the decoration ("" if none) and the channel count. */
function split(label: string): { base: string; deco: string; ch: string } {
  const m = label.match(CH);
  const ch = m ? m[1] : '';
  const name = m ? label.slice(0, m.index) : label;
  const d = name.match(/^(.*?\S)((?:\.[A-Za-z][A-Za-z-]*)+)$/);
  return d ? { base: d[1], deco: d[2].slice(1).replace(/\./g, ' → '), ch } : { base: name, deco: '', ch };
}

/** Gives the words at the start that all names share (the heading of the family). */
function common(names: string[]): string {
  const w = names.map((n) => n.split(/\s+/));
  const out: string[] = [];
  for (let i = 0; ; i++) {
    const t = w[0][i];
    if (!t || w.some((x) => x[i]?.toUpperCase() !== t.toUpperCase())) break;
    out.push(t);
  }
  return out.join(' ');
}

/** Gives what made an output (the id of a rack module: wbs-rack-m466.2 → M466.2), else the end of the flow id. */
const who = (v: string): string => (v.match(/^wbs-rack-(.+)$/)?.[1] ?? v.replace(/^wbs-(flow|rack)-/, '')).toUpperCase();

/** A source in the list, with its decorated outputs. */
interface Row { c: DotChoice; outs: { c: DotChoice; deco: string }[] }

/** Gives the choices as families of sources, each source with its decorated outputs. Why: the list draws from it. */
export function streamFamilies(choices: DotChoice[]): { head: string; rows: Row[] }[] {
  const rows: Row[] = [];
  const bySource = new Map<string, Row>();
  const later: { c: DotChoice; base: string; deco: string; ch: string }[] = [];
  for (const c of choices) {
    const s = split(c.label);
    if (s.deco && c.value) { later.push({ c, ...s }); continue; }
    const r = { c, outs: [] };
    rows.push(r);
    bySource.set(`${s.base.toUpperCase()}|${s.ch}`, r);
  }
  for (const o of later) {
    const src = bySource.get(`${o.base.toUpperCase()}|${o.ch}`) ?? bySource.get(`${o.base.toUpperCase()}|`)
      ?? [...bySource.entries()].find(([k]) => k.startsWith(`${o.base.toUpperCase()}|`))?.[1];
    if (src) src.outs.push({ c: o.c, deco: o.deco });
    else rows.push({ c: o.c, outs: [] });
  }
  // Families: the first 6 characters. A family of one joins another family with the same first 4 characters.
  const key = (r: Row, n: number) => (r.c.value ? split(r.c.label).base.toUpperCase().slice(0, n) : '');
  const fam = new Map<string, Row[]>();
  for (const r of rows) fam.set(key(r, 6), [...(fam.get(key(r, 6)) ?? []), r]);
  for (const [k, rs] of [...fam]) {
    if (rs.length > 1 || !k) continue;
    const to = [...fam.keys()].find((o) => o !== k && o && o.slice(0, 4) === k.slice(0, 4) && fam.get(o)!.length);
    if (to) { fam.get(to)!.push(...rs); fam.delete(k); }
  }
  // In a family, use the reading order: A before B, 2 before 10.
  const byLabel = (a: Row, b: Row) => a.c.label.localeCompare(b.c.label, undefined, { numeric: true });
  for (const rs of fam.values()) rs.sort(byLabel);
  return [...fam.entries()].map(([k, rs]) => ({ head: k && rs.length > 1 ? common(rs.map((r) => split(r.c.label).base)) || k : '', rows: rs }));
}

/** The flows ticked for several at once: which are ticked, and the change of some. Why: the POOL MANAGER holds them. */
export interface Ticks { has(v: string): boolean; set(vs: string[], on: boolean): void }

/** The two columns: the group of a stream when it is not its name family (BY BUCKET, BY MASKING TAPE), and what to do when a group is picked. */
export interface Columns { groupOf(v: string): string | undefined; picked(head: string): void }
/** What the owner of the list can do: show the ticks, draw it again (the groups changed), open a group. */
export interface StreamList { mark(): void; redraw(): void; open(head: string): void }
/** The group of the streams that have no family. */
const REST = 'OTHER';

/**
 * Fills `m` (the open .dm-menu) with the STREAM MANAGER. With `cols`, the groups and the streams are two columns.
 *
 * Why: dot-select.ts calls it for a long list of flows, pool-manager.ts for its columns.
 */
export function buildStreamManager(m: HTMLElement, choices: DotChoice[], current: string, choose: (v: string) => void, ticks?: Ticks, cols?: Columns): StreamList {
  m.classList.add('sm-menu');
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
  m.appendChild(top);
  const list = document.createElement('div');
  list.className = 'sm-list';
  const groups = document.createElement('div');
  if (cols) {
    m.classList.add('sm-cols');
    groups.className = 'sm-groups';
    const two = document.createElement('div');
    two.className = 'sm-two';
    two.append(groups, list);
    m.appendChild(two);
  } else m.appendChild(list);

  const folded = new Set<string>();
  const opt = (c: DotChoice, text: string, cls: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    const on = c.value === current;
    b.className = `dm-opt ${cls}${on ? ' dm-on' : ''}`;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-selected', String(on));
    b.disabled = !!c.disabled;
    b.textContent = text;
    b.title = [c.label, c.title].filter(Boolean).join(' · ');
    b.addEventListener('click', (e) => {
      if (ticks && c.value && !c.disabled && (e.ctrlKey || e.metaKey)) { ticks.set([c.value], !ticks.has(c.value)); last = c.value; return; }
      if (ticks && c.value && !c.disabled && e.shiftKey) { range(c.value); return; }
      choose(c.value);
    });
    if (!ticks) return b;
    const row = document.createElement('div');
    row.className = 'sm-row';
    row.append(tick(c.value && !c.disabled ? [c.value] : [], c.label), b);
    return row;
  };
  // Several at once (user, 2026-12-14: "a user should be able to select multiple"): a tick box on each row and on each
  // family; Ctrl+click on a name ticks it, Shift+click ticks all from the last one to it.
  let last = '';
  const tick = (vs: string[], name: string) => {
    const t = document.createElement('button');
    t.type = 'button';
    t.className = 'sm-tick';
    t.dataset.tick = JSON.stringify(vs);
    t.disabled = !vs.length;
    t.setAttribute('role', 'checkbox');
    t.setAttribute('aria-label', `tick ${name}`);
    t.addEventListener('click', (e) => {
      if (e.shiftKey && vs.length === 1) { range(vs[0]!); return; }
      ticks!.set(vs, !vs.every((v) => ticks!.has(v)));
      last = vs[vs.length - 1]!;
    });
    return t;
  };
  const range = (to: string) => {
    const all = [...list.querySelectorAll<HTMLElement>('.sm-row .sm-tick:not(:disabled)')].map((t) => (JSON.parse(t.dataset.tick!) as string[])[0]!);
    const a = all.indexOf(last), b = all.indexOf(to);
    ticks!.set(a < 0 ? [to] : all.slice(Math.min(a, b), Math.max(a, b) + 1), true);
    last = to;
  };
  /** Shows which rows are ticked. */
  const mark = () => m.querySelectorAll<HTMLElement>('.sm-tick').forEach((t) => {
    const vs = JSON.parse(t.dataset.tick!) as string[], n = vs.filter((v) => ticks!.has(v)).length;
    t.setAttribute('aria-checked', !n ? 'false' : n === vs.length ? 'true' : 'mixed');
  });
  const families = streamFamilies(choices);
  let fams = families;
  /** The families, or the groups of the owner's view in their place. Two columns: each stream is in a named group. */
  const regroup = () => {
    if (!cols) return;
    const by = new Map<string, Row[]>();
    for (const f of families) for (const r of f.rows) {
      if (!r.c.value) continue;
      const h = cols.groupOf(r.c.value) ?? (f.head || REST);
      by.set(h, [...(by.get(h) ?? []), r]);
    }
    fams = [...by].map(([head, rows]) => ({ head, rows })).sort((a, b) => +(a.head === REST) - +(b.head === REST) || a.head.localeCompare(b.head, undefined, { numeric: true }));
    if (group && !by.has(group)) group = '';
  };
  /** The group that is picked ('' none). It starts as the group of the stream now in use. */
  let group = '';
  const sizeOf = (rows: { outs: unknown[] }[]) => rows.reduce((n, x) => n + 1 + x.outs.length, 0);
  const pickGroup = (h: string) => { group = group === h ? '' : h; draw(); cols!.picked(group); };
  const groupRow = (head: string, rows: { r: Row; outs: Row['outs'] }[], hit: (c: DotChoice) => boolean) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `sm-group${head === group ? ' sm-open' : ''}`;
    b.setAttribute('aria-pressed', String(head === group));
    b.title = head;
    b.innerHTML = '<span></span><i></i>';
    b.firstElementChild!.textContent = head;
    b.lastElementChild!.textContent = String(sizeOf(rows));
    b.addEventListener('click', () => { pickGroup(head); groups.querySelector<HTMLElement>('.sm-open')?.focus(); });
    const row = document.createElement('div');
    row.className = 'sm-famrow';
    if (ticks) row.append(tick(rows.map((x) => x.r.c).filter((c) => !c.disabled && hit(c)).map((c) => c.value), `all of ${head}`));
    row.append(b);
    return row;
  };
  const draw = () => {
    const words = find.value.toUpperCase().split(/\s+/).filter(Boolean);
    const hit = (c: DotChoice) => words.every((w) => c.label.toUpperCase().includes(w));
    list.replaceChildren();
    const at = groups.scrollTop;
    groups.replaceChildren();
    if (cols) {
      const none = choices.find((c) => !c.value);
      if (none) groups.appendChild(opt(none, none.label, ''));
      list.hidden = !group && !words.length;
    }
    let shown = 0;
    for (const f of fams) {
      const rows = f.rows.map((r) => ({ r, outs: r.outs.filter((o) => hit(o.c)) }))
        .filter(({ r, outs }) => !words.length || hit(r.c) || outs.length);
      if (!rows.length) continue;
      if (cols) {
        groups.appendChild(groupRow(f.head, rows, hit));
        if (group ? f.head !== group : !words.length) continue;
      }
      const fold = !cols && !words.length && f.head && folded.has(f.head) && !rows.some(({ r, outs }) => r.c.value === current || outs.some((o) => o.c.value === current));
      if (f.head && cols) {
        const h = document.createElement('b');
        h.className = 'sm-head';
        h.textContent = f.head;
        list.appendChild(h);
      } else if (f.head) {
        const h = document.createElement('button');
        h.type = 'button';
        h.className = 'sm-fam';
        h.textContent = `${fold ? '▸' : '▾'} ${f.head} (${sizeOf(rows)})`;
        h.addEventListener('click', () => { folded.has(f.head) ? folded.delete(f.head) : folded.add(f.head); draw(); });
        if (ticks) {
          const row = document.createElement('div');
          row.className = 'sm-famrow';
          row.append(tick(rows.map((x) => x.r.c).filter((c) => c.value && !c.disabled && (!words.length || hit(c))).map((c) => c.value), `all of ${f.head}`), h);
          list.appendChild(row);
        } else list.appendChild(h);
      }
      if (fold) continue;
      for (const { r, outs } of rows) {
        const lead = f.head && /\s/.test(r.c.label.charAt(f.head.length)) && r.c.label.toUpperCase().startsWith(f.head.toUpperCase()) ? r.c.label.slice(f.head.length).trim() : '';
        const text = lead || r.c.label;
        // Two flows with the same name: show their ids to tell them apart.
        const twin = r.c.value && f.rows.some((x) => x !== r && x.c.label === r.c.label);
        list.appendChild(opt(r.c, twin ? `${text} · ${who(r.c.value)}` : text, f.head ? 'sm-in' : ''));
        shown++;
        for (const o of (words.length && !hit(r.c) ? outs : r.outs)) {
          list.appendChild(opt(o.c, `↳ ${o.deco} · ${who(o.c.value)}`, `sm-out${f.head ? ' sm-in' : ''}`));
          shown++;
        }
      }
    }
    groups.scrollTop = at;
    if (!shown && !list.hidden) { const n = document.createElement('i'); n.className = 'sm-none'; n.textContent = 'nothing called that'; list.appendChild(n); }
    if (ticks) mark();
  };
  regroup();
  if (cols && current) group = fams.find((f) => f.rows.some((r) => r.c.value === current || r.outs.some((o) => o.c.value === current)))?.head ?? '';
  draw();
  m.querySelector('.sm-open')?.scrollIntoView({ block: 'center' });
  let typed = false;
  find.addEventListener('input', () => {
    if (cols && !typed && find.value) group = ''; // a search looks in each group
    typed = !!find.value;
    draw();
  });
  find.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); (cols && list.hidden ? groups : list).querySelector<HTMLButtonElement>('.dm-opt, .sm-group')?.focus(); }
    if (e.key === 'Enter') { const only = list.querySelectorAll<HTMLButtonElement>('.dm-opt:not(:disabled)'); if (only.length) only[0].click(); }
  });
  // Keys in the list: the arrows move through it. A letter goes to the search.
  m.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t === find) return;
    if (cols && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      (e.key === 'ArrowRight' ? list.querySelector<HTMLElement>('.dm-opt:not(:disabled)') : groups.querySelector<HTMLElement>('.sm-open, .sm-group'))?.focus();
      return;
    }
    const all = [...(groups.contains(t) ? groups : list).querySelectorAll<HTMLElement>('.dm-opt:not(:disabled), .sm-fam, .sm-group')];
    const i = all.indexOf(t);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      (e.key === 'ArrowUp' && i <= 0 ? find : all[Math.min(all.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))])?.focus();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== ' ') {
      e.preventDefault();
      find.value += e.key;
      find.focus();
      find.dispatchEvent(new Event('input'));
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      find.value = find.value.slice(0, -1);
      find.focus();
      find.dispatchEvent(new Event('input'));
    }
  });
  return {
    mark: () => { if (ticks) mark(); },
    redraw: () => { regroup(); draw(); },
    open: (h) => { group = h; draw(); groups.querySelector('.sm-open')?.scrollIntoView({ block: 'nearest' }); },
  };
}
