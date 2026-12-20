/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LOGIC blocks as JSON (JavaScript Object Notation), in the shape of defineBlocksWithJsonArray of Blockly, without Blockly itself.
 *
 * Why a separate file: two parts use these definitions. blocks.ts gives them to Blockly. The LOGIC sheet of the
 * schematic reads their words (message0) to write each program (describe.ts), and it must not load Blockly.
 */

/** The block definitions. Why: blocks.ts and describe.ts read them. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const definitions: any[] = [
  // ── EVENTS (hats: the theme gives them the Scratch cap) ──
  { type: 'wbs_when_tally', message0: 'when tally %1 turns %2', args0: [
    { type: 'field_input', name: 'PATH', text: 'faders/*/CH ON' },
    { type: 'field_dropdown', name: 'EDGE', options: [['on', 'on'], ['off', 'off'], ['either way', 'change']] }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs the blocks under it when the tally (or, with *, any tally that matches) turns on, off, or either way.' },
  { type: 'wbs_when_panel', message0: 'when touch panel %1 %2', args0: [
    { type: 'field_wbs_panel', name: 'CONTROL' },
    { type: 'field_dropdown', name: 'EDGE', options: [['is pressed', 'press'], ['is released', 'release'], ['changes', 'change']] }],
    nextStatement: null, style: 'wbs_panel_event', tooltip: 'Runs the blocks under it when a hand presses or releases the button, or when the value of the control changes. A short press is never lost.' },
  { type: 'wbs_panel_value', message0: 'touch panel %1', args0: [{ type: 'field_wbs_panel', name: 'CONTROL' }],
    output: null, style: 'wbs_panel', tooltip: 'What the control shows now: true or false (a button, a lamp), a number (a fader, a knob, a meter) or its choice (a selector).' },
  { type: 'wbs_panel_set', message0: 'set touch panel %1 to %2', args0: [{ type: 'field_wbs_panel', name: 'CONTROL' }, { type: 'input_value', name: 'V' }], inputsInline: true,
    previousStatement: null, nextStatement: null, style: 'wbs_panel', tooltip: 'Lights a button or a lamp, moves a fader, a knob or a meter, or picks a choice on the touch panel.' },
  { type: 'wbs_when_every', message0: 'every %1 ms', args0: [{ type: 'field_number', name: 'MS', value: 500, min: 50, max: 3600000 }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs the blocks under it again and again (a loop with a beat). 50 ms at the fastest.' },
  { type: 'wbs_when_start', message0: 'when this program starts', nextStatement: null, style: 'wbs_event', tooltip: 'Runs once, when the program is set to SIMULATE or ARMED.' },
  { type: 'wbs_when_midi', message0: 'when MIDI %1 %2 on channel %3 from %4', args0: [
    { type: 'field_dropdown', name: 'KIND', options: [['CC', 'cc'], ['note', 'note']] },
    { type: 'field_number', name: 'NUM', value: 60, min: 0, max: 127, precision: 1 },
    { type: 'field_number', name: 'CH', value: 1, min: 1, max: 16, precision: 1 },
    { type: 'field_input', name: 'PORT', text: '*' }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs when a MIDI control change or note comes in. PORT * = any input. Its value is in “MIDI value”.' },
  { type: 'wbs_when_is07', message0: 'when IS-07 source %1 changes', args0: [{ type: 'field_input', name: 'SOURCE', text: '' }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs when an IS-07 sender heard on the network (WILD) changes its state.' },
  { type: 'wbs_when_is12', message0: 'when IS-12 %1 object %2 property %3 changes', args0: [
    { type: 'field_input', name: 'HREF', text: '' },
    { type: 'field_number', name: 'OID', value: 1, min: 1, precision: 1 },
    { type: 'field_input', name: 'PROP', text: '' }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs when a property of an IS-12 device changes (the TAP’s controller keeps the device open while this program runs).' },
  { type: 'wbs_when_api', message0: 'when API %1 value %2 changes', args0: [{ type: 'field_input', name: 'PATH', text: '/api/faders' }, { type: 'field_input', name: 'PTR', text: '/channels/0/level_db' }],
    nextStatement: null, style: 'wbs_event', tooltip: 'Runs when a value of the TAP’s API changes (read once a second while the program runs). The value is in “MIDI value” too, for MIDI out.' },

  // ── LOGIC ──
  { type: 'wbs_tally', message0: 'tally %1', args0: [{ type: 'field_input', name: 'PATH', text: '' }], output: 'Boolean', style: 'wbs_tally', tooltip: 'True while this tally is on.' },
  { type: 'wbs_any_of', message0: '%1 of %2', args0: [
    { type: 'field_dropdown', name: 'HOW', options: [['any', 'any'], ['all', 'all']] },
    { type: 'field_input', name: 'PATH', text: 'faders/*/CH ON' }], output: 'Boolean', style: 'wbs_logic', tooltip: 'True if any (or all) of the tallies that match are on. * = one part of the path.' },
  { type: 'wbs_xor', message0: '%1 xor %2', args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }, { type: 'input_value', name: 'B', check: 'Boolean' }],
    inputsInline: true, output: 'Boolean', style: 'wbs_logic', tooltip: 'True when exactly one of the two is true.' },
  { type: 'wbs_edge', message0: '%1 just turned %2', args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }, { type: 'field_dropdown', name: 'EDGE', options: [['on', 'on'], ['off', 'off']] }],
    inputsInline: true, output: 'Boolean', style: 'wbs_logic', tooltip: 'True only the first time it is asked after the value turned on (or off): an edge.' },
  { type: 'wbs_held', message0: '%1 held for %2 ms', args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }, { type: 'field_number', name: 'MS', value: 2000, min: 0 }],
    inputsInline: true, output: 'Boolean', style: 'wbs_logic', tooltip: 'True once the value has stayed true this long (a debounce).' },
  { type: 'wbs_my_tally', message0: 'my tally %1', args0: [{ type: 'field_input', name: 'NAME', text: 'ON AIR' }], output: 'Boolean', style: 'wbs_out', tooltip: 'The value of one of this program’s own tallies.' },

  // ── CONTROL ──
  { type: 'wbs_wait', message0: 'wait %1 ms', args0: [{ type: 'field_number', name: 'MS', value: 1000, min: 0, max: 3600000 }],
    previousStatement: null, nextStatement: null, style: 'wbs_control', tooltip: 'Waits, then goes on with the blocks under it.' },
  { type: 'wbs_flip', message0: 'flip my tally %1', args0: [{ type: 'field_input', name: 'NAME', text: 'BLINK' }],
    previousStatement: null, nextStatement: null, style: 'wbs_control', tooltip: 'On becomes off, off becomes on (a T flip-flop). Published as an IS-07 source.' },
  { type: 'wbs_latch', message0: 'latch my tally %1 set %2 reset %3', args0: [
    { type: 'field_input', name: 'NAME', text: 'LATCH' }, { type: 'input_value', name: 'SET', check: 'Boolean' }, { type: 'input_value', name: 'RESET', check: 'Boolean' }],
    previousStatement: null, nextStatement: null, style: 'wbs_control', tooltip: 'Turns on when SET is true and stays on until RESET is true (an SR latch).' },

  // ── NUMBERS ──
  { type: 'wbs_midi_value', message0: 'MIDI value', output: 'Number', style: 'wbs_numbers', tooltip: 'The value (0–127) of the MIDI message that started this script.' },
  { type: 'wbs_scale', message0: 'scale %1 from %2 – %3 to %4 – %5', args0: [
    { type: 'input_value', name: 'X', check: 'Number' },
    { type: 'field_number', name: 'A', value: 0 }, { type: 'field_number', name: 'B', value: 127 },
    { type: 'field_number', name: 'C', value: -60 }, { type: 'field_number', name: 'D', value: 10 }],
    inputsInline: true, output: 'Number', style: 'wbs_numbers', tooltip: 'Maps a value from one range onto another (MIDI 0–127 onto a fader’s dB, for example). Clamped.' },
  { type: 'wbs_is12_value', message0: 'IS-12 %1 object %2 property %3', args0: [
    { type: 'field_input', name: 'HREF', text: '' }, { type: 'field_number', name: 'OID', value: 1, min: 1, precision: 1 }, { type: 'field_input', name: 'PROP', text: '' }],
    output: null, style: 'wbs_is12', tooltip: 'A property of an IS-12 device, as the TAP’s controller last read it.' },
  { type: 'wbs_is07_value', message0: 'IS-07 source %1', args0: [{ type: 'field_input', name: 'SOURCE', text: '' }], output: null, style: 'wbs_is07', tooltip: 'The state of an IS-07 sender heard on the network (WILD), or TALLY IN: the outside source the IS-07 module subscribes to.' },
  { type: 'wbs_api_value', message0: 'API %1 value %2', args0: [{ type: 'field_input', name: 'PATH', text: '/api/faders' }, { type: 'field_input', name: 'PTR', text: '/channels/0/level_db' }],
    output: null, style: 'wbs_numbers', tooltip: 'Any value of the TAP’s API: a GET path and a JSON pointer into its answer.' },

  // ── OUT ──
  { type: 'wbs_set_tally', message0: 'set my tally %1 to %2', args0: [{ type: 'field_input', name: 'NAME', text: 'ON AIR' }, { type: 'input_value', name: 'V' }],
    previousStatement: null, nextStatement: null, style: 'wbs_out', tooltip: 'Publishes a tally of this program’s own (logic/<program>/<name>) as an IS-07 source on the TAP’s node, for anything on the network to follow.' },
  { type: 'wbs_post', message0: 'POST %1 %2', args0: [{ type: 'field_input', name: 'PATH', text: '/api/' }, { type: 'field_input', name: 'BODY', text: '{}' }],
    previousStatement: null, nextStatement: null, style: 'wbs_out', tooltip: 'Calls the TAP’s API, exactly as the console’s own key would (ARMED only). $v in the body = the MIDI value.' },
  { type: 'wbs_is12_set', message0: 'IS-12 set %1 object %2 property %3.%4 to %5', args0: [
    { type: 'field_input', name: 'HREF', text: '' }, { type: 'field_number', name: 'OID', value: 4, min: 1, precision: 1 },
    { type: 'field_number', name: 'LEVEL', value: 1, min: 1, precision: 1 }, { type: 'field_number', name: 'INDEX', value: 6, min: 1, precision: 1 }, { type: 'input_value', name: 'V' }],
    previousStatement: null, nextStatement: null, style: 'wbs_is12', tooltip: 'Sets a property on an IS-12 device through the TAP’s controller (ARMED only).' },
  { type: 'wbs_midi_send', message0: 'send MIDI %1 %2 value %3 on channel %4 to %5', args0: [
    { type: 'field_dropdown', name: 'KIND', options: [['CC', 'cc'], ['note', 'note']] },
    { type: 'field_number', name: 'NUM', value: 60, min: 0, max: 127, precision: 1 },
    { type: 'input_value', name: 'V' },
    { type: 'field_number', name: 'CH', value: 1, min: 1, max: 16, precision: 1 },
    { type: 'field_input', name: 'PORT', text: '*' }],
    inputsInline: true, previousStatement: null, nextStatement: null, style: 'wbs_midi', tooltip: 'Sends a MIDI control change (or note on / off: value 0 = off) to an output. PORT * = every output.' },
  { type: 'wbs_show', message0: 'show %1', args0: [{ type: 'input_value', name: 'V' }], previousStatement: null, nextStatement: null, style: 'wbs_out', tooltip: 'Writes on the LOGIC screen.' },
];

