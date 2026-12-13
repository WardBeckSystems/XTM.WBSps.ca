/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Finds AoIP nodes through the TAP's /api/aoip: Dante devices, Ravenna streams, the AES67 SAP bus and the
 * LikeDotAudio MoipBuddy gateway.
 *
 * Why: the discovery lists the AoIP nodes beside the MXL instances. A separate file, because the AoIP probe is one
 * job of the discovery.
 *
 * Used by: xmxl-discovery.ts.
 */

import type { XmxlInstance } from './xmxl-types';
import { fetchWithTimeout } from './xmxl-probe';

/**
 * Gives the AoIP nodes that the TAP found (port 8467, /api/aoip). Gives none when the TAP does not answer.
 *
 * Why: the TAP sees the network; a public page cannot. The Dante channel groups, the Ravenna address and the
 * MoipBuddy entry are fixed in this code; only the device, stream and session names come from the TAP.
 */
export async function probeAoipFromHost(): Promise<XmxlInstance[]> {
  const hosts = ['127.0.0.1', 'localhost'];
  for (const host of hosts) {
    try {
      const res = await fetchWithTimeout(`http://${host}:8467/api/aoip`, { method: 'GET' }, 700);
      if (!res.ok) continue;
      const data = await res.json();
      const instances: XmxlInstance[] = [];

      // 1. The Dante devices and their channels.
      const danteDevs = data.dante?.devices || [];
      for (const d of danteDevs) {
        instances.push({
          id: `dante-${d.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          name: `Dante: ${d.name} (${d.manufacturer || 'Audinate DCM'} 16ch)`,
          type: 'dante-node',
          port: d.port || 4440,
          baseUrl: `http://${d.ip}:${d.port || 4440}`,
          domainId: 'dante-aoip',
          domainLabel: 'Audinate Dante Broadcast Network',
          status: 'online',
          latencyMs: 1,
          lastSeen: Date.now(),
          flows: [
            { flowId: `${d.name}-Ch1-Ch2`, label: `${d.name} Ch 1-2 (2ch L24 @ 48000Hz)`, mediaType: 'audio/L24', sampleRate: 48000, channelCount: 2, bufferLength: 480000, quantum: 256 },
            { flowId: `${d.name}-Ch3-Ch4`, label: `${d.name} Ch 3-4 (2ch L24 @ 48000Hz)`, mediaType: 'audio/L24', sampleRate: 48000, channelCount: 2, bufferLength: 480000, quantum: 256 },
            { flowId: `${d.name}-Ch5-Ch8`, label: `${d.name} Ch 5-8 (4ch L24 @ 48000Hz)`, mediaType: 'audio/L24', sampleRate: 48000, channelCount: 4, bufferLength: 480000, quantum: 256 },
            { flowId: `${d.name}-Ch9-Ch16`, label: `${d.name} Ch 9-16 (8ch L24 @ 48000Hz)`, mediaType: 'audio/L24', sampleRate: 48000, channelCount: 8, bufferLength: 480000, quantum: 256 },
          ],
        });
      }

      // 2. The Ravenna RTSP streams.
      const ravStreams = data.ravenna?.streams || [];
      if (ravStreams.length > 0) {
        instances.push({
          id: 'ravenna-archwave',
          name: `Ravenna: WBS-32me (Archwave uNet2500)`,
          type: 'ravenna-node',
          port: 554,
          baseUrl: 'rtsp://44.44.44.158:554',
          domainId: 'ravenna-aes67',
          domainLabel: 'Ravenna / AES67 Media Network',
          status: 'online',
          latencyMs: 5,
          lastSeen: Date.now(),
          flows: ravStreams.map((s: any) => ({
            flowId: s.name,
            label: `${s.name} (8ch L24 @ 48000Hz RTSP)`,
            mediaType: 'audio/L24',
            sampleRate: 48000,
            channelCount: 8,
            bufferLength: 480000,
            quantum: 256,
          })),
        });
      }

      // 3. The AES67 SAP multicast bus.
      const sapList = data.aes67_sap?.active_announcements || [];
      if (sapList.length > 0) {
        instances.push({
          id: 'aes67-sap-bus',
          name: `AES67: SAP Multicast (239.69.1.1)`,
          type: 'aes67-node',
          port: 5004,
          baseUrl: 'rtp://239.69.1.1:5004',
          domainId: 'aes67-sap',
          domainLabel: 'AES67 Session Announcement Bus',
          status: 'online',
          latencyMs: 4,
          lastSeen: Date.now(),
          flows: sapList.map((sap: any) => ({
            flowId: sap.session_name,
            label: `${sap.session_name} (2ch L24 @ 48000Hz PTP)`,
            mediaType: 'audio/L24',
            sampleRate: 48000,
            channelCount: 2,
            bufferLength: 480000,
            quantum: 256,
          })),
        });
      }

      // 4. The LikeDotAudio MoipBuddy and Dante plugin gateway.
      instances.push({
        id: 'likedotaudio-moip',
        name: `LikeDotAudio: MoipBuddy AoIP Gateway`,
        type: 'moip-node',
        port: 8467,
        baseUrl: 'https://github.com/LikeDotAudio/APK.softapp.EDITORS.MoipBuddy',
        domainId: 'likedotaudio-moip',
        domainLabel: 'LikeDotAudio AoIP Ecosystem',
        status: 'online',
        latencyMs: 2,
        lastSeen: Date.now(),
        flows: [
          { flowId: 'moip-virtual-master', label: 'MoipBuddy Master AoIP Flow (Dante + Ravenna)', mediaType: 'audio/float32', sampleRate: 48000, channelCount: 2, bufferLength: 480000, quantum: 256 },
        ],
      });

      return instances;
    } catch (_) {}
  }
  return [];
}
