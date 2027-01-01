/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The held TEST key of an outgoing tally (XTM (Ward-Beck XTM console) issue 449): one press sends the tally by hand,
 * to prove the lamp or relay at the far end.
 *
 * The rule is the Tap's (Module-Core `utils/tally/src/holds.rs`): the Tap lays the test over the real state, and ends
 * it by itself. This file is the page's half:
 *
 * | The hand                         | What the page sends                                                  |
 * |----------------------------------|----------------------------------------------------------------------|
 * | Goes down                        | The hold, with the name of this window as `holder`                   |
 * | Stays down                       | The same hold again, each second                                     |
 * | Lets go, or the press is ended   | The release, with `keepalive`, so that it leaves a closing page      |
 * | The page or the network is gone  | Nothing: the Tap ends the test 3 seconds after the last repeat       |
 *
 * A TEST key is `hold_only` under `tapOrHold` (src/core/tap-or-hold.ts): it is on only while it is held.
 *
 * Used by: the TALLY bucket (X738 the picked lamp, X749 the picked lamp device, X748 the picked display), the NDI
 * (Network Device Interface) receivers and the IS-07 TEST module.
 */
import { tapBase } from './tap-base';
import type { HeldKey } from './tap-or-hold';

/** How often the page repeats a hold. The Tap ends a hold 3 seconds after the last repeat. */
export const HOLD_REPEAT_MILLISECONDS = 1000;

/** The name of this window in each hold. Why: with two windows on one key, the last to let go ends the test. */
export const windowHolder = `window-${Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0')}`;

/** What one TEST key sends. */
export interface HeldTestOrder {
  /** The name of the key, one for each key of the console: 'tally/lamp/3/test'. */
  name: string;
  /** The route of the Tap: '/api/tally'. */
  route: string;
  /** The body of the hold (`on` true) and of the release (`on` false), with the holder in the place the route wants. */
  body(on: boolean, holder: string): Record<string, unknown>;
  /** Gets each answer of the Tap (the new state), or null when the request failed. */
  answered?(reply: unknown): void;
}

/** What the key uses of its window. Why: the test gives its own, with no network and no waiting. */
export interface HeldTestWorld {
  send(route: string, body: Record<string, unknown>, keepalive: boolean): Promise<unknown>;
  every(milliseconds: number, action: () => void): unknown;
  stop(timer: unknown): void;
}

/** The browser: `fetch` to the Tap, and the window's timers. */
export const browserWorld: HeldTestWorld = {
  send: (route, body, keepalive) => fetch(`${tapBase()}${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null),
  every: (milliseconds, action) => window.setInterval(action, milliseconds),
  stop: (timer) => window.clearInterval(timer as number),
};

/** The holds that repeat now, by key name. Why: a face draws itself again while a key is held; the key is then new. */
const repeating = new Map<string, unknown>();

/** Tells if this window holds the key now. Why: the key is lit from the first moment, before the Tap answers. */
export function holdsTest(name: string): boolean {
  return repeating.has(name);
}

/** Starts or ends the hold of one key. Gives the answer of the Tap to the hold or the release. */
export function holdTest(order: HeldTestOrder, on: boolean, world: HeldTestWorld = browserWorld): Promise<unknown> {
  const before = repeating.get(order.name);
  if (before !== undefined) world.stop(before);
  repeating.delete(order.name);
  const send = (keepalive: boolean): Promise<unknown> => world.send(order.route, order.body(on, windowHolder), keepalive).then((reply) => { order.answered?.(reply); return reply; });
  if (on) repeating.set(order.name, world.every(HOLD_REPEAT_MILLISECONDS, () => { void send(false); }));
  return send(!on);
}

/**
 * Gives the key for `tapOrHold`: on only while held. It is lit for the rule only by this window's own hold, so a
 * test that another window holds does not stop a press here: with two holders, the last to let go ends the test.
 */
export function heldTestKey(order: HeldTestOrder, world: HeldTestWorld = browserWorld): HeldKey {
  return { name: order.name, manner: 'hold_only', lit: holdsTest(order.name), turn: (on) => holdTest(order, on, world) };
}
