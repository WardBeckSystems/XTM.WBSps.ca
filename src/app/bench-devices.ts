/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A bucket for each connected instrument (user, 2026-12-24: "it should create a Bucket per connected device").
 *
 * The footer and the stages are made once at launch, so there is a fixed count of places. An instrument of the lab host
 * takes a place and keeps it; its key shows while the host lists it. The last list is kept, so the keys are there at the
 * next launch with no call to the host.
 */

/** One instrument as the lab host lists it. */
export interface BenchDevice {
  id: string; maker: string; model: string; serial: string; firmware: string;
  host: string; link: string; device: string; through: string;
  /** The number of a serial port, and the person's own name for its adapter. */
  port?: number; alias?: string;
  /** A person named its model at the host: the instrument cannot say it. */
  named?: boolean;
  /** The scans since it last answered: 0 or nothing is found. */
  missed?: number;
  /** A person gave its address: the host keeps it, found or not, until it is told to forget it. */
  manual?: boolean;
  /** Why it did not answer, in the host's words. */
  error?: string;
}

/** The lamp of an instrument in a list: green while found, yellow after one scan missed it, red after more. */
export const lampOf = (device: BenchDevice): string => !device.missed ? 'found' : device.missed === 1 ? 'missed' : 'gone';

export const DEVICE_SLOTS = 32;
/** Sent on `window` after the list changes: the device faces draw again. */
export const DEVICES_CHANGED = 'xtm-bench-devices';
const STORE = 'xtm.bench.devices';

let places: (BenchDevice | null)[] = read();

function read(): (BenchDevice | null)[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '[]') as (BenchDevice | null)[];
    return Array.from({ length: DEVICE_SLOTS }, (_, slot) => saved[slot] ?? null);
  } catch { return Array.from({ length: DEVICE_SLOTS }, () => null); }
}

export const allDevices = (): BenchDevice[] => places.filter((placed): placed is BenchDevice => !!placed);
export const deviceAt = (slot: number): BenchDevice | null => places[slot] ?? null;

/** What a model is. The names are the bench's own buckets' (bench-buckets.ts), so an instrument reads as one of them. */
const KINDS: [RegExp, string][] = [
  // the 8960 radio test set answers `8960 Series 10 E5515C`
  [/^(8960|E5515|VIRTUAL_TESTSET)/, 'RADIO TEST SET'],
  // the HP 8903, the Audio Precision Portable One, APx, System Two and ATS, and the Rohde & Schwarz UPV, UPP and UPL
  [/^(UPV|UPP|UPL|8903|U8903|PORTA|APX[0-9]|SYS-?2[0-9]{3}|ATS-?[12])/, 'AUDIO ANALYZER'],
  [/^(DSO|DSA?OZ|DSA?Z|Z204|MSO|MXO|TDS|TBS|DPO|MDO|LPD|DS[0-9]|DHO|HMO|RTB|RTH|RTM|RTO|RTE|546[0-9]{2}|548[0-9]{2})/, 'OSCILLOSCOPE'],
  // before the generators: the E4401 to E4411 (ESA) and the E4440 to E4448 (PSA) are analyzers, whatever letter ends them
  [/^(E44(0[1-9]|11|4[0-9])|E44[0-9]{2}[BC]|N90|N93[0-9]{2}|N99[0-9]{2}|FSV|FSH|FPC|DSA[0-9]|RSA|85[679][0-9])/, 'SPECTRUM ANALYZER'],
  [/^(33[0-9]{3}|AFG|DG[0-9])/, 'FUNCTION GENERATOR'],
  [/^(344[0-9]{2}|3458|DMM|DM30|U12[0-9]{2}|2000|2100)/, 'MULTIMETER'],
  [/^(E36|E364|N57|N67|60[1-3][0-9]A|66[0-9]{2}|DP[0-9]|HMP|NGL|NGM)/, 'DC POWER SUPPLY'],
  [/^(N33|EL3|6060|6063|DL[0-9])/, 'ELECTRONIC LOAD'],
  [/^(4263|4284|4285|E498)/, 'LCR METER'],
  [/^(532[0-9]{2}|531[0-9]{2})/, 'FREQUENCY COUNTER'],
  [/^(E44[0-9]{2}A$|E82|N51|SMB|SMA)/, 'RF SIGNAL GENERATOR'],
  [/^(E50[0-9]{2}|E836|87[0-9]{2}|N52)/, 'NETWORK ANALYZER'],
  [/^(349[0-9]{2}|DAQ)/, 'DATA LOGGER'],
  [/^(24[0-9]{2}|26[0-9]{2}[AB]?$|B29[0-9]{2}|E52[67][0-9])/, 'SOURCE METER'],
  [/^3235/, 'SWITCH MATRIX'],
  // the logic analyzers that stand alone: the Keysight 16800 and 16900 frames and the Tektronix TLA
  [/^(16[89][0-9]{2}|TLA[0-9])/, 'LOGIC ANALYZER'],
  [/^(E5810)/, 'GPIB GATEWAY'],
  [/^SPACENAVIGATOR/, '3D MOUSE'],
];
/** The model with no word of its maker before it, as the lab host's names.rs takes it: `2400` of `MODEL 2400`, `8560A` of `HP8560A`. */
const bareModel = (model: string): string => model.trim().toUpperCase().replace(/^MODEL[ _-]*/, '').replace(/^(HEWLETT-PACKARD|AGILENT|KEYSIGHT|HP)[ _-]*(?=E?[0-9])/, '');
/** The oscilloscopes with digital channels: an MSO (Mixed Signal Oscilloscope) or MDO (Mixed Domain Oscilloscope), and the HP 546xxD. */
const MIXED_SIGNAL = /^(MSO|MDO|546[0-9]{2}D)/;
export const deviceKind = (device: BenchDevice): string => KINDS.find(([model]) => model.test(bareModel(device.model)))?.[1] ?? 'INSTRUMENT';
/** Every bucket an instrument shows in: its kind, and LOGIC ANALYZER too for an oscilloscope with digital channels. */
export const deviceKinds = (device: BenchDevice): string[] => {
  const kind = deviceKind(device);
  return kind === 'OSCILLOSCOPE' && MIXED_SIGNAL.test(device.model.toUpperCase()) ? [kind, 'LOGIC ANALYZER'] : [kind];
};
/** The place an instrument holds: -1 when it has none. */
export const slotOf = (id: string): number => places.findIndex((placed) => placed?.id === id);

/** The key's words: the model, and where it is (the GPIB address, or the last part of the network address). */
export const deviceName = (device: BenchDevice): string => `${deviceKind(device)} · ${placeName(device)}`;
/** The name without its kind, for a list that names the kind already. */
export const placeName = (device: BenchDevice): string => {
  const where = device.alias ? device.alias : device.through === 'SERIAL' ? `SERIAL ${device.port}` : device.through === 'GPIB' ? `GPIB ${device.device.split(',').slice(1).join('.')}` : device.link === 'gpib' ? device.device.toUpperCase().replace(':', ' ').replace(':', '.')
    : device.through === 'LAN' ? (/^\d+\.\d+\.\d+\.\d+$/.test(device.host) ? `.${device.host.split('.')[3]}` : device.host) : device.through;
  return `${device.model || 'NOT IDENTIFIED'} · ${where}`;
};

/** Takes the host's list: an instrument keeps its place, a new one takes a free place. */
export function takeDevices(devices: BenchDevice[]): void {
  const next: (BenchDevice | null)[] = places.map((placed) => devices.find((device) => device.id === placed?.id) ?? null);
  for (const device of devices) {
    const free = next.indexOf(null);
    if (free >= 0 && !next.some((placed) => placed?.id === device.id)) next[free] = device;
  }
  if (JSON.stringify(next) === JSON.stringify(places)) return;
  places = next;
  try { localStorage.setItem(STORE, JSON.stringify(places)); } catch { /* private window: the list lasts this visit */ }
  window.dispatchEvent(new Event(DEVICES_CHANGED));
}
