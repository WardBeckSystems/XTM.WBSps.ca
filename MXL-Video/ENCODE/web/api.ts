/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Tap API (Application Programming Interface) of the ENCODE bucket: the three replies and bodies (Ward-Beck-Audio-Tap apps/x-encode, src/types.rs) and the
 * calls.
 *
 * Why the types are written here: the crate's schemas (apps/x-encode/schema/*.schema.json) are outside the layout
 * tools/gen-types.mjs reads; INTEGRATION.md has the line that makes this file generated. Until then these follow the
 * schemas key for key. No reply carries the SRT (Secure Reliable Transport) passphrase or the OBS (Open Broadcaster
 * Software) password.
 */
import { tapBase } from '../../../src/core/tap-base';

export interface Link { online: boolean; error: string; url: string }
export interface Destination { id: string; label: string; peer: string }
/** GET /api/x-encoder: X755 ENCODER. */
export interface EncoderState { link: Link; 'dests': Destination[]; 'dest': number; state: string; on_air: boolean; connected: boolean; leg: string; primary: string; secondary: string; auto: boolean; 'failover_s': number; drm: boolean; 'egress_mbps': number }
export interface MonitorLeg { receiver: string; state: string; flow: string; live: boolean }
export interface MonitorChannel { 'n': number; label: string; video: MonitorLeg; audio: MonitorLeg }
export interface Source { flow: string; domain: string; label: string; kind: string }
/** GET /api/x-monitor-out: X756 MONITOR OUT. */
export interface MonitorState { link: Link; channel: number; channels: MonitorChannel[]; sources: Source[] }
export interface Scene { name: string }
/** GET /api/x-record: X757 RECORD DESTINATION. */
export interface RecordState { link: Link; recording: boolean; paused: boolean; fault: string; timecode: string; scenes: Scene[]; scene: number }

/** POST /api/x-encoder. */
export interface EncoderPost { url?: string; 'dest'?: number; primary?: string; secondary?: string; leg?: 'primary' | 'secondary'; auto?: boolean; 'failover_s'?: number; drm?: boolean; passphrase?: string; on_air?: boolean }
/** POST /api/x-monitor-out. */
export interface MonitorPost { url?: string; nmos?: string; channel?: number; source?: string; leg?: 'video' | 'audio' }
/** POST /api/x-record. */
export interface RecordPost { url?: string; password?: string; key?: 'rec' | 'stop' | 'pause'; scene?: number }

export type Route = 'x-encoder' | 'x-monitor-out' | 'x-record';

/** GET one route; null when the Tap (or its ENCODE bucket) is not there. */
export async function read<Reply>(route: Route): Promise<Reply | null> {
  try {
    const response = await fetch(`${tapBase()}/api/${route}`, { cache: 'no-store' });
    return response.ok ? ((await response.json()) as Reply) : null;
  } catch {
    return null;
  }
}

/** POST one route; gives the new state, or throws the Tap's error text. */
export async function send<Reply>(route: Route, body: EncoderPost | MonitorPost | RecordPost): Promise<Reply> {
  const response = await fetch(`${tapBase()}/api/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(String((reply as { error?: string }).error ?? response.status));
  return reply as Reply;
}
