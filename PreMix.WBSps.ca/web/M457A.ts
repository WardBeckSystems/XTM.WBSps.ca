/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * M457A Pre-Mixer Master (1975|8), the summing point: two identical channels, A and B. Each sums the M457s' bus of
 * its name (MIX), or takes a 600 Ω EXTERNAL input instead (SW10: here an interlocked MIX / EXT pair and a red input
 * selector for EXTERNAL), then its MASTER LEVEL; a VU on the output. The TAP transmits wbs-premix-master-a / -b.
 */

import type { Panel, PanelItem, PanelKnob } from '../../src/modules/insert-rack';
import { panelHtml, vuSize } from '../../src/modules/insert-rack';
import { premix } from './premix';
import { STRIP, esc, pick } from './M457';

export const masterKnob = (ch: 'a' | 'b', cx: number): PanelKnob => ({
  kind: 'knob', key: `lv_${ch}`, label: `MASTER LEVEL ${ch.toUpperCase()}`, at: [cx, 28], d: 12, min: -60, max: 10, step: 0.5, unit: 'dB',
  scale: [[-60, 'OFF'], [-20, '-20'], [0, '0'], [10, '+10']], fmt: (v) => (v <= -60 ? 'OFF' : `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`),
});

const [VW, VH] = vuSize(STRIP); // the M466M / M467 VU, never another size

const channel = (ch: 'a' | 'b'): PanelItem[] => {
  const cx = (ch === 'a' ? 0 : 1) * STRIP + STRIP / 2, C = ch.toUpperCase();
  return [
    { kind: 'text', at: [cx, 124], s: `CHANNEL ${C}`, size: 2.3 },
    // the VU on the left, SW10 (MIX / EXT) beside it
    { kind: 'vu', at: [cx - 7, 116 - VH / 2], w: VW, h: VH, meter: `vu_${ch}` },
    { kind: 'push', key: `src_${ch}`, label: `CHANNEL ${C}: the M457s' bus ${C}`, at: [cx + 11, 106], d: 7, colour: 'black', value: 0 },
    { kind: 'text', at: [cx + 11, 99.8], s: 'MIX', size: 2.2 },
    { kind: 'push', key: `src_${ch}`, label: `CHANNEL ${C}: the EXTERNAL input`, at: [cx + 11, 88], d: 7, colour: 'black', value: 1 },
    { kind: 'text', at: [cx + 11, 81.8], s: 'EXT', size: 2.2 },
    { kind: 'html', key: `ext_${ch}`, at: [cx, 50], w: 34 },
    masterKnob(ch, cx), { kind: 'text', at: [cx, 12.5], s: 'MASTER LEVEL', size: 2.1 },
  ];
};
export const M457A_PANEL: Panel = { w: STRIP * 2, top: 128, bottom: 8, items: [...channel('a'), ...channel('b')] };

export function m457aHtml(): string {
  const { a, b } = premix.s.master;
  const s = { src_a: a.source === 'ext' ? 1 : 0, src_b: b.source === 'ext' ? 1 : 0, lv_a: a.level_db, lv_b: b.level_db };
  const html = {
    ext_a: pick('data-pm-ext="a"', a.ext, a.ext_label, 'EXTERNAL A'),
    ext_b: pick('data-pm-ext="b"', b.ext, b.ext_label, 'EXTERNAL B'),
  };
  return `<div class="ir-slot pm-slot" data-rack-units="2" style="width:350px;min-width:350px">
    <section class="wbs-mod ir-mod pm-mod" data-pm="M457A" style="--rack-units:2" aria-label="M457A Pre-Mixer Master" title="M457A Pre-Mixer Master (1975|8): the summing point, channels A and B">
      <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M457A</span></div>
      <div class="wbs-mod-grp ir-panel-grp${premix.online ? '' : ' ir-idle'}">${panelHtml({ id: 'M457A' }, M457A_PANEL, s, html)}</div>
      <div class="wbs-mod-does">${esc('Pre-Mixer Master')}</div>
    </section></div>`;
}
