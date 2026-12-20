/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads the audio flows of the CBC/Radio-Canada MXL (Media eXchange Layer) Test Generator (9600) and Clip / File Player (9602) from their
 * /pipeline/status answers.
 *
 * Why: the discovery must list only the flows that a container reports (issue #96). A container that is stopped
 * or that reports no audio flow has no flow on the list. A separate file with no imports, so that
 * tools/check-xmxl-aoip.mjs can test it without a browser.
 *
 * Used by: xmxl-probe.ts.
 */

import type { XmxlFlowInformation } from './xmxl-types';

/**
 * Makes one MXL audio flow. A channel count or a rate of 0 means that the container did not report it.
 *
 * Why: both containers give flows with the same buffer fields; only the id, the label and the format change.
 */
function mxlFlow(flowId: string, name: string, channels: number, rate: number): XmxlFlowInformation {
  const fmt = [channels > 0 ? `${channels}ch` : '', rate > 0 ? `@ ${rate}Hz` : ''].filter(Boolean).join(' ');
  return {
    flowId,
    label: fmt ? `${name} (${fmt})` : name,
    mediaType: 'audio/float32',
    sampleRate: rate,
    channelCount: channels,
    bufferLength: 480000,
    quantum: 256,
  };
}

/**
 * Gives the audio flows of the Test Generator: each `flow_uuids` key that starts with "audio" (audio1, audio2),
 * with the channel count and the pattern of the same key.
 *
 * Why: the generator names its flows by UUID (Universally Unique Identifier) in /pipeline/status; the flow ids must be those UUIDs.
 */
export function generatorFlows(status: any): XmxlFlowInformation[] {
  const ids = status?.flow_uuids ?? {};
  return Object.keys(ids)
    .filter((key) => key.startsWith('audio') && typeof ids[key] === 'string' && ids[key])
    .map((key) => {
      const part = status?.[key] ?? {};
      const streamNumber = key.replace(/^audio/, '');
      const name = `Test Audio ${streamNumber}${part.pattern ? ` · ${part.pattern}` : ''}`;
      return mxlFlow(ids[key], name, Number(part.channels) || 0, Number(part.sample_rate) || 0);
    });
}

/**
 * Gives the audio flow of the Clip / File Player: `flow_uuids.audio`, with the channel count and the rate of the
 * file's audio stream. None when the player has no audio flow.
 *
 * Why: the player writes one audio flow for the file it plays; its id is the UUID in /pipeline/status.
 */
export function playerFlows(status: any): XmxlFlowInformation[] {
  const id = status?.flow_uuids?.audio;
  if (typeof id !== 'string' || !id) return [];
  const streams: any[] = Array.isArray(status?.streams?.streams) ? status.streams.streams : [];
  const audioStream = streams.find((stream) => stream?.type === 'audio') ?? {};
  const name = status?.file ? `Clip audio ${status.file}` : 'Clip audio';
  return [mxlFlow(id, name, Number(audioStream.channels) || 0, Number(audioStream.sample_rate) || 0)];
}
