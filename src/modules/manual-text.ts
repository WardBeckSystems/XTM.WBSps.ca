/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The manual of a module as an ordered list of parts, from its entry in manual.json.
 *
 * Why: the README of a module repository and the help over the module must have the same words in the same order (user,
 * 2026-12-31: "they should be one and the same text and context"). Both draw this list; neither has text of its own.
 *
 * No import and no TypeScript that needs a compiler: Node.js reads this file as it is (tools/module-readme/manual.mjs).
 * Used by: module-manual.ts (the help), tools/module-readme/manual.mjs (the README), tools/check-manuals.mjs.
 */

/** One control, lamp, meter or screen of the face. */
export interface ManualControl {
  /** The lettering on the face. */
  name: string;
  does: string;
  /** Where it is, when the closed face does not show it: "In the RECEIVER drawer". */
  where?: string;
  /** How the help finds it on the face: labels, data-ir-key values or CSS (Cascading Style Sheets) selectors. Default: the name. Not shown. */
  match?: string[];
}
/** One job, step by step. */
export interface ManualTask { title: string; steps: string[]; result: string }
/** One thing that can be wrong. */
export interface ManualFault { sign: string; cause: string; remedy: string }
/** The manual of one module. `model`, `name` and `view` say which cards of module.json it is for. */
export interface ManualEntry {
  model: string | null; name: string; view?: string; foot?: string;
  purpose: string; works: string;
  controls: ManualControl[]; tasks: ManualTask[]; faults: ManualFault[]; notes?: string[];
}

/** One part of the manual, in the order that the reader sees. */
export type ManualPart =
  | { kind: 'text'; heading: string; text: string }
  | { kind: 'controls'; heading: string; controls: ManualControl[] }
  | { kind: 'task'; heading: string; steps: string[]; result: string }
  | { kind: 'faults'; heading: string; faults: ManualFault[] }
  | { kind: 'notes'; heading: string; notes: string[] };

/** The title of a manual: the model number and the name. */
export const manualTitle = (entry: Pick<ManualEntry, 'model' | 'name'>): string => (entry.model ? `${entry.model} ${entry.name}` : entry.name);

/** What a control does, with its place when the closed face does not show it. */
export const controlText = (control: ManualControl): string => (control.where ? `${control.where}. ${control.does}` : control.does);

/** Gives the parts of a manual in reading order. A part with nothing in it is left out. */
export function manualParts(entry: ManualEntry): ManualPart[] {
  const parts: ManualPart[] = [
    { kind: 'text', heading: 'What it is for', text: entry.purpose },
    { kind: 'text', heading: 'How it works', text: entry.works },
  ];
  if (entry.controls.length) parts.push({ kind: 'controls', heading: 'On the face', controls: entry.controls });
  for (const task of entry.tasks) parts.push({ kind: 'task', heading: `How to ${task.title}`, steps: task.steps, result: task.result });
  if (entry.faults.length) parts.push({ kind: 'faults', heading: 'If something is wrong', faults: entry.faults });
  if (entry.notes?.length) parts.push({ kind: 'notes', heading: 'Good to know', notes: entry.notes });
  return parts;
}
