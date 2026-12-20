/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Writes a LOGIC program as lines of words: the words of the blocks themselves (message0 in defs.ts).
 *
 * Why: the LOGIC sheet of the schematic shows each program as text, the core programs (core.ts) and the programs of
 * the user too.
 *
 * Why a separate file: core.ts holds the core programs as data; this file reads any program. core.ts re-exports
 * describe and Said. Used by: src/views/schematic-view.ts (through core.ts).
 */

import { definitions } from './defs';

/** A block or a part of the workspace JSON (JavaScript Object Notation) of Blockly. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BlockJson = Record<string, any>;

/** One line of a program in words: its depth (in an if / repeat), and if it is a hat (when …) or not. */
export interface Said { depth: number; text: string; hat: boolean }

/** The block definitions, by type. */
const DEFINITIONS = new Map<string, BlockJson>(definitions.map((definition: BlockJson) => [definition.type, definition]));
/** The signs of the compare operators. */
const COMPARISONS: Record<string, string> = { EQ: '=', NEQ: '≠', LT: '<', LTE: '≤', GT: '>', GTE: '≥' };

/** Gives a value block (a block that plugs into another block) in words. */
function value(block: BlockJson | undefined): string {
  if (!block) return '( )';
  const fields = block.fields ?? {}, input = (name: string) => value(block.inputs?.[name]?.block);
  switch (block.type) {
    case 'logic_boolean': return fields.BOOL === 'TRUE' ? 'true' : 'false';
    case 'logic_negate': return `not ${input('BOOL')}`;
    case 'logic_operation': return `(${input('A')} ${fields.OP === 'OR' ? 'or' : 'and'} ${input('B')})`;
    case 'logic_compare': return `(${input('A')} ${COMPARISONS[fields.OP] ?? fields.OP} ${input('B')})`;
    case 'math_number': return String(fields.NUM);
    case 'text': return `"${fields.TEXT ?? ''}"`;
    default: return words(block);
  }
}

/** Gives the words of a block: its message0 with each %n filled (the value of a field, or the words of a plugged block). */
function words(block: BlockJson): string {
  const definition = DEFINITIONS.get(block.type);
  if (!definition) return block.type.replace(/^(wbs|controls|logic|math)_/, '').replace(/_/g, ' ');
  return String(definition.message0).replace(/%(\d+)/g, (_match: string, argumentNumber: string) => {
    const argument = definition.args0?.[+argumentNumber - 1];
    if (!argument) return '';
    if (argument.type === 'input_value') return value(block.inputs?.[argument.name]?.block);
    const fieldValue = block.fields?.[argument.name] ?? argument.text ?? argument.value ?? '';
    const option = argument.options?.find((option: [string, string]) => option[1] === fieldValue);
    return option ? option[0] : `[${fieldValue}]`;
  });
}

/** Writes a stack of statements, from block b down its next blocks, into `out`. */
function stack(block: BlockJson | undefined, depth: number, out: Said[]): void {
  for (let statement = block; statement; statement = statement.next?.block) {
    const input = (name: string) => statement!.inputs?.[name]?.block;
    if (statement.type === 'controls_if') {
      const extra = (statement.extraState ?? {}) as { elseIfCount?: number; hasElse?: boolean };
      for (let branch = 0; branch <= (extra.elseIfCount ?? 0); branch++) {
        out.push({ depth, text: `${branch ? 'else if' : 'if'} ${value(input(`IF${branch}`))} then`, hat: false });
        stack(input(`DO${branch}`), depth + 1, out);
      }
      if (input('ELSE')) { out.push({ depth, text: 'else', hat: false }); stack(input('ELSE'), depth + 1, out); }
    } else if (statement.type === 'controls_repeat_ext' || statement.type === 'controls_repeat') {
      out.push({ depth, text: `repeat ${statement.type === 'controls_repeat' ? statement.fields?.TIMES : value(input('TIMES'))} times`, hat: false });
      stack(input('DO'), depth + 1, out);
    } else if (statement.type === 'controls_whileUntil') {
      out.push({ depth, text: `repeat ${statement.fields?.MODE === 'UNTIL' ? 'until' : 'while'} ${value(input('BOOL'))}`, hat: false });
      stack(input('DO'), depth + 1, out);
    } else {
      out.push({ depth, text: words(statement), hat: !DEFINITIONS.get(statement.type)?.previousStatement && DEFINITIONS.get(statement.type)?.previousStatement !== null });
    }
  }
}

/**
 * Gives a program (its Blockly workspace JSON) in words: each top stack, its hat first, and the blocks below it indented.
 *
 * Why: the LOGIC sheet of the schematic writes each program with it.
 */
export function describe(workspace: BlockJson | null | undefined): Said[][] {
  const tops: BlockJson[] = workspace?.blocks?.blocks ?? [];
  return tops.map((top) => { const out: Said[] = []; stack(top, 0, out); return out; });
}
