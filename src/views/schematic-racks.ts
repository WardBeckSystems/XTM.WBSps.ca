/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The rack sheets of the SCHEMATIC: each rack status from the TAP, made into a Mixer for the console drawing.
 *
 * Why a separate file: this file knows the status of each rack (FADERS, SUMMING, PRE-MIX, AUTOFADER, A566, inserts,
 * RECORDER, places). schematic-mixer.ts draws the result. Users: schematic-sheet-list.ts (through schematic-sheets.ts)
 * and schematic-intercom.ts (the control helpers).
 */

import { cut, db, peak, frac, type J } from './schematic-ink';
import type { Ctl, Bus, Strip, Mixer } from './schematic-mixer';
import { posName, posTaped } from './schematic-routing';

// ───────────────────────── Each rack, from its status ─────────────────────────

/**
 * Gives the label of a strip from its masking tape (the tape store of the rack, masking-tape.ts `<prefix>.tapes`).
 *
 * Why: what the user wrote on the tape has priority over the label. The sheet writes it in red ballpoint (user,
 * 2026-12-10: "the MASKING TAPE name should show up in red ink", "BIC pen").
 */
export const taped = (prefix: string, id: string, label?: string): { label?: string; tape?: boolean } => {
  let t = '';
  try { t = String(JSON.parse(localStorage.getItem(`${prefix}.tapes`) || '{}')[id] ?? '').trim(); } catch { /* A private window has no localStorage. */ }
  return t ? { label: t, tape: true } : { label };
};
/** Gives a knob control with its wiper between lo and hi. */
export const pot = (key: string, v: number, lo = -60, hi = 10, unit = 'dB'): Ctl => ({ kind: 'pot', key, value: unit === 'dB' ? db(v) : `${typeof v === 'number' ? +v.toFixed(2) : v}${unit ? ` ${unit}` : ''}`, frac: frac(typeof v === 'number' ? v : lo, lo, hi) });
/** Gives a key control (TRUE = closed). */
export const sw = (key: string, on: unknown): Ctl => ({ kind: 'sw', key, value: on ? 'TRUE' : 'FALSE', on: !!on });
/** Gives a selector control. */
export const sel = (key: string, v: unknown): Ctl => ({ kind: 'sel', key, value: String(v ?? '—') });
/** Gives a value that is read back. */
export const val = (key: string, v: string): Ctl => ({ kind: 'val', key, value: v });

/** Gives the FADERS rack: ten M470F, the M477 master, SUB 1-8 and the M479 AUX 1-4. */
export function fadersMixer(d: J): Mixer {
  const ch: J[] = d.channels ?? [];
  const buses = rackBuses(d, true);
  return {
    api: '/api/faders', head: 'FADERS · TEN M470F (1-8 MONO, 9-10 STEREO) · M477 MASTER · SUB 1-8 (TO THE SUMMING M473s) · M479 AUX 1-4', buses,
    strips: ch.map((c) => ({
      title: `CH ${c.ch}${c.stereo ? ' ST' : ''}`, label: c.label, flow: c.flow ?? '', body: `{ch: ${c.ch}}`, pan: 10,
      ctls: [pot('sens_db', c.sens_db, -15, 15), sw(`filt ${c.filt_module ?? ''}`.trim(), c.filt), sw(`comp ${c.comp_module ?? ''}`.trim(), c.comp), pot('level_db', c.level_db), pot('pan', c.pan, -1, 1, ''), sw('on', c.on), sw('solo', c.solo)],
      assign: [{ on: !!c.m1 }, { on: !!c.m2 }, ...(c.subs ?? []).map((v: boolean) => ({ on: !!v })),
        ...(c.aux ?? []).map((a: J) => ({ on: !!a.on && a.level_db > -60, text: db(a.level_db), pre: !!a.pre }))],
      dbfs: peak(c.dbfs),
    })),
    foot: 'AUX SENDS: POST {ch, aux: 1…4, level_db?, pre?, on?}; EACH A PRE / POST SELECTOR (PRE TAPPED ABOVE THE LEVEL POT), THE LEVEL WRITTEN AT THE CROSSING.',
  };
}

/**
 * Gives the output buses of the faders: the M477 master (its two pairs), the SUB buses (`subs`: only for the M470Fs)
 * to the M473s of the SUMMING tab, and the four AUX buses through the M479 (each with its LEVEL and ON, after the sum).
 *
 * Why: the user asked for it (user, 2026-12-09: "master bus outputs are M477 and M479 now").
 */
function rackBuses(d: J, subs: boolean): Bus[] {
  const outs: J[] = d.outs ?? [];
  const outOf = (bus: string, n: number) => outs.find((o) => o.bus === bus && o.n === n)?.flow;
  const am: J[] = d.aux_masters ?? [];
  return [
    { name: 'M477 MASTER 1', flow: d.buses?.master?.flow, ctls: [], dbfs: peak(d.buses?.master?.dbfs) },
    { name: 'M477 MASTER 2', flow: d.buses?.master?.flow, also: '(THE SAME MASTER, ITS 2ND PAIR)', ctls: [] },
    ...(subs ? Array.from({ length: 8 }, (_, k) => ({ name: `SUB ${k + 1}`, flow: outOf('sub', k + 1) ?? `${d.buses?.sub?.flow ?? 'wbs-faders-sub'} CH ${k + 1}`, also: '→ SUMMING M473', ctls: [] as Ctl[], dbfs: peak(d.buses?.sub?.dbfs?.[k]) })) : []),
    ...Array.from({ length: 4 }, (_, k) => ({ name: `M479 AUX ${k + 1}`, flow: outOf('aux', k + 1) ?? `${d.buses?.aux?.flow ?? 'wbs-faders-aux'} CH ${k + 1}`, body: `{aux_master: ${k + 1}}`,
      ctls: [pot('level_db', am[k]?.level_db ?? 0), sw('on', am[k]?.on ?? true)], dbfs: peak(d.buses?.aux?.dbfs?.[k]) })),
  ];
}

/**
 * Gives the SUMMING rack: eight M473 sub groups. M473 n is wired directly from SUB n of the console, never out to the
 * network and back (user, 2026-12-09: "as direct as possible"). A flow sums in beside it at its FLOW input. The
 * groups go onto the M477 masters and the M479 auxes.
 */
export function summingMixer(d: J): Mixer {
  const g: J[] = d.groups ?? [];
  return {
    api: '/api/faders', head: 'SUMMING · EIGHT M473 SUB GROUPS · ONTO THE M477 MASTER AND THE M479 AUX 1-4', buses: rackBuses(d, false),
    strips: g.map((x) => ({
      title: `M473 ${x.group}`, label: x.flow ? x.label : '', src: `SUB ${x.group}`, body: `{group: ${x.group}}`,
      ctls: [{ ...val('+ flow', cut(x.flow || '—', 18)), feed: !!x.flow }, pot('level_db', x.level_db), sw('on', x.on)],
      assign: [{ on: !!x.m1 }, { on: !!x.m2 }, ...(x.aux ?? []).map((a: J) => ({ on: !!a.on && a.level_db > -60, text: db(a.level_db), pre: !!a.pre }))],
      dbfs: peak(x.dbfs),
    })),
    foot: 'M473 n IS WIRED STRAIGHT FROM SUB n (NEVER OVER THE NETWORK); + FLOW SUMS IN ANY FLOW OF ANY WIDTH BESIDE IT (THE PLACEMENT\'S MIX, A PRE-MIX BUS); M1 · M2 FOLD IT TO STEREO (ITU) ONTO THE MASTERS; ITS AUX SENDS OFF ITS MONO SUM.',
  };
}

/** Gives the PRE-MIX rack: two M457 4×2 pre-mixers and the M457A master A · B. */
export function premixMixer(d: J): Mixer {
  const mixers: J[] = Object.values(d.mixers ?? {});
  const strips: Strip[] = [];
  for (const mx of mixers) {
    (mx.inputs ?? []).forEach((i: J, k: number) => strips.push({
      title: `${mx.id} IN ${k + 1}`, ...taped('xtm.premix', `${mx.id}.${k + 1}`, i.label), flow: i.flow ?? '', body: `{id: "${mx.id}", input: ${k + 1}}`,
      ctls: [pot('sens_db', i.sens_db, -15, 15), pot('level_db', i.level_db)], assign: [{ on: !!i.a }, { on: !!i.b }], dbfs: peak(i.dbfs),
    }));
  }
  const m = d.master ?? {};
  const bus = (k: 'a' | 'b'): Bus => ({
    name: `BUS ${k.toUpperCase()}`, flow: m[k]?.out_flow, also: mixers.map((mx) => mx[`out_${k}`]).join(' · '), body: `{id: "M457A", ch: "${k}"}`,
    ctls: [sel('source', m[k]?.source === 'ext' ? `EXT` : 'MIX'), pot('level_db', m[k]?.level_db ?? 0)], dbfs: peak(m[k]?.dbfs),
  });
  return { api: '/api/premix', head: 'PRE-MIX · TWO M457 4×2 PRE-MIXERS · M457A MASTER A · B', strips, buses: [bus('a'), bus('b')],
    foot: 'EACH M457 ALSO OFFERS ITS OWN A · B (THE SECOND LINE AT EACH MASTER). M457A SOURCE EXT: POST {id:"M457A", ch, ext: flow}.' };
}

/** Gives the AUTOFADER rack: the POD16 stereo audio faders (P160). */
export function podsMixer(d: J): Mixer {
  const pods: J[] = Object.values(d.pods ?? {});
  return {
    api: '/api/pods', head: 'AUTOFADER · POD16 STEREO AUDIO FADERS (P160): IN 1 ⇄ IN 2, DUCKED BY A KEY', buses: [],
    strips: pods.map((p) => ({
      title: p.id, ...taped('xtm.p160', p.id, p.in1_label), flow: p.in1 ?? '', body: `{id: "${p.id}"}`, out: p.out_flow, dbfs: peak(p.out_dbfs),
      ctls: [{ ...val('in2', cut(p.in2 || '—', 18)), feed: !!p.in2 }, sel('mode', p.mode), sw('manual', p.manual), sel('select', p.select),
        { kind: 'pot', key: 'fader', value: p.fader === null || p.fader === undefined ? 'AUTO' : String(+(+p.fader).toFixed(2)), frac: p.fader ?? 0.5 },
        pot('time_s', p.time_s, 0, 5, 's'), sw('duck', p.duck), { ...val('duck_in', cut(p.duck_in || '—', 18)), feed: !!p.duck_in }],
    })),
    foot: 'IN 2 AND THE DUCK KEY ARE FLOWS TOO: POST {id, in2: flow} · {id, duck_in: flow}. FADER NULL = THE AUTOMATIC FADE.',
  };
}

/** Gives the A566 automatic mixer rack. */
export function a566Mixer(d: J): Mixer {
  const ch: J[] = d.channels ?? [];
  return {
    api: '/api/a566', head: `A566 AUTOMATIC MIXER · gᵢ = wᵢLᵢ / ΣwL · GROUPS A B C · HOLD ${d.hold ? 'ON' : 'OFF'} (POST {hold})`,
    strips: ch.map((c) => ({
      title: `${c.ch} ${c.name}`, ...taped('xtm.a566', String(c.ch), c.label), flow: c.flow ?? '', body: `{ch: ${c.ch}}`,
      ctls: [pot('sens_db', c.sens_db, -15, 15), pot('weight_db', c.weight_db, -15, 15), pot('focus', c.focus, 0, 1, ''), sw('mute', c.mute), sw('auto', c.auto), sel('group', c.group), pot('duck_db', c.duck_db, -40, 0), val('gain', db(c.gain_db))],
      assign: (c.buses ?? []).map((v: boolean) => ({ on: !!v })), dbfs: c.dbfs,
    })),
    buses: (d.buses ?? []).map((b: J, k: number) => ({ name: `BUS ${k + 1}`, flow: b.flow, body: `{bus: ${k + 1}}`, ctls: [pot('out_db', b.out_db, -60, 10)], dbfs: b.dbfs })),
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
export function insertsMixer(cat: string, title: string, d: J | null): Mixer {
  const mods: J[] = (d?.modules ?? []).filter((m: J) => m.category === cat);
  const ids = new Set(mods.map((m) => m.id));
  const racks: J[] = Object.values(d?.racks ?? {}).filter((r: any) => ids.has(r.module)) as J[];
  const ctl = (k: string, v: unknown): Ctl => (typeof v === 'boolean' ? sw(k, v) : typeof v === 'number' ? val(k, `${+v.toFixed(2)}`) : sel(k, v));
  const strips: Strip[] = racks.map((r) => ({
    title: r.id, label: r.source_label || mods.find((m) => m.id === r.module)?.name, flow: r.source ?? '', body: `{id: "${r.id}"}`,
    out: r.out_flow, dbfs: peak(r.out_dbfs),
    ctls: [sw('on', r.on), ...Object.entries(r.settings ?? {}).slice(0, 12).map(([k, v]) => ctl(k, v)), ...(r.keyed ? [{ ...val('key', cut(r.key_label || r.key || '—', 18)), feed: true }] : [])],
  }));
  const waiting = mods.filter((m) => !racks.some((r) => r.module === m.id)).map((m) => ({
    title: m.id, label: `${m.name} (${m.year})`, flow: '', body: `{id: "${m.id}"}`, ctls: [val('source', 'NONE YET')],
  }));
  return { api: '/api/racks', head: `${title} · INSERTS ON THE ROUTER'S INPUTS (POST /api/racks {id, source, settings})`, buses: [], strips: [...strips, ...waiting],
    foot: 'EACH INSERT READS ITS SOURCE FLOW AND WRITES ITS OWN OUT FLOW (THE SOURCE\'S NAME .PROCESSED); ITS DSP IS PLUGIN-CORE (wbs-insert-dsp), THE SAME IN THE TAP, THE PLUGINS AND THE PAGE.' };
}

/** Gives the RECORDER (SPROCKETS / MAG WRITER): one M411 for each track, with its input, gain, scratch and ARM, into the files. */
export function recorderMixer(d: J | null): Mixer {
  const t: J[] = d?.tracks ?? Array.from({ length: 8 }, (_, k) => ({ n: k + 1 }));
  return {
    api: '/api/sprockets', head: `RECORDER · ${t.length} M411 TRACKS → ${d?.flow ?? 'THE FILES'} · ARMED TRACKS WRITE THE FILES WHILE RECORDING`, buses: [],
    strips: t.map((x) => ({
      title: `M411 TRK ${x.n}`, ...taped('xtm.sprockets', `TRK${x.n}`, x.label || ''), flow: x.flow ?? '', body: `{track: ${x.n}}`, dbfs: peak(x.dbfs),
      ctls: [sel('ch', x.ch ? `CH ${x.ch}` : 'SUM'), pot('gain_db', x.gain_db ?? 0, -20, 20), sw('scratch', x.scratch), sw('arm', x.arm)],
    })),
    foot: 'POST /api/sprockets {track, flow?, ch?, gain_db?, arm?, scratch?}. THE RECORD HEAD WRITES WAV FILES INTO THE BIN, A FOLDER A DAY.',
  };
}

/** Gives the STAGE and each place and sport: sixteen positions. The location (x, y) of each is its pan. Then its level and its masters. */
export function placeMixer(name: string, api: string, d: J | null): Mixer {
  // No answer from the TAP (a TAP built before this place): draw it from its defaults, never a blank sheet (user,
  // 2026-12-08: "empty pages mean nothing to me"). The defaults are sixteen positions on a ring and one stereo master.
  const none = !d?.positions?.length;
  if (none) d = { positions: Array.from({ length: 16 }, (_, i) => ({ n: i + 1, flow: '', x: +Math.sin((i / 16) * 2 * Math.PI).toFixed(2), y: +Math.cos((i / 16) * 2 * Math.PI).toFixed(2), level_db: 0, on: true })),
    master: { n: 1, out_flow: `wbs-${api.replace('/api/', '')}-mix`, channels: 2, format: '2.0', master_db: 0 } };
  d = d!;
  const pos: J[] = d.positions ?? [];
  const masters: J[] = d.masters ?? (d.master ? [d.master] : []);
  const late = pos.some((p) => (p.delay_ms ?? 0) > 0);
  return {
    api, head: `${name} · SIXTEEN POSITIONS: WHERE IT STANDS = PAN, HOW TALL = LEVEL · ${masters.length > 1 ? `${masters.length} M477 MASTERS` : 'M477 MASTER'}`,
    strips: pos.map((p) => ({
      title: `POS ${p.n}`, label: ((n) => (n === `POS ${p.n}` ? '' : n))(posName(api.replace('/api/', ''), p)), tape: posTaped(api.replace('/api/', ''), p.n), flow: p.flow ?? '', body: `{n: ${p.n}}`, dbfs: peak(p.dbfs),
      ctls: [pot('x', p.x, -1, 1, ''), pot('y', p.y, d.y_range?.[0] ?? 0, d.y_range?.[1] ?? 1, ''), pot('level_db', p.level_db),
        { kind: 'meter', key: 'dbfs', value: peak(p.dbfs) > -100 ? `${peak(p.dbfs).toFixed(0)} dBFS` : '' }, sw('on', p.on), ...(late ? [val('delay', `${p.delay_ms} ms`)] : [])],
      assign: masters.map(() => ({ on: !!p.on && p.level_db > -60 })),
    })),
    buses: masters.map((m, k) => ({ name: `MASTER ${m.n ?? k + 1}`, flow: m.out_flow, also: `${m.channels} CH`, body: `{master: ${m.n ?? 1}}`, ctls: [sel('format', m.format), pot('master_db', m.master_db)], dbfs: peak(m.out_dbfs) })),
    map: { name, yr: none ? [-1, 1] : [d.y_range?.[0] ?? 0, d.y_range?.[1] ?? 1], pos: pos.map((p) => ({ n: p.n, x: +p.x || 0, y: +p.y || 0, on: !!p.on, patched: !!p.flow, name: posName(api.replace('/api/', ''), p), tape: posTaped(api.replace('/api/', ''), p.n), dbfs: p.dbfs === undefined ? undefined : peak(p.dbfs), level_db: typeof p.level_db === 'number' ? p.level_db : undefined, ms: typeof p.delay_ms === 'number' ? p.delay_ms : undefined })) },
    foot: `EVERY POSITION IS SUMMED TO MONO, PANNED BY WHERE IT STANDS INTO THE MASTER'S FORMAT (2.0 / 4.0 / 5.1).${none ? ' NO REPLY FROM THE TAP AT ' + api + ': DRAWN FROM ITS DEFAULTS (REBUILD THE TAP).' : ''}`,
  };
}
