/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds NMOS (Networked Media Open Specifications) IS-04 nodes: through the TAP's /api/nmos, or directly on the broadcast subnet.
 *
 * Why: the discovery lists NMOS nodes and their flows beside the MXL (Media eXchange Layer) instances. A separate file, because the NMOS
 * probes are one job of the discovery.
 *
 * Used by: xmxl-discovery.ts.
 */

import type { XmxlFlowInfo, XmxlInstance } from './xmxl-types';
import { fetchWithTimeout } from './xmxl-probe';
import { tapBases } from '../../../core/tap-base';

/** One NMOS node to probe directly. */
interface NmosProbeTarget {
  host: string;
  port: number;
  type: 'nmos-node';
  defaultName: string;
}
/** The NMOS nodes to probe directly. Why: the WBS-32me (uNet2500) is the hardware node on the broadcast subnet. */
export const NMOS_TARGETS: NmosProbeTarget[] = [
  { host: '44.44.44.158', port: 80, type: 'nmos-node', defaultName: 'WBS-32me (uNet2500)' },
  { host: 'WBS-32me.local', port: 80, type: 'nmos-node', defaultName: 'WBS-32me' },
];
/** Gives the NMOS nodes that the TAP found (port 8467, /api/nmos), with their flows. Why: the TAP sees the network; a public page cannot. */
export async function probeNmosFromHost(): Promise<XmxlInstance[]> {
  for (const base of tapBases()) {
    try {
      const res = await fetchWithTimeout(`${base}/api/nmos`, { method: 'GET' }, 600);
      if (!res.ok) continue;
      const data = await res.json();
      if (!data.nodes || !Array.isArray(data.nodes) || data.nodes.length === 0) continue;

      return data.nodes.map((n: any) => {
        const nodeLbl = n.node?.hostname || n.node?.label || n.ip;
        return {
          id: `nmos-${n.ip.replace(/\./g, '-')}`,
          name: `NMOS IS-04: ${nodeLbl} (${n.node?.label || 'AES67 / ST 2110-30'})`,
          type: 'nmos-node' as const,
          port: n.port || 80,
          baseUrl: `http://${n.ip}:${n.port}`,
          domainId: 'nmos-is04',
          domainLabel: 'NMOS IS-04 Broadcast Network',
          status: 'online' as const,
          latencyMs: 6,
          lastSeen: Date.now(),
          flows: (n.flows || []).map((flw: any) => {
            const channels = parseInt(flw.tags?.channels?.[0] || '8', 10);
            const rate = parseInt(flw.tags?.clockRate?.[0] || '48000', 10);
            const fmt = flw.tags?.encodingName?.[0] || 'L24';
            return {
              flowId: flw.id,
              label: `${flw.label || flw.id.substring(0, 8)} (${channels}ch ${fmt} @ ${rate}Hz)`,
              mediaType: `audio/${fmt}`,
              sampleRate: rate,
              channelCount: channels,
              bufferLength: 480000,
              quantum: 256,
            };
          }),
        };
      });
    } catch (_) {}
  }
  return [];
}
/** Probes an NMOS node on the broadcast subnet directly (for example 44.44.44.158). Gives null when it does not answer. Why: the fallback when the TAP found no node. */
export async function probeDirectNmos(target: NmosProbeTarget): Promise<XmxlInstance | null> {
  const url = `http://${target.host}:${target.port}/x-nmos/v1.0/node/self`;
  try {
    const res = await fetchWithTimeout(url, { method: 'GET' }, 700);
    if (!res.ok) return null;
    const self = await res.json();
    let flows: XmxlFlowInfo[] = [];

    try {
      const fRes = await fetchWithTimeout(`http://${target.host}:${target.port}/x-nmos/v1.0/node/flows`, { method: 'GET' }, 700);
      if (fRes.ok) {
        const fData = await fRes.json();
        if (Array.isArray(fData)) {
          flows = fData.map((flw: any) => {
            const channels = parseInt(flw.tags?.channels?.[0] || '8', 10);
            const rate = parseInt(flw.tags?.clockRate?.[0] || '48000', 10);
            const fmt = flw.tags?.encodingName?.[0] || 'L24';
            return {
              flowId: flw.id,
              label: `${flw.label || flw.id.substring(0, 8)} (${channels}ch ${fmt} @ ${rate}Hz)`,
              mediaType: `audio/${fmt}`,
              sampleRate: rate,
              channelCount: channels,
              bufferLength: 480000,
              quantum: 256,
            };
          });
        }
      }
    } catch (_) {}

    return {
      id: `nmos-${target.host.replace(/[\.:]/g, '-')}`,
      name: `NMOS IS-04: ${self.hostname || self.label || target.defaultName}`,
      type: 'nmos-node' as const,
      port: target.port,
      baseUrl: `http://${target.host}:${target.port}`,
      domainId: 'nmos-is04',
      domainLabel: 'NMOS IS-04 Broadcast Network',
      flows,
      status: 'online' as const,
      latencyMs: 10,
      lastSeen: Date.now(),
    };
  } catch (_) {
    return null;
  }
}
