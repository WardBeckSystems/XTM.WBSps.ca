#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-lab-library.mjs: every model of the instrument library (github.com/LikeDotAudio/APK.plugin.instruments.VISA.*, the
 * command files of the lab host) has its bucket on the LAB TEST BENCH (user, 2027-01-02: "be 100% certain all these are
 * here to be used").
 *
 *   kinds     each of the 185 models, and the names that instruments give themselves, is of its kind
 *   buckets   each kind has its bucket, and the bucket its front panel
 *   language  an instrument that does not speak SCPI (Standard Commands for Programmable Instruments) fills its main values
 *
 * With the library on this computer it also finds a model there that the list here does not have.
 *
 * Usage: node tools/check-lab-library.mjs   Exit 1 on any fault.
 */
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { build } from 'rolldown';

/** The models of the library, by the bucket they belong in. */
const LIBRARY = {
  'FREQUENCY COUNTER': ["53131A", "53132A", "53181A", "53210A", "53220A", "53230A"],
  'DATA LOGGER': ["34970A", "34972A", "34980A", "DAQ970A"],
  'MULTIMETER': ["2000", "34401A", "34410A", "34411A", "34420A", "34450A", "34460A", "34461A", "34465A", "34470A", "3458A", "DM3058", "DM3068", "DMM6500", "U1272A"],
  'AUDIO ANALYZER': ["HP_8903B", "Porta_one"],
  'FUNCTION GENERATOR': ["33120A", "33210A", "33220A", "33250A", "33509B", "33510B", "33511B", "33512B", "33519B", "33520B", "33521B", "33522B", "33611A", "33612A", "33619A", "33620A", "33621A", "33622A", "AFG1022", "AFG31000", "AFG3102", "DG1022Z", "DG4102", "DG812"],
  'LCR METER': ["4263A"],
  'ELECTRONIC LOAD': ["6060B", "6063B", "EL30000", "N3300A"],
  'OSCILLOSCOPE': ["54622D", "54641D", "DHO804", "DS1054Z", "DS1074Z", "DS1104Z Plus", "DS1104Z", "DS7014", "DSO9064A", "DSO9104A", "DSOS054A", "DSOS104A", "DSOX1102G", "DSOX2002A", "DSOX4024A", "HMO1002", "MDO3014", "MDO4000C", "MSO24", "MSO44", "MSO5074", "MSO54", "MSO64", "MSOX3014T", "MXO4", "RTB2002", "RTB2004", "RTH1002", "RTM3004", "TBS1052B", "TBS2000B", "TDS2024C", "Z204"],
  'DC POWER SUPPLY': ["6032A", "66000A", "66101A", "66102A", "66103A", "66104A", "6632B", "DP711", "DP832", "DP832A", "E3610A", "E3615A", "E3620A", "E36300 Series", "E3630A", "E3631A", "E3632A", "E3633A", "E3634A", "E3640A", "E3641A", "E3642A", "E3643A", "E3644A", "E3645A", "E3646A", "E3647A", "E3648A", "E3649A", "HMP2020", "HMP4040", "N6700C", "N6701C", "N6702C", "NGL200", "NGM200"],
  'SWITCH MATRIX': ["3235", "3235A"],
  'SOURCE METER': ["2400", "2410", "2420", "2425", "2430", "2450", "2460", "2461", "2601B", "2602B", "2611B", "2612B", "2635B", "2636B", "B2901A", "B2902A", "B2912A", "E5270B"],
  'SPECTRUM ANALYZER': ["8560A", "8560E", "8561E", "8562E", "8563E", "8564E", "8565E", "8566B", "8568B", "8590 Series", "DSA815-TG", "DSA832", "E4401B", "E4407B", "FPC1000", "FPC1500", "FSH4", "FSV3000", "HPE4411A", "N9000B", "N9010B", "N9020B", "N9030B", "N9040B", "N9340B", "N9342CN", "N9912A", "N9918A"],
  'RADIO TEST SET': ["8960", "E5515C", "E5515E", "Virtual_TestSet"],
  'NETWORK ANALYZER': ["8720ES", "8753E", "E5061B", "E5071C", "E8361C", "N5221B", "N5222B", "N5245B"],
};
/** What instruments of a series, or with their maker's word first, answer of themselves. */
const ANSWERS = {
  'SOURCE METER': ['MODEL 2400', 'Model 2602B'], 'MULTIMETER': ['MODEL DMM6500', 'HP3458A', 'MODEL 2000'], 'SPECTRUM ANALYZER': ['HP8560A', 'HP 8592L', 'E4411A', 'E4440A', 'FSV3013'],
  'DC POWER SUPPLY': ['E36312A', 'Agilent 6032A', 'NGM202'], 'ELECTRONIC LOAD': ['EL34143A'], 'FUNCTION GENERATOR': ['AFG31052'], 'OSCILLOSCOPE': ['TDS 2024C', 'DSO-X 2002A', 'MDO4104C', 'TBS2104B', 'MXO44'],
  'RADIO TEST SET': ['8960 Series 10 E5515C'], 'SWITCH MATRIX': ['HP3235'], 'RF SIGNAL GENERATOR': ['E4421A', 'N5171B'], 'AUDIO ANALYZER': ['8903B', 'UPV'], 'LOGIC ANALYZER': ['16802A'],
};

let bad = 0;
const check = (good, what) => { if (!good) { console.log(`FAIL ${what}`); bad++; } };
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const load = async (input) => {
  const out = await build({ input, write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);
};
const { deviceKind } = await load('src/app/bench-devices.ts');
const { INSTRUMENTS } = await load('SUB MODULE - Lab-Bench.WBSps.ca/web/lab-panel-tables.ts');

const titles = Object.values(INSTRUMENTS).map(({ title }) => title);
let models = 0;
for (const list of [LIBRARY, ANSWERS]) for (const [kind, names] of Object.entries(list)) {
  check(titles.includes(kind), `${kind} has no front panel`);
  for (const model of names) { models++; check(deviceKind({ model }) === kind, `${model} is taken for ${deviceKind({ model })}, not ${kind}`); }
}
// answers as the makers' manuals write them, with the name of the question taken off by the lab host
const { HEADLINES, headlineShown } = await load('SUB MODULE - Lab-Bench.WBSps.ca/web/lab-headlines.ts');
const SPOKEN = {
  'HP 8560A|SPECTRUM ANALYZER': [['CF?', '300000000', 'CENTER', '300 MHz'], ['SP?', '1000000', 'SPAN', '1 MHz'], ['RB?', '10000', 'RESOLUTION BANDWIDTH', '10 kHz'], ['MKF?', '300100000', 'MARKER 1 AT', '300.1 MHz']],
  'HP 3458A|MULTIMETER': [['FUNC?', ' 1, 10', 'FUNCTION', 'DC V'], ['TRIG SGL', '1.25000E+00', 'READING', '1.25']],
  'HP 6032A|DC POWER SUPPLY': [['VOUT?', '12.500', 'VOLTS', '12.5 V'], ['IOUT?', '1.250', 'AMPS', '1.25 A'], ['VSET?', '12.500', 'SET VOLTS', '12.5 V']],
  'N6700C|DC POWER SUPPLY': [['MEASure:VOLTage? (@1)', '5.0E0', 'VOLTS', '5 V'], ['VOLTage? (@1)', '5.0E0', 'SET VOLTS', '5 V']],
  'HP 8753E|NETWORK ANALYZER': [['STAR?', '3.0E+04', 'START', '30 kHz'], ['STOP?', '3.0E+09', 'STOP', '3 GHz']],
  'TDS2024C|OSCILLOSCOPE': [['HORizontal:MAIn:SCAle?', '5.0E-4', 'TIME / DIV', '500 µs'], ['CH1:SCAle?', '2.0E0', 'CH 1 / DIV', '2 V']],
  '2602B|SOURCE METER': [['print(smua.measure.v())', '1.50000e+00', 'VOLTS', '1.5 V'], ['print(smua.source.output)', '1.00000e+00', 'OUTPUT', 'ON']],
  '3235|SWITCH MATRIX': [['ID? 600', '34506 Matrix', 'SLOT 6', '34506 Matrix']],
  '8903B|AUDIO ANALYZER': [['T3', '+01234E-05', 'RESULT 1', '0.01234']],
};
for (const [name, answers] of Object.entries(SPOKEN)) {
  const kind = name.split('|')[1], readings = answers.map(([question, value]) => ({ group: question, name: question, question, value }));
  for (const [question, , legend, wanted] of answers) {
    const shown = headlineShown(readings, HEADLINES[kind].find(([found]) => found === legend)).words;
    check(shown === wanted, `${name}: ${legend} from ${question} shows ${shown}, not ${wanted}`);
  }
}
const installed = join(homedir(), '.config/test-equipment-host/visa');
const known = new Set(Object.values(LIBRARY).flat());
if (existsSync(installed)) for (const family of readdirSync(installed)) for (const model of readdirSync(join(installed, family))) {
  if (existsSync(join(installed, family, model, `${model}.api.json`))) check(known.has(model), `${family}/${model} is in the library and not in this check`);
}
console.log(bad ? `${bad} faults` : `ok: ${known.size} models of the library and ${models - known.size} names that instruments give themselves, each in its bucket`);
process.exit(bad ? 1 : 0);
