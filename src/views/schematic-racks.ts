/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The rack sheets of the SCHEMATIC: each rack status from the TAP, made into a Mixer for the console drawing.
 *
 * Why a separate file: this file knows the status of each rack (FADERS, SUMMING, PRE-MIX, AUTOFADER, A566, inserts,
 * RECORDER, places). schematic-mixer.ts draws the result. Users: schematic-sheet-list.ts (through schematic-sheets.ts)
 * and schematic-intercom.ts (the control helpers).
 */

import { cut, decibelText, peak, fraction, type JsonObject } from './schematic-ink';
import type { Control, Bus, Strip, Mixer } from './schematic-mixer';
import { positionName, positionTaped } from './schematic-routing';

// ───────────────────────── Each rack, from its status ─────────────────────────

/**
 * Gives the label of a strip from its masking tape (the tape store of the rack, masking-tape.ts `<prefix>.tapes`).
 *
 * Why: what the user wrote on the tape has priority over the label. The sheet writes it in red ballpoint (user,
 * 2026-12-10: "the MASKING TAPE name should show up in red ink", "BIC pen").
 */
export const taped = (prefix: string, id: string, label?: string): { label?: string; tape?: boolean } => {
  let tapeName = '';
  try { tapeName = String(JSON.parse(localStorage.getItem(`${prefix}.tapes`) || '{}')[id] ?? '').trim(); } catch { /* A private window has no localStorage. */ }
  return tapeName ? { label: tapeName, tape: true } : { label };
};
/** Gives a knob control with its wiper between low and high. */
export const pot = (key: string, setting: number, low = -60, high = 10, unit = 'dB'): Control => ({ kind: 'pot', key, value: unit === 'dB' ? decibelText(setting) : `${typeof setting === 'number' ? +setting.toFixed(2) : setting}${unit ? ` ${unit}` : ''}`, fraction: fraction(typeof setting === 'number' ? setting : low, low, high) });
/** Gives a key control (TRUE = closed). */
export const keySwitch = (key: string, on: unknown): Control => ({ kind: 'sw', key, value: on ? 'TRUE' : 'FALSE', on: !!on });
/** Gives a selector control. */
export const selector = (key: string, setting: unknown): Control => ({ kind: 'sel', key, value: String(setting ?? '—') });
/** Gives a value that is read back. */
export const readBack = (key: string, setting: string): Control => ({ kind: 'val', key, value: setting });

/** Gives the FADERS rack: ten M470F, the M477 master, SUB 1-8 and the M479 `AUX` 1-4. */
export function fadersMixer(answer: JsonObject): Mixer {
  const channels: JsonObject[] = answer.channels ?? [];
  const buses = rackBuses(answer, true);
  return {
    api: '/api/faders', head: 'FADERS · TEN M470F (1-8 MONO, 9-10 STEREO) · M477 MASTER · SUB 1-8 (TO THE SUMMING M473s) · M479 AUX 1-4', buses,
    strips: channels.map((channel) => ({
      title: `CH ${channel.ch}${channel.stereo ? ' ST' : ''}`, label: channel.label, flow: channel.flow ?? '', body: `{ch: ${channel.ch}}`, pan: 10,
      controls: [pot('sens_db', channel.sens_db, -15, 15), keySwitch(`filt ${channel.filt_module ?? ''}`.trim(), channel.filt), keySwitch(`comp ${channel.comp_module ?? ''}`.trim(), channel.comp), pot('level_db', channel.level_db), pot('pan', channel.pan, -1, 1, ''), keySwitch('on', channel.on), keySwitch('solo', channel.solo)],
      assign: [{ on: !!channel.m1 }, { on: !!channel.m2 }, ...(channel.subs ?? []).map((assigned: boolean) => ({ on: !!assigned })),
        ...(channel.aux ?? []).map((auxiliary: JsonObject) => ({ on: !!auxiliary.on && auxiliary.level_db > -60, text: decibelText(auxiliary.level_db), takenBeforeFader: !!auxiliary.pre }))],
      dbfs: peak(channel.dbfs),
    })),
    foot: 'AUX SENDS: POST {ch, aux: 1…4, level_db?, pre?, on?}; EACH A PRE / POST SELECTOR (PRE TAPPED ABOVE THE LEVEL POT), THE LEVEL WRITTEN AT THE CROSSING. A PRE SEND IS CUT BY CH ON, AND BY THE PRE RULE OF ITS M479: POST {aux_master, pre_rule}.',
  };
}

/**
 * Gives the output buses of the faders: the M477 master (its two pairs), the SUB buses (`subs`: only for the M470Fs)
 * to the M473s of the SUMMING tab, and the four `AUX` buses through the M479 (each with its LEVEL and ON, after the sum).
 *
 * Why: the user asked for it (user, 2026-12-09: "master bus outputs are M477 and M479 now").
 */
/** The words of the PRE rule of an M479 (Faders rust/src/before_fader_rule.rs, XTM (Ward-Beck XTM console) #433); the rule of the start has none. */
const BEFORE_FADER_RULE_WORDS: Record<string, string> = { cut_when_closed: 'PRE SENDS ALSO CUT WHILE THE FADER IS CLOSED', cut_when_open: 'PRE SENDS ALSO CUT WHILE THE FADER IS OPEN' };

function rackBuses(answer: JsonObject, subs: boolean): Bus[] {
  const outputs: JsonObject[] = answer.outs ?? [];
  const outOf = (bus: string, busNumber: number) => outputs.find((output) => output.bus === bus && output.n === busNumber)?.flow;
  const am: JsonObject[] = answer.aux_masters ?? [];
  return [
    { name: 'M477 MASTER 1', flow: answer.buses?.master?.flow, controls: [], dbfs: peak(answer.buses?.master?.dbfs) },
    { name: 'M477 MASTER 2', flow: answer.buses?.master?.flow, also: '(THE SAME MASTER, ITS 2ND PAIR)', controls: [] },
    ...(subs ? Array.from({ length: 8 }, (_, subIndex) => ({ name: `SUB ${subIndex + 1}`, flow: outOf('sub', subIndex + 1) ?? `${answer.buses?.sub?.flow ?? 'wbs-faders-sub'} CH ${subIndex + 1}`, also: '→ SUMMING M473', controls: [] as Control[], dbfs: peak(answer.buses?.sub?.dbfs?.[subIndex]) })) : []),
    ...Array.from({ length: 8 }, (_, auxiliaryIndex) => ({ name: `M479 AUX ${auxiliaryIndex + 1}`, flow: outOf('aux', auxiliaryIndex + 1) ?? `${answer.buses?.aux?.flow ?? 'wbs-faders-aux'} CH ${auxiliaryIndex + 1}`, body: `{aux_master: ${auxiliaryIndex + 1}}`, also: BEFORE_FADER_RULE_WORDS[am[auxiliaryIndex]?.pre_rule],
      controls: [pot('level_db', am[auxiliaryIndex]?.level_db ?? 0), keySwitch('on', am[auxiliaryIndex]?.on ?? true)], dbfs: peak(answer.buses?.aux?.dbfs?.[auxiliaryIndex]) })),
  ];
}

/**
 * Gives the SUMMING rack: eight M473 sub groups. M473 n is wired directly from SUB n of the console, never out to the
 * network and back (user, 2026-12-09: "as direct as possible"). A flow sums in beside it at its FLOW input. The
 * groups go onto the M477 masters and the M479 auxes.
 */
export function summingMixer(answer: JsonObject): Mixer {
  const groups: JsonObject[] = answer.groups ?? [];
  return {
    api: '/api/faders', head: 'SUMMING · EIGHT M473 SUB GROUPS · ONTO THE M477 MASTER AND THE M479 AUX 1-4', buses: rackBuses(answer, false),
    strips: groups.map((group) => ({
      title: `M473 ${group.group}`, label: group.flow ? group.label : '', source: `SUB ${group.group}`, body: `{group: ${group.group}}`,
      controls: [{ ...readBack('+ flow', cut(group.flow || '—', 18)), feed: !!group.flow }, pot('level_db', group.level_db), keySwitch('on', group.on)],
      assign: [{ on: !!group.m1 }, { on: !!group.m2 }, ...(group.aux ?? []).map((auxiliary: JsonObject) => ({ on: !!auxiliary.on && auxiliary.level_db > -60, text: decibelText(auxiliary.level_db), takenBeforeFader: !!auxiliary.pre }))],
      dbfs: peak(group.dbfs),
    })),
    foot: 'M473 n IS WIRED STRAIGHT FROM SUB n (NEVER OVER THE NETWORK); + FLOW SUMS IN ANY FLOW OF ANY WIDTH BESIDE IT (THE PLACEMENT\'S MIX, A PRE-MIX BUS); M1 · M2 FOLD IT TO STEREO (ITU) ONTO THE MASTERS; ITS AUX SENDS OFF ITS MONO SUM.',
  };
}

/** Gives the PRE-MIX rack: two M457 4×2 pre-mixers and the M457A master A · B. */
export function premixMixer(answer: JsonObject): Mixer {
  const mixers: JsonObject[] = Object.values(answer.mixers ?? {});
  const strips: Strip[] = [];
  for (const premixer of mixers) {
    (premixer.inputs ?? []).forEach((input: JsonObject, inputIndex: number) => strips.push({
      title: `${premixer.id} IN ${inputIndex + 1}`, ...taped('xtm.premix', `${premixer.id}.${inputIndex + 1}`, input.label), flow: input.flow ?? '', body: `{id: "${premixer.id}", input: ${inputIndex + 1}}`,
      controls: [pot('sens_db', input.sens_db, -15, 15), pot('level_db', input.level_db)], assign: [{ on: !!input.a }, { on: !!input.b }], dbfs: peak(input.dbfs),
    }));
  }
  const master = answer.master ?? {};
  const bus = (busLetter: 'a' | 'b'): Bus => ({
    name: `BUS ${busLetter.toUpperCase()}`, flow: master[busLetter]?.out_flow, also: mixers.map((premixer) => premixer[`out_${busLetter}`]).join(' · '), body: `{id: "M457A", ch: "${busLetter}"}`,
    controls: [selector('source', master[busLetter]?.source === 'ext' ? `EXT` : 'MIX'), pot('level_db', master[busLetter]?.level_db ?? 0)], dbfs: peak(master[busLetter]?.dbfs),
  });
  return { api: '/api/premix', head: 'PRE-MIX · TWO M457 4×2 PRE-MIXERS · M457A MASTER A · B', strips, buses: [bus('a'), bus('b')],
    foot: 'EACH M457 ALSO OFFERS ITS OWN A · B (THE SECOND LINE AT EACH MASTER). M457A SOURCE EXT: POST {id:"M457A", ch, ext: flow}.' };
}

/** Gives the AUTOFADER rack: the POD16 stereo audio faders (P160). */
export function podsMixer(answer: JsonObject): Mixer {
  const pods: JsonObject[] = Object.values(answer.pods ?? {});
  return {
    api: '/api/pods', head: 'AUTOFADER · POD16 STEREO AUDIO FADERS (P160): IN 1 ⇄ IN 2, DUCKED BY A KEY', buses: [],
    strips: pods.map((pod) => ({
      title: pod.id, ...taped('xtm.p160', pod.id, pod.in1_label), flow: pod.in1 ?? '', body: `{id: "${pod.id}"}`, out: pod.out_flow, dbfs: peak(pod.out_dbfs),
      controls: [{ ...readBack('in2', cut(pod.in2 || '—', 18)), feed: !!pod.in2 }, selector('mode', pod.mode), keySwitch('manual', pod.manual), selector('select', pod.select),
        { kind: 'pot', key: 'fader', value: pod.fader === null || pod.fader === undefined ? 'AUTO' : String(+(+pod.fader).toFixed(2)), fraction: pod.fader ?? 0.5 },
        pot('time_s', pod.time_s, 0, 5, 's'),
        // OUT, the time of the input that falls (XTM (Ward-Beck XTM console) #446): 0 is "the same as IN". An older Tap does not give it, and then no pot stands here.
        ...(typeof pod.time_out_s === 'number' ? [{ ...pot('time_out_s', pod.time_out_s || pod.time_s, 0, 5, 's'), ...(pod.time_out_s ? {} : { value: '= IN' }) }] : []),
        keySwitch('duck', pod.duck), { ...readBack('duck_in', cut(pod.duck_in || '—', 18)), feed: !!pod.duck_in }],
    })),
    foot: 'IN 2 AND THE DUCK KEY ARE FLOWS TOO: POST {id, in2: flow} · {id, duck_in: flow}. FADER NULL = THE AUTOMATIC FADE. TIME_S = IN, TIME_OUT_S = OUT (0 = AS IN).',
  };
}

/** Gives the A566 automatic mixer rack. */
export function a566Mixer(answer: JsonObject): Mixer {
  const channels: JsonObject[] = answer.channels ?? [];
  return {
    api: '/api/a566', head: `D4N AUTOMATIC MIXER · gᵢ = wᵢLᵢ / ΣwL · GROUPS A B C · HOLD ${answer.hold ? 'ON' : 'OFF'} (POST {hold})`,
    strips: channels.map((channel) => ({
      title: `${channel.ch} ${channel.name}`, ...taped('xtm.a566', String(channel.ch), channel.label), flow: channel.flow ?? '', body: `{ch: ${channel.ch}}`,
      controls: [pot('sens_db', channel.sens_db, -15, 15), pot('weight_db', channel.weight_db, -15, 15), pot('focus', channel.focus, 0, 1, ''), keySwitch('mute', channel.mute), keySwitch('auto', channel.auto), selector('group', channel.group), pot('duck_db', channel.duck_db, -40, 0), readBack('gain', decibelText(channel.gain_db))],
      assign: (channel.buses ?? []).map((assigned: boolean) => ({ on: !!assigned })), dbfs: channel.dbfs,
    })),
    buses: (answer.buses ?? []).map((bus: JsonObject, busIndex: number) => ({ name: `BUS ${busIndex + 1}`, flow: bus.flow, body: `{bus: ${busIndex + 1}}`, controls: [pot('out_db', bus.out_db, -60, 10)], dbfs: bus.dbfs })),
  };
}

/**
 * Gives the sheet of an insert rack: one strip for each inserted module, with its source, its settings as the controls
 * and its out flow. A module of the category that is not inserted yet is a strip that waits for a source, so that
 * the page is never empty.
 *
 * Why: the user asked for it (user, 2026-12-09: "there are no pages in the schematic of the dynamics and filters and
 * reverb").
 */
export function insertsMixer(category: string, title: string, answer: JsonObject | null): Mixer {
  const mods: JsonObject[] = (answer?.modules ?? []).filter((module: JsonObject) => module.category === category);
  const ids = new Set(mods.map((module) => module.id));
  const racks: JsonObject[] = Object.values(answer?.racks ?? {}).filter((rack: any) => ids.has(rack.module)) as JsonObject[];
  const settingControl = (settingKey: string, setting: unknown): Control => (typeof setting === 'boolean' ? keySwitch(settingKey, setting) : typeof setting === 'number' ? readBack(settingKey, `${+setting.toFixed(2)}`) : selector(settingKey, setting));
  const strips: Strip[] = racks.map((rack) => ({
    title: rack.id, label: rack.source_label || mods.find((module) => module.id === rack.module)?.name, flow: rack.source ?? '', body: `{id: "${rack.id}"}`,
    out: rack.out_flow, dbfs: peak(rack.out_dbfs),
    controls: [keySwitch('on', rack.on), ...Object.entries(rack.settings ?? {}).slice(0, 12).map(([settingKey, setting]) => settingControl(settingKey, setting)), ...(rack.keyed ? [{ ...readBack('key', cut(rack.key_label || rack.key || '—', 18)), feed: true }] : [])],
  }));
  const waiting = mods.filter((module) => !racks.some((rack) => rack.module === module.id)).map((module) => ({
    title: module.id, label: `${module.name} (${module.year})`, flow: '', body: `{id: "${module.id}"}`, controls: [readBack('source', 'NONE YET')],
  }));
  return { api: '/api/racks', head: `${title} · INSERTS ON THE ROUTER'S INPUTS (POST /api/racks {id, source, settings})`, buses: [], strips: [...strips, ...waiting],
    foot: 'EACH INSERT READS ITS SOURCE FLOW AND WRITES ITS OWN OUT FLOW (THE SOURCE\'S NAME .PROCESSED); ITS DSP IS PLUGIN-CORE (wbs-insert-dsp), THE SAME IN THE TAP, THE PLUGINS AND THE PAGE.' };
}

/** Gives the RECORDER (SPROCKETS / `MAG` WRITER): one M411 for each track, with its input, gain, scratch and ARM, into the files. */
export function recorderMixer(answer: JsonObject | null): Mixer {
  const tracks: JsonObject[] = answer?.tracks ?? Array.from({ length: 8 }, (_, trackIndex) => ({ n: trackIndex + 1 }));
  return {
    api: '/api/sprockets', head: `RECORDER · ${tracks.length} M411 TRACKS → ${answer?.flow ?? 'THE FILES'} · ARMED TRACKS WRITE THE FILES WHILE RECORDING`, buses: [],
    strips: tracks.map((track) => ({
      title: `M411 TRK ${track.n}`, ...taped('xtm.sprockets', `TRK${track.n}`, track.label || ''), flow: track.flow ?? '', body: `{track: ${track.n}}`, dbfs: peak(track.dbfs),
      controls: [selector('ch', track.ch ? `CH ${track.ch}` : 'SUM'), pot('gain_db', track.gain_db ?? 0, -20, 20), keySwitch('scratch', track.scratch), keySwitch('arm', track.arm)],
    })),
    foot: 'POST /api/sprockets {track, flow?, ch?, gain_db?, arm?, scratch?}. THE RECORD HEAD WRITES WAV FILES INTO THE BIN, A FOLDER A DAY.',
  };
}

/** Gives the STAGE and each place and sport: sixteen positions. The location (x, y) of each is its pan. Then its level and its masters. */
export function placeMixer(name: string, api: string, answer: JsonObject | null): Mixer {
  // No answer from the TAP (a TAP built before this place): draw it from its defaults, never a blank sheet (user,
  // 2026-12-08: "empty pages mean nothing to me"). The defaults are sixteen positions on a ring and one stereo master.
  const none = !answer?.positions?.length;
  if (none) answer = { positions: Array.from({ length: 16 }, (_, positionIndex) => ({ n: positionIndex + 1, flow: '', x: +Math.sin((positionIndex / 16) * 2 * Math.PI).toFixed(2), y: +Math.cos((positionIndex / 16) * 2 * Math.PI).toFixed(2), level_db: 0, on: true })),
    master: { n: 1, out_flow: `wbs-${api.replace('/api/', '')}-mix`, channels: 2, format: '2.0', master_db: 0 } };
  answer = answer!;
  const positions: JsonObject[] = answer.positions ?? [];
  const masters: JsonObject[] = answer.masters ?? (answer.master ? [answer.master] : []);
  const late = positions.some((position) => (position.delay_ms ?? 0) > 0);
  return {
    api, head: `${name} · SIXTEEN POSITIONS: WHERE IT STANDS = PAN, HOW TALL = LEVEL · ${masters.length > 1 ? `${masters.length} M477 MASTERS` : 'M477 MASTER'}`,
    strips: positions.map((position) => ({
      title: `POS ${position.n}`, label: ((positionName) => (positionName === `POS ${position.n}` ? '' : positionName))(positionName(api.replace('/api/', ''), position)), tape: positionTaped(api.replace('/api/', ''), position.n), flow: position.flow ?? '', body: `{n: ${position.n}}`, dbfs: peak(position.dbfs),
      controls: [pot('x', position.x, -1, 1, ''), pot('y', position.y, answer.y_range?.[0] ?? 0, answer.y_range?.[1] ?? 1, ''), pot('level_db', position.level_db),
        { kind: 'meter', key: 'dbfs', value: peak(position.dbfs) > -100 ? `${peak(position.dbfs).toFixed(0)} dBFS` : '' }, keySwitch('on', position.on), ...(late ? [readBack('delay', `${position.delay_ms} ms`)] : [])],
      assign: masters.map(() => ({ on: !!position.on && position.level_db > -60 })),
    })),
    buses: masters.map((master, masterIndex) => ({ name: `MASTER ${master.n ?? masterIndex + 1}`, flow: master.out_flow, also: `${master.channels} CH`, body: `{master: ${master.n ?? 1}}`, controls: [selector('format', master.format), pot('master_db', master.master_db)], dbfs: peak(master.out_dbfs) })),
    map: { name, depthRange: none ? [-1, 1] : [answer.y_range?.[0] ?? 0, answer.y_range?.[1] ?? 1], positions: positions.map((position) => ({ positionNumber: position.n, across: +position.x || 0, depth: +position.y || 0, on: !!position.on, patched: !!position.flow, name: positionName(api.replace('/api/', ''), position), tape: positionTaped(api.replace('/api/', ''), position.n), dbfs: position.dbfs === undefined ? undefined : peak(position.dbfs), levelDecibels: typeof position.level_db === 'number' ? position.level_db : undefined, delayMilliseconds: typeof position.delay_ms === 'number' ? position.delay_ms : undefined })) },
    foot: `EVERY POSITION IS SUMMED TO MONO, PANNED BY WHERE IT STANDS INTO THE MASTER'S FORMAT (2.0 / 4.0 / 5.1).${none ? ' NO REPLY FROM THE TAP AT ' + api + ': DRAWN FROM ITS DEFAULTS (REBUILD THE TAP).' : ''}`,
  };
}
