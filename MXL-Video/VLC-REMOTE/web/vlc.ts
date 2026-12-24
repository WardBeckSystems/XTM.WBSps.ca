/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of the VLC (VideoLAN Client) REMOTE: POST /api/vlc of the Tap (Ward-Beck-Audio-Tap apps/x-vlc).
 *
 * Why a separate file: the face (index.ts) draws; this file talks. VLC gives no cross-origin headers, so the page cannot
 * read its web interface; the Tap asks for it. The address and the password stay in this browser, and go with each request.
 */

import { tapBase } from '../../../src/core/tap-base';

/** Where the VLC is. */
export interface Link { host: string; port: number; password: string; connected: boolean }
/** One file of the playlist of VLC. */
export interface PlaylistFile { id: string; name: string; current: boolean; duration: number }
/** The reply of the Tap. */
export interface VlcState {
  online: boolean; error: string; state?: 'playing' | 'paused' | 'stopped'; title?: string; time?: number; length?: number;
  volume?: number; random?: boolean; loop?: boolean; repeat?: boolean; fullscreen?: boolean | number; playlist?: PlaylistFile[];
}

const STORE = 'xtm.vlc';
const TAP = tapBase();

function saved(): Link {
  const link: Link = { host: '127.0.0.1', port: 8080, password: '', connected: false };
  try { Object.assign(link, JSON.parse(localStorage.getItem(STORE) ?? '{}')); } catch { /* a bad entry: the usual address */ }
  return link;
}

/** The link, the last reply and the playlist, shared by the face. */
export const vlc = {
  link: saved(),
  state: null as VlcState | null,
  files: [] as PlaylistFile[],
  /** null: not asked yet; false: no Tap answers; 'old': the Tap has no /api/vlc. */
  tap: null as boolean | 'old' | null,
  listeners: [] as (() => void)[],
  onChange(listener: () => void): void { this.listeners.push(listener); },
  changed(): void { this.listeners.forEach((listener) => listener()); },
  set(part: Partial<Link>): void {
    Object.assign(this.link, part);
    try { localStorage.setItem(STORE, JSON.stringify(this.link)); } catch { /* private window: kept until the page closes */ }
    if (!this.link.connected) { this.state = null; this.files = []; }
    this.changed();
  },
  /** Sends one request: a command, a playlist read, or neither (the state). Nothing is sent until CONNECT is lit. */
  async ask(command = '', value = '', identifier = '', playlist = false): Promise<void> {
    if (!this.link.connected) return;
    const { host, port, password } = this.link;
    try {
      const response = await fetch(`${TAP}/api/vlc`, { method: 'POST', body: JSON.stringify({ host, port, password, command, value, id: identifier, playlist }) });
      if (!response.ok) { this.tap = response.status === 404 ? 'old' : true; this.state = null; this.changed(); return; }
      const state = (await response.json()) as VlcState;
      if (!this.link.connected) return;
      this.tap = true;
      this.state = state;
      if (state.playlist) this.files = state.playlist;
      if (!state.online) this.files = [];
    } catch { this.tap = false; this.state = null; }
    this.changed();
  },
};
