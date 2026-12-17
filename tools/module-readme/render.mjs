/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The README of a module repo: the made parts between markers, and the text of a person around them.
 *
 * The order of the headings is the standard (docs/MODULE-PCB.md, "The README of each module repo"). A made part is
 * `<!-- made:NAME -->` … `<!-- /made:NAME -->`. The tool writes only there. The text of a person stays:
 *  - what stands before the first heading stays at the top, after the made links;
 *  - a heading of the standard (Controls, API, Parameters, Test …) keeps its text in its own place;
 *  - each other heading stays, in its old order, after Test. The licence is the last.
 * So the tool can run again on its own output and change nothing.
 *
 * Used by: ../module-readme.mjs.
 */

/** The headings of the standard, in order: the name of the made part, the heading. */
export const PLAN = [
  ['front', 'Front'], ['bucket', 'In its bucket'], ['board', 'Its board'], ['use', 'How to use'], ['controls', 'Controls'],
  ['io', 'Ins and outs'], ['api', 'API'], ['params', 'Parameters'], ['hooks', 'Hooks and handles'], ['build', 'Build with it'],
  ['reuse', 'Reuse it'], ['test', 'Test'],
];
const LAST = /^(licen[cs]e|copyright)/i;
/** A paragraph of a person that only points to TEST.md, or only says the same as the made parts: merged into them. */
const MERGED = /^(?:Test(?:s| procedure| procedure and link check)?: )?\[TEST\.md\]\(TEST\.md\)\.?$/;

/** Splits a README into { title, intro, sections: [{ heading, text }] } without its made parts. */
export function parse(md) {
  const text = md.replace(/\r\n/g, '\n').replace(/<!-- made:([\w-]+) -->\n[\s\S]*?<!-- \/made:\1 -->\n?/g, '');
  const out = { title: '', intro: '', sections: [] };
  let fence = null, at = null, buf = [];
  const flush = () => { const t = buf.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^(?:[ \t]*\n)+/, '').trimEnd(); if (at === null) out.intro = t; else out.sections.push({ heading: at, text: t }); buf = []; };
  for (const l of text.split('\n')) {
    const f = /^\s*(```+|~~~+)/.exec(l);
    if (f) fence = fence ? (l.trim().startsWith(fence) && l.trim() === fence[0].repeat(l.trim().length) ? null : fence) : f[1];
    if (!fence && !f) {
      if (!out.title && /^# /.test(l) && at === null && !buf.some((x) => x.trim())) { out.title = l.slice(2).trim(); continue; }
      const h = /^## (.*)$/.exec(l);
      if (h) { flush(); at = h[1].trim(); continue; }
    }
    buf.push(l);
  }
  flush();
  return out;
}

const key = (h) => h.toLowerCase().replace(/[^a-z ]/g, '').trim();
/** Which part of the standard an old heading of a person belongs to; null: it stays a heading of its own. */
function home(h) {
  const k = key(h);
  for (const [name, title] of PLAN) if (key(title) === k) return name;
  return { use: 'use', usage: 'use', 'controls and screens': 'controls', 'api reference': 'api', endpoints: 'api', tests: 'test', testing: 'test', 'ins and outs': 'io' }[k] ?? null;
}

/** The licence line of a README that had none. */
const LICENCE = 'Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).';

/**
 * Puts the README together. `made`: { top, front, …, test } texts; a part with no text is left out, and so is its heading when
 * no person wrote there either. `title`: for a repo without one.
 */
export function compose(old, made, title) {
  const p = parse(old);
  const mine = Object.fromEntries(PLAN.map(([n]) => [n, []]));
  const rest = [], last = [];
  const drop = (t) => t.split(/\n{2,}/).filter((x) => !(made.test && MERGED.test(x.trim()))).join('\n\n').trimEnd();
  let intro = drop(p.intro);
  // a copyright line at the foot of a README without a licence heading gets the heading
  const lift = (t) => t.replace(/(?:^|\n\n)(?:---\n+)?((?:Copyright \(c\)|©) [^\n]*(?:\n(?!\n)[^\n]*)*)\s*$/, (_, c) => { last.push({ heading: 'Licence', text: c }); return ''; }).trimEnd();
  const licensed = p.sections.some((s) => LAST.test(s.heading));
  if (!licensed && !p.sections.length) intro = lift(intro);
  // the table of the controls in the introduction of an old README goes under its heading
  const table = /(?:^|\n\n)((?:\| ?Control ?\|)[^\n]*\n\|[^\n]*(?:\n\|[^\n]*)*)/i.exec(intro);
  if (table && !p.sections.some((s) => home(s.heading) === 'controls')) { intro = intro.replace(table[0], '').replace(/^\n+/, '').trimEnd(); mine.controls.push(table[1]); }
  p.sections.forEach((s, i) => {
    let text = drop(s.text);
    if (!licensed && i === p.sections.length - 1) text = lift(text);
    const n = home(s.heading);
    if (n) { if (text) mine[n].push(text); } else if (LAST.test(s.heading)) last.push({ ...s, text }); else if (text) rest.push({ ...s, text });
  });
  // a way to reuse the module that a person described needs no made line too; a made line with code in it stays
  if (made.reuse && mine.reuse.length) {
    const said = new Set([...mine.reuse.join('\n').matchAll(/\*\*(As [^*:]*):?\*\*/g)].map((m) => m[1].trim()));
    const keep = made.reuse.split(/\n(?=- )/).filter((b) => b.includes('```') || !said.has(/^- \*\*([^*]*)\*\*/.exec(b)?.[1]));
    made = { ...made, reuse: keep.join('\n') };
  }
  const block = (n) => `<!-- made:${n} -->\n${made[n].trim()}\n<!-- /made:${n} -->`;
  const out = [`# ${p.title || title}`];
  if (made.top) out.push(block('top'));
  if (intro) out.push(intro);
  for (const [n, h] of PLAN) {
    // the controls are the words of a person: the made list of them stands in only while nobody wrote them
    const own = mine[n].join('\n\n');
    const gen = made[n] && !(n === 'controls' && own) ? block(n) : '';
    if (!own && !gen) continue;
    out.push(`## ${h}`);
    if (gen) out.push(gen);
    if (own) out.push(own);
  }
  if (!last.length) last.push({ heading: 'Licence', text: LICENCE });
  for (const s of [...rest, ...last]) out.push(`## ${s.heading}`, s.text);
  return `${out.filter(Boolean).join('\n\n')}\n`;
}

/** A cell of a table: no line break, its bars escaped. */
export const cell = (v) => String(v ?? '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|').trim() || '–';
/** A Markdown table. `heads` and each row are lists. */
export const table = (heads, rows) => [`| ${heads.join(' | ')} |`, `|${heads.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
/** Folds a long table away under a line that says what is in it. Why: a reader must reach the next heading. */
export const fold = (text, summary, when) => (when ? `<details>\n<summary>${summary}</summary>\n\n${text}\n\n</details>` : text);

/** JSON as a person would write it: short lists and objects on one line. */
export function json(v, wide = 100, pad = '') {
  const flat = flatJson(v);
  if (flat.length + pad.length <= wide || v === null || typeof v !== 'object') return flat;
  const inner = `${pad}  `;
  if (Array.isArray(v)) return `[\n${v.map((x) => inner + json(x, wide, inner)).join(',\n')}\n${pad}]`;
  return `{\n${Object.entries(v).map(([k, x]) => `${inner}${JSON.stringify(k)}: ${json(x, wide, inner)}`).join(',\n')}\n${pad}}`;
}
function flatJson(v) {
  if (Array.isArray(v)) return `[${v.map(flatJson).join(', ')}]`;
  if (v && typeof v === 'object') return Object.keys(v).length ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${flatJson(x)}`).join(', ')} }` : '{}';
  return JSON.stringify(v);
}
