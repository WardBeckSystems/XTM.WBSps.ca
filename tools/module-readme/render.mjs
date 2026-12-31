/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The README of a module repository: the made parts between markers, and the text of a person around them.
 *
 * The order of the headings is the standard (docs/MODULE-PCB.md, "The README of each module repository"). A made part is
 * `<!-- made:NAME -->` … `<!-- /made:NAME -->`. The tool writes only there. The text of a person stays:
 *  - what stands before the first heading stays at the top, after the made links;
 *  - a heading of the standard (Controls, API (Application Programming Interface), Parameters, Test …) keeps its text in its own place;
 *  - each other heading stays, in its old order, after Test. The licence is the last.
 *  - a made part of another tool (made:blocks, the block diagrams) stays as it is, directly under the title.
 * So the tool can run again on its own output and change nothing.
 *
 * Used by: ../module-readme.mjs.
 */

/** The headings of the standard, in order: the name of the made part, the heading. */
export const PLAN = [
  ['manual', 'Manual'], ['front', 'Front'], ['bucket', 'In its bucket'], ['board', 'Its board'], ['use', 'How to use'], ['controls', 'Controls'],
  ['io', 'Ins and outs'], ['api', 'API'], ['params', 'Parameters'], ['hooks', 'Hooks and handles'], ['build', 'Build with it'],
  ['reuse', 'Reuse it'], ['test', 'Test'],
];
const LAST = /^(licen[cs]e|copyright)/i;
/** A paragraph of a person that only points to TEST.md, or only says the same as the made parts: merged into them. */
const MERGED = /^(?:Test(?:s| procedure| procedure and link check)?: )?\[TEST\.md\]\(TEST\.md\)\.?$/;

/** The names of the made parts that this tool writes; every other made part belongs to another tool. */
const OWN = new Set(['top', ...PLAN.map(([name]) => name)]);

/** Splits a README into { title, intro, sections: [{ heading, text }], others } without its made parts. `others`: the made parts of other tools, whole. */
export function parse(md) {
  const out = { title: '', intro: '', sections: [], others: [] };
  const text = md.replace(/\r\n/g, '\n').replace(/<!-- made:([\w-]+) -->\n[\s\S]*?<!-- \/made:\1 -->\n?/g, (part, name) => { if (!OWN.has(name)) out.others.push(part.trim()); return ''; });
  let fence = null, at = null, buffered = [];
  const flush = () => { const text = buffered.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^(?:[ \t]*\n)+/, '').trimEnd(); if (at === null) out.intro = text; else out.sections.push({ heading: at, text: text }); buffered = []; };
  for (const line of text.split('\n')) {
    const opening = /^\s*(```+|~~~+)/.exec(line);
    if (opening) fence = fence ? (line.trim().startsWith(fence) && line.trim() === fence[0].repeat(line.trim().length) ? null : fence) : opening[1];
    if (!fence && !opening) {
      if (!out.title && /^# /.test(line) && at === null && !buffered.some((item) => item.trim())) { out.title = line.slice(2).trim(); continue; }
      const found = /^## (.*)$/.exec(line);
      if (found) { flush(); at = found[1].trim(); continue; }
    }
    buffered.push(line);
  }
  flush();
  return out;
}

const key = (heading) => heading.toLowerCase().replace(/[^a-z ]/g, '').trim();
/** Which part of the standard an old heading of a person belongs to; null: it stays a heading of its own. */
function home(heading) {
  const headingKey = key(heading);
  for (const [name, title] of PLAN) if (key(title) === headingKey) return name;
  return { use: 'use', usage: 'use', 'controls and screens': 'controls', 'api reference': 'api', endpoints: 'api', tests: 'test', testing: 'test', 'ins and outs': 'io' }[headingKey] ?? null;
}

/** The licence line of a README that had none. */
const LICENCE = 'Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).';

/**
 * Puts the README together. `made`: { top, front, …, test } texts; a part with no text is left out, and so is its heading when
 * no person wrote there either. `title`: for a repository without one.
 */
export function compose(old, made, title) {
  const parsed = parse(old);
  const mine = Object.fromEntries(PLAN.map(([name]) => [name, []]));
  const rest = [], last = [];
  const drop = (text) => text.split(/\n{2,}/).filter((item) => !(made.test && MERGED.test(item.trim()))).join('\n\n').trimEnd();
  let intro = drop(parsed.intro);
  // a copyright line at the foot of a README without a licence heading gets the heading
  const lift = (text) => text.replace(/(?:^|\n\n)(?:---\n+)?((?:Copyright \(c\)|©) [^\n]*(?:\n(?!\n)[^\n]*)*)\s*$/, (_, copyright) => { last.push({ heading: 'Licence', text: copyright }); return ''; }).trimEnd();
  const licensed = parsed.sections.some((section) => LAST.test(section.heading));
  if (!licensed && !parsed.sections.length) intro = lift(intro);
  // the table of the controls in the introduction of an old README goes under its heading
  const table = /(?:^|\n\n)((?:\| ?Control ?\|)[^\n]*\n\|[^\n]*(?:\n\|[^\n]*)*)/i.exec(intro);
  if (table && !parsed.sections.some((section) => home(section.heading) === 'controls')) { intro = intro.replace(table[0], '').replace(/^\n+/, '').trimEnd(); mine.controls.push(table[1]); }
  parsed.sections.forEach((section, index) => {
    let text = drop(section.text);
    if (!licensed && index === parsed.sections.length - 1) text = lift(text);
    const into = home(section.heading);
    if (into) { if (text) mine[into].push(text); } else if (LAST.test(section.heading)) last.push({ ...section, text }); else if (text) rest.push({ ...section, text });
  });
  // a way to reuse the module that a person described needs no made line too; a made line with code in it stays
  if (made.reuse && mine.reuse.length) {
    const said = new Set([...mine.reuse.join('\n').matchAll(/\*\*(As [^*:]*):?\*\*/g)].map((match) => match[1].trim()));
    const keep = made.reuse.split(/\n(?=- )/).filter((block) => block.includes('```') || !said.has(/^- \*\*([^*]*)\*\*/.exec(block)?.[1]));
    made = { ...made, reuse: keep.join('\n') };
  }
  const block = (section) => `<!-- made:${section} -->\n${made[section].trim()}\n<!-- /made:${section} -->`;
  const out = [`# ${parsed.title || title}`, ...parsed.others];
  if (made.top) out.push(block('top'));
  if (intro) out.push(intro);
  for (const [name, heading] of PLAN) {
    // the controls are the words of a person: the made list of them stands in only while nobody wrote them
    const own = mine[name].join('\n\n');
    const generated = made[name] && !(name === 'controls' && own) ? block(name) : '';
    if (!own && !generated) continue;
    out.push(`## ${heading}`);
    if (generated) out.push(generated);
    if (own) out.push(own);
  }
  if (!last.length) last.push({ heading: 'Licence', text: LICENCE });
  for (const section of [...rest, ...last]) out.push(`## ${section.heading}`, section.text);
  return `${out.filter(Boolean).join('\n\n')}\n`;
}

/** A cell of a table: no line break, its bars escaped. */
export const cell = (cell) => String(cell ?? '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|').trim() || '–';
/** A Markdown table. `heads` and each row are lists. */
export const table = (heads, rows) => [`| ${heads.join(' | ')} |`, `|${heads.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n');
/** Folds a long table away under a line that says what is in it. Why: a reader must reach the next heading. */
export const fold = (text, summary, when) => (when ? `<details>\n<summary>${summary}</summary>\n\n${text}\n\n</details>` : text);

/** JSON (JavaScript Object Notation) as a person would write it: short lists and objects on one line. */
export function json(value, wide = 100, pad = '') {
  const flat = flatJson(value);
  if (flat.length + pad.length <= wide || value === null || typeof value !== 'object') return flat;
  const inner = `${pad}  `;
  if (Array.isArray(value)) return `[\n${value.map((item) => inner + json(item, wide, inner)).join(',\n')}\n${pad}]`;
  return `{\n${Object.entries(value).map(([headingKey, entry]) => `${inner}${JSON.stringify(headingKey)}: ${json(entry, wide, inner)}`).join(',\n')}\n${pad}}`;
}
function flatJson(value) {
  if (Array.isArray(value)) return `[${value.map(flatJson).join(', ')}]`;
  if (value && typeof value === 'object') return Object.keys(value).length ? `{ ${Object.entries(value).map(([headingKey, item]) => `${JSON.stringify(headingKey)}: ${flatJson(item)}`).join(', ')} }` : '{}';
  return JSON.stringify(value);
}
