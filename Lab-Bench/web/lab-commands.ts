/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** The known commands of each model: queries only, so that a test reads the instrument and changes no setting. */

/** IEEE (Institute of Electrical and Electronics Engineers) 488.2 and SCPI (Standard Commands for Programmable Instruments). */
const COMMON = ['*IDN?', '*STB?', '*ESR?', '*OPC?', 'SYST:ERR?'];
const BY_MODEL: [RegExp, string[]][] = [
  [/^33(210|220|250)/, ['SYST:VERS?', 'FUNC?', 'FREQ?', 'VOLT?', 'VOLT:OFFS?', 'OUTP?', 'OUTP:LOAD?']],
  [/^546[0-9]{2}/, [':TIMEBASE:SCALE?', ':CHANNEL1:SCALE?', ':CHANNEL1:DISPLAY?', ':CHANNEL2:SCALE?', ':CHANNEL2:DISPLAY?', ':TRIGGER:MODE?', ':ACQUIRE:TYPE?']],
  [/^661[0-9]{2}/, ['VOLTAGE?', 'CURRENT?', 'OUTPUT?', 'MEASURE:VOLTAGE?', 'MEASURE:CURRENT?']],
  [/^606[03]/, ['MODE?', 'INPUT?', 'CURRENT?', 'VOLTAGE?', 'RESISTANCE?', 'MEASURE:VOLTAGE?', 'MEASURE:CURRENT?']],
  [/^4263/, [':SOURCE:FREQUENCY?', ':SOURCE:VOLTAGE?', ':CALCULATE1:FORMAT?', ':CALCULATE2:FORMAT?', ':TRIGGER:SOURCE?']],
];
export const knownQueries = (model: string): string[] => [...COMMON, ...(BY_MODEL.find(([pattern]) => pattern.test(model.toUpperCase()))?.[1] ?? [])];
