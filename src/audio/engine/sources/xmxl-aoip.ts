/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds AoIP nodes through the TAP: the Dante devices, the RAVENNA (RAVENNA audio-over-IP technology) hosts and the AES67 SAP (Session Announcement Protocol) sessions.
 *
 * Why: the discovery lists the AoIP nodes beside the MXL (Media eXchange Layer) instances. A separate file, because the AoIP probe is one
 * job of the discovery. xmxl-aoip-flows.ts makes the instances from the TAP's answers.
 *
 * Used by: xmxl-discovery.ts.
 */

import type { XmxlInstance } from './xmxl-types';
import { fetchWithTimeout } from './xmxl-probe';
import { danteInstances, ravennaInstances, sapInstance, type WildStream } from './xmxl-aoip-flows';
import { tapBases } from '../../../core/tap-base';

/**
 * Gives the streams that the TAP heard (/api/discovery `wild`). Gives none when the TAP does not answer.
 *
 * Why: the `wild` list holds the SDP (Session Description Protocol) format (channels, encoding, rate) of each RAVENNA and SAP stream.
 */
async function heardStreams(base: string): Promise<WildStream[]> {
  try {
    const response = await fetchWithTimeout(`${base}/api/discovery`, { method: 'GET' }, 700);
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data?.wild) ? data.wild : [];
  } catch {
    return [];
  }
}

/**
 * Gives the AoIP nodes that the TAP found (port 8467, /api/aoip and /api/discovery). Gives none when the TAP does
 * not answer.
 *
 * Why: the TAP sees the network; a public page cannot. Each node and each format comes from the TAP (issue #96).
 */
export async function probeAoipFromHost(): Promise<XmxlInstance[]> {
  for (const base of tapBases()) {
    try {
      const response = await fetchWithTimeout(`${base}/api/aoip`, { method: 'GET' }, 700);
      if (!response.ok) continue;
      const [data, wild] = [await response.json(), await heardStreams(base)];
      const now = Date.now();
      const sap = sapInstance(data, wild, now);
      return [...danteInstances(data, now), ...ravennaInstances(data, wild, now), ...(sap ? [sap] : [])];
    } catch (_) {}
  }
  return [];
}
