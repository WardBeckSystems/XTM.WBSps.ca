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
  [/^(DSO|MSO|TDS|DPO|MDO|DS[0-9]|546[0-9]{2}|548[0-9]{2})/, 'OSCILLOSCOPE'],
  [/^(33[0-9]{3}|AFG|DG[0-9])/, 'FUNCTION GENERATOR'],
  [/^(E44[0-9]{2}[BC]|N90|N93[0-9]{2}|FSV|DSA[0-9]|RSA)/, 'SPECTRUM ANALYZER'],
  [/^(3440|3441|3446|DMM|2000|2100)/, 'MULTIMETER'],
  [/^(E36|E364|N57|N67|66[0-9]{2}|DP[0-9])/, 'DC POWER SUPPLY'],
  [/^(N33|6060|6063|DL[0-9])/, 'ELECTRONIC LOAD'],
  [/^(4263|4284|4285|E498)/, 'LCR METER'],
  [/^(532[0-9]{2}|531[0-9]{2})/, 'FREQUENCY COUNTER'],
  [/^(E44[0-9]{2}A$|E82|N51|SMB|SMA)/, 'RF SIGNAL GENERATOR'],
  [/^(E50[0-9]{2}|8753|N52)/, 'NETWORK ANALYZER'],
  // the logic analyzers that stand alone: the Keysight 16800 and 16900 frames and the Tektronix TLA
  [/^(16[89][0-9]{2}|TLA[0-9])/, 'LOGIC ANALYZER'],
  // the Rohde & Schwarz UPV, UPP and UPL, the HP and Keysight 8903, and the Audio Precision APx, System Two and ATS
  [/^(UPV|UPP|UPL|(HP_?)?8903|U8903|APX[0-9]|SYS-?2[0-9]{3}|ATS-?[12])/, 'AUDIO ANALYZER'],
  [/^(E5810)/, 'GPIB GATEWAY'],
  [/^SPACENAVIGATOR/, '3D MOUSE'],
];
/** The oscilloscopes with digital channels: an MSO (Mixed Signal Oscilloscope) or MDO (Mixed Domain Oscilloscope), and the HP 546xxD. */
const MIXED_SIGNAL = /^(MSO|MDO|546[0-9]{2}D)/;
export const deviceKind = (device: BenchDevice): string => KINDS.find(([model]) => model.test(device.model.toUpperCase()))?.[1] ?? 'INSTRUMENT';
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
