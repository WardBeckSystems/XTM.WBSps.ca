/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LAB TEST BENCH buckets: one for each usual instrument of an electronics work bench, shown in every look
 * (user, 2026-12-31: "personalities, lap and video should be visible in all themes"; asked for first on 2026-12-24:
 * "I would like buckets for all the average electronics work bench test gear").
 *
 * The list here makes the footer keys and the stages; the faces (SUB MODULE - Lab-Bench.WBSps.ca/web) load the first time one shows.
 */
import { setKeyName } from './menu-key-name';
import { allDevices, deviceAt, deviceKind, deviceName, placeName, DEVICE_SLOTS, DEVICES_CHANGED, type BenchDevice } from './bench-devices';
import { LAB_CHANNEL, type LabMessage } from '../core/lab-channel';
import { foldNamed } from './menu-folds';
import { mountLater } from './lazy-mount';

/** The name of the footer group. */
export const BENCH_GROUP = 'LAB TEST BENCH';

/** One bench bucket: its mode id, its key's name, what the instrument does. */
export const BENCH_BUCKETS = [
  // the bench's host first (user, 2026-12-24: "there needs to be a lab manager bucket"): SUB MODULE - Lab-Bench.WBSps.ca/web/lab-manager.ts
  { id: 'manager', name: 'LAB MANAGER', does: 'the docker containers of the instruments; what is on USB, Ethernet and GPIB (General Purpose Interface Bus)' },
  // user, 2027-01-02: "an IP (Internet Protocol) address range and port scanner": SUB MODULE - Lab-Bench.WBSps.ca/web/lab-network.ts
  { id: 'scanner', name: 'NETWORK SCANNER', does: 'the devices of an IP (Internet Protocol) address range, and their open ports' },
  { id: 'scope', name: 'OSCILLOSCOPE', does: 'voltage against time: four channels, time base, trigger, measure' },
  { id: 'spectrum', name: 'SPECTRUM ANALYZER', does: 'level against frequency: span, bandwidth, markers, tracking generator' },
  { id: 'multimeter', name: 'MULTIMETER', does: 'bench DMM: volts, amps, ohms, continuity, diode, capacitance and more' },
  { id: 'function', name: 'FUNCTION GENERATOR', does: 'waveforms: sine, square, ramp, pulse, noise, arbitrary; sweep, burst, modulation' },
  { id: 'signal', name: 'RF SIGNAL GENERATOR', does: 'a carrier with modulation and sweep' },
  { id: 'supply', name: 'DC POWER SUPPLY', does: 'three outputs, constant voltage or current, protection, tracking' },
  { id: 'load', name: 'ELECTRONIC LOAD', does: 'a load at constant current, voltage, resistance or power' },
  { id: 'impedance', name: 'LCR METER', does: 'inductance, capacitance and resistance at a test frequency' },
  { id: 'logic', name: 'LOGIC ANALYZER', does: 'digital lines against time, with protocol decode' },
  { id: 'counter', name: 'FREQUENCY COUNTER', does: 'frequency, period, ratio, time interval' },
  { id: 'audio', name: 'AUDIO ANALYZER', does: 'distortion, noise and response of audio gear' },
  { id: 'network', name: 'NETWORK ANALYZER', does: 'vector network analyzer: reflection and transmission of two ports' },
  // user, 2027-01-02, of the instrument library: "be 100% certain all these are here to be used"
  { id: 'logger', name: 'DATA LOGGER', does: 'scans many channels: volts, ohms, temperature' },
  { id: 'source', name: 'SOURCE METER', does: 'an SMU (source measure unit): gives volts or amps and measures the other' },
  { id: 'switch', name: 'SWITCH MATRIX', does: 'relay cards that route signals between instruments' },
  { id: 'testset', name: 'RADIO TEST SET', does: 'a base station and its measurements for a radio or a telephone' },
] as const;
export type BenchBucketId = (typeof BENCH_BUCKETS)[number]['id'];
/** The lower unit's mode of a bench bucket. */
export type BenchMode = `bench${BenchBucketId}` | `benchdevice${number}`;
export const benchMode = (id: BenchBucketId): BenchMode => `bench${id}`;
export const benchStageId = (id: BenchBucketId): string => `bench${id}Stage`;
/** The places of the connected instruments (bench-devices.ts). */
const DEVICE_PLACES = Array.from({ length: DEVICE_SLOTS }, (_, slot) => ({ slot, mode: `benchdevice${slot}` as BenchMode, stageId: `benchdevice${slot}Stage` }));
/** Every mode of the group, with its stage: the bench's own buckets, then the instruments. */
export const BENCH_STAGES: { mode: BenchMode; stageId: string }[] = [
  ...BENCH_BUCKETS.map((bucket) => ({ mode: benchMode(bucket.id), stageId: benchStageId(bucket.id) })), ...DEVICE_PLACES,
];

/** A category's bucket: its blank front panel until an instrument of the kind is listed, then their data screens. */
function mountCategory(stage: HTMLElement, bucket: (typeof BENCH_BUCKETS)[number], faces: typeof import('../../SUB MODULE - Lab-Bench.WBSps.ca/web')): void {
  let drawn: string | null = null;
  const draw = (): void => {
    void import('../../SUB MODULE - Lab-Bench.WBSps.ca/web/lab-readings').then((readings) => {
      // each connected instrument is asked from now on, also one whose screen does not show
      readings.collectAll();
      const listed = readings.devicesOfKind(bucket.name).map((device) => device.id).join();
      if (listed === drawn) return;
      drawn = listed;
      if (listed) readings.mountReadings(stage, bucket.name);
      else if (bucket.id !== 'manager' && bucket.id !== 'scanner') faces.mount(stage, bucket.id);
    });
  };
  window.addEventListener(DEVICES_CHANGED, draw);
  draw();
}

/** The automation records the instruments too: when its editor says that it listens, this window asks them (src/core/lab-channel.ts). */
function listenForAutomation(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const line = new BroadcastChannel(LAB_CHANNEL);
  line.onmessage = ({ data }: MessageEvent<LabMessage>) => {
    if (data.kind === 'listening' && allDevices().length) void import('../../SUB MODULE - Lab-Bench.WBSps.ca/web/lab-readings').then((readings) => readings.answerListener(data.all));
  };
  // in a test on Node.js the line does not keep the process running
  (line as { unref?: () => void }).unref?.();
}

/** What an instrument's key says: under its kind in the menu, the kind is not said again. */
const keyWords = (device: BenchDevice): string => (BENCH_BUCKETS.some((bucket) => bucket.name === deviceKind(device)) ? placeName(device) : deviceName(device)).toLowerCase();

/**
 * Puts the keys of the found instruments in the menu under their kind (user, 2027-01-02: "these should be sub elements as
 * they are found so scopes should contain scopes"): a fold holds the front panel's key and a key for each instrument.
 * A kind with no instrument keeps its plain key, and an instrument of no bucket stays in the list.
 */
function foldInstruments(): void {
  const list = document.getElementById(`btnView${benchMode('manager')}`)?.closest('.fv-group-list');
  if (!list) return;
  const opened = list.querySelector<HTMLElement>('.menu-fold[open]')?.dataset.kind;
  const old = [...list.querySelectorAll('.menu-fold')];
  const keyOf = (mode: BenchMode) => list.querySelector<HTMLElement>(`[data-view="${mode}"]`);
  // each key goes back to its own place first: a fold can go away with its instruments
  for (const { mode } of BENCH_STAGES) { const key = keyOf(mode); if (key) list.append(key); }
  for (const fold of old) fold.remove();
  for (const bucket of BENCH_BUCKETS) {
    const key = keyOf(benchMode(bucket.id));
    const found = DEVICE_PLACES.filter(({ slot }) => { const device = deviceAt(slot); return !!device && deviceKind(device) === bucket.name; });
    if (!key || !found.length) continue;
    const fold = foldNamed(list, `${bucket.name} (${found.length})`);
    fold.dataset.kind = bucket.id;
    fold.open = opened === bucket.id;
    key.before(fold);
    fold.append(key, ...found.map(({ mode }) => keyOf(mode)!));
  }
}

/** A rack that shows a place whose instrument left the list goes to LAB MANAGER, or the second rack to its next view. */
function leaveEmptyPlace(key: HTMLElement): void {
  if (key.classList.contains('active')) { document.getElementById(`btnView${benchMode('manager')}`)?.click(); return; }
  const first = document.querySelector<HTMLElement>('#footerViewMenu [data-view].active')?.dataset.view;
  if (key.classList.contains('active-b') && first) (window as unknown as { setLowerUnitMode?: (view: string) => void }).setLowerUnitMode?.(first);
}

/** A place's key and stage, put in the page as a bench bucket's are; the key shows while an instrument holds the place. */
function initialiseDevicePlaces(keys: HTMLElement | null, stages: HTMLElement | null): void {
  const load = () => import('../../SUB MODULE - Lab-Bench.WBSps.ca/web/lab-device');
  for (const place of DEVICE_PLACES) {
    if (!keys || !stages || document.getElementById(place.stageId)) continue;
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'footer-view-btn bench-view-btn';
    key.id = `btnView${place.mode}`;
    key.dataset.view = place.mode;
    key.setAttribute('role', 'menuitemradio');
    key.setAttribute('aria-checked', 'false');
    keys.appendChild(key);
    const stage = document.createElement('div');
    stage.className = 'meter-unit routing-unit video-unit bench-unit';
    stage.id = place.stageId;
    stage.style.display = 'none';
    stages.appendChild(stage);
    mountLater(stage, () => load().then((face) => face.mount(stage, place.slot)), load);
    const show = (): void => {
      const device = deviceAt(place.slot);
      // out of every list, the steps and the search too (user, 2027-01-02: "exclude it from the list of instruments then")
      key.hidden = !device;
      key.toggleAttribute('data-unused', !device);
      key.title = device ? `${device.maker} ${device.model} (LAB TEST BENCH)` : '';
      key.dataset.does = device ? `${device.maker} ${device.model}` : '';
      key.dataset.findMore = device ? deviceKind(device) : '';
      setKeyName(key, device ? keyWords(device) : '');
      if (!device) leaveEmptyPlace(key);
    };
    window.addEventListener(DEVICES_CHANGED, show);
    show();
  }
}

/** Puts each bench bucket's stage and footer key in the page, and mounts the face the first time it shows. */
export function initialiseBenchBuckets(): void {
  const stageAfter = document.getElementById('cbcStage');
  const keyAfter = document.getElementById('btnViewCbc');
  const load = () => import('../../SUB MODULE - Lab-Bench.WBSps.ca/web');
  /** The buckets of the lab host: no instrument of their kind replaces their face. */
  const hostFaces: Partial<Record<BenchBucketId, () => Promise<{ mount: (stage: HTMLElement) => void }>>> = {
    manager: () => import('../../SUB MODULE - Lab-Bench.WBSps.ca/web/lab-manager'),
    scanner: () => import('../../SUB MODULE - Lab-Bench.WBSps.ca/web/lab-network'),
  };
  for (const bucket of BENCH_BUCKETS) {
    if (keyAfter && !document.getElementById(`btnView${benchMode(bucket.id)}`)) {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'footer-view-btn bench-view-btn';
      key.id = `btnView${benchMode(bucket.id)}`;
      key.dataset.view = benchMode(bucket.id);
      key.setAttribute('role', 'menuitemradio');
      key.setAttribute('aria-checked', 'false');
      key.title = `${bucket.name}: ${bucket.does} (LAB TEST BENCH)`;
      key.dataset.does = bucket.does;
      key.innerHTML = '<span class="footer-view-led"></span><span class="footer-view-name"></span>';
      key.querySelector('.footer-view-name')!.textContent = bucket.name.toLowerCase();
      keyAfter.parentElement!.appendChild(key);
    }
    if (stageAfter && !document.getElementById(benchStageId(bucket.id))) {
      const stage = document.createElement('div');
      stage.className = 'meter-unit routing-unit video-unit bench-unit';
      stage.id = benchStageId(bucket.id);
      stage.style.display = 'none';
      stageAfter.parentElement!.appendChild(stage);
      const hostFace = hostFaces[bucket.id];
      if (hostFace) mountLater(stage, () => hostFace().then((face) => face.mount(stage)), hostFace);
      else mountLater(stage, () => load().then((faces) => mountCategory(stage, bucket, faces)), load);
    }
  }
  initialiseDevicePlaces(keyAfter?.parentElement ?? null, stageAfter?.parentElement ?? null);
  listenForAutomation();
  window.addEventListener(DEVICES_CHANGED, foldInstruments);
  foldInstruments();
  // the menu makes its groups after this: the keys fold when the page has settled
  setTimeout(foldInstruments, 0);
}
