/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The parts of a meter bridge (XTM (Ward-Beck XTM console) issue 454).
 *
 * A part is one `mount` function: it draws itself in the host element that it is given, keeps itself up to date while
 * it shows, and gives back the function that stops it. The same code runs in the footer and in a cell of a bridge
 * (the TALK row is the first: the COMS module's `mountTalkRow` is in the footer, src/app/talk-row.ts, and is the part
 * `talk` here).
 *
 * The rules of a part:
 * - It has no element `id`: it can be on a page twice (two bridges, or the footer and a bridge).
 * - It loads its own code when it is first mounted (`load`): a page without a bridge loads none of it.
 * - With no Audio Tap it shows its rest state (needles at rest, keys off) and says NO TAP; it never invents a value.
 * - `source` and `meters` never change sound: INPUT 1 to 4 of a bridge picks what that bridge's meters show.
 *
 * | Part      | Shows                                         | Reads                          |
 * |-----------|-----------------------------------------------|--------------------------------|
 * | `meters`  | One pair of meters on one flow                | GET /api/mxl/rings (meter-feed.ts) |
 * | `source`  | INPUT 1 to 4 for the meters of its bridge     | Its four settings              |
 * | `monitor` | MUTE, DIM, MONO of one M475A                  | /api/headphones                |
 * | `hear`    | HEAR 1 to 4 and loudspeakers A / B (XTM issue 436) | /api/headphones           |
 * | `talk`    | The TALK row of the intercom (XTM issue 435)  | /api/coms/talk-groups          |
 * | `clock`   | The time of day                               | This computer                  |
 * | `timer`   | Timer A or B                                  | src/app/timer-feed.ts          |
 * | `dark`    | The DARK key (XTM issue 448)                  | Nothing                        |
 *
 * The part `status` (the status line, XTM issue 421) is not in this list yet: a layout that names it keeps it, and its
 * cell reads NOT IN THIS VERSION until the part is added here.
 *
 * Why a separate file: the builder (src/views/members/bridge-editor.ts) lists the parts, the live bridge
 * (bridge-live.ts) mounts them, and BUILD names them in a recipe; tools/member-recipe.mjs reads the identifiers here.
 */

/** The settings of one part in one place: texts, numbers and booleans. */
export type PartSettingValues = Readonly<Record<string, string | number | boolean>>;

/** What INPUT 1 to 4 of one bridge picked. It belongs to one bridge, so two bridges do not fight over it. */
export interface PartSource {
  /** The flow that the meters of this bridge show now ('' for none). */
  flow(): string;
  /** Calls `listener` when the flow changes. Gives the function that stops the calls. */
  onChange(listener: () => void): () => void;
  /** The flows of INPUT 1 to 4 ('' for an input with no flow). */
  inputs(): readonly string[];
  /** The pressed input, 1 to 4. */
  chosen(): number;
  /** Presses an input. Nothing is sent: only the meters of this bridge follow. */
  choose(input: number): void;
}

/** What a part is given when it is mounted. */
export interface PartContext {
  place: 'footer' | 'bridge';
  settings: PartSettingValues;
  source: PartSource;
}

/** A part: draws itself in `host`, and gives the function that takes it out again. */
export type MountPart = (host: HTMLElement, context: PartContext) => () => void;

/** One setting of a part, as the builder asks it. */
export interface PartSetting {
  key: string;
  name: string;
  kind: 'text' | 'number' | 'choice';
  /** For `choice`: each value and its name. */
  choices?: readonly (readonly [value: string, name: string])[];
  /** A line under the field. */
  hint?: string;
}

/** A part as the catalogue lists it. Widths are in columns of the bridge (12 across). */
export interface BridgePart {
  identifier: string;
  name: string;
  does: string;
  smallestWidth: number;
  usualWidth: number;
  settings?: readonly PartSetting[];
  load: () => Promise<MountPart>;
}

/** The setting of a flow: a flow's identifier or its name, as the Tap lists them. */
const FLOW_HINT = 'The name or the identifier of a flow, as DATA lists it';

/** Every part, in the order of the catalogue. */
export const BRIDGE_PARTS: readonly BridgePart[] = [
  {
    identifier: 'meters', name: 'METERS', does: 'One pair of meters on one flow', smallestWidth: 2, usualWidth: 4,
    settings: [
      { key: 'flow', name: 'FLOW', kind: 'text', hint: `"source": it follows INPUT 1 to 4 of this bridge. Else: ${FLOW_HINT.toLowerCase()}` },
      { key: 'channel', name: 'FIRST CHANNEL', kind: 'number', hint: '1 for channels 1 and 2' },
    ],
    load: () => import('./parts/meters-part').then((code) => code.mountMeters),
  },
  {
    identifier: 'source', name: 'INPUT 1-4', does: 'Picks what the meters of this bridge show. It never changes sound', smallestWidth: 2, usualWidth: 3,
    settings: [1, 2, 3, 4].map((input) => ({ key: `input_${input}`, name: `INPUT ${input}`, kind: 'text' as const, hint: FLOW_HINT })),
    load: () => import('./parts/source-part').then((code) => code.mountSource),
  },
  {
    identifier: 'monitor', name: 'MONITOR', does: 'MUTE, DIM and MONO of one M475A', smallestWidth: 2, usualWidth: 3,
    settings: [{ key: 'output', name: 'OUTPUT', kind: 'text', hint: 'The output (sink) of an M475A, as its screen names it. Empty: Cue/HP' }],
    load: () => import('./parts/monitor-part').then((code) => code.mountMonitorKeys),
  },
  {
    identifier: 'hear', name: 'HEAR', does: 'HEAR 1 to 4 and loudspeakers A / B of the control room', smallestWidth: 3, usualWidth: 4,
    load: () => import('./parts/hear-part').then((code) => code.mountHear),
  },
  {
    identifier: 'talk', name: 'TALK', does: 'The four talk groups of the intercom', smallestWidth: 3, usualWidth: 4,
    load: () => import('./parts/talk-part').then((code) => code.mountTalk),
  },
  {
    identifier: 'clock', name: 'CLOCK', does: 'The time of day of this computer', smallestWidth: 1, usualWidth: 2,
    load: () => import('./parts/clock-part').then((code) => code.mountClock),
  },
  {
    identifier: 'timer', name: 'TIMER', does: 'Timer A or B', smallestWidth: 1, usualWidth: 2,
    settings: [{ key: 'timer', name: 'TIMER', kind: 'choice', choices: [['a', 'A'], ['b', 'B']] }],
    load: () => import('./parts/timer-part').then((code) => code.mountTimer),
  },
  {
    identifier: 'dark', name: 'DARK', does: 'The DARK key: the wireframe look; hold for black screens, the audio untouched', smallestWidth: 1, usualWidth: 1,
    load: () => import('./parts/dark-part').then((code) => code.mountDark),
  },
];

/** Gives the part `identifier`, or undefined for a part that this version does not know. */
export const bridgePart = (identifier: string): BridgePart | undefined => BRIDGE_PARTS.find((part) => part.identifier === identifier);

/** A source for a place with no INPUT 1 to 4 (the footer): no flow, and a press does nothing. */
export const NO_SOURCE: PartSource = { flow: () => '', onChange: () => () => {}, inputs: () => [], chosen: () => 1, choose: () => {} };

/**
 * Mounts the part `identifier` in `host`. The part's code loads first; the function that is given back stops the part
 * (also when it is called before the code arrived). An unknown part writes NOT IN THIS VERSION and mounts nothing.
 */
export function mountPart(identifier: string, host: HTMLElement, context: PartContext): () => void {
  const part = bridgePart(identifier);
  if (!part) { host.textContent = 'NOT IN THIS VERSION'; host.classList.add('bridge-part-unknown'); return () => {}; }
  let stop: (() => void) | null = null;
  let stopped = false;
  void part.load().then((mount) => { if (!stopped) stop = mount(host, context); })
    // a member build that does not name the part has no code for it (tools/member-build-plugin.mjs)
    .catch((error: Error) => { if (!stopped) host.textContent = /member build/.test(String(error?.message)) ? `${part.name}: NOT IN THIS BUILD` : `${part.name} DID NOT LOAD`; });
  return () => { stopped = true; stop?.(); stop = null; };
}
