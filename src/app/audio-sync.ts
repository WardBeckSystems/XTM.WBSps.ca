/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The audio sync: it sends the MODE / SOURCE selection of the front panel to the audio engine.
 *
 * Why it is a separate file: it holds the state of the sync (started, last mode) for its callers. The routing
 * itself is in audio-sync-core.ts. After an input change, this file sets the reference level again.
 * Used by: src/app.ts, device-selector.ts, input-assign.ts, keyboard-shortcuts.ts, model-bindings.ts, wbs-profile.ts.
 */

import type { AppContext } from './app-context';
import type { DrawerControls } from './dom-refs';
import { syncAudioCore, type AudioRoutingState } from './audio-sync-core';

/** The sync state and its sync function. Why: the callers share one object, so that they see the same last mode. */
export interface AudioSync extends AudioRoutingState {
  syncAudioWithHardwareMode(model: any): Promise<void>;
}

export { syncAudioCore } from './audio-sync-core';

/**
 * Makes the AudioSync object for the page.
 *
 * Why: src/app.ts makes one at start-up and gives it to each file that changes the input.
 */
export function createAudioSync(context: AppContext, controls: DrawerControls): AudioSync {
  const { audio } = context;

  const state: AudioSync = {
    isAudioStarted: false,
    lastModeKey: null,
    syncAudioWithHardwareMode
  };

  async function syncAudioWithHardwareMode(model: any) {
    const before = state.lastModeKey;
    await syncAudioCore(audio, model, controls, state);
    if (state.lastModeKey !== before) {
      // The source is connected again: set the reference level again.
      audio.setReferenceLevel(model.getActiveReferenceLevel(), model.mode === 'D');
    }
  }

  return state;
}
