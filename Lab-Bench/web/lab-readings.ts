/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What a bench category's bucket shows once instruments of its kind are connected (user, 2026-12-24: "run all the nabs
 * and gets and try and draw the data on the screen buckets", "map them to display this"): a screen for each instrument,
 * its headline values large, its front panel's keys and knobs set from what was read (lab-panel.ts), and every value
 * below, from the lab host's snapshot.
 *
 * A snapshot is taken again while the screen shows, and each screen says how old its values are (issue 293). The age
 * counts from the asking, so it never makes a value look newer than it is; a snapshot found already running has no known
 * asking, and its age is not given. SCPI is Standard Commands for Programmable Instruments.
 */
import { allDevices, deviceKind, deviceName, slotOf, type BenchDevice } from '../../src/app/bench-devices';
import './lab-bench.css';
import { panelHtml } from './lab-panel';
import { escapeMarkup } from '../../src/core/escape-markup';

/** The host's API (Application Programming Interface), on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
const POLL_MILLISECONDS = 2000;
/** The wait after a snapshot ends before the next is asked. */
const REFRESH_MILLISECONDS = 30_000;
/** Screen divisions of an oscilloscope, across and up. */
const DIVISIONS_ACROSS = 10, DIVISIONS_UP = 8;

interface Reading { group: string; name: string; question: string; value: string }
interface Snapshot { running: boolean; done: number; total: number; readings: Reading[]; stopped?: string }
/** One headline: its legend, the questions whose answer it shows (the first that was answered), and its unit. An answer
 *  to a question after the first is a reading that the instrument took before this snapshot. */
type Headline = [string, RegExp | RegExp[], string];

/** The question each value answers is matched, in its short or long spelling. */
const HEADLINES: Record<string, Headline[]> = {
  'DC POWER SUPPLY': [['VOLTS', /^:?MEAS[A-Z]*:VOLT/, 'V'], ['AMPS', /^:?MEAS[A-Z]*:CURR/, 'A'], ['SET VOLTS', /^:?(SOUR[A-Z]*:)?VOLT[A-Z]*\?/, 'V'], ['SET AMPS', /^:?(SOUR[A-Z]*:)?CURR[A-Z]*\?/, 'A'], ['OUTPUT', /^:?OUTP[A-Z]*(:STAT[A-Z]*)?\?/, '']],
  // the standard SCPI (Standard Commands for Programmable Instruments) questions of a radio frequency generator; not yet tried on one
  'RF SIGNAL GENERATOR': [['CARRIER', /^:?(SOUR[A-Z]*\d*:)?FREQ[A-Z]*(:CW|:FIX[A-Z]*)?\?/, 'Hz'], ['LEVEL', /^:?(SOUR[A-Z]*\d*:)?POW[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?(:AMPL[A-Z]*)?\?/, 'dBm'], ['MODULATION', /^:?OUTP[A-Z]*\d*:MOD[A-Z]*(:STAT[A-Z]*)?\?/, ''], ['OUTPUT', /^:?OUTP[A-Z]*\d*(:STAT[A-Z]*)?\?/, '']],
  'ELECTRONIC LOAD': [['VOLTS', /^:?MEAS[A-Z]*:VOLT/, 'V'], ['AMPS', /^:?MEAS[A-Z]*:CURR/, 'A'], ['WATTS', /^:?MEAS[A-Z]*:POW/, 'W'], ['MODE', /^:?MODE\?/, ''], ['INPUT', /^:?INP[A-Z]*(:STAT[A-Z]*)?\?/, '']],
  'FUNCTION GENERATOR': [['SHAPE', /^:?FUNC[A-Z]*\?/, ''], ['FREQUENCY', /^:?FREQ[A-Z]*\?/, 'Hz'], ['AMPLITUDE', /^:?VOLT[A-Z]*\?/, 'V'], ['OFFSET', /^:?VOLT[A-Z]*:OFFS/, 'V'], ['OUTPUT', /^:?OUTP[A-Z]*\?/, '']],
  'OSCILLOSCOPE': [['TIME / DIV', /^:?TIM[A-Z]*:SCAL/, 's'], ['CH 1 / DIV', /^:?CHAN[A-Z]*1:SCAL/, 'V'], ['CH 2 / DIV', /^:?CHAN[A-Z]*2:SCAL/, 'V'], ['V PP', /^:?MEAS[A-Z]*:VPP/, 'V'], ['FREQUENCY', /^:?MEAS[A-Z]*:FREQ/, 'Hz'], ['TRIGGER', /^:?TRIG[A-Z]*:MODE/, '']],
  'LCR METER': [['PRIMARY', /^:?CALC[A-Z]*1:FORM/, ''], ['SECONDARY', /^:?CALC[A-Z]*2:FORM/, ''], ['TEST FREQUENCY', /^:?SOUR[A-Z]*:FREQ/, 'Hz'], ['TEST LEVEL', /^:?SOUR[A-Z]*:VOLT/, 'V']],
  // READ? comes first: the host asks the FETCh? group before the ones that read, so that answer is an earlier reading
  'MULTIMETER': [['FUNCTION', /^:?(SENS[A-Z]*:)?FUNC[A-Z]*\?/, ''], ['CONFIGURATION', /^:?CONF[A-Z]*\?/, ''], ['READING', [/^:?READ\?/, /^:?(FETC[A-Z]*|DATA)\?/], ''], ['TERMINALS', /^:?ROUT[A-Z]*:TERM/, '']],
  // a counter's MEASure questions set it up anew, so the host's snapshot leaves them out
  'FREQUENCY COUNTER': [['READING', [/^:?READ\?/, /^:?FETC[A-Z]*\?/], '']],
  'SPECTRUM ANALYZER': [['CENTER', /^:?(SENS[A-Z]*:)?FREQ[A-Z]*:CENT[A-Z]*\?/, 'Hz'], ['SPAN', /^:?(SENS[A-Z]*:)?FREQ[A-Z]*:SPAN\?/, 'Hz'],
    ['RESOLUTION BANDWIDTH', /^:?(SENS[A-Z]*:)?(BAND|BWID)[A-Z]*(:RES[A-Z]*)?\?/, 'Hz'], ['REFERENCE LEVEL', /^:?DISP[A-Z]*:.*RLEV[A-Z]*\?/, ''],
    ['MARKER 1 AT', /^:?CALC[A-Z]*:MARK[A-Z]*1:X\?/, 'Hz'], ['MARKER 1 LEVEL', /^:?CALC[A-Z]*:MARK[A-Z]*1:Y\?/, '']],
  'NETWORK ANALYZER': [['START', /^:?SENS[A-Z]*\d*:FREQ[A-Z]*:STAR[A-Z]*\?/, 'Hz'], ['STOP', /^:?SENS[A-Z]*\d*:FREQ[A-Z]*:STOP\?/, 'Hz']],
};

/** A number as a meter shows it: six figures, its thousands taken into the unit's prefix. */
function shown(value: string, unit: string): string {
  const number = Number(value);
  if (value.trim() === '' || !Number.isFinite(number)) return value.replace(/^"|"$/g, '') || '—';
  if (Math.abs(number) >= 9.9e37) return 'OVER';
  if (!unit) return String(number);
  // dBm (decibels over one milliwatt) is a ratio: it takes no thousands prefix
  if (unit === 'dBm') return `${Number(number.toPrecision(4))} dBm`;
  const [scale, prefix] = ([[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']] as const).find(([size]) => Math.abs(number) >= size) ?? [1, ''];
  return `${Number((number / scale).toPrecision(4))} ${prefix}${unit}`;
}

/** The value a headline shows, or nothing when no question of its own was answered. */
function headlineValue(readings: Reading[], questions: RegExp | RegExp[]): Reading | undefined {
  for (const question of [questions].flat()) {
    const found = readings.find((reading) => question.test((reading.question || reading.name).toUpperCase()));
    if (found) return found;
  }
  return undefined;
}

/** Tells if a headline shows a reading from before the snapshot, as the question that takes a new one had no answer. */
const isEarlier = (readings: Reading[], questions: RegExp | RegExp[]): boolean =>
  Array.isArray(questions) && !headlineValue(readings, questions[0]!) && !!headlineValue(readings, questions);

/** The oscilloscope's waveform groups, `waveform_1` and on: the channel of one, else nothing. */
const waveformChannel = (reading: Reading): string | undefined =>
  /DATA\?$/i.test(reading.question) ? /^waveform_(\d)$/i.exec(reading.group)?.[1] : undefined;

/** The points of an answer in ASCII (American Standard Code for Information Interchange), its block header taken off. */
function waveformPoints(value: string): number[] {
  const header = /^#(\d)/.exec(value);
  const body = header ? value.slice(2 + Number(header[1])) : value;
  return body.split(',').filter((point) => point.trim() !== '').map(Number).filter(Number.isFinite);
}

/**
 * The graticule with a trace for each channel that sent its waveform. A channel is drawn at its own volts per division
 * and offset. `offsetSign` is 1 where the offset is the voltage at the centre of the screen, and -1 where it is how far
 * the trace is moved up (Rigol). One that did not say its volts per division is scaled to fit, and the screen says so.
 */
function traceHtml(readings: Reading[], offsetSign: number): string {
  const fitted: string[] = [];
  const traces = readings.flatMap((reading) => {
    const channel = waveformChannel(reading);
    const points = channel ? waveformPoints(reading.value) : [];
    if (points.length < 2) return [];
    const setting = (word: string): number => Number(headlineValue(readings, new RegExp(`^:?CHAN[A-Z]*${channel}:${word}[A-Z]*\\?`))?.value ?? NaN);
    let perDivision = setting('SCAL'), middle = offsetSign * setting('OFFS');
    if (!(perDivision > 0)) {
      const lowest = Math.min(...points), highest = Math.max(...points);
      perDivision = (highest - lowest) / (DIVISIONS_UP - 2) || 1;
      middle = (highest + lowest) / 2;
      fitted.push(`CH ${channel} SCALED TO FIT`);
    } else if (!Number.isFinite(middle)) middle = 0;
    const line = points.map((point, index) => {
      const across = index * DIVISIONS_ACROSS / (points.length - 1);
      const down = Math.min(DIVISIONS_UP, Math.max(0, DIVISIONS_UP / 2 - (point - middle) / perDivision));
      return `${Number(across.toFixed(3))},${Number(down.toFixed(3))}`;
    }).join(' ');
    return [`<polyline data-channel="${channel}" points="${line}" />`];
  });
  if (!traces.length) return '<div class="bench-trace-none">NO WAVEFORM</div>';
  const rules = [...Array.from({ length: DIVISIONS_ACROSS + 1 }, (_, column) => `M${column} 0V${DIVISIONS_UP}`),
    ...Array.from({ length: DIVISIONS_UP + 1 }, (_, row) => `M0 ${row}H${DIVISIONS_ACROSS}`)].join('');
  return `<svg viewBox="0 0 ${DIVISIONS_ACROSS} ${DIVISIONS_UP}" preserveAspectRatio="none" role="img" aria-label="Waveform"><path d="${rules}" />${traces.join('')}</svg>${
    fitted.length ? `<span>${fitted.join(' · ')}</span>` : ''}`;
}

/** How old a screen's values are, in words. */
function ageWords(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return seconds < 120 ? `READ ${seconds} S AGO` : `READ ${Math.floor(seconds / 60)} MIN AGO`;
}

/** What this screen knows of one instrument's snapshots. */
interface Followed {
  /** A snapshot is asked or seen running and its end has not been seen. */
  underWay: boolean;
  /** The time that snapshot was asked; nothing when this screen found it already running. */
  since: number | null;
  /** The askings the host has taken, to tell an answer that was sent for before one of them. */
  askings: number;
  /** The time the values shown were asked for; nothing when this screen does not know it. */
  taken: number | null;
  /** The time the last snapshot ended or the last asking failed. */
  settled: number;
  /** The values drawn, to draw again only when they differ. */
  drawn: string;
  complete: boolean;
}

/** The instruments of one category. */
export const devicesOfKind = (kind: string): BenchDevice[] => allDevices().filter((device) => deviceKind(device) === kind && ['scpi', 'vxi11', 'serial', 'usb', 'gpib'].includes(device.link));

/** Draws a screen for each instrument of `kind` on `stage`, takes a snapshot of each, and takes it again while the screen shows. */
export function mountReadings(stage: HTMLElement, kind: string): void {
  const devices = devicesOfKind(kind);
  stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay"><div class="bench-data">
    <div class="bench-data-head"><span>${escapeMarkup(kind)} · ${devices.length}</span><button type="button" class="wbs-key bench-key" data-read-all>READ ALL</button></div>
    ${devices.map((device) => `<section class="bench-card" data-device="${escapeMarkup(device.id)}">
      <button type="button" class="bench-open" data-open-slot="${slotOf(device.id)}">${escapeMarkup(deviceName(device))}</button>
      <div class="bench-heads">${(HEADLINES[kind] ?? []).map(([legend]) => `<div><span>${legend}</span><output>—</output><small hidden>EARLIER READING</small></div>`).join('')}</div>${
        kind === 'OSCILLOSCOPE' ? '<div class="bench-trace"><div class="bench-trace-none">NO WAVEFORM</div></div>' : ''}
      <div class="bench-panel">${panelHtml(kind, [], shown)}</div>
      <div class="bench-progress" role="status">NOT READ YET</div><div class="bench-age"></div><ul class="bench-values"></ul></section>`).join('')}</div></div>`;
  const card = (device: BenchDevice): HTMLElement => stage.querySelector<HTMLElement>(`[data-device="${CSS.escape(device.id)}"]`)!;
  const followed = new Map<string, Followed>(devices.map((device) => [device.id, { underWay: false, since: null, askings: 0, taken: null, settled: 0, drawn: '', complete: false }]));
  /** Instruments already asked for a snapshot by this face. */
  const asked = new Set<string>();
  const start = async (device: BenchDevice): Promise<void> => {
    const state = followed.get(device.id)!;
    const now = Date.now();
    const already = state.underWay;
    asked.add(device.id);
    try {
      const answer = await fetch(`${HOST}/instruments/${device.id}/snapshot`, { method: 'POST', headers: { 'X-Lab-Manager': '1' } });
      if (!answer.ok) { state.settled = now; return; }
      state.askings++;
      state.underWay = true;
      // one already under way when asked keeps what was known of it
      if (!already) state.since = Math.min(state.since ?? now, now);
    } catch { state.settled = now; }
  };
  const draw = (device: BenchDevice, snapshot: Snapshot): void => {
    const home = card(device);
    const state = followed.get(device.id)!;
    home.querySelector('.bench-progress')!.textContent = snapshot.running ? `READING ${snapshot.done} OF ${snapshot.total}` : snapshot.total ? `${snapshot.readings.length} VALUES${snapshot.stopped ? ` · ${snapshot.stopped.toUpperCase()}` : ''}` : 'NOT READ YET';
    // a snapshot under way starts empty: the whole one before it stays until the new one ends
    if (snapshot.running && state.complete) return;
    if (!snapshot.running && snapshot.total) state.complete = true;
    const drawn = JSON.stringify(snapshot.readings);
    if (state.drawn === drawn) return;
    state.drawn = drawn;
    (HEADLINES[kind] ?? []).forEach(([, questions, unit], index) => {
      const found = headlineValue(snapshot.readings, questions);
      home.querySelectorAll('.bench-heads output')[index]!.textContent = found ? shown(found.value, unit) : '—';
      home.querySelectorAll<HTMLElement>('.bench-heads small')[index]!.hidden = !isEarlier(snapshot.readings, questions);
    });
    const trace = home.querySelector('.bench-trace');
    if (trace) trace.innerHTML = traceHtml(snapshot.readings, /rigol/i.test(device.maker) ? -1 : 1);
    home.querySelector('.bench-panel')!.innerHTML = panelHtml(kind, snapshot.readings, shown);
    home.querySelector('.bench-values')!.innerHTML = snapshot.readings.map((reading) =>
      `<li title="${escapeMarkup(reading.group)}"><span>${escapeMarkup(reading.name || reading.group)}</span><b>${escapeMarkup(
        waveformChannel(reading) ? `${waveformPoints(reading.value).length} POINTS` : reading.value)}</b></li>`).join('');
  };
  const showAges = (): void => {
    for (const device of devices) {
      const { taken, complete } = followed.get(device.id)!;
      card(device).querySelector('.bench-age')!.textContent = !complete ? '' : taken === null ? 'AGE NOT KNOWN' : ageWords(Date.now() - taken);
    }
  };
  const poll = async (): Promise<void> => {
    for (const device of devices) {
      const state = followed.get(device.id)!;
      const { askings } = state;
      try {
        const snapshot = await (await fetch(`${HOST}/instruments/${device.id}/snapshot`, { cache: 'no-store' })).json() as Partial<Snapshot>;
        if (!snapshot.readings) { card(device).querySelector('.bench-progress')!.textContent = 'UPDATE THE HOST'; continue; }
        // sent for before a snapshot was taken, so it says nothing of that one
        if (state.askings !== askings) continue;
        if (snapshot.running) {
          state.underWay = true;
          asked.add(device.id);
        } else if (state.underWay) {
          state.taken = state.since;
          state.since = null;
          state.underWay = false;
          state.settled = Date.now();
        }
        draw(device, snapshot as Snapshot);
        // the first look takes a fresh one, as the host's last may be hours old; after that, one each refresh time
        if (!snapshot.running && !state.underWay && (!asked.has(device.id) || Date.now() - state.settled >= REFRESH_MILLISECONDS)) await start(device);
      } catch { card(device).querySelector('.bench-progress')!.textContent = 'NO LAB HOST ON THIS COMPUTER'; }
    }
  };
  stage.querySelector('[data-read-all]')!.addEventListener('click', () => void Promise.all(devices.map(start)).then(() => tick()));
  stage.querySelectorAll<HTMLElement>('[data-open-slot]').forEach((button) => button.addEventListener('click', () => document.getElementById(`btnViewbenchdevice${button.dataset.openSlot}`)?.click()));
  let reading = false;
  const tick = (): void => {
    if (stage.offsetParent === null || document.hidden) return;
    showAges();
    if (reading) return;
    reading = true;
    void poll().finally(() => { reading = false; showAges(); });
  };
  const marker = stage.querySelector('.bench-data')!;
  const timer = window.setInterval(() => { if (!marker.isConnected) window.clearInterval(timer); else tick(); }, POLL_MILLISECONDS);
  tick();
}
