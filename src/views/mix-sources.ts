/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MIX SOURCES: every channel that sums into a master, drawn in the eye of the Audio Flux Capacitor, so a user can pick a
 * track.
 *
 * Why: the user asked for it (user, 2026-12-22: "I want to be able to see in the audio flux capacitor all the channels
 * that make up the master m1 m2", "so a user can pick a track and jump back to the source", "i can see the mix, but not
 * all the flux of what summed together to make the mixes"). This is the first step: the dots and the pick
 * (the eye shows that source). Where each source stands in space and time, the
 * full SDP (Session Description Protocol) and ANC (ancillary) data, and the sidecar of a recording are the next steps.
 * Reads: the Tap's /api/premix (the two M457 mixers, their inputs, and the two masters) and /api/radiomix (the M450).
 * Used by: data-stream-view.ts (the CM-511 module).
 */

import { tapBase } from '../core/tap-base';

const TAP = tapBase();

/** One source of a master. */
export interface MixSource {
  /** The MXL (Media eXchange Layer) flow that carries it. */
  flow: string;
  /** What the module calls it (the label of the input, or its mixer). */
  label: string;
  /** The module that owns it, as the footer view that shows it. */
  view: string;
  /** The module's model number. */
  owner: string;
  /** Its level on the way in, in decibels. */
  levelDecibels: number;
  /** Its peak now, in decibels full scale ( -120 when silent). */
  peakDecibels: number;
  /** Where it stands in the stereo field, -1 (left) ... +1 (right), when its module knows. */
  pan?: number | null;
  /** How late it is against the master, in samples, when its module knows. */
  delaySamples?: number | null;
  /** Its SDP (Session Description Protocol), as the Tap makes it from the flow. */
  sdp?: string;
}

/** The sources of each master, by the master's name (M1, M2, PREMIX A, PREMIX B ...), in the Tap's order. */
export type MixSourceMap = Record<string, MixSource[]>;

interface PremixInput { flow?: string; label?: string; 'level_db'?: number; 'a'?: boolean; 'b'?: boolean; dbfs?: number[] }
interface PremixAnswer { mixers?: Record<string, { id?: string; inputs?: PremixInput[] }>; master?: Record<'a' | 'b', { source?: string; 'ext'?: string; 'ext_label'?: string; 'level_db'?: number; dbfs?: number[] }> }
interface RadiomixAnswer { input?: 'a' | 'b'; 'level_db'?: number; 'm1'?: boolean; 'm2'?: boolean; flow_a?: string; 'flow_b'?: string }

const peakOf = (levels: number[] | undefined): number => (levels && levels.length ? Math.max(...levels) : -120);

interface ManifestAnswer { masters?: { master: string; sources: { flow: string; label: string; owner: string; view: string; 'level_db': number; pan?: number | null; delay_samples?: number | null; sdp?: string }[] }[] }

/** Reads the Tap's mix manifest (/api/mixmanifest, SPROCKETS): every source of M1 and M2 with its SDP, place and time. Gives null when the Tap has none. */
async function readManifest(): Promise<MixSourceMap | null> {
  try {
    const answer = await (await fetch(`${TAP}/api/mixmanifest`, { cache: 'no-store' })).json() as ManifestAnswer;
    if (!answer.masters?.length) return null;
    const sources: MixSourceMap = {};
    for (const master of answer.masters) {
      const side = master.master;
      sources[side] = [];
      for (const source of master.sources) sources[side]!.push({ flow: source.flow, label: source.label, view: source.view, owner: source.owner, levelDecibels: source.level_db, peakDecibels: -120, pan: source.pan, delaySamples: source.delay_samples, sdp: source.sdp });
    }
    return sources;
  } catch { return null; }
}

/** Reads the Tap and gives the sources of both masters ({A: [], B: []} when the Tap is off). */
export async function readMixSources(): Promise<MixSourceMap> {
  const fromManifest = await readManifest();
  if (fromManifest) return fromManifest;
  const sources: MixSourceMap = { 'PREMIX A': [], 'PREMIX B': [] };
  try {
    const premix = await (await fetch(`${TAP}/api/premix`, { cache: 'no-store' })).json() as PremixAnswer;
    for (const [mixerId, mixer] of Object.entries(premix.mixers ?? {})) {
      for (const [inputIndex, input] of (mixer.inputs ?? []).entries()) {
        if (!input.flow) continue;
        const source: MixSource = { flow: input.flow, label: input.label || `${mixerId} INPUT ${inputIndex + 1}`, view: 'premix', owner: mixerId.split('.')[0]!, levelDecibels: input.level_db ?? 0, peakDecibels: peakOf(input.dbfs) };
        if (input.a) sources['PREMIX A']!.push(source);
        if (input.b) sources['PREMIX B']!.push(source);
      }
    }
    for (const side of ['a', 'b'] as const) {
      const master = premix.master?.[side];
      if (master?.source === 'ext' && master.ext) sources[side === 'a' ? 'PREMIX A' : 'PREMIX B']!.push({ flow: master.ext, label: master.ext_label || 'EXTERNAL', view: 'premix', owner: 'M457A', levelDecibels: master.level_db ?? 0, peakDecibels: peakOf(master.dbfs) });
    }
  } catch { /* no Tap: no sources */ }
  try {
    const answer = await (await fetch(`${TAP}/api/radiomix`, { cache: 'no-store' })).json() as { radios?: RadiomixAnswer[] };
    for (const [radioIndex, radio] of (answer.radios ?? []).entries()) {
      const flow = radio.input === 'b' ? radio.flow_b : radio.flow_a;
      if (!flow) continue;
      const source: MixSource = { flow, label: `RADIO MIXER ${radioIndex + 1} INPUT ${(radio.input ?? 'a').toUpperCase()}`, view: 'radiomix', owner: `M450 · ${radioIndex + 1}`, levelDecibels: radio.level_db ?? 0, peakDecibels: -120 };
      if (radio.m1) sources['PREMIX A']!.push(source);
      if (radio.m2) sources['PREMIX B']!.push(source);
    }
  } catch { /* no radio mixers */ }
  return sources;
}
