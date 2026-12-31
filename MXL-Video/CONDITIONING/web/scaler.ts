/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * X728 SCALER 1, 2 of the CONDITIONING BUCKET (XTM.WBSps.ca#272): aspect ratio, crop, scaling, frame rate and scan of one MXL (Media
 * eXchange Layer) video flow. RATIO, RASTER, RATE and SCAN rings (the INPUT ring is behind the bottom screw), X / Y / WIDTH / HEIGHT knobs, ENGAGE and six presets
 * (STORE, then a number). The Tap's apps/x-conditioning runs the pipeline; GET / POST /api/conditioning/scaler.
 *
 * Why a separate file: the scaler is the Tap's own function, with its own route and state.
 */
import { knobHtml, turnArt } from './knob';
import { tapBase } from '../../../src/core/tap-base';
import { dotName, setDotAlarm } from '../../../src/views/xtm/lib/dot-name';
import { stepHtml, paintStep, type StepOption } from '../../../src/views/xtm/lib/dot-step';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The RATE ring: pictures a second of the output (the Tap's keys). */
const RATES: StepOption[] = ([['source', 'AS INPUT'], ['24000/1001', '23.98'], ['24/1', '24'], ['25/1', '25'], ['30000/1001', '29.97'], ['30/1', '30'], ['50/1', '50'], ['60000/1001', '59.94'], ['60/1', '60']] as const)
  .map(([rate, label]): StepOption => [rate, label, rate === 'source' ? 'the frame rate of the input' : `${label} pictures a second`, [label]]);

/** The SCAN ring: progressive or interlaced output (the Tap's keys). */
const SCANS: StepOption[] = [['source', 'AS INPUT', 'the scan of the input', ['AS INPUT']], ['progressive', 'PROGRESSIVE', 'whole pictures', ['PROG']], ['interlaced', 'INTERLACED', 'two fields a frame; the rate is in fields: 50 or 59.94', ['INTERL']]];

/** A preset's scan as the SCAN ring names it; nothing when the Tap (an older one) gives none. */
const scanText = (scan: string | undefined): string => {
  const state = SCANS.find(([value]) => value === scan);
  return state ? `, scan ${state[1]}` : '';
};

/** A preset's rate as the RATE ring names it; nothing when the Tap (an older one) gives none. */
const rateText = (rate: string | undefined): string => {
  const state = RATES.find(([value]) => value === rate);
  return state ? `, rate ${state[1]}` : '';
};

/** One scaler unit, as the Tap says it. */
interface ScalerUnit {
  input: string;
  engaged: boolean;
  ratio: string;
  raster: string;
  rate: string;
  /** Absent from an older Tap. */
  scan?: string;
  left: number;
  top: number;
  width: number;
  height: number;
  source: { width: number; height: number; label: string } | null;
  output_width: number | null;
  output_height: number | null;
  running: boolean;
  latency_milliseconds: number | null;
  fault: string;
}

/** GET /api/conditioning/scaler. */
interface ScalerReply {
  units: ScalerUnit[];
  presets: ({ ratio: string; raster: string; rate: string; scan?: string } | null)[];
  sources: { flow_id: string; label: string; width: number; height: number }[];
  ratios: string[];
  rasters: string[];
}

const RATIOS: StepOption[] = [['16:9', '16:9', 'wide', ['16:9']], ['9:16', '9:16', 'vertical', ['9:16']], ['4:5', '4:5', 'portrait', ['4:5']], ['1:1', '1:1', 'square', ['1:1']], ['free', 'FREE', 'free crop', ['FREE']]];
const RASTERS: StepOption[] = ([['source', 'AS INPUT'], ['1920x1080', 'HD 1080'], ['1280x720', 'HD 720'], ['3840x2160', 'UHD'], ['1080x1920', 'VERTICAL'], ['1080x1350', 'PORTRAIT'], ['1080x1080', 'SQUARE']] as const)
  .map(([raster, label]): StepOption => [raster, label, raster === 'source' ? 'the size of the input' : raster.replace('x', ' x '), [label]]);
/** The knobs: key and label; the range comes from the input's size. */
const KNOBS = [['left', 'X'], ['top', 'Y'], ['width', 'WIDTH'], ['height', 'HEIGHT']] as const;
/** The fewest milliseconds between two sends of one knob while it turns. */
const SEND_MILLISECONDS = 100;

export class ScalerPanel {
  reply: ScalerReply | null = null;
  /** STORE was pushed: the next number stores. */
  storing = false;
  private sentAt = 0;

  constructor(private stage: HTMLElement, private changed: (force: boolean) => void, private screwsOut: Set<string>) {}

  /** What decides whether the face draws again. */
  drawKey(): string {
    return JSON.stringify([this.reply, this.storing]);
  }

  poll(): void {
    fetch(`${tapBase()}/api/conditioning/scaler`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((reply: ScalerReply) => { this.reply = reply; this.changed(false); })
      .catch(() => { this.reply = null; this.changed(false); });
  }

  private post(position: number, body: object, draw = true): void {
    fetch(`${tapBase()}/api/conditioning/scaler`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unit: `sc${position + 1}`, ...body }) })
      .then(async (response) => { const reply = await response.json().catch(() => null); return response.ok ? reply : Promise.reject(reply?.error ?? `HTTP ${response.status}`); })
      .then((reply: ScalerReply) => { this.reply = reply; if (draw) this.changed(false); })
      .catch((error) => setDotAlarm(this.stage.querySelector(`[data-sc-screen="${position}"]`), String(error)));
  }

  private knobValue(value: number): string {
    return String(Math.round(value));
  }

  private unitHtml(position: number): string {
    const unit = this.reply?.units[position];
    const off = !unit?.source;
    const knobs = KNOBS.map(([key, label]) => {
      const side = key === 'left' || key === 'width' ? unit?.source?.width ?? 1920 : unit?.source?.height ?? 1080;
      return knobHtml({ attributes: `data-sc-k="${key}" data-sc-unit="${position}"`, label, value: unit?.[key] ?? 0, minimum: 0, maximum: side, step: 2, defaultValue: key === 'width' || key === 'height' ? side : 0, cap: 'black', readout: this.knobValue(unit?.[key] ?? 0), title: `${label}: the crop, in pixels of the input`, off });
    }).join('');
    const key = (attributes: string, label: string, on: boolean, title: string, enabled = !!unit) =>
      `<button type="button" class="wbs-key${on ? ' active' : ''}" ${attributes} aria-pressed="${on}" title="${escapeMarkup(title)}"${enabled ? '' : ' disabled'}>${label}</button>`;
    const presets = Array.from({ length: 6 }, (_, preset) => {
      const stored = this.reply?.presets[preset] ?? null;
      return key(`data-sc-preset="${preset + 1}" data-sc-unit="${position}"`, String(preset + 1), !!stored && stored.ratio === unit?.ratio && stored.raster === unit.raster && stored.rate === unit.rate && stored.scan === unit.scan,
        stored ? `preset ${preset + 1}: ${stored.ratio} at ${stored.raster}${rateText(stored.rate)}${scanText(stored.scan)}` : `preset ${preset + 1}: empty`, !!unit && (this.storing || !!stored));
    }).join('');
    const state = !this.reply ? '' : unit?.fault || (unit?.running ? (unit.latency_milliseconds === null ? 'RUNNING' : `${unit.latency_milliseconds}MS LATE`) : unit?.engaged ? 'STARTING' : 'BYPASSED');
    const sizes = unit?.source ? `: ${unit.width} x ${unit.height} to ${unit.output_width} x ${unit.output_height}` : ': pick an input first (bottom screw)';
    const open = this.screwsOut.has(`sc${position}`);
    return `<section class="wbs-mod xv-mod xv-unit xv-scaler${open ? ' xv-cfg-open' : ''}" data-rack-units="2" style="--rack-units:2" aria-label="X728 SCALER ${position + 1}">
      <div class="wbs-mod-top"><span>MXL</span><i class="wbs-screw"></i><span>X728</span></div>
      <span data-sc-screen="${position}">${dotName(this.reply ? state : 'NO TAP', 12, 'xv-state', unit?.running && !unit.fault ? 'green' : 'red')}</span>
      <div class="xv-face">
        <div class="wbs-mod-grp" data-title="SCALE"><div class="xv-keys">${key(`data-sc-engage="${position}"`, 'ENGAGE', !!unit?.engaged, `ENGAGE: cut and scale to a new flow${sizes}`)}</div></div>
        ${stepHtml('RATIO', `sc${position}-ratio`, `SCALER ${position + 1} aspect ratio`, true)}
        ${stepHtml('RASTER', `sc${position}-raster`, `SCALER ${position + 1} output raster`, true)}
        <div class="xv-pair">${stepHtml('RATE', `sc${position}-rate`, `SCALER ${position + 1} output frame rate`, true)}
        ${stepHtml('SCAN', `sc${position}-scan`, `SCALER ${position + 1} output scan`, true)}</div>
        <div class="wbs-mod-grp" data-title="CROP"><div class="xv-knobs xv-k4">${knobs}</div></div>
        <div class="wbs-mod-grp" data-title="PRESET"><div class="xv-keys xv-presets">${presets}${key('data-sc-store="1"', 'STORE', this.storing, 'STORE: then push a number')}</div></div>
      </div>
      <div class="xv-cfg">${stepHtml('INPUT', `sc${position}-input`, `SCALER ${position + 1} input flow`, true)}</div>
      <button type="button" class="xv-screw-btn${open ? ' lit' : ''}" data-cd-cfg="sc${position}" aria-pressed="${open}" title="settings: the input flow"><i class="wbs-screw"></i></button>
      <div class="wbs-mod-does">SCALER ${position + 1}</div></section>`;
  }

  html(): string {
    return this.unitHtml(0) + this.unitHtml(1);
  }

  private inputs(): StepOption[] {
    return [['', 'NONE', 'no input', ['NONE']], ...(this.reply?.sources ?? []).map((source): StepOption => [source.flow_id, source.label, `${source.width} x ${source.height}`, [source.label.toUpperCase().slice(0, 12)]])];
  }

  /** The states of the ring `id` (sc0-input, sc1-ratio …); undefined for a ring that is not the scaler's. */
  stepOptions(id: string): StepOption[] | undefined {
    const ring = /^sc\d-(input|ratio|raster|rate|scan)$/.exec(id)?.[1];
    return ring === 'input' ? this.inputs() : ring === 'ratio' ? RATIOS : ring === 'raster' ? RASTERS : ring === 'rate' ? RATES : ring === 'scan' ? SCANS : undefined;
  }

  stepAttributes(id: string, pick: string): Record<string, string> {
    const [unit = '', ring = ''] = id.split('-');
    return { 'sc-unit': unit.slice(2), 'sc-ring': ring, 'sc-pick': pick };
  }

  /** Puts the rings' states on their screens, after the face was drawn. */
  paint(): void {
    for (const position of [0, 1]) {
      const unit = this.reply?.units[position];
      for (const [ring, current, lit] of [['input', unit?.input ?? '', !!unit?.source], ['ratio', unit?.ratio ?? '16:9', false], ['raster', unit?.raster ?? 'source', false], ['rate', unit?.rate ?? 'source', false], ['scan', unit?.scan ?? 'source', false]] as const) {
        const id = `sc${position}-${ring}`;
        const group = this.stage.querySelector(`.dm-step[data-step="${id}"]`);
        if (group) paintStep(group, this.stepOptions(id)!, current, (pick) => this.stepAttributes(id, pick), lit);
      }
    }
  }

  /** A knob turned: its art at once, its value to the Tap a few times a second (always on release). */
  slide(range: HTMLInputElement, done: boolean): void {
    turnArt(range);
    const key = range.dataset.scK as (typeof KNOBS)[number][0];
    const read = range.closest('.xv-knob')?.querySelector('.xv-read');
    if (read) read.outerHTML = dotName(this.knobValue(+range.value), 6, 'xv-read');
    const now = performance.now();
    if (!done && now - this.sentAt < SEND_MILLISECONDS) return;
    this.sentAt = now;
    this.post(+range.dataset.scUnit!, { set: { [key]: +range.value } }, done);
  }

  /** A click; false when it was not the scaler's. */
  click(target: HTMLElement): boolean {
    const element = target.closest<HTMLElement>('[data-sc-pick], [data-sc-engage], [data-sc-preset], [data-sc-store]');
    if (!element) return false;
    const data = element.dataset;
    if (!this.reply) return true;
    if (data.scPick !== undefined) this.post(+data.scUnit!, { set: { [data.scRing!]: data.scPick } });
    else if (data.scEngage !== undefined) this.post(+data.scEngage, { set: { engaged: !this.reply.units[+data.scEngage]?.engaged } });
    else if (data.scPreset !== undefined) {
      this.post(+data.scUnit!, this.storing ? { store: +data.scPreset } : { recall: +data.scPreset });
      this.storing = false;
    } else {
      this.storing = !this.storing;
      this.changed(true);
    }
    return true;
  }
}
