/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Captures the audio of a shared tab, window or screen (getDisplayMedia) as the meter source.
 *
 * Why: the user meters what plays on the computer ("Listen to whatever is playing"). A separate file, because each
 * source has its own file.
 *
 * Used by: src/audio/audio-engine.ts (connectSystemAudio, stopTabShare).
 */

import type { XtmAudioEngine } from '../../audio-engine';
import type { BrowserTabInformation } from '../../../../SUB MODULE - WebRouter/src';
import { takeParked } from '../graph';

/** True for a track label that is only an internal capture id, not a name for a person. Why: such a label is not shown. */
const isOpaqueLabel = (label: string) => !label || /^(web-contents-media-stream|screen:|window:)/i.test(label) || /^[0-9a-f-]{20,}$/i.test(label);

/**
 * Gives all that the browser tells about the shared surface: the title of the tab or window (from the video track
 * label), the tab's origin (Capture Handle, when the page gives it), the surface type and the audio format.
 *
 * Why: the BROWSER rack and the router show what is shared.
 */
function describeSharedSurface(stream: MediaStream): BrowserTabInformation {
  const videoTrack = stream.getVideoTracks()[0];
  const audioTrack = stream.getAudioTracks()[0];
  const vs: any = videoTrack?.getSettings?.() || {};
  const as: any = audioTrack?.getSettings?.() || {};
  let origin: string | undefined;
  try {
    const captureHandle = (videoTrack as any)?.getCaptureHandle?.();
    if (captureHandle?.origin) origin = captureHandle.origin.replace(/^https?:\/\//, '');
  } catch (_) {}
  const surface: string = vs.displaySurface || 'browser';
  const label = videoTrack?.label || '';
  const title = !isOpaqueLabel(label) ? label
    : origin ? origin
    : surface === 'browser' ? 'Shared browser tab'
    : surface === 'window' ? 'Shared window'
    : 'Entire screen';
  return {
    title,
    surface,
    origin,
    audioLabel: audioTrack?.label || undefined,
    sampleRate: as.sampleRate,
    channelCount: as.channelCount,
    width: vs.width,
    height: vs.height,
    startedAt: Date.now(),
    live: !!audioTrack && audioTrack.readyState === 'live',
  };
}

/**
 * Tells if this window is a popped-out module or rack (lower-unit-switcher.ts sets the class).
 * Why: such a window never opens Chrome's share picker on its own (user, 2026-12-16: "every time I pop a module out it
 * is asking me for a browser … but that is already done").
 */
export const isPopOut = (): boolean => document.documentElement.classList.contains('xtm-popout');

/** Gives the engine of the window that opened this one, or null. Why: the share is made there. */
function openerEngine(): XtmAudioEngine | null {
  try { return (window.opener as any)?.xtmAudio ?? null; } catch { return null; } // closed, or another origin
}

/**
 * Gives a copy of the tab that the main window shares, or null. Why: a pop-out shows the same audio without a question.
 * The copy ends when the share ends there. `__wbsOfOpener` marks it: only the main window sends the tab to the Tap.
 */
function shareOfOpener(): MediaStream | null {
  const from = isPopOut() ? openerEngine()?.tabStream() : null;
  if (!from) return null;
  const copy = from.clone(), track = from.getAudioTracks()[0];
  (copy as any).__wbsOfOpener = true;
  (copy as any).__wbsTabInfo = { ...((from as any).__wbsTabInfo ?? describeSharedSurface(from)) };
  return Object.assign(copy, { __wbsFrom: track });
}

/** The share picker that is open now. Each caller (INPUT 2, the router's channel 2, the mode sync) waits on it. */
let pending: Promise<boolean> | null = null;

/**
 * Makes the audio of a shared surface the source. Gives true when it worked.
 *
 * Why: the INPUT keys and the router select the shared tab. The tab that is already shared (playing or parked) is
 * used again without a question. The picker opens once, also when many callers ask at the same time.
 */
export function connectSystemAudio(
  engine: XtmAudioEngine,
  preferredSurface: 'monitor' | 'browser' | 'window' = 'browser',
  forcePrompt = false
): Promise<boolean> {
  if (pending) return pending;
  pending = connectSystemAudioOnce(engine, preferredSurface, forcePrompt).finally(() => { pending = null; });
  return pending;
}

/** Does one connection: the shared tab now, else a parked tab, else the picker. Why: connectSystemAudio() shares one call between its callers. */
async function connectSystemAudioOnce(
  engine: XtmAudioEngine,
  preferredSurface: 'monitor' | 'browser' | 'window',
  forcePrompt: boolean
): Promise<boolean> {
  if (!forcePrompt && engine.sourceType === 'system' && engine.stream && engine.stream.active) {
    return true;
  }
  // The tab shared before is still open (parked while another source played). Use it again without the picker.
  if (engine.sourceType !== 'system') {
    const parked = takeParked(engine, 'system');
    if (parked) {
      await engine.ensureContext();
      engine.stopCurrentSource();
      attachTab(engine, parked, (parked as any).__wbsTabInfo || describeSharedSurface(parked));
      return true;
    }
  }
  if (!forcePrompt && isPopOut()) {
    const share = shareOfOpener();
    if (!share) return false; // Nothing is shared in the main window. Only a SHARE key in this window asks.
    await engine.ensureContext();
    engine.stopCurrentSource();
    attachTab(engine, share, (share as any).__wbsTabInfo);
    const watch = setInterval(() => { // a share that the page itself stops sends no 'ended' event
      if (engine.tabStream() !== share) { if (!share.active) clearInterval(watch); return; }
      if ((share as any).__wbsFrom.readyState === 'live') return;
      clearInterval(watch);
      stopSystemAudio(engine);
    }, 1000);
    return true;
  }

  try {
    const savedSurface = (typeof localStorage !== 'undefined' && localStorage.getItem('xtm.sysaudio.surface')) || preferredSurface || 'loopback';
    // Ask for the display media AT ONCE, while the user's gesture is valid.
    // An 'await' before it (for example await ensureContext()) removes the transient user activation.
    const displayPromise = (navigator.mediaDevices as any).getDisplayMedia({
      video: {
        // Channel 2 is a browser tab. Always open the picker on the tabs, whatever was saved before.
        displaySurface: preferredSurface === 'browser' ? 'browser' : savedSurface === 'monitor' ? 'monitor' : 'browser'
      },
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        latency: { ideal: 0 }
      },
      systemAudio: 'include',
      surfaceSwitching: 'include',
      // Offer this tab and each other tab. The picker opens on the tab list with the current tab in it,
      // and "Share this tab instead" stays available later.
      selfBrowserSurface: 'include',
      preferCurrentTab: false,
      monitorTypeSurfaces: 'include'
    });

    const stream: MediaStream = await displayPromise;

    const audioTracks = stream.getAudioTracks();
    // Read what was shared before the video track stops.
    const surface = describeSharedSurface(stream);

    // Stop the video track at once. The meter does not use it, and it uses battery and GPU (Graphics Processing Unit).
    stream.getVideoTracks().forEach(track => track.stop());

    if (audioTracks.length === 0) {
      throw new Error('No audio track selected. When prompted, ensure "Share audio" is checked.');
    }

    await engine.ensureContext();
    engine.stopCurrentSource();
    // A new pick replaces a tab that is still parked from before.
    takeParked(engine, 'system')?.getTracks().forEach(track => track.stop());

    (stream as any).__wbsTabInfo = surface;
    // The track ends when the user stops the share in the browser's toolbar.
    audioTracks[0].onended = () => {
      surface.live = false;
      if (engine.parkedStreams.get('system') === stream) engine.parkedStreams.delete('system');
      if (engine.stream !== stream) return; // parked: another source plays
      engine.stopCurrentSource();
      if (engine.onStatusChange) engine.onStatusChange({ type: 'disconnected', label: 'Audio Stopped' });
    };
    attachTab(engine, stream, surface);
    return true;
  } catch (shareError: any) {
    if (shareError?.name === 'NotAllowedError') {
      console.info('[AudioEngine] System audio capture cancelled by user.');
    } else {
      console.warn('[AudioEngine] Error capturing system audio:', shareError?.message || shareError);
    }
    if (engine.onStatusChange) engine.onStatusChange({ type: 'error', error: shareError?.message });
    return false;
  }
}

/** Makes a shared tab (new or parked) the source that plays, and tells the status listener. */
function attachTab(engine: XtmAudioEngine, stream: MediaStream, tabInformation: BrowserTabInformation): void {
  engine.stream = stream;
  engine.isSystemAudio = true;
  engine.activeDeviceId = null;
  engine.sourceType = 'system';
  engine.setupAudioGraph(stream);
  tabInformation.live = true;
  engine.tabInformation = tabInformation;
  if (engine.onStatusChange) engine.onStatusChange({ type: 'system', label: `${tabInformation.surface === 'browser' ? 'Browser Tab' : tabInformation.surface === 'window' ? 'Window' : 'Screen'}: ${tabInformation.title}`, info: tabInformation });
}

/**
 * Stops the share: the shared tab's tracks end, if they play or are parked, as with the browser's own "Stop sharing".
 *
 * Why: the STOP key of the WEB BROWSER RECEIVER in the BROWSER rack (Browser.WBSps.ca; user, 2026-12-12: "the very
 * first module on the inputs should be a web browser reciever"). A track stopped here sends no 'ended' event, so
 * this function does the work of that handler.
 */
export function stopSystemAudio(engine: XtmAudioEngine): void {
  const tabStream = engine.tabStream();
  if (!tabStream) return;
  const tabInformation: BrowserTabInformation | undefined = (tabStream as any).__wbsTabInfo;
  if (tabInformation) tabInformation.live = false;
  if (engine.tabInformation) engine.tabInformation.live = false;
  if (engine.parkedStreams.get('system') === tabStream) engine.parkedStreams.delete('system');
  const playing = engine.stream === tabStream;
  // STOP in a pop-out ends the share itself, not only this window's copy.
  if ((tabStream as any).__wbsOfOpener) openerEngine()?.stopTabShare();
  tabStream.getTracks().forEach((track) => track.stop());
  if (playing) {
    engine.stopCurrentSource();
    if (engine.onStatusChange) engine.onStatusChange({ type: 'disconnected', label: 'Audio Stopped' });
  }
}
