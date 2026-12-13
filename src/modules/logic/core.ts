/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The logic of the console itself, written as LOGIC programs: what a key does, in the same blocks that a user builds
 * with. The LOGIC sheet of the schematic draws them next to the programs of the user.
 *
 * Why: the user asked for it (user, 2026-12-11: "I know some buttons and stuff do things… and that scratch logic of
 * the core functionality should be there as well"). These programs are documentation of what the console and the TAP
 * already do. Each one names the code that does it. The LOGIC engine does not run them.
 * A * in a path is one part of the path. In a POST body, * = the number of the same module.
 *
 * describe.ts writes a program (these or the programs of the user) as lines of words. This file re-exports it.
 * Used by: src/views/schematic-view.ts (CORE, describe).
 */

export { describe, type Said } from './describe';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
/** A block or a part of the workspace JSON of Blockly. */
type B = Record<string, any>;
/** One core program: its name, the code that does it (`where`) and its workspace. */
export interface CoreProgram { name: string; where: string; ws: B }

/** The counter for the block ids. */
let n = 0;
/** Gives a block with its fields and its plugged inputs. */
const blk = (type: string, fields: B = {}, inputs: B = {}): B => ({
  type, id: `core${(n++).toString(36)}`, fields,
  ...(Object.keys(inputs).length ? { inputs: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { block: v }])) } : {}),
});
/** Links blocks into one stack (each block is the next of the one before). */
const chain = (...bs: B[]): B => { for (let i = bs.length - 2; i >= 0; i--) bs[i].next = { block: bs[i + 1] }; return bs[0]; };
/** Puts a stack of blocks below a hat. */
const hat = (h: B, ...body: B[]): B => ({ ...h, next: { block: chain(...body) } });
/** Gives a workspace with these top stacks. */
const ws = (...tops: B[]) => ({ blocks: { languageVersion: 0, blocks: tops } });
/** Gives an if block, with an else when `no` is given. */
const ifElse = (cond: B, yes: B, no?: B): B => ({ ...blk('controls_if', {}, no ? { IF0: cond, DO0: yes, ELSE: no } : { IF0: cond, DO0: yes }), ...(no ? { extraState: { hasElse: true } } : {}) });
/** Small block makers: a tally value, not, and, POST, show and a when-tally hat. */
const tally = (p: string) => blk('wbs_tally', { PATH: p });
const not = (b: B) => blk('logic_negate', {}, { BOOL: b });
const and = (a: B, b: B) => blk('logic_operation', { OP: 'AND' }, { A: a, B: b });
const post = (path: string, body: string) => blk('wbs_post', { PATH: path, BODY: body });
const show = (s: string) => blk('wbs_show', {}, { V: blk('text', { TEXT: s }) });
const when = (path: string, edge: 'on' | 'off' | 'change') => blk('wbs_when_tally', { PATH: path, EDGE: edge });

/** The tally paths of the turret keys and lamps. */
const TB_KEY = 'coms/M7886 Announcer */TALKBACK', TB = 'coms/stn/*/talkback', MIC = 'coms/M7886 Announcer */MIC ON';

/** The core programs. Why: the schematic shows them next to the programs of the user. */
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
