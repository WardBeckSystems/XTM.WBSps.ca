/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Runs the sender of declarations.ts while a page of the XTM (Ward-Beck XTM console) is open: at each change of the
 * performers, and again every few seconds, because a Tap that restarted has forgotten them.
 *
 * Why a separate file: declarations.ts is the rule and runs in Node; this file is the browser's clock and events.
 */
import { tapBase } from '../../src/core/tap-base';
import { sendDeclarations, type DeclarationStatus } from './declarations';
import { CHANGED, groups } from './store';

export const STATUS_CHANGED = 'xtm-declarations-status';
const REPEAT_MILLISECONDS = 5000;
/** A request without an answer after this time counts as no answer, so that the next send is not held up. */
const PATIENCE_MILLISECONDS = 4000;

let status: DeclarationStatus = { state: 'idle', count: 0, shared: 0 };
let busy = false, again = false, started = false;

async function send(): Promise<void> {
  if (busy) { again = true; return; }
  busy = true;
  try {
    do {
      again = false;
      const next = await sendDeclarations({
        tap: tapBase(), storage: localStorage, performers: groups,
        request: (address, options) => fetch(address, { ...options, signal: AbortSignal.timeout(PATIENCE_MILLISECONDS) }),
      });
      const changed = JSON.stringify(next) !== JSON.stringify(status);
      status = next;
      if (changed) window.dispatchEvent(new CustomEvent(STATUS_CHANGED));
    } while (again);
  } finally {
    busy = false;
  }
}

/** The words for the last send. They never say signed or verified, but to deny it. */
export function statusText(): string {
  const shared = status.shared ? ` ${status.shared} shared microphone(s) not declared.` : '';
  const text = {
    idle: 'No name is being sent.',
    sent: `${status.count} declaration(s) given to the Audio Tap: stated, not signed, not verified.`,
    unsupported: 'This Audio Tap does not take declarations: nothing is on the network.',
    refused: 'The Audio Tap refused the declarations.',
    unreachable: 'No answer from the Audio Tap: not sent, or not taken off.',
  }[status.state];
  return text + shared;
}

export function startDeclarations(): void {
  if (started) return;
  started = true;
  window.addEventListener(CHANGED, () => void send());
  window.addEventListener('storage', () => void send());
  setInterval(() => void send(), REPEAT_MILLISECONDS);
  void send();
}
