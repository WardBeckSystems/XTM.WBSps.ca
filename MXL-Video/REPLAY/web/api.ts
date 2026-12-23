/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The REPLAY / ISO (International Organization for Standardization) bucket's Tap API (Application Programming Interface): the three replies and bodies (Ward-Beck-Audio-Tap apps/x-replay, src/types.rs)
 * and the calls.
 *
 * Why the types are written here: the crate's schemas (apps/x-replay/schema/*.schema.json) are in the Tap, outside
 * the layout tools/gen-types.mjs reads (<repo>/rust/schema); INTEGRATION.md has the line that makes this file
 * generated. Until then these follow the schemas key for key (the crate's test `schemas_are_current` guards them).
 *
 * The Tap is asked through tapBase() only; a GET while the bucket shows, a POST only on a press.
 */
import { tapBase } from '../../../src/core/tap-base';

/** A far end, as each reply carries it. */
export interface Link { online: boolean; error: string; url: string }
export interface ReplayChannel { id: string; label: string; state: string; speed: number; camera: number; position_tc: string; in_tc: string; out_tc: string; 'clip_left_s': number }
/** GET /api/x-replay: X750 REPLAY CONTROL. */
export interface ReplayState { link: Link; channel: string; channels: ReplayChannel[]; cameras: string[]; angle: number; speed: string; position: number; 'window_s': number; playing: boolean; live: boolean }
export interface IsoCam { 'n': number; label: string; record: boolean; recording: boolean; write_error: string }
/** GET /api/x-iso: X751 ISO RECORD. */
export interface IsoState { link: Link; cameras: IsoCam[]; disk_free_bytes: number; 'disk_left_min': number; restart_required: boolean }
export interface Clip { id: string; name: string; 'duration_s': number }
export interface Playlist { id: string; name: string; entries: number; looped: boolean }
/** GET /api/x-clips: X752 CLIPS / PLAYLIST. */
export interface ClipsState { link: Link; channel: string; clips: Clip[]; clip: number; playlists: Playlist[]; playlist: number; 'list_left_s': number; playing: boolean }

/** POST /api/x-replay. */
export interface ReplayPost { url?: string; channel?: string; 'window_s'?: number; speed?: string; angle?: number; position?: number; play?: boolean; key?: 'mark_in' | 'mark_out' | 'goto_in' | 'live' | 'stop' | 'to_air' }
/** POST /api/x-iso. */
export interface IsoPost { cam?: number; record?: boolean; stop?: boolean; all?: boolean }
/** POST /api/x-clips. */
export interface ClipsPost { clip?: number; playlist?: number; key?: 'make' | 'shot' | 'add' | 'cue' | 'play' | 'next' }

/** The three routes. */
export type Route = 'x-replay' | 'x-iso' | 'x-clips';

/** GET one route. Gives null when the Tap is not there (or has no REPLAY bucket). */
export async function read<Reply>(route: Route): Promise<Reply | null> {
  try {
    const response = await fetch(`${tapBase()}/api/${route}`, { cache: 'no-store' });
    return response.ok ? ((await response.json()) as Reply) : null;
  } catch {
    return null;
  }
}

/** POST one route. Gives the new state, or throws the Tap's error text (the far end's own words). */
export async function send<Reply>(route: Route, body: ReplayPost | IsoPost | ClipsPost): Promise<Reply> {
  const response = await fetch(`${tapBase()}/api/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(String((reply as { error?: string }).error ?? response.status));
  return reply as Reply;
}
