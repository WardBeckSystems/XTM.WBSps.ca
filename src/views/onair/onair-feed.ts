/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The requests of the ON AIR screen: GET only, and only what a tile on the screen asks for, while the screen shows.
 *
 * Why a separate file: the screen draws; this file asks the Audio Tap. An answer that does not come is null, never the
 * last one, so that a lamp cannot stay lit on old news.
 *
 * Used by: ../onair-view.ts.
 */
import { tapBase } from '../../core/tap-base';
import { ShownTimer, onShown } from '../../modules/visible-loop';
import { PATHS, noAnswers, type Answers, type Endpoint, type Tile } from './onair-state';
import { RECEIPTS_PATH, nothingTold, receiptBody } from './onair-receipts';
import { clientName } from '../../app/rewindle';
import { MICROPHONE_KEYS, microphoneStrips, type MicrophoneStrips } from '../../../SUB MODULE - Faders.WBSps.ca/web/input-in-use.ts';

const POLL_MILLISECONDS = 500;
/** An answer later than this is no answer. */
const PATIENCE_MILLISECONDS = 2000;
/** The console channels that have a microphone picked in this browser, for each of their two inputs. */
export function microphoneChannels(): MicrophoneStrips {
  return microphoneStrips(localStorage.getItem(MICROPHONE_KEYS[1]), localStorage.getItem(MICROPHONE_KEYS[2]));
}

async function ask(endpoint: Endpoint): Promise<unknown> {
  try {
    const response = await fetch(`${tapBase()}${PATHS[endpoint]}`, { cache: 'no-store', signal: AbortSignal.timeout(PATIENCE_MILLISECONDS) });
    return response.ok ? await response.json() : null;
  } catch { return null; }
}

/** Polls for the screen in `element`: `wanted` says what to ask, `take` gets the answers. */
export function watchAnswers(element: Element, wanted: () => Endpoint[], take: (answers: Answers) => void): void {
  let busy = false;
  const poll = async (): Promise<void> => {
    if (busy) return;
    busy = true;
    const asked = wanted();
    const replies = await Promise.all(asked.map(ask));
    busy = false;
    take(Object.assign(noAnswers(), Object.fromEntries(asked.map((endpoint, index) => [endpoint, replies[index]]))));
  };
  new ShownTimer(POLL_MILLISECONDS, () => void poll()).watch(element);
}

/** A touch that switches one microphone or channel: the only change this screen sends to the Audio Tap. */
export function toggle(source: string, answers: Answers): void {
  const [kind, digits] = source.split(':');
  const number = Number(digits);
  const station = kind === 'turret' ? answers.intercom?.stn.find((candidate) => candidate.n === number) : undefined;
  const channel = kind === 'channel' ? answers.faders?.channels.find((candidate) => candidate.ch === number) : undefined;
  const change = station ? { path: PATHS.intercom, body: { stn: { n: number, mic: !station.mic } } }
    : channel ? { path: PATHS.faders, body: { ch: number, on: !channel.on } } : null;
  if (!change) return;
  void fetch(`${tapBase()}${change.path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change.body) }).catch(() => {});
}

/**
 * Makes the receipts of the screen in `element`. The function that it gives is called after each paint.
 *
 * Why: the view paints; this keeps what was told, sends the POST and leaves the book when the screen hides.
 */
export function screenReceipts(element: Element): (tiles: Tile[], answers: Answers) => void {
  const name = `screen-${clientName().replace(/[^a-z0-9]+/gi, '-').replace(/^xtm-/, '')}`;
  let told = nothingTold(), absent = false;
  const post = (body: Record<string, unknown>): void => {
    void fetch(`${tapBase()}${RECEIPTS_PATH}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
      .then((response) => { if (response.status === 404) absent = true; })
      .catch(() => { /* no Tap: the next declaration tries again */ });
  };
  // a hidden screen shows nothing: it leaves the book
  onShown(element, (shown) => { if (!shown && told.paths && !absent) { post({ owner: name, receivers: [] }); told = nothingTold(); } });
  return (tiles, answers) => {
    if (absent) return;
    const next = receiptBody(name, 'ON AIR SCREEN', tiles, answers, told, Date.now());
    told = next.told;
    if (next.body) post(next.body);
  };
}
