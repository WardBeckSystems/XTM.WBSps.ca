/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * STREAM MANAGER: the red list of a long flow pick (user, 2026-12-06: "group all things that are 4-6 chars the same
 * … all things that are separated by a . … if it is decorated with an EQ or a compressor or filter that should be
 * decorated as an output … then search, just start typing and it filters").
 *
 * - a family: flows whose names start with the same 4-6 characters, under one heading (their common words); a
 *   heading folds its family away and back
 * - an output: "<source>.<DECORATION>" (EQUALIZED, FILTERED, COMPRESSED, GATED …) sits under its source, indented,
 *   named only by what was done to it
 * - search: typing anywhere in the open list filters it; every word typed must be in the name
 */
import type { DotChoice } from './dot-select';

/** a list this long (and not grouped by its view) opens as the STREAM MANAGER */
export const STREAM_MANAGER_MIN = 10;

const CH = /\s*\(([^()]*)\)\s*$/;
/** "name.DECORATION (n)" → the source's name and the decoration ("" if none) */
function split(label: string): { base: string; deco: string; ch: string } {
  const m = label.match(CH);
  const ch = m ? m[1] : '';
  const name = m ? label.slice(0, m.index) : label;
  const d = name.match(/^(.*?\S)((?:\.[A-Za-z][A-Za-z-]*)+)$/);
  return d ? { base: d[1], deco: d[2].slice(1).replace(/\./g, ' → '), ch } : { base: name, deco: '', ch };
}

/** the words two names share at their start (the family's heading) */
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

/** what made an output (a rack module's id: wbs-rack-m466.2 → M466.2), else the flow id's tail */
const who = (v: string): string => (v.match(/^wbs-rack-(.+)$/)?.[1] ?? v.replace(/^wbs-(flow|rack)-/, '')).toUpperCase();

interface Row { c: DotChoice; outs: { c: DotChoice; deco: string }[] }

/** the choices as families of sources, each with its decorated outputs */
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
  // families: the first 6 characters; a family of one joins another with the same first 4
  const key = (r: Row, n: number) => (r.c.value ? split(r.c.label).base.toUpperCase().slice(0, n) : '');
  const fam = new Map<string, Row[]>();
  for (const r of rows) fam.set(key(r, 6), [...(fam.get(key(r, 6)) ?? []), r]);
  for (const [k, rs] of [...fam]) {
    if (rs.length > 1 || !k) continue;
    const to = [...fam.keys()].find((o) => o !== k && o && o.slice(0, 4) === k.slice(0, 4) && fam.get(o)!.length);
    if (to) { fam.get(to)!.push(...rs); fam.delete(k); }
  }
  // within a family in reading order: A before B, 2 before 10
  const byLabel = (a: Row, b: Row) => a.c.label.localeCompare(b.c.label, undefined, { numeric: true });
  for (const rs of fam.values()) rs.sort(byLabel);
  return [...fam.entries()].map(([k, rs]) => ({ head: k && rs.length > 1 ? common(rs.map((r) => split(r.c.label).base)) || k : '', rows: rs }));
}

/** Fill `m` (the open .dm-menu) with the STREAM MANAGER. */
export function buildStreamManager(m: HTMLElement, choices: DotChoice[], current: string, choose: (v: string) => void): void {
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
  m.appendChild(list);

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
    b.addEventListener('click', () => choose(c.value));
    return b;
  };
  const fams = streamFamilies(choices);
  const draw = () => {
    const words = find.value.toUpperCase().split(/\s+/).filter(Boolean);
    const hit = (c: DotChoice) => words.every((w) => c.label.toUpperCase().includes(w));
    list.replaceChildren();
    let shown = 0;
    for (const f of fams) {
      const rows = f.rows.map((r) => ({ r, outs: r.outs.filter((o) => hit(o.c)) }))
        .filter(({ r, outs }) => !words.length || hit(r.c) || outs.length);
      if (!rows.length) continue;
      const fold = !words.length && f.head && folded.has(f.head) && !rows.some(({ r, outs }) => r.c.value === current || outs.some((o) => o.c.value === current));
      if (f.head) {
        const h = document.createElement('button');
        h.type = 'button';
        h.className = 'sm-fam';
        h.textContent = `${fold ? '▸' : '▾'} ${f.head} (${rows.reduce((n, x) => n + 1 + x.outs.length, 0)})`;
        h.addEventListener('click', () => { folded.has(f.head) ? folded.delete(f.head) : folded.add(f.head); draw(); });
        list.appendChild(h);
      }
      if (fold) continue;
      for (const { r, outs } of rows) {
        const lead = f.head && /\s/.test(r.c.label.charAt(f.head.length)) && r.c.label.toUpperCase().startsWith(f.head.toUpperCase()) ? r.c.label.slice(f.head.length).trim() : '';
        const text = lead || r.c.label;
        // two flows of one name: told apart by their ids
        const twin = r.c.value && f.rows.some((x) => x !== r && x.c.label === r.c.label);
        list.appendChild(opt(r.c, twin ? `${text} · ${who(r.c.value)}` : text, f.head ? 'sm-in' : ''));
        shown++;
        for (const o of (words.length && !hit(r.c) ? outs : r.outs)) {
          list.appendChild(opt(o.c, `↳ ${o.deco} · ${who(o.c.value)}`, `sm-out${f.head ? ' sm-in' : ''}`));
          shown++;
        }
      }
    }
    if (!shown) { const n = document.createElement('i'); n.className = 'sm-none'; n.textContent = 'nothing called that'; list.appendChild(n); }
  };
  draw();
  find.addEventListener('input', draw);
  find.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector<HTMLButtonElement>('.dm-opt')?.focus(); }
    if (e.key === 'Enter') { const only = list.querySelectorAll<HTMLButtonElement>('.dm-opt:not(:disabled)'); if (only.length) only[0].click(); }
  });
  // keys in the list: arrows walk it; a letter goes to the search
  m.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t === find) return;
    const all = [...list.querySelectorAll<HTMLElement>('.dm-opt:not(:disabled), .sm-fam')];
    const i = all.indexOf(t);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      (e.key === 'ArrowUp' && i <= 0 ? find : all[Math.min(all.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))])?.focus();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== ' ') {
      e.preventDefault();
      find.value += e.key;
      find.focus();
      draw();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      find.value = find.value.slice(0, -1);
      find.focus();
      draw();
    }
  });
}
