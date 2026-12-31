/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of the M466X Multiband Limiter (XTM.WBSps.ca#265): 3, 4 or 5 frequency bands, each limited on its own,
 * summed again, with a final true peak ceiling. Three modules wide. The DSP (Digital Signal Processing) is
 * Ward-Beck-Plugin-Core inserts/src/multiband.rs, the insert "M466X", run by the Audio Tap (/api/racks; output
 * `<source>.Limited`).
 *
 *   one column a band    the gain reduction meter and its lamp (1 dB or more), THRESHOLD, RELEASE, MAKEUP, and the wink
 *                        keys SOLO and BYPASS
 *   the red screens      the corner frequencies, between the columns, each with its small amber knob
 *   the right column     BANDS 3 · 4 · 5, LINK (mono, stereo pairs, 5.1 with the LFE (Low Frequency Effects) apart),
 *                        CEILING, LOOK-AHEAD, the lamp of the final limiter and the IN key
 *
 * A column or a corner that BANDS leaves out stays on the panel; its lamp and its needle do not move.
 *
 * Why a separate folder: a module may not import another; the LEVEL rack (src/views/level-view.ts) shows this face.
 * tools/plugin-faces.mjs --core writes the same panel for the plugin.
 */

import type { InsertFace, Panel, PanelItem, Setting } from '../../src/modules/insert-rack';
import type { TapeStore } from '../../src/modules/masking-tape';
import { dotName } from '../../src/views/xtm/lib/dot-name';
import './multiband.css';

/** Three module widths, in millimetres. */
const PANEL_WIDTH = 166.47;
/** The centre of each band's column, and of the column of the whole module. */
const BANDS = [14, 40, 66, 92, 118], WHOLE = 148;
/** The corner frequencies that the DSP starts with, in Hertz. */
const CORNERS = [120, 800, 3000, 8000];

/** Gives the parts of band `number`'s column. */
function band(number: number, across: number): PanelItem[] {
  return [
    { kind: 'text', at: [across, 192], text: `BAND ${number}`, size: 2.8 },
    { kind: 'vu', at: [across, 178], width: 20, height: 20, meter: `needle_${number}`, square: true },
    { kind: 'led', label: `BAND ${number} LIMIT (1 dB or more)`, at: [across, 164], colour: 'red', meter: `lim_${number}` },
    { kind: 'knob', key: `threshold_${number}_db`, cap: 'black', label: `THRESHOLD ${number}`, at: [across, 148], diameter: 12, minimum: -30, maximum: 0, step: 0.5, unit: 'dB', scale: [[-30, '-30'], [-15, '-15'], [0, '0']] },
    { kind: 'text', at: [across, 136], text: 'THLD dB', size: 2 },
    { kind: 'knob', key: `release_${number}_ms`, cap: 'black', label: `RELEASE ${number}`, at: [across, 122], diameter: 9, minimum: 10, maximum: 1000, log: true, step: 1, unit: 'ms', scale: [[10, '10'], [1000, '1k']] },
    { kind: 'text', at: [across, 111], text: 'RLS ms', size: 2 },
    { kind: 'knob', key: `makeup_${number}_db`, cap: 'black', label: `MAKEUP ${number}`, at: [across, 97], diameter: 9, minimum: 0, maximum: 20, step: 0.5, unit: 'dB', scale: [[0, '0'], [20, '20']] },
    { kind: 'text', at: [across, 86], text: 'MAKEUP dB', size: 2 },
    { kind: 'push', wink: true, key: `solo_${number}`, label: `SOLO ${number}`, at: [across - 6, 72], diameter: 7, width: 9, colour: 'yellow' },
    { kind: 'text', at: [across - 6, 64], text: 'SOLO', size: 2 },
    { kind: 'push', wink: true, key: `bypass_${number}`, label: `BYPASS ${number}`, at: [across + 6, 72], diameter: 7, width: 9, colour: 'red' },
    { kind: 'text', at: [across + 6, 64], text: 'BYP', size: 2 },
  ];
}

/** Gives the screen and the knob of corner `number`, between its two bands. */
function corner(number: number): PanelItem[] {
  const across = (BANDS[number - 1]! + BANDS[number]!) / 2;
  return [
    { kind: 'html', key: `corner_${number}`, at: [across, 48], width: 24 },
    { kind: 'knob', key: `corner_${number}_hz`, cap: 'black', label: `CORNER ${number}`, at: [across, 33], diameter: 8, minimum: 20, maximum: 20000, log: true, step: 1, unit: 'Hz', scale: [[20, '20'], [20000, '20k']] },
  ];
}

const PANEL: Panel = {
  width: PANEL_WIDTH, top: 196, bottom: 20,
  items: [
    ...BANDS.flatMap((across, index) => band(index + 1, across)),
    ...CORNERS.flatMap((_, index) => corner(index + 1)),
    { kind: 'html', key: 'label', at: [WHOLE, 190], width: 32 },
    { kind: 'text', at: [WHOLE, 182], text: 'BANDS', size: 2.3 },
    ...[3, 4, 5].map((count, index): PanelItem => ({ kind: 'push', key: 'bands', value: count, label: `${count} BANDS`, at: [WHOLE - 10 + 10 * index, 174], diameter: 8, colour: 'white', square: true, legend: [String(count)] })),
    { kind: 'knob', key: 'link', cap: 'black', label: 'LINK', at: [WHOLE, 152], diameter: 11, minimum: 0, maximum: 2, step: 1, values: ['mono', 'stereo', 'surround'], scale: [[0, 'MONO'], [1, 'ST'], [2, '5.1']] },
    { kind: 'text', at: [WHOLE, 140], text: 'LINK', size: 2 },
    { kind: 'knob', key: 'ceiling_dbtp', cap: 'black', label: 'CEILING', at: [WHOLE, 120], diameter: 14, minimum: -12, maximum: 0, step: 0.1, unit: 'dBTP', scale: [[-12, '-12'], [-6, '-6'], [0, '0']] },
    { kind: 'text', at: [WHOLE, 106], text: 'CEILING dBTP', size: 2 },
    { kind: 'knob', key: 'lookahead_ms', cap: 'black', label: 'LOOK-AHEAD', at: [WHOLE, 89], diameter: 9, minimum: 0.5, maximum: 5, step: 0.1, unit: 'ms', scale: [[0.5, '.5'], [5, '5']] },
    { kind: 'text', at: [WHOLE, 78], text: 'AHEAD ms', size: 2 },
    { kind: 'led', label: 'CEILING LIMIT (1 dB or more)', at: [WHOLE, 66], colour: 'red', meter: 'lim' },
    { kind: 'text', at: [WHOLE, 60], text: 'CEILING', size: 2 },
    { kind: 'led', label: 'IN', at: [WHOLE, 46], colour: 'red', meter: 'lamp' },
    { kind: 'wire', from: [WHOLE, 46], to: [WHOLE, 33] },
    { kind: 'push', key: 'insert', label: 'IN (lit: limiting)', at: [WHOLE, 33], diameter: 9, colour: 'red' },
  ],
};

/** Gives a corner frequency as its screen shows it (120 Hz, 3.0 kHz). */
const frequency = (hertz: number) => (hertz < 1000 ? `${Math.round(hertz)} Hz` : `${(hertz / 1000).toFixed(1)} kHz`);

/** Makes an M466X face with id `id`; `labels` keeps the yellow labels (the LEVEL rack's store). */
export function m466x(id: string, labels: TapeStore): InsertFace {
  return {
    id, label: 'MULTIBAND LIMITER', groups: [], panel: PANEL, units: 3,
    html: (settings: Record<string, Setting>) => ({
      label: `<span class="xl-label" data-level-label="${id}" role="button" tabindex="0" title="Click: name it (8 letters)">${dotName(labels.text[id] || id, 8, 'xl-dm', 'yellow')}</span>`,
      ...Object.fromEntries(CORNERS.map((start, index) => [`corner_${index + 1}`, dotName(frequency(+(settings[`corner_${index + 1}_hz`] ?? start)), 8, 'xl-dm')])),
    }),
  };
}
