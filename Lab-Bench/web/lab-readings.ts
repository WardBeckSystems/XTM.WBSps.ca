/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What a bench category's bucket shows once instruments of its kind are connected (user, 2026-12-24: "run all the nabs
 * and gets and try and draw the data on the screen buckets", "map them to display this"): a screen for each instrument,
 * its identity, its headline values large (lab-headlines.ts), its picture (lab-traces.ts), its front panel's keys and
 * knobs set from what was read (lab-panel.ts), and every value below, from the lab host's snapshot.
 *
 * Queries only: nothing here changes a setting of an instrument, and no key of a screen sends one (issue 293).
 *
 * A snapshot is taken again while the screen shows, and each screen says how old its values are (issue 293). The age
 * counts from the asking, so it never makes a value look newer than it is; a snapshot found already running has no known
 * asking, and its age is not given.
 *
 * What the screen asks by itself is the host's steady snapshot: only the questions that leave the instrument as it is.
 * A question that changes what the instrument does (which waveform it sends, its measurement source, a reading that
 * starts a measurement) is asked only when a person presses READ ALL, and its value is marked. A host too old for the
 * steady snapshot is asked nothing by the timer.
 */
import { allDevices, deviceKinds, deviceName, slotOf, type BenchDevice } from '../../src/app/bench-devices';
import './lab-bench.css';
import { HEADLINES, headlineShown, shown, type Reading } from './lab-headlines';
import { panelHtml } from './lab-panel';
import { emptyPicture, hasPicture, pictureHtml, waveformChannel, waveformPoints } from './lab-traces';
import { escapeMarkup } from '../../src/core/escape-markup';

/** The host's API (Application Programming Interface), on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
const POLL_MILLISECONDS = 2000;
/** The wait after a snapshot ends before the next is asked. */
const REFRESH_MILLISECONDS = 30_000;
/** What a screen says when the host has no steady snapshot. */
const OLD_HOST = 'UPDATE THE HOST FOR THE TIMED REFRESH · PRESS READ ALL';

interface Snapshot { running: boolean; done: number; total: number; readings: Reading[]; stopped?: string }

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
  /** The host answered that it has no steady snapshot: the timer asks it nothing. */
  oldHost: boolean;
}

/** The instruments of one category. */
export const devicesOfKind = (kind: string): BenchDevice[] => allDevices().filter((device) => deviceKinds(device).includes(kind) && ['scpi', 'vxi11', 'serial', 'usb', 'gpib'].includes(device.link));

/** Who the instrument says it is, under its name: maker, serial number, firmware. */
const identityWords = (device: BenchDevice): string => [device.maker, device.serial && `SERIAL ${device.serial}`, device.firmware && `FIRMWARE ${device.firmware}`].filter(Boolean).join(' · ');

/** Draws a screen for each instrument of `kind` on `stage`, takes a snapshot of each, and takes it again while the screen shows. */
export function mountReadings(stage: HTMLElement, kind: string): void {
  const devices = devicesOfKind(kind);
  stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay"><div class="bench-data">
    <div class="bench-data-head"><span>${escapeMarkup(kind)} · ${devices.length}</span><button type="button" class="wbs-key bench-key" data-read-all title="READ ALL asks every question, also those that change what the instrument does">READ ALL</button>
      <small class="bench-note">THE TIMER ASKS ONLY WHAT CHANGES NOTHING · READ ALL ASKS EVERYTHING · NOTHING IS SET</small></div>
    ${devices.map((device) => `<section class="bench-card" data-device="${escapeMarkup(device.id)}">
      <button type="button" class="bench-open" data-open-slot="${slotOf(device.id)}">${escapeMarkup(deviceName(device))}</button>
      <div class="bench-identity">${escapeMarkup(identityWords(device))}</div>
      <div class="bench-heads">${(HEADLINES[kind] ?? []).map(([legend]) => `<div><span>${legend}</span><output>—</output><small hidden></small></div>`).join('')}</div>${
        hasPicture(kind) ? `<div class="bench-trace">${emptyPicture(kind)}</div>` : ''}
      <div class="bench-panel">${panelHtml(kind, [], shown)}</div>
      <div class="bench-progress" role="status">NOT READ YET</div><div class="bench-age"></div><ul class="bench-values"></ul></section>`).join('')}</div></div>`;
  const card = (device: BenchDevice): HTMLElement => stage.querySelector<HTMLElement>(`[data-device="${CSS.escape(device.id)}"]`)!;
  const followed = new Map<string, Followed>(devices.map((device) => [device.id, { underWay: false, since: null, askings: 0, taken: null, settled: 0, drawn: '', complete: false, oldHost: false }]));
  /** Instruments already asked for a snapshot by this face. */
  const asked = new Set<string>();
  /** Asks the host for a snapshot: the `whole` one on a person's press, the steady one by the timer. */
  const start = async (device: BenchDevice, whole: boolean): Promise<void> => {
    const state = followed.get(device.id)!;
    const now = Date.now();
    const already = state.underWay;
    asked.add(device.id);
    try {
      const answer = await fetch(`${HOST}/instruments/${device.id}/snapshot${whole ? '' : '/steady'}`, { method: 'POST', headers: { 'X-Lab-Manager': '1' } });
      // a host from before the steady snapshot has no such address
      if (!whole && answer.status === 404) state.oldHost = true;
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
    (HEADLINES[kind] ?? []).forEach((headline, index) => {
      const { words, mark } = headlineShown(snapshot.readings, headline);
      home.querySelectorAll('.bench-heads output')[index]!.textContent = words;
      const small = home.querySelectorAll<HTMLElement>('.bench-heads small')[index]!;
      small.textContent = mark;
      small.hidden = !mark;
    });
    const trace = home.querySelector('.bench-trace');
    if (trace) trace.innerHTML = pictureHtml(kind, snapshot.readings, device.maker);
    home.querySelector('.bench-panel')!.innerHTML = panelHtml(kind, snapshot.readings, shown);
    home.querySelector('.bench-values')!.innerHTML = snapshot.readings.map((reading) =>
      `<li title="${escapeMarkup(reading.group)}${reading.held ? ' · held from the last press' : reading.changes ? ' · read on a press' : ''}"${reading.changes ? ' class="bench-pressed"' : ''}><span>${escapeMarkup(reading.name || reading.group)}</span><b>${escapeMarkup(
        waveformChannel(reading) || waveformPoints(reading.value).length > 8 ? `${waveformPoints(reading.value).length} POINTS` : reading.value)}</b></li>`).join('');
  };
  const showAges = (): void => {
    for (const device of devices) {
      const { taken, complete, oldHost } = followed.get(device.id)!;
      const age = !complete ? '' : taken === null ? 'AGE NOT KNOWN' : ageWords(Date.now() - taken);
      card(device).querySelector('.bench-age')!.textContent = [age, oldHost ? OLD_HOST : ''].filter(Boolean).join(' · ');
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
        // the first look takes a fresh one, as the host's last may be hours old; after that, one each refresh time:
        // always the steady one, which changes nothing of the instrument
        if (!snapshot.running && !state.underWay && !state.oldHost && (!asked.has(device.id) || Date.now() - state.settled >= REFRESH_MILLISECONDS)) await start(device, false);
      } catch { card(device).querySelector('.bench-progress')!.textContent = 'NO LAB HOST ON THIS COMPUTER'; }
    }
  };
  stage.querySelector('[data-read-all]')!.addEventListener('click', () => void Promise.all(devices.map((device) => start(device, true))).then(() => tick()));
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
