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
/** A block or a part of the workspace JSON (JavaScript Object Notation) of Blockly. */
type BlockJson = Record<string, any>;
/** One core program: its name, the code that does it (`where`) and its workspace. */
export interface CoreProgram { name: string; where: string; ws: BlockJson }

/** The counter for the block ids. */
let blockCount = 0;
/** Gives a block with its fields and its plugged inputs. */
const block = (type: string, fields: BlockJson = {}, inputs: BlockJson = {}): BlockJson => ({
  type, id: `core${(blockCount++).toString(36)}`, fields,
  ...(Object.keys(inputs).length ? { inputs: Object.fromEntries(Object.entries(inputs).map(([name, value]) => [name, { block: value }])) } : {}),
});
/** Links blocks into one stack (each block is the next of the one before). */
const chain = (...blocks: BlockJson[]): BlockJson => { for (let blockIndex = blocks.length - 2; blockIndex >= 0; blockIndex--) blocks[blockIndex].next = { block: blocks[blockIndex + 1] }; return blocks[0]; };
/** Puts a stack of blocks below a hat. */
const hat = (hatBlock: BlockJson, ...body: BlockJson[]): BlockJson => ({ ...hatBlock, next: { block: chain(...body) } });
/** Gives a workspace with these top stacks. */
const workspace = (...tops: BlockJson[]) => ({ blocks: { languageVersion: 0, blocks: tops } });
/** Gives an if block, with an else when `no` is given. */
const ifElse = (condition: BlockJson, yes: BlockJson, no?: BlockJson): BlockJson => ({ ...block('controls_if', {}, no ? { IF0: condition, DO0: yes, ELSE: no } : { IF0: condition, DO0: yes }), ...(no ? { extraState: { hasElse: true } } : {}) });
/** Small block makers: a tally value, not, and, POST, show and a when-tally hat. */
const tally = (path: string) => block('wbs_tally', { PATH: path });
const not = (operand: BlockJson) => block('logic_negate', {}, { BOOL: operand });
const and = (first: BlockJson, second: BlockJson) => block('logic_operation', { OP: 'AND' }, { A: first, B: second });
const post = (path: string, body: string) => block('wbs_post', { PATH: path, BODY: body });
const show = (text: string) => block('wbs_show', {}, { V: block('text', { TEXT: text }) });
const when = (path: string, edge: 'on' | 'off' | 'change') => block('wbs_when_tally', { PATH: path, EDGE: edge });

/** The tally paths of the turret keys and lamps. */
const TALKBACK_KEY = 'coms/M7886 Announcer */TALKBACK', TALKBACK = 'coms/stn/*/talkback', MICROPHONE_ON = 'coms/M7886 Announcer */MIC ON';

/** The keys of the hand clocks: the top screw, WIND four times in six seconds, and a clock in a fault. */
const CLOCK_SCREW = 'clocks/M752C-*/TOP SCREW', CLOCK_WIND_FOUR = 'clocks/M752C-*/WIND 4× IN 6 s', CLOCK_FAULT = 'clocks/M752C-*/FAULT';

/** The core programs. Why: the schematic shows them next to the programs of the user. */
export const CORE: CoreProgram[] = [
  {
    name: 'TURRET TALKBACK', where: 'COMS.WBSps.ca web/view/held-keys.ts · src/core/tap-or-hold.ts · TAP POST /api/coms',
    // On only while the key is held (user, 2026-12-12: "talkback is not latching, momentary"; XTM (Ward-Beck XTM console) issue 405).
    ws: workspace(
      hat(when(TALKBACK_KEY, 'on'), post('/api/coms', '{"stn": {"n": *, "talkback": true}}')),
      hat(when(TALKBACK_KEY, 'off'), post('/api/coms', '{"stn": {"n": *, "talkback": false}}')),
    ),
  },
  {
    name: 'TURRET TALLY (M755)', where: 'COMS.WBSps.ca web/index.ts paint() · coms.css .coms-tally',
    ws: workspace(
      hat(when(`${MICROPHONE_ON}|${TALKBACK}`, 'change'),
        block('wbs_set_tally', { NAME: 'TALLY * YELLOW' }, { V: tally(TALKBACK) }),
        block('wbs_set_tally', { NAME: 'TALLY * GREEN' }, { V: and(tally(MICROPHONE_ON), not(tally(TALKBACK))) }),
        block('wbs_set_tally', { NAME: 'TALLY * WHITE' }, { V: and(not(tally(MICROPHONE_ON)), not(tally(TALKBACK))) })),
    ),
  },
  {
    name: 'TALLY FLICK', where: 'COMS.WBSps.ca web/index.ts flick()',
    ws: workspace(
      hat(when('coms/M755 Tally */FLICK', 'on'),
        block('controls_repeat_ext', {}, { TIMES: block('math_number', { NUM: 3 }), DO: chain(block('wbs_flip', { NAME: 'TALLY *' }), block('wbs_wait', { MS: 150 }), block('wbs_flip', { NAME: 'TALLY *' }), block('wbs_wait', { MS: 150 })) }),
        block('controls_whileUntil', { MODE: 'WHILE' }, { BOOL: tally('coms/M755 Tally */FLICK'), DO: chain(block('wbs_flip', { NAME: 'TALLY *' }), block('wbs_wait', { MS: 150 })) })),
    ),
  },
  {
    name: 'M451 TALK TO ALL', where: 'COMS.WBSps.ca web/index.ts click() · TAP POST /api/coms',
    ws: workspace(
      hat(when('coms/M451 Talkback/TALK TO ALL', 'on'),
        ifElse(block('wbs_any_of', { HOW: 'all', PATH: 'coms/M451 Talkback/TALK TO *' }), post('/api/coms', '{"all": false}'), post('/api/coms', '{"all": true}'))),
    ),
  },
  {
    name: 'POD16 DUCK', where: 'P160.WBSps.ca rust/src/lib.rs (DUCK) · TAP POST /api/pods',
    ws: workspace(
      hat(when('pods/*/duck', 'on'), show('THE OTHER INPUT FULLY UP; THE ONE ON AIR HALF WAY DOWN ITS LAW (LOG / V −24 dB, CROSS −6 dB)')),
      hat(when('pods/*/duck', 'off'), show('BACK: THE INPUT ON AIR FULLY UP AGAIN')),
    ),
  },
  {
    name: 'IFB INTERRUPT', where: 'TAP apps COMS coms.rs (the IFBs) · schematic INTERCOM sheet notes',
    ws: workspace(
      hat(when('ifb/IFB * Headphone Interrup/OPEN*', 'change'),
        ifElse(block('wbs_any_of', { HOW: 'any', PATH: 'ifb/IFB * Headphone Interrup/OPEN*' }),
          show('THE FIRST OPEN INPUT OF THE ORDER HEARD OVER THE PROGRAM; THE PROGRAM DOWN BY depth_db'),
          show('THE PROGRAM BACK UP'))),
    ),
  },
  {
    // the faults of the hand clocks, made on purpose (user, 2026-12-19: "All of this logic should be described in the scratch")
    name: 'LEITCH CLOCK FAULTS', where: 'Studio-Clock.WBSps.ca web/mishaps.ts (hit, windPress, faultOf, faultArm) · index.ts · hands.ts · wall14.ts · clocks.css .stc-fault-blink',
    ws: workspace(
      hat(when(CLOCK_SCREW, 'on'),
        ifElse(tally(CLOCK_FAULT), show('ONE FAULT AT A TIME: THE HIT DOES NOTHING'), chain(
          ifElse(block('wbs_my_tally', { NAME: 'NEXT JAM *' }),
            chain(show('JAM: THE HANDS STICK WHERE THEY ARE, SHAKE UP TO 7° AND FLICKER TO 12 OR ACROSS'), block('wbs_set_tally', { NAME: 'NEXT JAM *' }, { V: block('logic_boolean', { BOOL: 'FALSE' }) }), block('wbs_set_tally', { NAME: 'NEXT DEAD ARM *' }, { V: block('logic_boolean', { BOOL: 'TRUE' }) })),
            ifElse(block('wbs_my_tally', { NAME: 'NEXT DEAD ARM *' }),
              chain(show('DEAD ARM: THE MINUTE OR SECOND HAND FALLS OFF ITS PIN, HITS THE BOTTOM OF THE DIAL, BOUNCES TWICE AND LIES THERE'), block('wbs_set_tally', { NAME: 'NEXT DEAD ARM *' }, { V: block('logic_boolean', { BOOL: 'FALSE' }) })),
              chain(show('JITTER: THE HANDS SHAKE ON THE TIME, UP TO 5°'), block('wbs_set_tally', { NAME: 'NEXT JAM *' }, { V: block('logic_boolean', { BOOL: 'TRUE' }) })))),
          block('wbs_set_tally', { NAME: 'FAULT *' }, { V: block('logic_boolean', { BOOL: 'TRUE' }) })))),
      hat(when(CLOCK_WIND_FOUR, 'on'),
        ifElse(tally(CLOCK_FAULT), show('JAMMED: WIND DOES NOTHING'), chain(
          show('JAM: MOTORS JAMMED · SLOW DOWN AND ENJOY THE TIME'),
          block('wbs_set_tally', { NAME: 'FAULT *' }, { V: block('logic_boolean', { BOOL: 'TRUE' }) })))),
      hat(block('wbs_when_every', { MS: 150000 }),
        show('EACH 14-INCH WALL CLOCK, ONE TIME IN TWO, AT A TIME OF ITS OWN: A DEAD ARM'),
        block('wbs_set_tally', { NAME: 'FAULT M752C-W*' }, { V: block('logic_boolean', { BOOL: 'TRUE' }) })),
      hat(when(CLOCK_FAULT, 'on'),
        show('THE STATUS LINE: … · SLOW DOWN AND ENJOY THE TIME'),
        block('wbs_wait', { MS: 5000 }),
        block('controls_repeat_ext', {}, { TIMES: block('math_number', { NUM: 4 }), DO: chain(block('wbs_flip', { NAME: 'BLINK RED *' }), block('wbs_wait', { MS: 125 }), block('wbs_flip', { NAME: 'BLINK RED *' }), block('wbs_wait', { MS: 125 })) }),
        show('BACK: A FALLEN HAND PUT BACK ON ITS PIN, STUCK HANDS TURNED TO THE TIME (1.2 s)'),
        block('wbs_wait', { MS: 1200 }),
        block('wbs_set_tally', { NAME: 'FAULT *' }, { V: block('logic_boolean', { BOOL: 'FALSE' }) })),
      hat(block('wbs_when_every', { MS: 1000 }), show('ALWAYS: THE STEPPED SECOND HAND RINGS AFTER EACH STEP, 1.4° DAMPED, GONE IN 0.3 s')),
    ),
  },
];
