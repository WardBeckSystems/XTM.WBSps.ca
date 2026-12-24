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
}

export const DEVICE_SLOTS = 24;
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

export const deviceAt = (slot: number): BenchDevice | null => places[slot] ?? null;

/** The key's words: the model, and where it is (the GPIB address, or the last part of the network address). */
export const deviceName = (device: BenchDevice): string => {
  const where = device.through === 'GPIB' ? `GPIB ${device.device.split(',')[1]}` : device.through === 'LAN' ? `.${device.host.split('.')[3]}` : device.through;
  return `${device.model} · ${where}`;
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
