/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The console's own logic, written as LOGIC programs (user, 2026-12-11: "I know some buttons and stuff do things… and
 * that scratch logic of the core functionality should be there as well"): what a key does, in the same blocks a user
 * builds with, so the schematic's LOGIC sheet draws it beside the user's programs. These are documentation of what
 * the console and the TAP already do (each names the code that does it); they are not run by the LOGIC engine.
 * A * in a path is one part of it; in a POST body, * = the same module's number.
 *
 * describe(): any program (these or the user's) as lines of words, the blocks' own words (defs.ts message0).
 */

import { defs } from './defs';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type B = Record<string, any>;
export interface CoreProgram { name: string; where: string; ws: B }

let n = 0;
const blk = (type: string, fields: B = {}, inputs: B = {}): B => ({
  type, id: `core${(n++).toString(36)}`, fields,
  ...(Object.keys(inputs).length ? { inputs: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { block: v }])) } : {}),
});
const chain = (...bs: B[]): B => { for (let i = bs.length - 2; i >= 0; i--) bs[i].next = { block: bs[i + 1] }; return bs[0]; };
const hat = (h: B, ...body: B[]): B => ({ ...h, next: { block: chain(...body) } });
const ws = (...tops: B[]) => ({ blocks: { languageVersion: 0, blocks: tops } });
const ifElse = (cond: B, yes: B, no?: B): B => ({ ...blk('controls_if', {}, no ? { IF0: cond, DO0: yes, ELSE: no } : { IF0: cond, DO0: yes }), ...(no ? { extraState: { hasElse: true } } : {}) });
const tally = (p: string) => blk('wbs_tally', { PATH: p });
const not = (b: B) => blk('logic_negate', {}, { BOOL: b });
const and = (a: B, b: B) => blk('logic_operation', { OP: 'AND' }, { A: a, B: b });
const post = (path: string, body: string) => blk('wbs_post', { PATH: path, BODY: body });
const show = (s: string) => blk('wbs_show', {}, { V: blk('text', { TEXT: s }) });
const when = (path: string, edge: 'on' | 'off' | 'change') => blk('wbs_when_tally', { PATH: path, EDGE: edge });

const TB_KEY = 'coms/M7886 Announcer */TALKBACK', TB = 'coms/stn/*/talkback', MIC = 'coms/M7886 Announcer */MIC ON';

export const CORE: CoreProgram[] = [
  {
    name: 'TURRET TALKBACK', where: 'COMS.WBSps.ca web/index.ts drag() · TAP POST /api/coms',
    ws: ws(
      hat(when(TB_KEY, 'on'), ifElse(tally(TB), post('/api/coms', '{"stn": {"n": *, "talkback": false}}'), post('/api/coms', '{"stn": {"n": *, "talkback": true}}'))),
      hat(when(TB_KEY, 'off'), ifElse(blk('wbs_held', { MS: 400 }, { A: tally(TB_KEY) }), post('/api/coms', '{"stn": {"n": *, "talkback": false}}'))),
    ),
  },
  {
    name: 'TURRET TALLY (M755)', where: 'COMS.WBSps.ca web/index.ts paint() · coms.css .coms-tally',
    ws: ws(
      hat(when(`${MIC}|${TB}`, 'change'),
        blk('wbs_set_tally', { NAME: 'TALLY * YELLOW' }, { V: tally(TB) }),
        blk('wbs_set_tally', { NAME: 'TALLY * GREEN' }, { V: and(tally(MIC), not(tally(TB))) }),
        blk('wbs_set_tally', { NAME: 'TALLY * WHITE' }, { V: and(not(tally(MIC)), not(tally(TB))) })),
    ),
  },
  {
    name: 'TALLY FLICK', where: 'COMS.WBSps.ca web/index.ts flick()',
    ws: ws(
      hat(when('coms/M755 Tally */FLICK', 'on'),
        blk('controls_repeat_ext', {}, { TIMES: blk('math_number', { NUM: 3 }), DO: chain(blk('wbs_flip', { NAME: 'TALLY *' }), blk('wbs_wait', { MS: 150 }), blk('wbs_flip', { NAME: 'TALLY *' }), blk('wbs_wait', { MS: 150 })) }),
        blk('controls_whileUntil', { MODE: 'WHILE' }, { BOOL: tally('coms/M755 Tally */FLICK'), DO: chain(blk('wbs_flip', { NAME: 'TALLY *' }), blk('wbs_wait', { MS: 150 })) })),
    ),
  },
  {
    name: 'M451 TALK TO ALL', where: 'COMS.WBSps.ca web/index.ts click() · TAP POST /api/coms',
    ws: ws(
      hat(when('coms/M451 Talkback/TALK TO ALL', 'on'),
        ifElse(blk('wbs_any_of', { HOW: 'all', PATH: 'coms/M451 Talkback/TALK TO *' }), post('/api/coms', '{"all": false}'), post('/api/coms', '{"all": true}'))),
    ),
  },
  {
    name: 'POD16 DUCK', where: 'P160.WBSps.ca rust/src/lib.rs (DUCK) · TAP POST /api/pods',
    ws: ws(
      hat(when('pods/*/duck', 'on'), show('THE OTHER INPUT FULLY UP; THE ONE ON AIR HALF WAY DOWN ITS LAW (LOG / V −24 dB, CROSS −6 dB)')),
      hat(when('pods/*/duck', 'off'), show('BACK: THE INPUT ON AIR FULLY UP AGAIN')),
    ),
  },
  {
    name: 'IFB INTERRUPT', where: 'TAP apps COMS coms.rs (the IFBs) · schematic INTERCOM sheet notes',
    ws: ws(
      hat(when('ifb/IFB * Headphone Interrup/OPEN*', 'change'),
        ifElse(blk('wbs_any_of', { HOW: 'any', PATH: 'ifb/IFB * Headphone Interrup/OPEN*' }),
          show('THE FIRST OPEN INPUT OF THE ORDER HEARD OVER THE PROGRAM; THE PROGRAM DOWN BY depth_db'),
          show('THE PROGRAM BACK UP'))),
    ),
  },
];

/** one line of a program in words: how deep it sits (in an if / repeat), a hat (when …) or not */
export interface Said { depth: number; text: string; hat: boolean }

const DEF = new Map<string, B>(defs.map((d: B) => [d.type, d]));
const CMP: Record<string, string> = { EQ: '=', NEQ: '≠', LT: '<', LTE: '≤', GT: '>', GTE: '≥' };

/** a value block (one that plugs into another) in words */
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

/** a block's own words: its message0 with each %n filled (a field's value, a plugged block's words) */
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

/** a stack of statements, from block b down its next */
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

/** A program (its Blockly workspace JSON) in words: each top stack, its hat first, the blocks under it indented. */
export function describe(w: B | null | undefined): Said[][] {
  const tops: B[] = w?.blocks?.blocks ?? [];
  return tops.map((t) => { const out: Said[] = []; stack(t, 0, out); return out; });
}
