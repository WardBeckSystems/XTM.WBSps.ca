/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The bench's map of cables: which port of which instrument goes where (user, 2026-12-24: "once it sees that it is an
 * instrument it should offer to map connections and test the known commands"). The person says what is cabled; nothing
 * is switched on to find out.
 */
import { allDevices, deviceKind, deviceName, type BenchDevice } from '../../src/app/bench-devices';

const STORE = 'xtm.bench.cables';
/** The far end that is no instrument. */
const UNDER_TEST = 'DEVICE UNDER TEST';

/** The front panel's ports of each kind of instrument; a gateway has none for signals. */
const PORTS: Record<string, string[]> = {
  'OSCILLOSCOPE': ['CHANNEL 1', 'CHANNEL 2', 'EXTERNAL TRIGGER'],
  'FUNCTION GENERATOR': ['OUTPUT', 'SYNC OUT', 'TRIGGER IN'],
  'RF SIGNAL GENERATOR': ['RF OUTPUT'],
  'SPECTRUM ANALYZER': ['RF INPUT'],
  'MULTIMETER': ['INPUT'],
  'DC POWER SUPPLY': ['OUTPUT 1', 'OUTPUT 2', 'OUTPUT 3'],
  'ELECTRONIC LOAD': ['INPUT'],
  'LCR METER': ['TEST TERMINALS'],
  'FREQUENCY COUNTER': ['CHANNEL 1', 'CHANNEL 2'],
  'NETWORK ANALYZER': ['PORT 1', 'PORT 2'],
  'GPIB GATEWAY': [],
};
/** A supply module of the 66000A mainframe has one output. */
export const portsOf = (device: BenchDevice): string[] => /^661[0-9]{2}/.test(device.model) ? ['OUTPUT'] : PORTS[deviceKind(device)] ?? ['INPUT', 'OUTPUT'];

/** One end of a cable: the instrument and its port, or the device under test. */
const end = (device: BenchDevice, port: string): string => `${device.id}|${port}`;

/** Each cabled port, with the port at its far end; a cable is kept from both ends. */
function read(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}') as Record<string, string>; } catch { return {}; }
}

/** Cables `port` of `device` to `far` ('' takes the cable out). A port holds one cable. */
export function connect(device: BenchDevice, port: string, far: string): void {
  const cables = read(), near = end(device, port);
  for (const [from, to] of Object.entries(cables)) if (from === near || to === near || (far !== UNDER_TEST && (from === far || to === far))) delete cables[from];
  if (far) { cables[near] = far; if (far !== UNDER_TEST) cables[far] = near; }
  try { localStorage.setItem(STORE, JSON.stringify(cables)); } catch { /* private window: the map lasts this visit */ }
}

export const farEnd = (device: BenchDevice, port: string): string => read()[end(device, port)] ?? '';

/** Every end a port of `device` can be cabled to: the other instruments' ports, and the device under test. */
export function farChoices(device: BenchDevice): { value: string; words: string }[] {
  return [{ value: UNDER_TEST, words: UNDER_TEST }, ...allDevices().filter((other) => other.id !== device.id)
    .flatMap((other) => portsOf(other).map((port) => ({ value: end(other, port), words: `${deviceName(other)} · ${port}` })))];
}
