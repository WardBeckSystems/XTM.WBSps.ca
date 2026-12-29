/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The names that FIND lists beside the views: every stream, receiver and channel that the page already knows (#324).
 *
 * Why: the fastest route to a feed is its name. Nothing here asks the Audio Tap for anything: the lists are what the
 * views, the router and the discovery hold already.
 *
 * The file also carries the row that FIND wants opened to the view that draws it (the view may not be built yet).
 * Why a separate file: it has no page in it, so tools/check-find-names.mjs tests it in Node.
 * Used by: src/app/lower-unit-switcher.ts (FIND), src/views/discovery-view.ts, SUB MODULE - NMOS-IS-05.WBSps.ca/web.
 */

/** Where a found name opens. */
export interface FindTarget {
  /** The view of the footer's key. */
  view: string;
  /** The tab of the DISCOVERY bay, by the name its key says; none: the first. */
  tab?: string;
  /** The row that the view opens once it is drawn. */
  row?: { list: 'discovery' | 'is05'; value: string };
  /** The flow that the Audio Flux Capacitor shows. */
  flow?: { instance: string; id: string };
  /** The console channel whose whole path opens. */
  channel?: number;
}

/** One name that FIND can list. */
export interface FindName {
  name: string;
  /** What it is and where it opens, shown beside the name. */
  where: string;
  /** More words that find it. */
  more: string[];
  target: FindTarget;
}

/** A row of /api/discovery (`wild`, `mine` or `wrapped`). */
interface DiscoveryRow { key?: string; id?: string; name?: string }
/** The answer of /api/discovery, as far as FIND reads it. */
export interface DiscoveryNames { wild?: DiscoveryRow[]; mine?: DiscoveryRow[]; wrapped?: DiscoveryRow[] }
/** A row of GET /api/is05. */
interface NmosRow { id: string; label?: string }
/** The answer of GET /api/is05, as far as FIND reads it: one page of each list. */
export interface NmosNames { senders?: { rows?: NmosRow[] }; receivers?: { rows?: NmosRow[] } }

/** What the page knows now. */
export interface KnownSources {
  /** The instances of the discovery loop (xmxl-discovery.ts). */
  instances: { id: string; type: string; flows: { flowId: string; label: string }[] }[];
  /** The announced sessions that the router's receivers can take. */
  sessions: { name: string }[];
  /** The names that the user gave the transmitters, by flow. */
  transmitterNames: Record<string, string>;
  /** The receiver lines of the router. */
  receivers: { line: number; name: string }[];
  /** The names that the user gave the router's inputs ('' when none). */
  inputs: string[];
  /** The console channels. */
  channels: { channel: number; name: string }[];
}

/** The last answer of /api/discovery that the DISCOVERY view had; null when it had none or the Tap stopped answering. */
let discovery: DiscoveryNames | null = null;
/** Every NMOS (Networked Media Open Specifications) sender and receiver that the IS-05 view has had a page with, by list and id. */
const nmos = { senders: new Map<string, string>(), receivers: new Map<string, string>() };

/** Keeps what the DISCOVERY view last heard. */
export function noteDiscoveryNames(reply: DiscoveryNames | null): void {
  discovery = reply;
}

/** Keeps the names of the pages that the IS-05 view read; null (the Tap stopped answering) forgets them. */
export function noteNmosNames(reply: NmosNames | null): void {
  for (const list of ['senders', 'receivers'] as const) {
    if (!reply) nmos[list].clear();
    for (const row of reply?.[list]?.rows ?? []) nmos[list].set(row.id, String(row.label ?? ''));
  }
}

/** The instance types of the discovery loop that are heard on the network: DISCOVERY lists them. */
const NETWORK_TYPES = ['aes67-node', 'ravenna-node', 'dante-node', 'nmos-node'];

/** Gives every name, each once. The first source of a name wins: the one that opens nearest to it. */
export function findNames(known: KnownSources): FindName[] {
  const names = new Map<string, FindName>();
  const add = (kind: string, name: string | undefined, where: string, target: FindTarget, more: string[] = []) => {
    const said = String(name ?? '').trim();
    const identity = `${kind}|${said.toLowerCase()}`;
    if (said && !names.has(identity)) names.set(identity, { name: said, where, more, target });
  };
  const discoveryTarget = (name: string, tab?: string): FindTarget => ({ view: 'discovery', tab, row: { list: 'discovery', value: name } });
  for (const row of discovery?.wild ?? []) add('stream', row.name, 'STREAM · DISCOVERY', discoveryTarget(row.name ?? ''));
  for (const row of [...(discovery?.mine ?? []), ...(discovery?.wrapped ?? [])]) add('stream', row.name, 'STREAM · RAV2SAP', discoveryTarget(row.name ?? '', 'RAV2SAP'));
  for (const instance of known.instances) {
    const heard = NETWORK_TYPES.includes(instance.type);
    for (const flow of instance.flows) {
      // (a flow's label ends in its format, "(2ch @ 48000Hz)": not part of its name)
      const said = flow.label.replace(/ \(\d+ ?ch\b[^()]*\)$/, '');
      add('stream', said, heard ? 'STREAM · DISCOVERY' : 'STREAM · FLUX CAPACITOR',
        heard ? discoveryTarget(said) : { view: 'data', flow: { instance: instance.id, id: flow.flowId } });
    }
  }
  for (const session of known.sessions) add('stream', session.name, 'STREAM · DISCOVERY', discoveryTarget(session.name));
  for (const name of Object.values(known.transmitterNames)) add('stream', name, 'STREAM · TRANSMITTERS', { view: 'mxl' });
  for (const [list, what] of [['senders', 'NMOS SENDER'], ['receivers', 'NMOS RECEIVER']] as const) {
    for (const [id, label] of nmos[list]) add(what, label, what, { view: 'discovery', tab: 'NMOS IS-05', row: { list: 'is05', value: `${list}/${id}` } });
  }
  for (const line of known.receivers) {
    const receiver = `RX ${line.line + 1}`;
    add('receiver', line.name, line.name === receiver ? 'RECEIVER' : `RECEIVER ${receiver}`, { view: 'receivers' }, [receiver, 'receiver']);
  }
  for (const name of known.inputs) add('input', name, 'ROUTER INPUT', { view: 'routing' });
  for (const { channel, name } of known.channels) {
    add(`channel ${channel}`, name, name === `CH ${channel}` ? 'CHANNEL' : `CHANNEL ${channel}`, { view: 'channelpath', channel }, [`CH ${channel}`, `channel ${channel}`]);
  }
  return [...names.values()];
}

/** Gives the key of the DISCOVERY row ("wild|key", "mine|key", "wrapped|id") of a name, or null when none has it. */
export function discoveryRowOf(reply: DiscoveryNames, name: string): string | null {
  const wanted = name.trim().toLowerCase();
  // (the discovery loop's flow names can end in more words than the row's name: the name, then a space)
  for (const exact of [true, false]) {
    for (const column of ['wild', 'mine', 'wrapped'] as const) {
      for (const row of reply[column] ?? []) {
        const said = String(row.name ?? '').trim().toLowerCase();
        if (said && (exact ? wanted === said : wanted.startsWith(`${said} `))) return `${column}|${column === 'wrapped' ? row.id : row.key}`;
      }
    }
  }
  return null;
}

/** How long a wanted row waits for its view to be drawn (30 s). Why: a row long gone must not open later. */
const WANTED_MILLISECONDS = 30_000;
/** The rows wanted, by list, and until when. */
const wanted = new Map<string, { value: string; until: number }>();

/** Asks the view of `list` to open a row. */
export function wantRow(list: 'discovery' | 'is05', value: string): void {
  wanted.set(list, { value, until: Date.now() + WANTED_MILLISECONDS });
}

/** Gives the row wanted in `list`, or null. The view calls rowTaken() once it has opened it. */
export function wantedRow(list: 'discovery' | 'is05'): string | null {
  const row = wanted.get(list);
  return row && row.until > Date.now() ? row.value : null;
}

/** Forgets the row wanted in `list`. */
export function rowTaken(list: 'discovery' | 'is05'): void {
  wanted.delete(list);
}
