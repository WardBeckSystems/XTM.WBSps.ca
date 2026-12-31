/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * NEEDS A NEWER AUDIO TAP: a view whose endpoint the running Tap does not have says so (XTM (Ward-Beck XTM console)
 * issue 263). The page is deployed ahead of the Tap releases, and such a view would else look empty or say NO TAP.
 *
 * - While the view shows, it asks its endpoint. Only the answer 404 writes the words: no answer is NO TAP, which the
 *   view says itself.
 * - The words are an attribute of the view's element, drawn by css/components/newer-tap.css over its top edge. Thus a
 *   view that draws itself again keeps them, and no module repository needs code for this.
 * - A Tap that was told to leave modules out (GET /api/version `modules`) answers 404 too, however new it is: the words
 *   then name both reasons.
 * - The answer is not kept: after the Tap is replaced, the words go away without a reload.
 *
 * A view that calls a new endpoint needs one line in NEEDS.
 *
 * Names in the words: SCTE (Society of Cable Telecommunications Engineers), OBS (Open Broadcaster Software), AES70
 * (Audio Engineering Society standard 70), MIDI (Musical Instrument Digital Interface).
 *
 * Used by: src/app.ts (the views of the page), src/views/discovery-view.ts (the tabs of the DISCOVERY bay),
 * src/views/data-stream-view.ts (the eye of the Audio Flux Capacitor).
 */
import { tapBase } from '../core/tap-base';
import { ShownTimer } from '../modules/visible-loop';
import '../../css/components/newer-tap.css';

/** The time between two questions while a view shows, in milliseconds. */
const AGAIN_MILLISECONDS = 5000;

/** Each element with an endpoint that Audio Tap release v26.12.22 does not have: what needs it and the endpoint.
 *  LIGHTING PLACEMENT is the exception: that release has /api/lighting, so its words show only on an older Tap. */
const NEEDS: Readonly<Record<string, readonly [what: string, endpoint: string]>> = {
  '#snapshotsStage': ['SNAPSHOTS', '/api/snapshot'],
  '#radiomixStage': ['THE M450 RADIO MIXER', '/api/radiomix'],
  '#scteStage': ['SCTE TRIGGERS', '/api/scte'],
  '#crowdStage': ['THE AUDIENCE BUCKET', '/api/crowd'],
  '#laffStage': ['THE LAFF BOX', '/api/laff'],
  '#timerStage': ['THE SCOREBOARD', '/api/scoreboard'],
  '#vbvlcStage': ['THE VLC REMOTE', '/api/vlc'],
  '#vblightplaceStage': ['LIGHTING PLACEMENT', '/api/lighting'],
  '#vbcompanionsStage': ['COMPANIONS', '/api/companions'],
  '#vbavplayerStage': ['THE A/V PLAYER', '/api/avplayer'],
  // only X728 and X729 of this bucket: its other units are served by the release
  '#vbconditioningStage': ['X728 SCALER AND X729 DYNAMIC RANGE', '/api/conditioning/scaler'],
  '#telephoneStage': ['TELEPHONE', '/api/telephone'],
  '#assetsStage': ['THE ASSET CATALOGUE', '/api/catalogue'],
  // the stage holds the input and the output module; no release has either endpoint
  '#transportStreamStage': ['TRANSPORT STREAM', '/api/transport-stream'],
  '#changeoverStage': ['THE A/V CHANGEOVER', '/api/changeover'],
  '#obsStage': ['THE OBS SCOREBOARD', '/api/scoreboard'],
  '#sportsControlStage': ['THE GAME’S SCORE STREAMS AND SOUNDS', '/api/sports/outputs'],
  '#showStage1': ['THE GAME’S SCORE STREAMS AND SOUNDS', '/api/sports/outputs'],
  // the first module of each tab: the bay itself has no box (display: contents)
  '#dvAes70 > :first-child': ['AES70', '/api/aes70'],
  // the eye draws the two PREMIX mixes without it
  '.rc-eye-col': ['THE M1 AND M2 SOURCE LIST', '/api/mixmanifest'],
};

/** Tells if the Tap that runs leaves modules out by choice (tap-modules.ts). */
async function leavesModulesOut(): Promise<boolean> {
  try {
    const response = await fetch(`${tapBase()}/api/version`, { cache: 'no-store' });
    return response.ok && !!((await response.json()) as { modules?: unknown }).modules;
  } catch { return false; }
}

/** Asks the endpoint once, then writes the words on the element or takes them away. */
async function ask(element: HTMLElement, what: string, endpoint: string): Promise<void> {
  let missing = false;
  try {
    missing = (await fetch(`${tapBase()}${endpoint}`, { cache: 'no-store' })).status === 404;
  } catch { /* no Tap: the view says NO TAP */ }
  if (!missing) delete element.dataset.newerTap;
  else if (await leavesModulesOut()) element.dataset.newerTap = `${what}: NOT IN THIS AUDIO TAP. The Tap that runs has no ${endpoint}: its choice of modules leaves it out, or it needs a newer Tap.`;
  else element.dataset.newerTap = `${what}: NEEDS A NEWER AUDIO TAP. The Tap that runs has no ${endpoint}.`;
}

/** Watches the element that a selector of NEEDS finds; does nothing when the page does not have it. */
export function watchNewerTap(selector: string): void {
  const element = document.querySelector<HTMLElement>(selector);
  const need = NEEDS[selector];
  if (element && need) new ShownTimer(AGAIN_MILLISECONDS, () => void ask(element, ...need)).watch(element);
}

/** Watches each element of NEEDS that the page has at start. */
export function initialiseNewerTapNotices(): void {
  Object.keys(NEEDS).forEach(watchNewerTap);
}
