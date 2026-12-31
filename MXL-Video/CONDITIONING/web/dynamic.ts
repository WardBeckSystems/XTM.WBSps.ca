/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X729 DYNAMIC RANGE 1, 2 of the CONDITIONING BUCKET (XTM.WBSps.ca#273): conversion between SDR (Standard Dynamic
 * Range) and HDR (High Dynamic Range) of one MXL (Media eXchange Layer) video flow. DIRECTION and TABLE rings, GAIN,
 * KNEE and PEAK knobs, ENGAGE, the lamps CONVERT and WARNING and six presets (STORE, then a number); the INPUT ring
 * is behind the bottom screw. The Tap's apps/x-conditioning converts; GET / POST /api/conditioning/dynamic_range.
 *
 * Why a separate file: the converter is the Tap's own function, with its own route and state.
 */
import { knobHtml, signed, turnArt } from './knob';
import { tapBase } from '../../../src/core/tap-base';
import { dotName, setDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** One converter unit, as the Tap says it. */
interface RangeUnit {
  input: string;
  engaged: boolean;
  direction: string;
  table: string;
  gain: number;
  knee: number;
  peak: number;
  source: { label: string; transfer_characteristic: string } | null;
  converting: boolean;
  warning: string;
  running: boolean;
  latency_milliseconds: number | null;
  fault: string;
}

/** GET /api/conditioning/dynamic_range. */
interface RangeReply {
  units: RangeUnit[];
  presets: ({ direction: string; table: string; gain: number; knee: number; peak: number } | null)[];
  sources: { flow_id: string; label: string; transfer_characteristic: string }[];
}

const DIRECTIONS: StepOption[] = [['HDR>SDR', 'HDR TO SDR', 'PQ or HLG in, SDR out', ['HDR>SDR']], ['SDR>PQ', 'SDR TO PQ', 'HDR, Perceptual Quantizer', ['SDR>PQ']], ['SDR>HLG', 'SDR TO HLG', 'HDR, Hybrid Log-Gamma', ['SDR>HLG']]];
const TABLES: StepOption[] = [['BT.2390', 'BT.2390', 'going down: roll the highlights off under SDR white', ['BT.2390']], ['BT.2408', 'BT.2408', 'going down: reference white to 100 %, clip what is brighter', ['BT.2408']]];
/** The knobs: key, label, range, step, default and what it does. */
const KNOBS = [
  { key: 'gain', label: 'GAIN', minimum: -12, maximum: 12, step: 0.5, defaultValue: 0, show: (value: number) => `${signed(value)}DB`, what: 'GAIN on the light, ±12 dB' },
  { key: 'knee', label: 'KNEE', minimum: 0.5, maximum: 2, step: 0.05, defaultValue: 0.5, show: (value: number) => value.toFixed(2), what: 'KNEE of the BT.2390 roll-off: 0.5 is the report’s; higher starts lower' },
  { key: 'peak', label: 'PEAK', minimum: 400, maximum: 4000, step: 100, defaultValue: 1000, show: (value: number) => String(Math.round(value)), what: 'PEAK of the HDR input, cd/m²' },
] as const;
/** The fewest milliseconds between two sends of one knob while it turns. */
const SEND_MILLISECONDS = 100;

export class DynamicRangePanel {
  reply: RangeReply | null = null;
  /** STORE was pushed: the next number stores. */
  storing = false;
  private sentAt = 0;

  constructor(private stage: HTMLElement, private changed: (force: boolean) => void, private screwsOut: Set<string>) {}

  /** What decides whether the face draws again. */
  drawKey(): string {
    return JSON.stringify([this.reply, this.storing]);
  }

  poll(): void {
    fetch(`${tapBase()}/api/conditioning/dynamic_range`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((reply: RangeReply) => { this.reply = reply; this.changed(false); })
      .catch(() => { this.reply = null; this.changed(false); });
  }

  private post(position: number, body: object, draw = true): void {
    fetch(`${tapBase()}/api/conditioning/dynamic_range`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unit: `dr${position + 1}`, ...body }) })
      .then(async (response) => { const reply = await response.json().catch(() => null); return response.ok ? reply : Promise.reject(reply?.error ?? `HTTP ${response.status}`); })
      .then((reply: RangeReply) => { this.reply = reply; if (draw) this.changed(false); })
      .catch((error) => setDotAlarm(this.stage.querySelector(`[data-dr-screen="${position}"]`), String(error)));
  }

  private unitHtml(position: number): string {
    const unit = this.reply?.units[position];
    const knobs = KNOBS.map((knob) => knobHtml({ attributes: `data-dr-k="${knob.key}" data-dr-unit="${position}"`, label: knob.label, value: unit?.[knob.key] ?? knob.defaultValue, minimum: knob.minimum, maximum: knob.maximum, step: knob.step, defaultValue: knob.defaultValue, cap: knob.key === 'gain' ? 'white' : 'black', wings: knob.key === 'gain', readout: knob.show(unit?.[knob.key] ?? knob.defaultValue), title: knob.what, off: !unit })).join('');
    const key = (attributes: string, label: string, on: boolean, title: string, enabled = !!unit) =>
      `<button type="button" class="wbs-key${on ? ' active' : ''}" ${attributes} aria-pressed="${on}" title="${escapeMarkup(title)}"${enabled ? '' : ' disabled'}>${label}</button>`;
    const presets = Array.from({ length: 6 }, (_, preset) => {
      const stored = this.reply?.presets[preset] ?? null;
      const same = !!stored && !!unit && stored.direction === unit.direction && stored.table === unit.table && stored.gain === unit.gain && stored.knee === unit.knee && stored.peak === unit.peak;
      return key(`data-dr-preset="${preset + 1}" data-dr-unit="${position}"`, String(preset + 1), same, stored ? `preset ${preset + 1}: ${stored.direction}, ${stored.table}` : `preset ${preset + 1}: empty`, !!unit && (this.storing || !!stored));
    }).join('');
    const lamp = (label: string, on: boolean, title: string) => `<span class="xv-lamp${on ? ' lit' : ''}" data-dr-lamp="${label}" title="${escapeMarkup(title)}">${label}</span>`;
    const warned = !!unit?.engaged && !!unit.warning;
    const state = !this.reply ? 'NO TAP' : unit?.fault || (unit?.running ? (warned ? 'BYPASSED' : unit.latency_milliseconds === null ? 'RUNNING' : `${unit.latency_milliseconds}MS LATE`) : unit?.engaged ? 'STARTING' : 'OFF');
    const open = this.screwsOut.has(`dr${position}`);
    return `<section class="wbs-mod xv-mod xv-unit xv-scaler${open ? ' xv-cfg-open' : ''}" data-rack-units="2" style="--rack-units:2" aria-label="X729 DYNAMIC RANGE ${position + 1}">
      <div class="wbs-mod-top"><span>MXL</span><i class="wbs-screw"></i><span>X729</span></div>
      <span data-dr-screen="${position}">${dotName(state, 12, 'xv-state', unit?.running && !unit.fault && !warned ? 'green' : 'red')}</span>
      <div class="xv-face">
        <div class="wbs-mod-grp" data-title="CONVERT"><div class="xv-keys">${lamp('CONV', !!unit?.converting, 'converting')}${key(`data-dr-engage="${position}"`, 'ENGAGE', !!unit?.engaged, 'ENGAGE: convert to a new flow')}${lamp('WARN', warned, unit?.warning || 'the input fits the direction')}</div></div>
        ${stepHtml('DIRECTION', `dr${position}-direction`, `DYNAMIC RANGE ${position + 1} direction`, true)}
        ${stepHtml('TABLE', `dr${position}-table`, `DYNAMIC RANGE ${position + 1} look-up table`, true)}
        <div class="wbs-mod-grp" data-title="LEVELS"><div class="xv-knobs xv-k3">${knobs}</div></div>
        <div class="wbs-mod-grp" data-title="PRESET"><div class="xv-keys xv-presets">${presets}${key('data-dr-store="1"', 'STORE', this.storing, 'STORE: then push a number')}</div></div>
      </div>
      <div class="xv-cfg">${stepHtml('INPUT', `dr${position}-input`, `DYNAMIC RANGE ${position + 1} input flow`, true)}</div>
      <button type="button" class="xv-screw-btn${open ? ' lit' : ''}" data-cd-cfg="dr${position}" aria-pressed="${open}" title="settings: the input flow"><i class="wbs-screw"></i></button>
      <div class="wbs-mod-does">DYNAMIC / RANGE ${position + 1}</div></section>`;
  }

  html(): string {
    return this.unitHtml(0) + this.unitHtml(1);
  }

  /** The states of the ring `id` (dr0-input, dr1-table …); undefined for a ring that is not the converter's. */
  stepOptions(id: string): StepOption[] | undefined {
    const ring = /^dr\d-(input|direction|table)$/.exec(id)?.[1];
    if (ring !== 'input') return ring === 'direction' ? DIRECTIONS : ring === 'table' ? TABLES : undefined;
    return [['', 'NONE', 'no input', ['NONE']], ...(this.reply?.sources ?? []).map((source): StepOption => [source.flow_id, source.label, source.transfer_characteristic, [source.label.toUpperCase().slice(0, 12)]])];
  }

  stepAttributes(id: string, pick: string): Record<string, string> {
    const [unit = '', ring = ''] = id.split('-');
    return { 'dr-unit': unit.slice(2), 'dr-ring': ring, 'dr-pick': pick };
  }

  /** Puts the rings' states on their screens, after the face was drawn. */
  paint(): void {
    for (const position of [0, 1]) {
      const unit = this.reply?.units[position];
      for (const [ring, current, lit] of [['input', unit?.input ?? '', !!unit?.source], ['direction', unit?.direction ?? 'HDR>SDR', false], ['table', unit?.table ?? 'BT.2390', false]] as const) {
        const id = `dr${position}-${ring}`;
        const group = this.stage.querySelector(`.dm-step[data-step="${id}"]`);
        if (group) paintStep(group, this.stepOptions(id)!, current, (pick) => this.stepAttributes(id, pick), lit);
      }
    }
  }

  /** A knob turned: its art at once, its value to the Tap a few times a second (always on release). */
  slide(range: HTMLInputElement, done: boolean): void {
    turnArt(range);
    const knob = KNOBS.find((candidate) => candidate.key === range.dataset.drK)!;
    const read = range.closest('.xv-knob')?.querySelector('.xv-read');
    if (read) read.outerHTML = dotName(knob.show(+range.value), 6, 'xv-read');
    const now = performance.now();
    if (!done && now - this.sentAt < SEND_MILLISECONDS) return;
    this.sentAt = now;
    this.post(+range.dataset.drUnit!, { set: { [knob.key]: +range.value } }, done);
  }

  /** A click; false when it was not the converter's. */
  click(target: HTMLElement): boolean {
    const element = target.closest<HTMLElement>('[data-dr-pick], [data-dr-engage], [data-dr-preset], [data-dr-store]');
    if (!element) return false;
    const data = element.dataset;
    if (!this.reply) return true;
    if (data.drPick !== undefined) this.post(+data.drUnit!, { set: { [data.drRing!]: data.drPick } });
    else if (data.drEngage !== undefined) this.post(+data.drEngage, { set: { engaged: !this.reply.units[+data.drEngage]?.engaged } });
    else if (data.drPreset !== undefined) {
      this.post(+data.drUnit!, this.storing ? { store: +data.drPreset } : { recall: +data.drPreset });
      this.storing = false;
    } else {
      this.storing = !this.storing;
      this.changed(true);
    }
    return true;
  }
}
