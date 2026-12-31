/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The types of the MXL (Media eXchange Layer) discovery: one found instance (a TAP, a CBC (Canadian Broadcasting Corporation) container, an NMOS (Networked Media Open Specifications) node, an AoIP node) and its flows.
 *
 * Why: the discovery files and the views share these types. A separate file, so that each can import the types
 * without the code.
 *
 * Used by: xmxl-discovery.ts (it re-exports them), xmxl-probe.ts, xmxl-nmos.ts, xmxl-aoip.ts, xmxl-live.ts.
 */

/** One flow of a found instance. Why: the device list and the data tab show the flows and their format. */
export interface XmxlFlowInformation {
  flowId: string;
  label: string;
  mediaType: string;
  sampleRate: number;
  channelCount: number;
  bufferLength: number;
  quantum: number;
  writeHead?: number;
  writeSequence?: number;
  taiTimestampNanoseconds?: number;
  sharedMemoryPath?: string;
  overrunCount?: number;
  underrunCount?: number;
  /** True when a writer holds the flow (MXL: a lock on its data file). */
  active?: boolean;
}
/** One found instance and its flows. Why: the device list, the data tab and the pipeline graph show the instances. */
export interface XmxlInstance {
  id: string;
  name: string;
  type: 'wbs-router' | 'mxl-generator' | 'mxl-receiver' | 'mxl-player' | 'mxl-gui' | 'wbs-dsp' | 'apk-node' | 'nmos-node' | 'dante-node' | 'ravenna-node' | 'aes67-node' | 'moip-node';
  port: number;
  baseUrl: string;
  domainId?: string;
  domainLabel?: string;
  flows: XmxlFlowInformation[];
  activeSource?: string;
  status: 'online' | 'degraded' | 'offline';
  latencyMilliseconds: number;
  lastSeen: number;
  selectedFlowId?: string;
}
