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
type B = Record<string, any>;

/** One line of a program in words: its depth (in an if / repeat), and if it is a hat (when …) or not. */
export interface Said { depth: number; text: string; hat: boolean }

/** The block definitions, by type. */
const DEF = new Map<string, B>(definitions.map((d: B) => [d.type, d]));
/** The signs of the compare operators. */
const CMP: Record<string, string> = { EQ: '=', NEQ: '≠', LT: '<', LTE: '≤', GT: '>', GTE: '≥' };

/** Gives a value block (a block that plugs into another block) in words. */
function value(b: B | undefined): string {
  if (!b) return '( )';
  const f = b.fields ?? {}, i = (k: string) => value(b.inputs?.[k]?.block);
  switch (b.type) {
    case 'logic_boolean': return f.BOOL === 'TRUE' ? 'true' : 'false';
    case 'logic_negate': return `not ${i('BOOL')}`;
    case 'logic_operation': return `(${i('A')} ${f.OP === 'OR' ? 'or' : 'and'} ${i('B')})`;
    case 'logic_compare': return `(${i('A')} ${CMP[f.OP] ?? f.OP} ${i('B')})`;
    case 'math_number': return String(f.NUM);
    case 'text': return `"${f.TEXT ?? ''}"`;
    default: return words(b);
  }
}

/** Gives the words of a block: its message0 with each %n filled (the value of a field, or the words of a plugged block). */
function words(b: B): string {
  const d = DEF.get(b.type);
  if (!d) return b.type.replace(/^(wbs|controls|logic|math)_/, '').replace(/_/g, ' ');
  return String(d.message0).replace(/%(\d+)/g, (_m: string, k: string) => {
    const a = d.args0?.[+k - 1];
    if (!a) return '';
    if (a.type === 'input_value') return value(b.inputs?.[a.name]?.block);
    const v = b.fields?.[a.name] ?? a.text ?? a.value ?? '';
    const opt = a.options?.find((o: [string, string]) => o[1] === v);
    return opt ? opt[0] : `[${v}]`;
  });
}

/** Writes a stack of statements, from block b down its next blocks, into `out`. */
function stack(b: B | undefined, depth: number, out: Said[]): void {
  for (let s = b; s; s = s.next?.block) {
    const inp = (k: string) => s!.inputs?.[k]?.block;
    if (s.type === 'controls_if') {
      const extra = (s.extraState ?? {}) as { elseIfCount?: number; hasElse?: boolean };
      for (let k = 0; k <= (extra.elseIfCount ?? 0); k++) {
        out.push({ depth, text: `${k ? 'else if' : 'if'} ${value(inp(`IF${k}`))} then`, hat: false });
        stack(inp(`DO${k}`), depth + 1, out);
      }
      if (inp('ELSE')) { out.push({ depth, text: 'else', hat: false }); stack(inp('ELSE'), depth + 1, out); }
    } else if (s.type === 'controls_repeat_ext' || s.type === 'controls_repeat') {
      out.push({ depth, text: `repeat ${s.type === 'controls_repeat' ? s.fields?.TIMES : value(inp('TIMES'))} times`, hat: false });
      stack(inp('DO'), depth + 1, out);
    } else if (s.type === 'controls_whileUntil') {
      out.push({ depth, text: `repeat ${s.fields?.MODE === 'UNTIL' ? 'until' : 'while'} ${value(inp('BOOL'))}`, hat: false });
      stack(inp('DO'), depth + 1, out);
    } else {
      out.push({ depth, text: words(s), hat: !DEF.get(s.type)?.previousStatement && DEF.get(s.type)?.previousStatement !== null });
    }
  }
}

/**
 * Gives a program (its Blockly workspace JSON) in words: each top stack, its hat first, and the blocks below it indented.
 *
 * Why: the LOGIC sheet of the schematic writes each program with it.
 */
export function describe(w: B | null | undefined): Said[][] {
  const tops: B[] = w?.blocks?.blocks ?? [];
  return tops.map((t) => { const out: Said[] = []; stack(t, 0, out); return out; });
}
