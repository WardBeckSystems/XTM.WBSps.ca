/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Makes the AoIP instances and their flows from the TAP's answers: /api/aoip (the avahi report) and /api/discovery
 * (the `wild` list of the streams that the TAP heard, with their SDP (Session Description Protocol) format).
 *
 * Why: the device list and the data tab must show only the devices and formats that the network announces (issue #96).
 * Nothing here is fixed: a channel count, a rate or an encoding that the TAP did not report is shown as unknown.
 * A separate file with no imports, so that tools/check-xmxl-aoip.mjs can test it without a browser.
 *
 * Used by: xmxl-aoip.ts.
 */

import type { XmxlFlowInformation, XmxlInstance } from './xmxl-types';

/** One stream that the TAP heard (an entry of /api/discovery `wild`). Why: it holds the SDP format of a stream. */
export interface WildStream {
  protocol?: string;
  name?: string;
  origin_ip?: string | null;
  multicast_ip?: string | null;
  port?: number | null;
  encoding?: string | null;
  sample_rate?: number | null;
  channels?: number | null;
  rtsp?: string | null;
}

/**
 * Gives `s` with the avahi escapes decoded: "\032" is a space, "\040" is "(" (three decimal digits).
 *
 * Why: /api/aoip gives the RAVENNA (RAVENNA audio-over-IP technology) names as avahi-browse prints them. /api/discovery gives the plain names.
 */
export function avahiUnescape(text: string): string {
  return text.replace(/\\(\d{3})/g, (_, digits: string) => String.fromCharCode(parseInt(digits, 10))).replace(/\\(.)/g, '$1');
}

/**
 * Gives the format text of a flow, for example "8ch L24 @ 48000Hz". Each part that is not known is left out;
 * when nothing is known, the text is "format unknown".
 *
 * Why: a label must show only the format that the TAP reported.
 */
export function formatText(channels: number, encoding: string, rate: number): string {
  const parts = [channels > 0 ? `${channels}ch` : '', encoding, rate > 0 ? `@ ${rate}Hz` : ''].filter(Boolean);
  return parts.length ? parts.join(' ') : 'format unknown';
}

/**
 * Makes one flow. A channel count or a rate of 0 means not known.
 *
 * Why: all the AoIP flows have the same buffer fields; only the id, the label and the format change.
 */
function flow(flowId: string, name: string, channels: number, encoding: string, rate: number): XmxlFlowInformation {
  return {
    flowId,
    label: `${name} (${formatText(channels, encoding, rate)})`,
    mediaType: encoding ? `audio/${encoding}` : 'audio/unknown',
    sampleRate: rate,
    channelCount: channels,
    bufferLength: 480000,
    quantum: 256,
  };
}

/**
 * Gives a text that can be part of an instance id: lower case, each other character a "-".
 *
 * Why: the instance ids come from the device and host names.
 */
function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '-');
}

/**
 * Gives one instance for each Dante device in /api/aoip, with one flow that has the device's own channels
 * (dante.channels "ChN@Device"), their count, their rate and their bit depth. A device with no channels in the
 * report has no flow.
 *
 * Why: a Dante device has as many channels as it announces; the count is not fixed.
 */
export function danteInstances(aoip: any, now: number): XmxlInstance[] {
  const channels: any[] = Array.isArray(aoip?.dante?.channels) ? aoip.dante.channels : [];
  const out: XmxlInstance[] = [];
  const seen = new Set<string>();
  for (const device of Array.isArray(aoip?.dante?.devices) ? aoip.dante.devices : []) {
    const name = String(device?.name ?? '');
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const mine = new Map<string, any>();
    for (const channel of channels) {
      const channelName = String(channel?.channel ?? '');
      if (channelName.endsWith(`@${name}`) && !mine.has(channelName)) mine.set(channelName, channel);
    }
    const list = [...mine.values()];
    const rate = Number(list[0]?.sample_rate) || 0;
    const bits = Number(list[0]?.bit_depth) || 0;
    const port = Number(device.port) || 4440;
    out.push({
      id: `dante-${slug(name)}`,
      name: `Dante: ${name}${device.manufacturer ? ` (${device.manufacturer})` : ''}`,
      type: 'dante-node',
      port,
      baseUrl: `http://${device.ip}:${port}`,
      domainId: 'dante-aoip',
      domainLabel: 'Audinate Dante Broadcast Network',
      status: 'online',
      latencyMilliseconds: 1,
      lastSeen: now,
      flows: list.length ? [flow(`${name}-channels`, `${name} Ch 1-${list.length}`, list.length, bits ? `L${bits}` : '', rate)] : [],
    });
  }
  return out;
}

/**
 * Gives one instance for each RAVENNA host in /api/aoip, with one flow for each of its RTSP (Real Time Streaming Protocol) streams. The format of a
 * stream comes from the /api/discovery `wild` entry with the same name and address; without one, it is unknown.
 *
 * Why: each host has its own RTSP address, and each stream its own channel count.
 */
export function ravennaInstances(aoip: any, wild: WildStream[], now: number): XmxlInstance[] {
  const hosts = new Map<string, XmxlInstance>();
  const urls = new Set<string>();
  for (const stream of Array.isArray(aoip?.ravenna?.streams) ? aoip.ravenna.streams : []) {
    const url = String(stream?.url ?? '');
    if (!url || urls.has(url)) continue;
    urls.add(url);
    const host = String(stream.host || stream.ip || 'unknown').replace(/\.local\.?$/, '');
    const port = Number(stream.port) || 554;
    let instance = hosts.get(host);
    if (!instance) {
      instance = {
        id: `ravenna-${slug(host)}`,
        name: `Ravenna: ${host}`,
        type: 'ravenna-node',
        port,
        baseUrl: `rtsp://${stream.ip}:${port}`,
        domainId: 'ravenna-aes67',
        domainLabel: 'Ravenna / AES67 Media Network',
        status: 'online',
        latencyMilliseconds: 5,
        lastSeen: now,
        flows: [],
      };
      hosts.set(host, instance);
    }
    const name = avahiUnescape(String(stream.name ?? ''));
    const heard = wild.find((heardStream) => heardStream.protocol === 'ravenna' && heardStream.name === name && (!heardStream.origin_ip || heardStream.origin_ip === stream.ip));
    instance.flows.push(flow(name, name, Number(heard?.channels) || 0, heard?.encoding || '', Number(heard?.sample_rate) || 0));
  }
  return [...hosts.values()];
}

/**
 * Gives the AES67 SAP (Session Announcement Protocol) instance: one flow for each SAP session that the TAP heard (/api/discovery `wild`, protocol
 * "sap"), with its SDP channels, encoding and rate. Gives none when no session was heard.
 *
 * Why: a SAP session is on the list only while it is announced.
 */
export function sapInstance(aoip: any, wild: WildStream[], now: number): XmxlInstance | null {
  const sessions = wild.filter((heardStream) => heardStream.protocol === 'sap' && heardStream.name);
  if (!sessions.length) return null;
  const group = String(aoip?.aes67_sap?.sap_group || '239.255.255.255');
  const port = Number(aoip?.aes67_sap?.sap_port) || 9875;
  return {
    id: 'aes67-sap-bus',
    name: `AES67: SAP (${group})`,
    type: 'aes67-node',
    port,
    baseUrl: `sap://${group}:${port}`,
    domainId: 'aes67-sap',
    domainLabel: 'AES67 Session Announcement Bus',
    status: 'online',
    latencyMilliseconds: 4,
    lastSeen: now,
    flows: sessions.map((heardStream) => flow(String(heardStream.name), String(heardStream.name), Number(heardStream.channels) || 0, heardStream.encoding || '', Number(heardStream.sample_rate) || 0)),
  };
}
