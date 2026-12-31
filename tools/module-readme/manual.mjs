/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The manual of a module in the README of its repository (`<!-- made:manual -->`), from manual.json.
 *
 * Why apart: tools/build-manuals.mjs writes only this block, and tools/module-readme.mjs writes the whole README. Both
 * must give the same text, at the same place: under the introduction, before the pictures.
 * The words and their order are those of the help in the console (src/modules/manual-text.ts).
 * Used by: ../build-manuals.mjs, ../check-manuals.mjs, parts.mjs.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { controlText, manualParts, manualTitle } from '../../src/modules/manual-text.ts';
import { table } from './render.mjs';

/** Text for Markdown: what a reader would see as a tag or as emphasis stays as it is written. */
export const plain = (text) => String(text).replace(/([\\*_`[\]<])/g, '\\$1');

/** One part of the manual as Markdown. */
function partText(part) {
  const heading = `#### ${plain(part.heading)}`;
  if (part.kind === 'controls') return `${heading}\n\n${table(['No.', 'Control', 'What it does'], part.controls.map((control, place) => [place + 1, `**${plain(control.name)}**`, plain(controlText(control))]))}`;
  if (part.kind === 'task') return `${heading}\n\n${part.steps.map((step, place) => `${place + 1}. ${plain(step)}`).join('\n')}\n\n**Result:** ${plain(part.result)}`;
  if (part.kind === 'faults') return `${heading}\n\n${table(['What you see or hear', 'Why', 'What to do'], part.faults.map((fault) => [fault.sign, fault.cause, fault.remedy].map(plain)))}`;
  if (part.kind === 'notes') return `${heading}\n\n${part.notes.map((note) => `- ${plain(note)}`).join('\n')}`;
  return `${heading}\n\n${plain(part.text)}`;
}

/** The whole manual of a folder as Markdown, without its "## Manual" heading; '' for no entries. */
export function manualText(entries) {
  if (!entries?.length) return '';
  const names = entries.map(manualTitle);
  const contents = entries.length > 2 ? `\n\n${names.map((name) => `- ${plain(name)}`).join('\n')}` : '';
  return `The same manual is in the console: put the pointer on the module and press **?**.${contents}\n\n${entries.map((entry) => `### ${plain(manualTitle(entry))}\n\n${manualParts(entry).map(partText).join('\n\n')}`).join('\n\n')}`;
}

/** Reads the entries of manual.json in `directory`; [] when there is none. */
export function manualEntries(directory) {
  const file = join(directory, 'manual.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).modules : [];
}

/** The last line of **How to use**: the README has its steps one time, in the manual. */
export const STEPS_IN_MANUAL = 'The steps of each job are in the [Manual](#manual).';
/** The made part **How to use** of a README: its first paragraph (where to open the module) stays, the steps are in the manual. */
const withoutSteps = (readme) => readme.replace(/(<!-- made:use -->\n[^\n]*)\n[\s\S]*?(<!-- \/made:use -->)/, (_, opening, end) => `${opening}\n\n${STEPS_IN_MANUAL}\n${end}`);

const BLOCK = /## Manual\n\n<!-- made:manual -->\n[\s\S]*?<!-- \/made:manual -->\n?/;
/** Puts the manual into a README: in its old place, else before the first heading of the second level. Then **How to use** names it. Nothing else changes. */
export function withManual(page, text) {
  if (!text) return page;
  const readme = withoutSteps(page);
  const block = `## Manual\n\n<!-- made:manual -->\n${text}\n<!-- /made:manual -->\n`;
  if (BLOCK.test(readme)) return readme.replace(BLOCK, () => block);
  let fenced = false, inside = false, offset = 0; // inside: in a made part of a tool, which can have headings
  for (const line of readme.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (/^<!-- made:/.test(line)) inside = true;
    if (/^<!-- \/made:/.test(line)) inside = false;
    if (!fenced && !inside && /^## /.test(line)) return `${readme.slice(0, offset)}${block}\n${readme.slice(offset)}`;
    offset += line.length + 1;
  }
  return `${readme.trimEnd()}\n\n${block}`;
}
