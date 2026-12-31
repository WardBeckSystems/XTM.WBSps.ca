/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The static gain law of each dynamics module, from the module's own settings, and what its live meters say now.
 *
 * Each law is the one of the module's DSP (Digital Signal Processing): Ward-Beck-Plugin-Core inserts and the module
 * repositories. tools/check-dynamics-laws.mjs runs the DSP itself (public/wbs-web-dsp.wasm) and compares, so a law
 * that drifts from its DSP fails there. No level is made up: with no reading there is no operating point.
 *
 * A law is for a steady level at the module's input (after GAIN of the preamplifier). The detector of most modules
 * follows the peak with an attack and a release, so a sine tone is reduced a little less than the line says.
 *
 * Why a separate file: the numbers have no page in them, so the test reads them with Node alone.
 * Used by: chart.ts, tools/check-dynamics-laws.mjs.
 */

/** The settings of a module, as the Audio Tap gives them. */
export type Settings = Record<string, number | boolean | string | undefined>;

/** One line of a transfer chart: the output level in decibels for each input level. */
export interface Curve { label: string; output(level: number): number }

/** A module's gain law. */
export interface DynamicsLaw {
  /** What the two axes of the chart measure. */
  axis: 'dBFS PEAK' | 'dBFS RMS' | 'LUFS';
  /** The quietest level of the chart. */
  floor: number;
  /** The loudest level of the two axes. */
  top: number;
  /** The first curve is the main one. A multiband limiter has one for each band. */
  curves: Curve[];
  /** The gain that does not move with the level: SENSITIVITY and MAKE-UP, decibels. */
  linearGain: number;
  /** Decibels taken off at the steady detector level `level` (a negative number lifts). */
  reduction(level: number): number;
  /** The thresholds, at their input level. */
  marks: { label: string; level: number }[];
  /** The most decibels of the gain reduction meter. */
  meterRange: number;
  /** False: the module reports no level for one point on the chart. */
  hasPoint: boolean;
  /** What a reader must know about this curve. */
  notes: string[];
}

const numberOf = (settings: Settings, key: string, fallback: number): number => (typeof settings[key] === 'number' ? (settings[key] as number) : fallback);
const isIn = (settings: Settings, key: string): boolean => settings[key] !== false;

/** The panel level 0 of the M466, M406B and M467 is this level in dBFS (decibels relative to full scale). */
const PANEL_ZERO = -20;

/** Parts from which `makeLaw` builds a law. */
interface LawParts {
  axis?: DynamicsLaw['axis'];
  floor?: number;
  linearGain?: number;
  reduction(level: number): number;
  marks?: DynamicsLaw['marks'];
  meterRange?: number;
  notes?: string[];
  curves?: Curve[];
  hasPoint?: boolean;
}

/** Gives the whole law from its parts: the main curve, and a top high enough for the loudest output. */
function makeLaw(parts: LawParts): DynamicsLaw {
  const linearGain = parts.linearGain ?? 0, floor = parts.floor ?? -60;
  const curves = parts.curves ?? [{ label: 'OUT', output: (level: number) => level + linearGain - parts.reduction(level) }];
  const loudest = Math.max(...curves.map((curve) => curve.output(0)));
  return {
    axis: parts.axis ?? 'dBFS PEAK', floor, top: Math.max(0, Math.ceil(loudest / 12) * 12), curves, linearGain,
    reduction: parts.reduction, marks: (parts.marks ?? []).filter((mark) => mark.level > floor && mark.level <= 0),
    meterRange: parts.meterRange ?? 24, notes: parts.notes ?? [], hasPoint: parts.hasPoint ?? true,
  };
}

/** A module that is out: the signal passes as it is. */
const outLaw = (note: string): DynamicsLaw => makeLaw({ reduction: () => 0, notes: [note] });

/** The reduction of a compressor `over` decibels above its threshold, with a soft knee `knee` decibels wide. */
function compressed(over: number, slope: number, knee: number): number {
  const share = 1 - 1 / Math.max(1, slope);
  if (over <= -knee / 2) return 0;
  if (over >= knee / 2) return over * share;
  return ((over + knee / 2) ** 2 / (2 * knee)) * share;
}

/** The circuits of the M466 and of its parts. */
interface Circuits { compressor: boolean; limiter: boolean; deEsser: boolean; makeup: boolean }

/** The M466 and its parts: SENSITIVITY, the compressor, then the 50:1 limiter on what the compressor leaves. */
function compressorLimiterLaw(settings: Settings, circuits: Circuits, defaults: { threshold: number; slope: number }): DynamicsLaw {
  if (!isIn(settings, 'insert')) return outLaw('INSERT IS OUT: THE SIGNAL PASSES');
  const sensitivity = numberOf(settings, 'sens_db', 0);
  const threshold = numberOf(settings, 'comp_thld_db', defaults.threshold) + PANEL_ZERO;
  const limit = numberOf(settings, 'lim_thld_db', 12) + PANEL_ZERO;
  const slope = numberOf(settings, 'slope', defaults.slope), knee = numberOf(settings, 'knee_db', 0);
  const reduction = (level: number) => {
    const heard = level + sensitivity;
    const compressorReduction = circuits.compressor ? compressed(heard - threshold, slope, knee) : 0;
    const left = heard - compressorReduction;
    return compressorReduction + (circuits.limiter && left > limit ? (left - limit) * (1 - 1 / 50) : 0);
  };
  const marks = [
    ...(circuits.compressor ? [{ label: 'COMP', level: threshold - sensitivity }] : []),
    ...(circuits.limiter ? [{ label: 'LIM', level: limit - sensitivity }] : []),
  ];
  return makeLaw({
    reduction, marks, linearGain: sensitivity + (circuits.makeup ? numberOf(settings, 'makeup_db', 0) : 0),
    notes: circuits.deEsser ? ['DE-ESSER IN: THE LEVEL IS THAT IN THE DS-NG BAND'] : [],
  });
}

/** The M466L in TRUE PEAK: DRIVE, then no output above CEILING. */
function truePeakLaw(settings: Settings): DynamicsLaw {
  if (!isIn(settings, 'insert')) return outLaw('INSERT IS OUT: THE SIGNAL PASSES');
  const drive = numberOf(settings, 'drive_db', 0), ceiling = numberOf(settings, 'ceiling_dbtp', -1);
  return makeLaw({ linearGain: drive, reduction: (level) => Math.max(0, level + drive - ceiling), marks: [{ label: 'CEILING', level: ceiling - drive }], notes: ['TRUE PEAK: LOOK-AHEAD LIMITER'] });
}

/** THRESHOLD of the M406B, by switch position, panel decibels. */
const M406B_THRESHOLDS = [8, 6, 4, 2, 0, -2, -4, -6, -8, -10, -12];
/** COMPRESSION of the M406B, by switch position; the last one is L (limit). */
const M406B_SLOPES = [2, 3, 5, 10, 20];
/** The most that the M406B takes off. */
const M406B_RANGE = 25;

function deEssingCompressorLaw(settings: Settings): DynamicsLaw {
  if (!isIn(settings, 'insert')) return outLaw('INSERT IS OUT: THE SIGNAL PASSES');
  const threshold = (M406B_THRESHOLDS[numberOf(settings, 'threshold', 4)] ?? 0) + PANEL_ZERO;
  const slope = M406B_SLOPES[numberOf(settings, 'slope', 0)] ?? 2;
  return makeLaw({ reduction: (level) => Math.min(M406B_RANGE, Math.max(0, (level - threshold) * (1 - 1 / slope))), marks: [{ label: 'COMP', level: threshold }] });
}

/** COMP/L of the M406K, by switch position; the last one is L (limit, no rise at all). */
const M406K_RATIOS = [3, 4, 6, 12, Infinity];

function mccurdyCompressorLaw(settings: Settings): DynamicsLaw {
  if (!isIn(settings, 'insert')) return outLaw('INSERT IS OUT: THE SIGNAL PASSES');
  const threshold = -6 - numberOf(settings, 'sens_db', 12);
  const ratio = M406K_RATIOS[numberOf(settings, 'comp_l', 1)] ?? 4;
  return makeLaw({ linearGain: numberOf(settings, 'output_db', 0), reduction: (level) => Math.max(0, level - threshold) * (1 - 1 / ratio), marks: [{ label: 'COMP', level: threshold }] });
}

/** The M467 noise gate: a smooth step from ATTENUATION under THRESHOLD to unity above it. */
function noiseGateLaw(settings: Settings): DynamicsLaw {
  if (!isIn(settings, 'gate')) return outLaw('NG IS OUT: THE SIGNAL PASSES');
  const threshold = numberOf(settings, 'thld_db', -10) + PANEL_ZERO;
  const shut = 10 ** (-Math.abs(numberOf(settings, 'atten_db', 40)) / 20);
  const reduction = (level: number) => -20 * Math.log10(shut + (1 - shut) / (1 + Math.exp(-(level - threshold) * 0.75)));
  return makeLaw({ floor: -80, meterRange: 48, reduction, marks: [{ label: 'GATE', level: threshold }], notes: ['THE DETECTOR HEARS ABOVE 80 Hz'] });
}

/** The M467E expander: under THRESHOLD each decibel down is RATIO decibels down, never more than RANGE. */
function expanderLaw(settings: Settings): DynamicsLaw {
  if (!isIn(settings, 'insert')) return outLaw('EXP IS OUT: THE SIGNAL PASSES');
  const threshold = numberOf(settings, 'thld_db', -45), ratio = numberOf(settings, 'ratio', 2), range = numberOf(settings, 'range_db', 30);
  return makeLaw({ floor: -80, meterRange: 48, reduction: (level) => (level >= threshold ? 0 : Math.min(range, (ratio - 1) * (threshold - level))), marks: [{ label: 'EXP', level: threshold }] });
}

/** The M466R: the power over WINDOW stays on THRESHOLD. */
function rootMeanSquareLimiterLaw(settings: Settings): DynamicsLaw {
  if (!isIn(settings, 'insert')) return outLaw('IN IS OUT: THE SIGNAL PASSES');
  const threshold = numberOf(settings, 'thld_db', -10);
  return makeLaw({ axis: 'dBFS RMS', reduction: (level) => Math.max(0, level - threshold), marks: [{ label: 'LIMIT', level: threshold }] });
}

/** The M406L leveler: it rides the short-term loudness to TARGET, by the MAXIMUM GAIN knob at most. Under GATE the gain holds. */
function levelerLaw(settings: Settings): DynamicsLaw {
  if (!isIn(settings, 'insert')) return outLaw('IN IS OUT: THE SIGNAL PASSES');
  const target = numberOf(settings, 'target_lufs', -23), most = numberOf(settings, 'max_gain_db', 15), gate = numberOf(settings, 'gate_lufs', -50);
  return makeLaw({
    axis: 'LUFS', floor: -60, reduction: (level) => (level < gate ? 0 : -Math.max(-most, Math.min(most, target - level))),
    marks: [{ label: 'GATE', level: gate }, { label: 'TARGET', level: target }], notes: ['BELOW GATE THE GAIN HOLDS WHERE IT WAS'],
  });
}

/** The M466X: a limiter for each band (THRESHOLD, MAKE-UP), then CEILING on the sum. */
function multibandLaw(settings: Settings): DynamicsLaw {
  if (!isIn(settings, 'insert')) return outLaw('IN IS OUT: THE SIGNAL PASSES');
  const ceiling = numberOf(settings, 'ceiling_dbtp', -1), bands = numberOf(settings, 'bands', 3);
  const curves = Array.from({ length: bands }, (_, band) => {
    const number = band + 1, bypassed = settings[`bypass_${number}`] === true;
    const threshold = numberOf(settings, `threshold_${number}_db`, -12), makeup = numberOf(settings, `makeup_${number}_db`, 0);
    return { label: `BAND ${number}`, output: (level: number) => Math.min(ceiling, bypassed ? level : Math.min(level, threshold) + makeup) };
  });
  return makeLaw({ curves, reduction: () => 0, hasPoint: false, marks: [], notes: ['ONE LINE FOR EACH BAND, A TONE IN THAT BAND ALONE', 'THE TAP REPORTS NO LEVEL OF A BAND: NO POINT'] });
}

/** The law of each model; null for a module with no level law. */
const LAWS: Record<string, (settings: Settings) => DynamicsLaw> = {
  M466: (settings) => compressorLimiterLaw(settings, { compressor: settings.comp !== false, limiter: settings.lim !== false, deEsser: settings.de_ess === true, makeup: false }, { threshold: -10, slope: 2 }),
  M466C: (settings) => compressorLimiterLaw(settings, { compressor: true, limiter: false, deEsser: false, makeup: true }, { threshold: -10, slope: 2 }),
  M466D: (settings) => compressorLimiterLaw(settings, { compressor: true, limiter: false, deEsser: true, makeup: true }, { threshold: -12, slope: 5 }),
  M466L: (settings) => (settings.tp === true ? truePeakLaw(settings) : compressorLimiterLaw(settings, { compressor: false, limiter: true, deEsser: false, makeup: true }, { threshold: -10, slope: 2 })),
  M406B: deEssingCompressorLaw,
  M406K: mccurdyCompressorLaw,
  M467: noiseGateLaw,
  M467E: expanderLaw,
  M466R: rootMeanSquareLimiterLaw,
  M406L: levelerLaw,
  M466X: multibandLaw,
};

/** Gives the gain law of `model` (without its copy number) at `settings`, or null. */
export const dynamicsLaw = (model: string, settings: Settings): DynamicsLaw | null => LAWS[model]?.(settings) ?? null;

/** The side of the square transfer plot, in its own units. */
export const PLOT_SIZE = 240;
/** Where an input level stands across the plot. */
export const plotAcross = (law: DynamicsLaw, level: number): number => ((level - law.floor) / (law.top - law.floor)) * PLOT_SIZE;
/** Where an output level stands on the plot; a level past the plot stays on its edge. */
export const plotUp = (law: DynamicsLaw, level: number): number => PLOT_SIZE - plotAcross(law, Math.min(law.top, Math.max(law.floor, level)));

/** Gives the drawn line of one curve of the law: an SVG (Scalable Vector Graphics) path with a point each half decibel. */
export function curvePath(law: DynamicsLaw, output: (level: number) => number): string {
  const count = Math.round((law.top - law.floor) * 2) + 1;
  return Array.from({ length: count }, (_, point) => {
    const level = law.floor + point / 2;
    return `${point ? 'L' : 'M'}${plotAcross(law, level).toFixed(1)} ${plotUp(law, output(level)).toFixed(1)}`;
  }).join('');
}

/** What GET /api/racks says of a module, as far as the chart reads it. */
export interface LiveModule {
  on: boolean;
  settings: Settings;
  meters: Record<string, unknown>;
  in_dbfs: number[];
  key?: string;
  'key_db'?: number;
  key_dbfs?: number[];
  sidechain?: { on: boolean } | null;
}

/** One bar of the gain reduction meter: a compressor grows upward, an expander or gate (or a lift) downward. */
export interface Bar { label: string; value: number; down: boolean }

/** What a module does now. */
export interface Reading {
  /** '' when the numbers are real and current; else why there is none. */
  state: '' | 'NO TAP' | 'NO SOURCE' | 'MODULE IS OFF' | 'NO SIGNAL';
  /** What the detector hears, on the axis of the law. */
  detector: number | null;
  /** True: the detector hears the KEY, not the programme. */
  keyed: boolean;
  bars: Bar[];
  /** The operating point on the chart. */
  point: { input: number; output: number } | null;
}

const meterNumber = (meters: Record<string, unknown>, key: string): number | null => (typeof meters[key] === 'number' ? (meters[key] as number) : null);

/** The meters that say what is taken off, for each model: [label, key, downward]. */
function barKeys(model: string, settings: Settings): [string, string[], boolean][] {
  switch (model) {
    case 'M466': return [['COMP / LIM', ['comp_gr_db', 'lim_gr_db'], false]];
    case 'M466C': case 'M466D': return [['COMP', ['comp_gr_db'], false]];
    case 'M466L': return [['LIM', [settings.tp === true ? 'gr_db' : 'lim_gr_db'], false]];
    case 'M467': return [['GATE', ['atten_db'], true]];
    case 'M467E': return [['EXP', ['gr_db'], true]];
    case 'M466X': return [...Array.from({ length: numberOf(settings, 'bands', 3) }, (_, band): [string, string[], boolean] => [`${band + 1}`, [`gr_db_${band + 1}`], false]), ['CEIL', ['gr_db'], false]];
    default: return [['COMP', ['gr_db'], false]];
  }
}

/** Gives the bars of the gain reduction meter from the module's live meters. A meter that is not there gives no bar. */
function barsOf(model: string, live: LiveModule): Bar[] {
  if (model === 'M406L') {
    const gain = meterNumber(live.meters, 'gain_db');
    return gain === null ? [] : [{ label: 'CUT', value: Math.max(0, -gain), down: false }, { label: 'LIFT', value: Math.max(0, gain), down: true }];
  }
  return barKeys(model, live.settings).flatMap(([label, keys, down]) => {
    const values = keys.map((key) => meterNumber(live.meters, key)).filter((value): value is number => value !== null);
    return values.length ? [{ label, value: values.reduce((sum, value) => sum + value, 0), down }] : [];
  });
}

/** Silence as the Tap says it (−120 dBFS). */
const SILENCE = -119;
const loudest = (levels: number[] | undefined): number | null => (levels?.length && Math.max(...levels) > SILENCE ? Math.max(...levels) : null);

/** Gives what the detector of `model` hears now, on the axis of its law: its own meter where it has one, else the levels of the Tap. */
function detectorOf(model: string, live: LiveModule): { level: number | null; keyed: boolean } {
  const ownMeter = ({ M466R: 'rms_db', M406L: 'in_lufs', M467E: 'env_db' } as Record<string, string>)[model];
  if (ownMeter) {
    const level = meterNumber(live.meters, ownMeter);
    return { level: level !== null && level > SILENCE ? level : null, keyed: false };
  }
  // The Tap's KEY levels are what the detector hears: a KEY flow, a KEY level of its own, or a sidechain filter.
  const external = !!live.key;
  if (external || live.sidechain?.on || (live['key_db'] ?? 0) !== 0) {
    const level = loudest(live.key_dbfs);
    if (level !== null) return { level, keyed: external };
  }
  const programme = loudest(live.in_dbfs);
  return { level: programme === null ? null : programme + numberOf(live.settings, 'pre_gain_db', 0), keyed: false };
}

/** Gives what the module does now. `online`: the Tap answers. `live`: the module, when it receives a source. */
export function dynamicsReading(model: string, law: DynamicsLaw, online: boolean, live: LiveModule | null): Reading {
  const none = (state: Reading['state']): Reading => ({ state, detector: null, keyed: false, bars: [], point: null });
  if (!online) return none('NO TAP');
  if (!live) return none('NO SOURCE');
  if (!live.on) return none('MODULE IS OFF');
  const { level, keyed } = detectorOf(model, live), bars = barsOf(model, live);
  if (level === null) return { state: 'NO SIGNAL', detector: null, keyed, bars, point: null };
  // the output now: the gain that does not move, less what the module says it takes off (a lift is a negative bar)
  const taken = bars.reduce((sum, bar) => sum + (bar.label === 'LIFT' ? -bar.value : bar.value), 0);
  return { state: '', detector: level, keyed, bars, point: law.hasPoint && bars.length ? { input: level, output: level + law.linearGain - taken } : null };
}
