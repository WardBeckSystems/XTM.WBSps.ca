/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the sound server, from the TAP's GET /api/sound: one read each 5 s for the whole page.
 *
 * Why a separate file: two parts read the same state (XTM.WBSps.ca#50). The NO SOUND prompt (src/app/no-sound.ts)
 * shows the fix commands. The sound-server face (SUB MODULE - WebRouter/src/sound-face.ts) shows the state. Both listen here, so
 * the page sends one request, not two.
 * - The read runs while one or more parts listen and the browser tab shows.
 * - A new listener gets the last state at once (or null before the first answer).
 * - null: no TAP, or a TAP without /api/sound (an older TAP).
 *
 * Used by: src/app/no-sound.ts, SUB MODULE - WebRouter/src/sound-face.ts.
 */
import { PAGE_ID } from './page-id';
import { tapBase } from './tap-base';

/** The time between two reads, in milliseconds. Why: the fault shows within 5 s (issue #50). */
const EVERY_MILLISECONDS = 5000;

/** The fix that /api/sound sends: a title, the reason and the command options. */
export interface SoundFix { title: string; why: string; options?: { label: string; note?: string; command: string }[] }

/** The answer of GET /api/sound (apps/diagnostics/src/sound.rs). */
export interface SoundStatus {
  /** False when the TAP cannot use the sound server, or the server is almost full. */
  ok: boolean;
  /** True when the TAP has a connection to the sound server. */
  connected: boolean;
  /** The clients of the sound server now. */
  clients?: number | null;
  /** The greatest number of clients that the sound server accepts. */
  'max_clients'?: number | null;
  near_limit?: boolean;
  /** The other TAP processes that still run (each holds clients). */
  other_taps?: unknown[];
  fix?: SoundFix | null;
}

/** A listener: the state, or null for no TAP. */
type Listener = (soundStatus: SoundStatus | null) => void;

/** All listeners. */
const listeners = new Set<Listener>();
/** The last state (undefined before the first answer). */
let last: SoundStatus | null | undefined;
/** The interval of the read, or 0 when it is stopped. */
let timer = 0;
/** True after the visibilitychange listener is set. */
let hooked = false;

/** Reads GET /api/sound once and tells each listener. Why: the timer and a return of the tab call it. */
async function read(): Promise<void> {
  if (document.hidden || !listeners.size) return;
  let soundStatus: SoundStatus | null = null;
  try {
    // page=: the Tap counts this tab as one connected page (page-id.ts).
    const response = await fetch(`${tapBase()}/api/sound?page=${PAGE_ID}`, { cache: 'no-store' });
    if (response.ok) {
      const answer = await response.json();
      if (answer && typeof answer.ok === 'boolean') soundStatus = answer as SoundStatus;
    }
  } catch {
    // No TAP: null.
  }
  last = soundStatus;
  listeners.forEach((listener) => listener(soundStatus));
}

/** Starts the read when the first listener comes. Why: no read runs for a page without a listener. */
function start(): void {
  if (timer) return;
  timer = window.setInterval(() => void read(), EVERY_MILLISECONDS);
  if (!hooked) {
    hooked = true;
    document.addEventListener('visibilitychange', () => { if (!document.hidden && timer) void read(); });
  }
  void read();
}

/**
 * Adds a listener of the sound-server state. Gives the function that removes it.
 *
 * Why: the prompt listens all the time; the face listens only while it shows (lazy off screen).
 */
export function onSoundStatus(listener: Listener): () => void {
  listeners.add(listener);
  if (last !== undefined) listener(last);
  start();
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) { clearInterval(timer); timer = 0; }
  };
}
