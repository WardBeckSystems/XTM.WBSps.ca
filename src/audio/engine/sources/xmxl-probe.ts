/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Probes the local MXL (Media eXchange Layer) ports: the Ward-Beck Audio Tap (8467) and the CBC/Radio-Canada MXL containers.
 *
 * Why: the discovery must know which MXL instances run on this computer and which flows they have. A separate file,
 * because the port probes are one job; the NMOS (Networked Media Open Specifications) and AoIP nodes come from xmxl-nmos.ts and xmxl-aoip.ts.
 *
 * The ports:
 * - 8467: the Ward-Beck Audio Tap and its MXL engine (/api/mxl);
 * - 9600: the CBC/Radio-Canada MXL Test Generator (/domains, then /pipeline/status for its flows);
 * - 9601: the CBC/Radio-Canada MXL WebRTC Receiver (/openapi.json);
 * - 9602: the CBC/Radio-Canada MXL Clip / File Player (/openapi.json, then /pipeline/status for its flow);
 * - 9699: the CBC/Radio-Canada MXL Domain Info GUI (/openapi.json).
 *
 * Used by: xmxl-discovery.ts. fetchWithTimeout is also used by xmxl-nmos.ts, xmxl-aoip.ts and xmxl-live.ts.
 */

import type { XmxlFlowInfo, XmxlInstance } from './xmxl-types';
import { generatorFlows, playerFlows } from './xmxl-cbc-flows';
import { tapBase, tapBases, TAP_PORT } from '../../../core/tap-base';

/** One port to probe. Why: CANDIDATE_TARGETS lists them. */
interface ProbeTarget {
  port: number;
  /** A CBC (Canadian Broadcasting Corporation) container: probe it only while the TAP's /api/cbc/status has services[cbc].up. */
  cbc?: string;
  path: string;
  type: XmxlInstance['type'];
  defaultName: string;
  method?: 'GET' | 'POST';
}
/** The ports to probe, in order. */
export const CANDIDATE_TARGETS: ProbeTarget[] = [
  { port: 8467, path: '/api/mxl', type: 'wbs-router', defaultName: 'WARD BECK TAP (MXL Engine)' },
  { port: 9600, path: '/domains', type: 'mxl-generator', defaultName: 'CBC MXL Test Generator', cbc: 'generator' },
  { port: 9601, path: '/openapi.json', type: 'mxl-receiver', defaultName: 'CBC MXL WebRTC Receiver', cbc: 'webrtc' },
  { port: 9602, path: '/openapi.json', type: 'mxl-player', defaultName: 'CBC MXL Clip / File Player', cbc: 'player' },
  { port: 9699, path: '/openapi.json', type: 'mxl-gui', defaultName: 'CBC MXL Domain Info GUI', cbc: 'info' },
];
/** Gives the CBC containers that the TAP sees up (its /api/cbc/status). None when the TAP is not there. Why: a CBC port is probed only while its container is up. */
export async function cbcUp(): Promise<Set<string>> {
  try {
    const res = await fetchWithTimeout(`${tapBase()}/api/cbc/status`, {}, 800);
    const st = res.ok ? await res.json() : {};
    return new Set(Object.entries(st.services ?? {}).filter(([, v]: [string, any]) => v?.up).map(([k]) => k));
  } catch {
    return new Set();
  }
}
/**
 * Fetches `url` with a time-out (default 450 milliseconds) and a JSON (JavaScript Object Notation) Accept header.
 *
 * Why: a port with nothing on it must not hold the scan. Each probe has its own short time-out.
 */
export async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 450): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: ctrl.signal,
      mode: 'cors',
      headers: {
        'Accept': 'application/json, text/plain, */*',
        ...(options.headers || {}),
      },
    });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}
/**
 * Gives a CBC container's /pipeline/status answer, or an empty object when it does not answer.
 *
 * Why: the generator and the player name their flows (UUIDs) and formats only in /pipeline/status (issue #96).
 */
async function pipelineStatus(baseUrl: string): Promise<any> {
  try {
    const res = await fetchWithTimeout(`${baseUrl}/pipeline/status`, { method: 'GET' }, 450);
    return res.ok ? await res.json() : {};
  } catch {
    return {};
  }
}
/**
 * Probes one port and reads the instance and its flows. Gives null when nothing answers.
 *
 * Why: each port has its own API (Application Programming Interface), so the instance's name and flows come from the port's own answer.
 */
export async function probeTarget(target: ProbeTarget): Promise<XmxlInstance | null> {
  // Probe the TAP on both names (Local Network Access treats them apart), or on the page's own origin when a Tap
  // served the page (tap-base.ts). Probe a container that the TAP saw up on 127.0.0.1 only.
  const bases = target.port === TAP_PORT ? tapBases() : [`http://127.0.0.1:${target.port}`];
  for (const baseUrl of bases) {
    const t0 = performance.now();
    const url = `${baseUrl}${target.path}`;

    try {
      const res = await fetchWithTimeout(url, { method: target.method || 'GET' }, 450);
      if (!res.ok && res.status !== 200 && res.status !== 204) continue;

      const latencyMs = Math.round(performance.now() - t0);
      let data: any = {};
      try {
        data = await res.json();
      } catch (_) {
        data = {};
      }

      const instance: XmxlInstance = {
        id: `xmxl-${target.port}`,
        name: target.defaultName,
        type: target.type,
        port: target.port,
        baseUrl,
        flows: [],
        status: 'online',
        latencyMs,
        lastSeen: Date.now(),
      };

      // Add the data of each port.
      if (target.port === 8467) {
        // The WARD BECK TAP with its MXL engine.
        instance.name = 'WARD BECK TAP (MXL Engine)';
        if (data.domain_id) instance.domainId = data.domain_id;
        if (data.active_source) instance.activeSource = data.active_source;
        const mainFlows: XmxlFlowInfo[] = [];
        if (Array.isArray(data.flows)) {
          mainFlows.push(...data.flows.map((f: any) => ({
            flowId: f.flow_id || 'unknown',
            label: f.label || f.flow_id,
            mediaType: f.media_type || 'audio/float32',
            sampleRate: f.sample_rate || 48000,
            channelCount: f.channel_count || 2,
            bufferLength: f.buffer_length || 480000,
            quantum: f.quantum || 256,
            writeHead: f.write_head || 0,
            writeSeq: f.write_seq || 0,
            taiTimestampNs: f.tai_timestamp_ns || 0,
            shmPath: f.shm_path || '',
            overrunCount: f.overrun_count || 0,
            underrunCount: f.underrun_count || 0,
          })));
        }
        // Add the flows of data.domains["Ward-Beck Test Signals"] too.
        const testDom = data.domains?.['Ward-Beck Test Signals'];
        if (testDom && Array.isArray(testDom.flows)) {
          for (const tf of testDom.flows) {
            const fid = tf.id || tf.flow_id;
            if (!mainFlows.some((mf) => mf.flowId === fid)) {
              mainFlows.push({
                flowId: fid,
                label: `⚡ ${tf.label || fid} (${tf.description || 'Test Signal'})`,
                mediaType: tf.media_type || 'audio/float32',
                sampleRate: typeof tf.sample_rate === 'object' ? (tf.sample_rate.numerator || 48000) : (tf.sample_rate || 48000),
                channelCount: tf.channel_count || 2,
                bufferLength: tf.buffer_length || 480000,
                quantum: tf.quantum || 256,
                shmPath: tf.path || '',
                active: tf.active === true,
              });
            }
          }
        }
        instance.flows = mainFlows;
      } else if (target.port === 9600) {
        // The CBC MXL Test Generator.
        instance.name = 'CBC/Radio-Canada MXL Test Generator';
        if (Array.isArray(data.domains) && data.domains.length > 0) {
          instance.domainId = data.domains[0].id || 'exercise-4';
          instance.domainLabel = data.domains[0].label || data.domains[0].description;
        }
        instance.flows = generatorFlows(await pipelineStatus(baseUrl));
      } else if (target.port === 9601) {
        instance.name = 'CBC/Radio-Canada MXL Receiver Demo';
        instance.domainId = 'exercise-4';
        if (data?.info?.title) instance.name = data.info.title;
      } else if (target.port === 9602) {
        instance.name = 'CBC/Radio-Canada MXL File / Clip Player';
        instance.domainId = 'exercise-4';
        if (data?.info?.title) instance.name = data.info.title;
        instance.flows = playerFlows(await pipelineStatus(baseUrl));
      } else if (target.port === 9699) {
        instance.name = 'CBC/Radio-Canada MXL Domain Info GUI';
        instance.domainId = 'exercise-4';
        if (data?.info?.title) instance.name = data.info.title;
      } else if (target.port === 8100) {
        instance.name = 'BareMetal Audio / NMOS IS-04 Supervisor';
        if (data?.node) instance.name = `BareMetal Audio (${data.node})`;
      } else if (target.port === 8040) {
        instance.name = 'Ward-Beck Systems MXL DSP Host (wbs_mxl_host)';
        instance.domainId = 'domain-wbs-dmf-01';
      }

      return instance;
    } catch (_) {
      // Try the next host name.
    }
  }

  return null;
}
