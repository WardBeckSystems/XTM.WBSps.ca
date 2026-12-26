/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What a bench category's bucket shows once instruments of its kind are connected (user, 2026-12-24: "run all the nabs
 * and gets and try and draw the data on the screen buckets", "map them to display this"): a screen for each instrument,
 * its headline values large and every value below, from the lab host's snapshot.
 */
import { allDevices, deviceKind, deviceName, slotOf, type BenchDevice } from '../../src/app/bench-devices';
import './lab-bench.css';

/** The host's API (Application Programming Interface), on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
const POLL_MILLISECONDS = 2000;

interface Reading { group: string; name: string; question: string; value: string }
interface Snapshot { running: boolean; done: number; total: number; readings: Reading[]; stopped?: string }
/** One headline: its legend, the question whose answer it shows, and its unit. */
type Headline = [string, RegExp, string];

/** The question each value answers is matched, in its short or long spelling. */
const HEADLINES: Record<string, Headline[]> = {
  'DC POWER SUPPLY': [['VOLTS', /^:?MEAS[A-Z]*:VOLT/, 'V'], ['AMPS', /^:?MEAS[A-Z]*:CURR/, 'A'], ['SET VOLTS', /^:?(SOUR[A-Z]*:)?VOLT[A-Z]*\?/, 'V'], ['SET AMPS', /^:?(SOUR[A-Z]*:)?CURR[A-Z]*\?/, 'A'], ['OUTPUT', /^:?OUTP[A-Z]*\?/, '']],
  'ELECTRONIC LOAD': [['VOLTS', /^:?MEAS[A-Z]*:VOLT/, 'V'], ['AMPS', /^:?MEAS[A-Z]*:CURR/, 'A'], ['WATTS', /^:?MEAS[A-Z]*:POW/, 'W'], ['MODE', /^:?MODE\?/, ''], ['INPUT', /^:?INP[A-Z]*\?/, '']],
  'FUNCTION GENERATOR': [['SHAPE', /^:?FUNC[A-Z]*\?/, ''], ['FREQUENCY', /^:?FREQ[A-Z]*\?/, 'Hz'], ['AMPLITUDE', /^:?VOLT[A-Z]*\?/, 'V'], ['OFFSET', /^:?VOLT[A-Z]*:OFFS/, 'V'], ['OUTPUT', /^:?OUTP[A-Z]*\?/, '']],
  'OSCILLOSCOPE': [['TIME / DIV', /^:?TIM[A-Z]*:SCAL/, 's'], ['CH 1 / DIV', /^:?CHAN[A-Z]*1:SCAL/, 'V'], ['CH 2 / DIV', /^:?CHAN[A-Z]*2:SCAL/, 'V'], ['V PP', /^:?MEAS[A-Z]*:VPP/, 'V'], ['FREQUENCY', /^:?MEAS[A-Z]*:FREQ/, 'Hz'], ['TRIGGER', /^:?TRIG[A-Z]*:MODE/, '']],
  'LCR METER': [['PRIMARY', /^:?CALC[A-Z]*1:FORM/, ''], ['SECONDARY', /^:?CALC[A-Z]*2:FORM/, ''], ['TEST FREQUENCY', /^:?SOUR[A-Z]*:FREQ/, 'Hz'], ['TEST LEVEL', /^:?SOUR[A-Z]*:VOLT/, 'V']],
  'MULTIMETER': [['FUNCTION', /^:?(SENS[A-Z]*:)?FUNC[A-Z]*\?/, ''], ['CONFIGURATION', /^:?CONF[A-Z]*\?/, ''], ['READING', /^:?(READ|FETC[A-Z]*|DATA)\?/, ''], ['TERMINALS', /^:?ROUT[A-Z]*:TERM/, '']],
};

const escapeText = (value: string): string => value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
/** A number as a meter shows it: six figures, its thousands taken into the unit's prefix. */
function shown(value: string, unit: string): string {
  const number = Number(value);
  if (value.trim() === '' || !Number.isFinite(number)) return value.replace(/^"|"$/g, '') || '—';
  if (Math.abs(number) >= 9.9e37) return 'OVER';
  if (!unit) return String(number);
  const [scale, prefix] = ([[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']] as const).find(([size]) => Math.abs(number) >= size) ?? [1, ''];
  return `${Number((number / scale).toPrecision(4))} ${prefix}${unit}`;
}

/** The instruments of one category. */
export const devicesOfKind = (kind: string): BenchDevice[] => allDevices().filter((device) => deviceKind(device) === kind && ['scpi', 'vxi11', 'serial'].includes(device.link));

/** Draws a screen for each instrument of `kind` on `stage`, takes a first snapshot of each, and follows it. */
export function mountReadings(stage: HTMLElement, kind: string): void {
  const devices = devicesOfKind(kind);
  stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay"><div class="bench-data">
    <div class="bench-data-head"><span>${escapeText(kind)} · ${devices.length}</span><button type="button" class="wbs-key bench-key" data-read-all>READ ALL</button></div>
    ${devices.map((device) => `<section class="bench-card" data-device="${escapeText(device.id)}">
      <button type="button" class="bench-open" data-open-slot="${slotOf(device.id)}">${escapeText(deviceName(device))}</button>
      <div class="bench-heads">${(HEADLINES[kind] ?? []).map(([legend]) => `<div><span>${legend}</span><output>—</output></div>`).join('')}</div>
      <div class="bench-progress" role="status">NOT READ YET</div><ul class="bench-values"></ul></section>`).join('')}</div></div>`;
  const card = (device: BenchDevice): HTMLElement => stage.querySelector<HTMLElement>(`[data-device="${CSS.escape(device.id)}"]`)!;
  const start = (device: BenchDevice): Promise<unknown> => fetch(`${HOST}/instruments/${device.id}/snapshot`, { method: 'POST', headers: { 'X-Lab-Manager': '1' } });
  const drawn = new Map<string, number>();
  const draw = (device: BenchDevice, snapshot: Snapshot): void => {
    const home = card(device);
    home.querySelector('.bench-progress')!.textContent = snapshot.running ? `READING ${snapshot.done} OF ${snapshot.total}` : snapshot.total ? `${snapshot.readings.length} VALUES${snapshot.stopped ? ` · ${snapshot.stopped.toUpperCase()}` : ''}` : 'NOT READ YET';
    if (drawn.get(device.id) === snapshot.readings.length) return;
    drawn.set(device.id, snapshot.readings.length);
    (HEADLINES[kind] ?? []).forEach(([, question, unit], index) => {
      const found = snapshot.readings.find((reading) => question.test((reading.question || reading.name).toUpperCase()));
      home.querySelectorAll('.bench-heads output')[index]!.textContent = found ? shown(found.value, unit) : '—';
    });
    home.querySelector('.bench-values')!.innerHTML = snapshot.readings.map((reading) =>
      `<li title="${escapeText(reading.group)}"><span>${escapeText(reading.name || reading.group)}</span><b>${escapeText(reading.value)}</b></li>`).join('');
  };
  /** Instruments already asked for a snapshot by this face. */
  const asked = new Set<string>();
  const poll = async (): Promise<void> => {
    for (const device of devices) {
      try {
        const snapshot = await (await fetch(`${HOST}/instruments/${device.id}/snapshot`, { cache: 'no-store' })).json() as Partial<Snapshot>;
        if (!snapshot.readings) { card(device).querySelector('.bench-progress')!.textContent = 'UPDATE THE HOST'; continue; }
        if (!snapshot.total && !asked.has(device.id)) { asked.add(device.id); await start(device); }
        draw(device, snapshot as Snapshot);
      } catch { card(device).querySelector('.bench-progress')!.textContent = 'NO LAB HOST ON THIS COMPUTER'; }
    }
  };
  stage.querySelector('[data-read-all]')!.addEventListener('click', () => { drawn.clear(); void Promise.all(devices.map(start)).then(poll); });
  stage.querySelectorAll<HTMLElement>('[data-open-slot]').forEach((button) => button.addEventListener('click', () => document.getElementById(`btnViewbenchdevice${button.dataset.openSlot}`)?.click()));
  let reading = false;
  const tick = (): void => {
    if (reading || stage.offsetParent === null || document.hidden) return;
    reading = true;
    void poll().finally(() => { reading = false; });
  };
  const marker = stage.querySelector('.bench-data')!;
  const timer = window.setInterval(() => { if (!marker.isConnected) window.clearInterval(timer); else tick(); }, POLL_MILLISECONDS);
  tick();
}
