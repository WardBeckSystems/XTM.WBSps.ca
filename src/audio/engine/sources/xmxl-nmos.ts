/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds NMOS (Networked Media Open Specifications) IS-04 nodes: through the TAP's /api/nmos, or directly on the broadcast subnet.
 *
 * Why: the discovery lists NMOS nodes and their flows beside the MXL (Media eXchange Layer) instances. A separate file, because the NMOS
 * probes are one job of the discovery.
 *
 * Used by: xmxl-discovery.ts.
 */

import type { XmxlFlowInformation, XmxlInstance } from './xmxl-types';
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
      const response = await fetchWithTimeout(`${base}/api/nmos`, { method: 'GET' }, 600);
      if (!response.ok) continue;
      const data = await response.json();
      if (!data.nodes || !Array.isArray(data.nodes) || data.nodes.length === 0) continue;

      return data.nodes.map((node: any) => {
        const nodeLabel = node.node?.hostname || node.node?.label || node.ip;
        return {
          id: `nmos-${node.ip.replace(/\./g, '-')}`,
          name: `NMOS IS-04: ${nodeLabel} (${node.node?.label || 'AES67 / ST 2110-30'})`,
          type: 'nmos-node' as const,
          port: node.port || 80,
          baseUrl: `http://${node.ip}:${node.port}`,
          domainId: 'nmos-is04',
          domainLabel: 'NMOS IS-04 Broadcast Network',
          status: 'online' as const,
          latencyMilliseconds: 6,
          lastSeen: Date.now(),
          flows: (node.flows || []).map((flow: any) => {
            const channels = parseInt(flow.tags?.channels?.[0] || '8', 10);
            const rate = parseInt(flow.tags?.clockRate?.[0] || '48000', 10);
            const fmt = flow.tags?.encodingName?.[0] || 'L24';
            return {
              flowId: flow.id,
              label: `${flow.label || flow.id.substring(0, 8)} (${channels}ch ${fmt} @ ${rate}Hz)`,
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
    const response = await fetchWithTimeout(url, { method: 'GET' }, 700);
    if (!response.ok) return null;
    const self = await response.json();
    let flows: XmxlFlowInformation[] = [];

    try {
      const flowsResponse = await fetchWithTimeout(`http://${target.host}:${target.port}/x-nmos/v1.0/node/flows`, { method: 'GET' }, 700);
      if (flowsResponse.ok) {
        const flowsData = await flowsResponse.json();
        if (Array.isArray(flowsData)) {
          flows = flowsData.map((flow: any) => {
            const channels = parseInt(flow.tags?.channels?.[0] || '8', 10);
            const rate = parseInt(flow.tags?.clockRate?.[0] || '48000', 10);
            const fmt = flow.tags?.encodingName?.[0] || 'L24';
            return {
              flowId: flow.id,
              label: `${flow.label || flow.id.substring(0, 8)} (${channels}ch ${fmt} @ ${rate}Hz)`,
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
      latencyMilliseconds: 10,
      lastSeen: Date.now(),
    };
  } catch (_) {
    return null;
  }
}
