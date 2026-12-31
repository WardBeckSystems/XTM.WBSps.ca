/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The signal path of one console channel, hop by hop, as the SDP (Session Description Protocol) texts of the Tap tell it:
 * where its audio comes from, its inserts, its M470F, the buses and sub-groups it reaches and what they feed out.
 *
 * Why: user, 2026-12-20: "clicking a single digit should bring up that channel in a bucket by itself", "so selecting 1.
 * open up the WHOLE signal path based on the SDP", and a rack of the real modules. The workspace rule: every connection
 * is signalled by SDP, no default fallbacks (2026-12-19). So each link here is a hop that the Tap publishes, never a
 * guess: a hop that is not there is a gap (`NO SDP`), drawn plainly.
 *
 * Where the hops come from (only GETs):
 * - GET /api/graph (Ward-Beck-Audio-Tap apps/mxl/src/graph.rs): every flow with its hop, its inputs and its steps, the
 *   same hops that the AES67 (Audio Engineering Society standard 67) transmitters print in their SDPs (`a=x-wbs-path`, `a=x-wbs-step`,
 *   plugin/src/path.rs).
 * - GET /api/aes67: the transmitters, each with its SDP text: the outputs of a flow, and the application and domain
 *   that made it (`a=x-wbs-app`, `a=x-wbs-domain`, core/plugin/src/shape.rs) when the Tap prints them.
 * - The strip of the channel (GET /api/faders through SUB MODULE - Faders.WBSps.ca/web/faders.ts): only the flow that is patched
 *   into it, the first hop to read.
 *
 * Pure (no DOM (Document Object Model)): the view (channel-path-view.ts) draws the hops as module faces.
 */

import type { MapEdge, MapNode } from './graph-layout';
import type { SignalType } from '../core/signal-types';


/** One node of /api/graph with its hop: the inputs (another flow, or a signal from outside the Tap) and the steps. */
export interface PathNode extends MapNode {
  inputs?: { flow?: string; origin?: string }[];
  steps?: { what: string; control?: string | null }[];
}
/** The reply of GET /api/graph, as the path reads it. */
export interface PathGraph { nodes: PathNode[]; edges: MapEdge[] }
/** One AES67 transmitter of GET /api/aes67: its flow, the flow it sends, its name, its state and its SDP text. */
export interface Sender { flow_id: string; source_flow?: string | null; name: string; running?: boolean; idle?: boolean; blocked?: boolean; sdp?: string | null; multicast_ip?: string; port?: number }
/** The strip of the channel, as far as the path needs it. */
export interface PathStrip { flow: string; on: boolean; 'm1': boolean; 'm2': boolean; subs: boolean[]; 'aux': { on?: boolean; 'level_db': number }[] }

/** What a hop is in the path: where it stands, left to right. */
export type PathRole = 'source' | 'insert' | 'fader' | 'bus' | 'group' | 'output';
/** The application and domain that an SDP declares (`a=x-wbs-app:M473 SUB`, `a=x-wbs-domain:SUMMING`). */
export interface SdpTags { model: string; name: string; domain: string }

/** One hop of the path. */
export type PathHop =
  /** A flow of the Tap and its hop; `line` is the part of its step that names this channel. */
  | { kind: 'flow'; role: PathRole; id: string; node: PathNode; line?: string; senders: Sender[] }
  /** A signal from outside the Tap: the first input of a hop, in words. */
  | { kind: 'origin'; role: 'source'; words: string }
  /** The channel's own M470F. */
  | { kind: 'fader'; role: 'fader'; channel: number }
  /** An M473 sub-group that a hop names (`M473 SUB-GROUP n:`), with that line. */
  | { kind: 'group'; role: 'group'; group: number; line: string }
  /** The M479 `AUX` masters of the `AUX` numbers in `auxiliaries` (top 4: `AUX` 1-4, top 8: `AUX` 5-8). */
  | { kind: 'auxiliary'; role: 'bus'; top: 4 | 8; auxiliaries: number[] }
  /** A console equaliser module that a hop names by its id ("M462B.11 Parametric …"). */
  | { kind: 'equaliser'; role: 'insert'; moduleId: string; node: PathNode }
  /** An AES67 transmitter of a flow on the path: its SDP. */
  | { kind: 'sender'; role: 'output'; sender: Sender; tags: SdpTags | null }
  /** A missing hop (`hard`: no SDP tells it) or a plain state (no source, `CH` OFF); `title` is the screen, `why` the words. */
  | { kind: 'gap'; role: PathRole; title: string; why: string; hard: boolean }
  /** More hops than the rack shows: their count and ids. */
  | { kind: 'more'; role: PathRole; ids: string[]; why: string };

/**
 * The flow ids that the Tap gives the buses and the insert sends of the faders, and the type of signal of each.
 * Why: the Tap declares these ids; the words of a flow's label are never read for a type.
 */
const FLOW_SIGNAL_TYPES: [RegExp, SignalType][] = [
  [/^wbs-faders-master$/, 'main'],
  [/^wbs-faders-(sub|s\d+)$/, 'group'],
  [/^wbs-faders-(aux|a\d+)$/, 'aux'],
  [/^wbs-faders-g?filt-\d/, 'equaliser'],
  [/^wbs-faders-g?comp-\d/, 'dynamics'],
];

/**
 * Gives the type of signal of a flow of the path: from its Tap id, else from its place in the path (a source of the
 * channel is an input, a sub-group is a group). Nothing when neither tells it.
 */
export function flowSignalType(id: string, role: PathRole): SignalType | undefined {
  const known = FLOW_SIGNAL_TYPES.find(([pattern]) => pattern.test(id))?.[1];
  if (known) return known;
  if (role === 'source') return 'input';
  return role === 'group' ? 'group' : undefined;
}

/** The levels above the channel's source that the path climbs. Why: a source of a source of a source is another path. */
const UP_DEPTH = 2;
/** The inputs of one hop that the path climbs. */
const UP_WIDTH = 2;
/** The flows fed by a bus that the path shows, then a `more` hop. */
const DOWN_WIDTH = 3;
/** The transmitters of one flow that the path shows. */
const SENDER_WIDTH = 2;

/** Gives the application and domain that an SDP text declares, or null when it declares none. Why: the plate shows them. */
export function sdpTags(sdp: string | null | undefined): SdpTags | null {
  const app = /^a=x-wbs-app:(\S+)\s*(.*)$/m.exec(sdp ?? '');
  const domain = /^a=x-wbs-domain:(.+)$/m.exec(sdp ?? '');
  if (!app && !domain) return null;
  return { model: app?.[1]?.trim() ?? '', name: app?.[2]?.trim() ?? '', domain: domain?.[1]?.trim().toUpperCase() ?? '' };
}

/** Gives the session name and the address of an SDP text: `s=` and `c=` with the port of `m=`. Why: a transmitter's plate. */
export function sdpAddress(sdp: string | null | undefined): { session: string; address: string } {
  const session = /^s=(.*)$/m.exec(sdp ?? '')?.[1]?.trim() ?? '';
  const connection = /^c=IN IP[46] ([^/\s]+)/m.exec(sdp ?? '')?.[1] ?? '';
  const port = /^m=audio (\d+)/m.exec(sdp ?? '')?.[1] ?? '';
  return { session, address: connection ? `${connection}${port ? `:${port}` : ''}` : '' };
}

/** Tells if a node tells its hop: an input, a step, or idle by design. Why: a flow on the map with none has no SDP path. */
const tellsHop = (node: PathNode): boolean => !!(node.inputs?.length || node.steps?.length || node.idle);

/** Gives the parts of the steps of `node` ("; " between the strips of a bus). Why: one part names one strip or sub-group. */
const partsOf = (node: PathNode): string[] => (node.steps ?? []).flatMap((step) => step.what.split('; ')).map((part) => part.trim()).filter(Boolean);

/**
 * Gives the hops of channel `channel`, in signal order: its source (climbing UP_DEPTH hops), its insert sends and the
 * modules that take them, its M470F, each bus whose hop names the channel, the sub-groups and `AUX` masters that those
 * hops name, and what the buses feed and send.
 * Why: user, 2026-12-20: "so selecting 1. open up the WHOLE signal path based on the SDP"; a missing hop is a gap.
 */
export function channelPath(channel: number, strip: PathStrip | null, graph: PathGraph | null, senders: Sender[], equaliserIds: ReadonlySet<string>): PathHop[] {
  if (!graph) return [{ kind: 'gap', role: 'source', title: 'NO SDP', why: 'The Tap does not answer GET /api/graph: no hop can be read.', hard: true }, { kind: 'fader', role: 'fader', channel }];
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const fedBy = new Map<string, string[]>();
  for (const edge of graph.edges) (fedBy.get(edge.from) ?? fedBy.set(edge.from, []).get(edge.from)!).push(edge.to);
  const sendersOf = (id: string): Sender[] => senders.filter((sender) => (sender.source_flow || sender.flow_id) === id && !sender.flow_id.endsWith('.gst')).slice(0, SENDER_WIDTH);
  const flowHop = (role: PathRole, node: PathNode, line?: string): PathHop => ({ kind: 'flow', role, id: node.id, node, line, senders: sendersOf(node.id) });
  const senderHops = (hop: PathHop): PathHop[] => (hop.kind === 'flow' ? hop.senders.map((sender): PathHop => ({ kind: 'sender', role: 'output', sender, tags: sdpTags(sender.sdp) })) : []);
  const hops: PathHop[] = [];

  // 1. The source, from the top of its hops down to the flow patched into the strip.
  if (!strip) hops.push({ kind: 'gap', role: 'source', title: 'NO TAP', why: `CH ${channel}: the strip is not read (GET /api/faders): its source is not known.`, hard: true });
  else if (!strip.flow) hops.push({ kind: 'gap', role: 'source', title: 'NO SOURCE', why: `CH ${channel}: no flow is patched into the strip, so there is no SDP to read.`, hard: false });
  else {
    const seen = new Set<string>();
    const climb = (id: string, depth: number): void => {
      if (seen.has(id)) return;
      seen.add(id);
      const node = byId.get(id);
      if (!node) { hops.push({ kind: 'gap', role: 'source', title: 'NO SDP', why: `${id}: not on the Tap's map (GET /api/graph): no hop tells where it comes from.`, hard: true }); return; }
      const inputs = node.inputs ?? [];
      if (depth < UP_DEPTH) {
        for (const input of inputs.slice(0, UP_WIDTH)) {
          if (input.flow) climb(input.flow, depth + 1);
          else if (input.origin) hops.push({ kind: 'origin', role: 'source', words: input.origin });
        }
        if (inputs.length > UP_WIDTH) hops.push({ kind: 'more', role: 'source', ids: inputs.slice(UP_WIDTH).map((input) => input.flow ?? input.origin ?? ''), why: `${inputs.length - UP_WIDTH} more inputs of ${id}` });
      } else if (inputs.length) hops.push({ kind: 'more', role: 'source', ids: inputs.map((input) => input.flow ?? input.origin ?? ''), why: `${id} is fed by ${inputs.length} more hops: its own path` });
      if (!tellsHop(node)) hops.push({ kind: 'gap', role: 'source', title: 'NO SDP', why: `${id}: its hop tells no input and no step.`, hard: true });
      hops.push(flowHop('source', node));
    };
    climb(strip.flow, 0);
  }

  // 2. The insert sends of the strip (wbs-faders-<kind>-<n>: the INSERT points, the `EQ`, the COMPRESSOR) and what takes
  // them, in the order of the signal; the POST FADER INSERT (postins) comes after the M470F (user, 2026-12-31).
  const sendPattern = new RegExp(`^wbs-faders-(?!g)([a-z]+)-${channel}$`);
  const order = ['preeqins', 'filt', 'comp', 'ins', 'postins'];
  const kindOf = (node: PathNode): string => sendPattern.exec(node.id)![1]!;
  const sends = graph.nodes.filter((node) => sendPattern.test(node.id)).sort((first, second) => order.indexOf(kindOf(first)) - order.indexOf(kindOf(second)));
  const sendHops = (send: PathNode): void => {
    hops.push(flowHop('insert', send));
    if (!tellsHop(send)) hops.push({ kind: 'gap', role: 'insert', title: 'NO SDP', why: `${send.id}: its hop tells no input and no step.`, hard: true });
    const takers = fedBy.get(send.id) ?? [];
    if (!takers.length) hops.push({ kind: 'gap', role: 'insert', title: 'NO SDP', why: `${send.id}: no hop takes it as an input, so its return is not signalled.`, hard: true });
    for (const taker of takers.slice(0, 2)) {
      const node = byId.get(taker);
      if (!node) continue;
      const moduleId = /^(M\d{3}[A-Z]?\.\d+)\b/.exec(node.steps?.[0]?.what ?? '')?.[1] ?? '';
      if (moduleId && equaliserIds.has(moduleId)) hops.push({ kind: 'equaliser', role: 'insert', moduleId, node });
      else hops.push(flowHop('insert', node));
    }
  };
  sends.filter((send) => kindOf(send) !== 'postins').forEach(sendHops);

  // 3. The strip itself, then what is after its fader.
  hops.push({ kind: 'fader', role: 'fader', channel });
  sends.filter((send) => kindOf(send) === 'postins').forEach(sendHops);

  // 4. The buses whose hop names the strip, and what their hops name and feed.
  const stripLine = new RegExp(`^M470F (?:CH|ST) ${channel}:\\s*(.*)$`);
  const lineOf = (node: PathNode): string | undefined => partsOf(node).map((part) => stripLine.exec(part)?.[1]).find((line) => line !== undefined);
  // (not the strip's own insert sends: their step names the strip too, but they are not a bus)
  // (in a console's order: MASTER, then SUB and its sub-groups, then `AUX`, then any other bus)
  const busOrder = (id: string): number => { const at = ['wbs-faders-master', 'wbs-faders-sub', 'wbs-faders-aux'].indexOf(id); return at < 0 ? 3 : at; };
  const buses = graph.nodes.filter((node) => !sendPattern.test(node.id)).map((node) => ({ node, line: lineOf(node) }))
    .filter((pair): pair is { node: PathNode; line: string } => pair.line !== undefined)
    .sort((first, second) => busOrder(first.node.id) - busOrder(second.node.id));
  if (!buses.length) {
    const assigned = !!strip && (strip.m1 || strip.m2 || strip.subs.some(Boolean) || strip.aux.some((send) => send.on !== false && send.level_db > -60));
    if (strip && strip.flow && strip.on && assigned) hops.push({ kind: 'gap', role: 'bus', title: 'NO SDP', why: `CH ${channel} is ON and assigned, but no bus hop names M470F CH ${channel}.`, hard: true });
    else hops.push({ kind: 'gap', role: 'bus', title: !strip?.flow ? 'NO FLOW' : !strip.on ? 'CH OFF' : 'NO BUS', why: `CH ${channel} reaches no bus: ${!strip?.flow ? 'no source patched' : !strip.on ? 'CH ON is off' : 'not assigned to a MASTER, SUB or AUX'}.`, hard: false });
  }
  // the lines that name each sub-group, from every hop (MASTER, `AUX`)
  const groupLines = new Map<number, string>();
  for (const node of graph.nodes) for (const part of partsOf(node)) {
    const match = /^M473 SUB-GROUP (\d+):/.exec(part);
    if (match && !groupLines.has(+match[1]!)) groupLines.set(+match[1]!, part);
  }
  for (const { node, line } of buses) {
    const busHop = flowHop('bus', node, line);
    hops.push(busHop);
    hops.push(...senderHops(busHop));
    // SUB n: the M473 that the hops name, else a gap (nothing signals that SUB n reaches its sub-group)
    const subs = /\bto SUB ([\d, ]+)/.exec(line)?.[1]?.split(',').map((number) => +number.trim()).filter((number) => number > 0) ?? [];
    const unsignalled: number[] = [];
    for (const group of subs) {
      const groupLine = groupLines.get(group);
      if (groupLine) hops.push({ kind: 'group', role: 'group', group, line: groupLine });
      else unsignalled.push(group);
    }
    if (unsignalled.length) hops.push({ kind: 'gap', role: 'group', title: 'NO SDP', why: `SUB ${unsignalled.join(', ')} → M473 SUB-GROUP ${unsignalled.join(', ')}: no hop names ${unsignalled.length > 1 ? 'these sub-groups' : 'this sub-group'}, so the link is not signalled.`, hard: true });
    // `AUX` n: its M479 master and the `AUX`'s own flow
    const auxiliaries = [...line.matchAll(/\bAUX (\d+)\b/g)].map((match) => +match[1]!);
    for (const top of [4, 8] as const) {
      const these = auxiliaries.filter((auxiliary) => auxiliary > top - 4 && auxiliary <= top);
      if (these.length) hops.push({ kind: 'auxiliary', role: 'bus', top, auxiliaries: these });
    }
    const outputNames = [node.id, ...auxiliaries.map((auxiliary) => `wbs-faders-a${auxiliary}`).filter((id) => byId.has(id))];
    for (const out of outputNames) {
      const outNode = byId.get(out)!;
      if (out !== node.id) {
        hops.push(flowHop('output', outNode));
        if (!tellsHop(outNode)) hops.push({ kind: 'gap', role: 'output', title: 'NO SDP', why: `${out}: its hop tells no input (it should name ${node.id}) and no step.`, hard: true });
        hops.push(...sendersOf(out).map((sender): PathHop => ({ kind: 'sender', role: 'output', sender, tags: sdpTags(sender.sdp) })));
      }
      const fed = (fedBy.get(out) ?? []).filter((id) => byId.has(id));
      for (const id of fed.slice(0, DOWN_WIDTH)) {
        const fedHop = flowHop('output', byId.get(id)!);
        hops.push(fedHop, ...senderHops(fedHop));
      }
      if (fed.length > DOWN_WIDTH) hops.push({ kind: 'more', role: 'output', ids: fed.slice(DOWN_WIDTH), why: `${out} feeds ${fed.length - DOWN_WIDTH} more flows` });
    }
  }
  return hops;
}
