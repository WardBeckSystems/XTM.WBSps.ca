/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Makes the receipts of the time check from real answers only: the NTP (Network Time Protocol) log of the Tap (GET /api/ntp, from chrony) or
 * the Date header of this page's web server.
 *
 * Why: before (issue #95), each receipt named an NRC (National Research Council Canada time service) stratum-1 server and said LOCKED, but the values came from a
 * HEAD to the page or from random numbers. A receipt now names the server that answered and has only the values that
 * the answer gave. A separate file, because it has no network and no state: the NTP service fetches, this file maps,
 * and tools/check-ntp-receipts.mjs tests it in Node.
 *
 * Rules:
 * - A Tap receipt: server, stratum, offset and jitter from chrony. LOCKED only when chrony is synchronized, else
 *   UNSYNCED. An NRC server (time.nrc.ca, time.chu.nrc.ca, or one of their addresses) is marked `nrc`.
 * - An HTTP (HyperText Transfer Protocol) receipt: the page host, COARSE, no stratum. The Date header has 1 s steps, so the offset is ±500 milliseconds.
 * - The id is the server and the time of the answer. Two fetches of the same Tap receipt give the same id.
 *
 * Used by: ntp-service.ts.
 */

import type { NtpReceipt } from './ntp-types';

/** The NRC-CNRC servers and the names that a receipt shows. Why: an NRC answer names its authority. */
const NRC_NAMES: Record<string, string> = {
  'time.nrc.ca': 'NRC-CNRC, Ottawa',
  'time.chu.nrc.ca': 'NRC-CNRC CHU, Ottawa',
};

/**
 * Gives a chrony duration ("+845us", "-2.472ms", "1032.5s", "12ns") in milliseconds, or null when there is none.
 *
 * Why: the Tap gives the offset, the delay and the jitter as chrony writes them.
 */
export function durationMilliseconds(text: unknown): number | null {
  if (typeof text === 'number' && isFinite(text)) return text;
  if (typeof text !== 'string') return null;
  const match = /^\s*([+-]?\d+(?:\.\d+)?)\s*(ns|us|µs|ms|s)\s*$/.exec(text);
  if (!match) return null;
  const scale = match[2] === 'ns' ? 1e-6 : match[2] === 'us' || match[2] === 'µs' ? 1e-3 : match[2] === 'ms' ? 1 : 1000;
  return Number(match[1]) * scale;
}

/**
 * Gives the NRC host name of a chrony server ("132.246.11.229 (time.nrc.ca)", "209.87.228.6"), or null.
 *
 * Why: chrony often names a server by its address only. The Tap lists the addresses of each NRC server.
 */
export function nrcHostOf(server: string, nrcServers: unknown): string | null {
  for (const host of Object.keys(NRC_NAMES)) {
    if (server.includes(host)) return host;
  }
  if (!Array.isArray(nrcServers)) return null;
  for (const nrcServer of nrcServers) {
    const addresses: unknown[] = Array.isArray(nrcServer?.addresses) ? nrcServer.addresses : [];
    if (typeof nrcServer?.name === 'string' && addresses.some(address => typeof address === 'string' && server.includes(address))) return nrcServer.name;
  }
  return null;
}

/**
 * Gives the receipts of a Tap GET /api/ntp answer, oldest first. An answer without receipts gives none.
 *
 * Why: the Tap logs each NTP answer that the clock took. These are the only real NTP receipts the page can show.
 */
export function tapReceipts(api: any): NtpReceipt[] {
  const list: any[] = Array.isArray(api?.receipts) ? api.receipts : [];
  const out: NtpReceipt[] = [];
  for (const row of list) {
    const seconds = Number(row?.t);
    const server = typeof row?.server === 'string' ? row.server : '';
    if (!isFinite(seconds) || seconds <= 0 || !server) continue;
    const milliseconds = Math.round(seconds * 1000);
    const nrc = nrcHostOf(server, api?.nrc_servers);
    const address = server.split(' ')[0];
    const refid = api?.probes?.[address]?.refid;
    const stratum = Number(row.stratum);
    out.push({
      id: `${server}@${milliseconds}`,
      timestamp: milliseconds,
      server,
      serverName: nrc ? NRC_NAMES[nrc] ?? nrc : server,
      nrc: nrc !== null,
      stratum: isFinite(stratum) && row.stratum !== null && row.stratum !== '' ? stratum : null,
      referenceId: typeof refid === 'string' ? refid : null,
      offsetMilliseconds: durationMilliseconds(row.offset),
      roundTripDelayMilliseconds: durationMilliseconds(row.delay),
      jitterMilliseconds: durationMilliseconds(row.jitter),
      precision: 'chrony',
      protocol: 'NTP, by chrony on the Tap',
      status: row.synchronized === true ? 'LOCKED' : 'UNSYNCED',
      isoUtc: new Date(milliseconds).toISOString(),
      isoLocal: new Date(milliseconds).toString(),
      syncSource: 'tap',
    });
  }
  return out.sort((first, second) => first.timestamp - second.timestamp);
}

/**
 * Gives the receipt of an HTTP check: the HEAD went out at `t1` and came back at `t4` (wall milliseconds), and the server's Date
 * header said `serverEpoch` (milliseconds, whole seconds).
 *
 * Why: with no Tap, the page's own web server is the only clock the page can ask. The receipt says so: the page host,
 * COARSE, 1 s steps.
 */
export function httpDateReceipt(host: string, sentAt: number, receivedAt: number, serverEpoch: number): NtpReceipt {
  const rtt = Math.max(0, receivedAt - sentAt);
  // The Date header drops the milliseconds: the server time is within [serverEpoch, serverEpoch + 1000). Take the middle.
  const offset = serverEpoch + 500 - (sentAt + rtt / 2);
  return {
    id: `${host}@${receivedAt}`,
    timestamp: receivedAt,
    server: host,
    serverName: "This page's web server",
    nrc: false,
    stratum: null,
    referenceId: null,
    offsetMilliseconds: Math.round(offset),
    roundTripDelayMilliseconds: Number(rtt.toFixed(1)),
    jitterMilliseconds: null,
    precision: '±500 ms',
    protocol: 'HTTP Date header (1 s)',
    status: 'COARSE',
    isoUtc: new Date(receivedAt).toISOString(),
    isoLocal: new Date(receivedAt).toString(),
    ledger: { clientSentAt: sentAt, serverReceivedAt: serverEpoch, serverSentAt: serverEpoch, clientReceivedAt: receivedAt },
    syncSource: 'http-date',
  };
}
