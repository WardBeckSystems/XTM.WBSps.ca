/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Sends the Audio Tap what the operator declares about a performer: the name, and the microphone model, on the flow of
 * that performer's microphone. The Tap puts it in the SDP (Session Description Protocol) of each output that the flow
 * feeds (POST /api/aes67 {"declare": …}), for C2PA (Coalition for Content Provenance and Authenticity) use.
 *
 * Why: the user asked for declarations sent from the XTM (Ward-Beck XTM console).
 *
 * The rules:
 * - A name goes on the network only for a performer whose DECLARE switch is on. Every switch starts off. With all
 *   switches off, and nothing to take off, this file asks the Tap nothing.
 * - A declaration is a statement. Nothing is signed or verified, and no word here says so.
 * - Only the name, and the maker and model of the microphone, are sent: never the microphone catalogue.
 * - The Tap keeps declarations in memory only, so they are sent again every few seconds while a page is open.
 * - This browser takes off only the flows that it declared itself.
 *
 * Node runs this file in tools/check-declarations.mjs, so it imports types only.
 */
import type { FaderCh } from '../../SUB MODULE - Faders.WBSps.ca/web/api-types';
import type { PerformerGroup } from './store';

export interface Declaration { name: string; microphone?: string }
/** The number and flow of a console channel, with the names of GET /api/faders. */
export type DeclaredChannel = Pick<FaderCh, 'ch' | 'flow'>;
export type ChosenMicrophones = Record<string, { maker?: string; model?: string } | undefined>;

/** The key of the flows that this browser declared, for each Tap address. */
export const SENT_KEY = 'xtm.declarations.sent';
/** The key under which the FADERS rack keeps the microphone picked for each console channel. */
const MICROPHONES_KEY = 'xtm.faders.mics';

/** The maker and model of the microphone on `flow`, or nothing when no channel, or two different models, say so. */
function microphoneOn(flow: string, channels: DeclaredChannel[], microphones: ChosenMicrophones): string {
  const models = new Set<string>();
  for (const channel of channels) {
    const chosen = channel.flow === flow ? microphones[channel.ch] : undefined;
    if (chosen?.maker && chosen.model) models.add(`${chosen.maker} ${chosen.model}`);
  }
  return models.size === 1 ? [...models][0]! : '';
}

/**
 * The declaration of each flow. A flow that two declared performers share is in `shared` and is not declared: the
 * console cannot state which of them is heard.
 */
export function declarationsFor(all: PerformerGroup[], channels: DeclaredChannel[], microphones: ChosenMicrophones): { declare: Record<string, Declaration>; shared: string[] } {
  const names = new Map<string, Set<string>>();
  for (const performer of all.flatMap((group) => group.performers)) {
    const name = String(performer.name).trim();
    if (performer.declare !== true || !performer.microphone || !name) continue;
    names.set(performer.microphone, (names.get(performer.microphone) ?? new Set()).add(name));
  }
  const declare: Record<string, Declaration> = {}, shared: string[] = [];
  for (const [flow, found] of names) {
    if (found.size > 1) { shared.push(flow); continue; }
    const microphone = microphoneOn(flow, channels, microphones);
    declare[flow] = microphone ? { name: [...found][0]!, microphone } : { name: [...found][0]! };
  }
  return { declare, shared };
}

/** What the last send did. `idle`: nothing is switched on and nothing is to be taken off. */
export interface DeclarationStatus { state: 'idle' | 'sent' | 'unsupported' | 'refused' | 'unreachable'; count: number; shared: number }

export interface SenderEnvironment {
  tap: string;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  request: (address: string, options?: RequestInit) => Promise<Response>;
  performers: () => PerformerGroup[];
}

function kept<Value>(storage: SenderEnvironment['storage'], key: string, otherwise: Value): Value {
  try { return (JSON.parse(storage.getItem(key) || 'null') as Value | null) ?? otherwise; } catch { return otherwise; }
}

function keepSent(environment: SenderEnvironment, flows: string[]): void {
  const all = kept<Record<string, string[]>>(environment.storage, SENT_KEY, {});
  environment.storage.setItem(SENT_KEY, JSON.stringify({ ...all, [environment.tap]: flows }));
}

/** The console channels and their flows. With no answer the names go without a microphone model. */
async function channelsOfTap(environment: SenderEnvironment): Promise<DeclaredChannel[]> {
  try {
    const response = await environment.request(`${environment.tap}/api/faders`, { cache: 'no-store' });
    return response.ok ? ((await response.json()) as { channels?: DeclaredChannel[] }).channels ?? [] : [];
  } catch { return []; }
}

/** Posts `declare`. A Tap with no declarations answers that it wants `flow_id or all`, and changes nothing. */
async function post(environment: SenderEnvironment, declare: Record<string, Declaration | object>): Promise<DeclarationStatus['state']> {
  try {
    const response = await environment.request(`${environment.tap}/api/aes67?fields=flow_id`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ declare }),
    });
    if (response.ok) return 'sent';
    return (await response.text()).includes('flow_id or all required') ? 'unsupported' : 'refused';
  } catch { return 'unreachable'; }
}

/** Sends the declarations of now, and takes off the ones of this browser that are switched off or gone. */
export async function sendDeclarations(environment: SenderEnvironment): Promise<DeclarationStatus> {
  const all = environment.performers();
  const before = kept<Record<string, string[]>>(environment.storage, SENT_KEY, {})[environment.tap] ?? [];
  const wanted = all.some((group) => group.performers.some((performer) => performer.declare === true));
  const microphones = kept<ChosenMicrophones>(environment.storage, MICROPHONES_KEY, {});
  const channels = wanted && Object.keys(microphones).length ? await channelsOfTap(environment) : [];
  const { declare, shared } = declarationsFor(all, channels, microphones);
  const flows = Object.keys(declare), off = before.filter((flow) => !declare[flow]);
  if (!flows.length && !off.length) return { state: 'idle', count: 0, shared: shared.length };
  // kept before the post: a page that closes in the middle still knows what it must take off
  keepSent(environment, [...flows, ...off]);
  const state = await post(environment, { ...declare, ...Object.fromEntries(off.map((flow) => [flow, {}])) });
  if (state === 'sent') keepSent(environment, flows);
  if (state === 'unsupported') keepSent(environment, []);
  return { state, count: state === 'sent' ? flows.length : 0, shared: shared.length };
}
