/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ready program SOLO TO MONITOR (XTM (Ward-Beck XTM console) issue 452): a solo input of the console sets a monitor
 * module through LOGIC.
 *
 * A listen bus of the console is a trigger: the tallies `faders/listen/pfl` and `faders/listen/afl` are on while a key
 * holds that bus active. The program reads them at its start and at each change, and sends one whole request to the
 * Cue/HP monitor module: PFL (pre-fader listen) when PFL is active, else AFL (after-fader listen) when AFL is active,
 * else off (the module's own source).
 *
 *   when started, and when faders/listen/*fl changes:
 *     if faders/listen/pfl        POST /api/headphones {"solo_control": "pfl"}
 *     else if faders/listen/afl   POST /api/headphones {"solo_control": "afl"}
 *     else                        POST /api/headphones {"solo_control": "off"}
 *
 * The module takes the request only while its SOLO ASSIGN is LOGIC and this program is ARMED. If the program stops, the
 * module follows the solo by itself (DIRECT), so a solo is never lost. The user can change the program: add
 * `"sink": "<output>"` to send another module, or `"solo_dim": true` / `"solo_mute": true` to dim or mute a module
 * while a solo is active. The keys MUTE and DIM of the operator do not change.
 *
 * Why a separate file: the program is data with no page behind it, so its check (tools/check-solo-program.mjs) reads it
 * alone. Used by: examples.ts.
 */

/** A block or a part of the workspace JSON (JavaScript Object Notation) of Blockly. */
type BlockJson = Record<string, any>;

/** The name of the program in the list. */
export const SOLO_PROGRAM_NAME = 'SOLO TO MONITOR';
/** The tallies of the two listen buses, and the pattern that matches both. */
export const SOLO_TRIGGERS = { pfl: 'faders/listen/pfl', afl: 'faders/listen/afl', either: 'faders/listen/*fl' } as const;
/** The route of the monitor modules. */
export const SOLO_ROUTE = '/api/headphones';

/**
 * Gives the workspace of SOLO TO MONITOR. `nextId` gives a new unique id for each block.
 *
 * Why: examples.ts adds it to the examples, with its own ids.
 */
export function soloToMonitorWorkspace(nextId: () => string): BlockJson {
  const block = (type: string, fields: BlockJson = {}, inputs: BlockJson = {}): BlockJson => ({
    type, id: nextId(), fields,
    ...(Object.keys(inputs).length ? { inputs: Object.fromEntries(Object.entries(inputs).map(([name, value]) => [name, { block: value }])) } : {}),
  });
  const ask = (control: string) => block('wbs_post', { PATH: SOLO_ROUTE, BODY: JSON.stringify({ solo_control: control }) });
  /** The one stack: it runs at the start and at each change, so the module is right from the first moment. */
  const decide = (): BlockJson => ({
    ...block('controls_if', {}, { IF0: block('wbs_tally', { PATH: SOLO_TRIGGERS.pfl }), DO0: ask('pfl'), IF1: block('wbs_tally', { PATH: SOLO_TRIGGERS.afl }), DO1: ask('afl'), ELSE: ask('off') }),
    extraState: { elseIfCount: 1, hasElse: true },
  });
  const hat = (type: string, fields: BlockJson, down: number): BlockJson => ({ ...block(type, fields), next: { block: decide() }, x: 30, y: down });
  return { blocks: { languageVersion: 0, blocks: [hat('wbs_when_start', {}, 30), hat('wbs_when_tally', { PATH: SOLO_TRIGGERS.either, EDGE: 'change' }, 260)] } };
}
