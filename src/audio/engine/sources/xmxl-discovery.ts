/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import { isShown } from '../../../modules/visible-loop';
/**
 * The MXL (Media eXchange Layer) discovery: it finds the MXL instances on this computer and the NMOS (Networked Media Open Specifications) and AoIP nodes that the TAP sees, keeps
 * the list, and tells the views when it changes.
 *
 * Why: the device list, the data tab and the pipeline graph show what runs. This file holds the list, the selected
 * instance and the scan loop. The probes are in xmxl-probe.ts, xmxl-nmos.ts and xmxl-aoip.ts; the live data in
 * xmxl-live.ts. This file re-exports the public API (Application Programming Interface) of the older single file.
 *
 * Rules of the scan:
 * - The TAP (8467) is always probed.
 * - A CBC (Canadian Broadcasting Corporation) port is probed only while the TAP's /api/cbc/status says that its container is up. A port with nothing on
 *   it is a refused request in the browser's network log at each pass (user, 2026-12-07, the red
 *   ERR_CONNECTION_REFUSED lines).
 * - 8040 (wbs_mxl_host) and 8100 (BareMetal supervisor) are gone: nothing serves them now.
 * - The loop scans only while a view that shows the result is on screen (lazy).
 *
 * Used by: src/app.ts, src/app/device-selector.ts, src/views/data-stream-view.ts, src/views/pipeline-graph.ts.
 */

import type { XmxlInstance } from './xmxl-types';
import { CANDIDATE_TARGETS, cbcUp, probeTarget } from './xmxl-probe';
import { NMOS_TARGETS, probeNmosFromHost, probeDirectNmos } from './xmxl-nmos';
import { probeAoipFromHost } from './xmxl-aoip';
import { servedByTap } from '../../../core/tap-base';

export type { XmxlFlowInformation, XmxlInstance } from './xmxl-types';
export { fetchMxlWaveform, connectXmxlStream } from './xmxl-live';

/** The instances of the last scan. */
let discoveredInstances: XmxlInstance[] = [];
/** The id of the instance that the user selected, or null. */
let selectedInstanceId: string | null = null;
/** The listeners of the instance list. */
let changeCallbacks: Array<(instances: XmxlInstance[]) => void> = [];
/** The timer of the scan loop. */
let discoveryTimer: any = null;
/** True while a scan runs. Why: scans do not overlap. */
let isScanning = false;
/** The ports that answered nothing, and when to try them again. */
const deadUntil = new Map<number, number>();
/** The time before a port that answered nothing is probed again (60 s). */
const DEAD_PORT_RETRY_MILLISECONDS = 60_000;

/** Gives a copy of the instances of the last scan. Why: the views draw the list. */
export function getActiveXmxlInstances(): XmxlInstance[] {
  return [...discoveredInstances];
}
/** Gives the selected instance: the one the user selected, else the TAP (8467), else the first. Why: the data tab shows one instance. */
export function getSelectedXmxlInstance(): XmxlInstance | null {
  if (!discoveredInstances.length) return null;
  if (selectedInstanceId) {
    const found = discoveredInstances.find((instance) => instance.id === selectedInstanceId);
    if (found) return found;
  }
  // The default is the Ward-Beck Audio Tap (8467), else the first instance.
  return discoveredInstances.find((instance) => instance.port === 8467) || discoveredInstances[0];
}
/** Selects the instance with the id `id` and tells the listeners. Why: the user selects an instance. */
export function setSelectedXmxlInstance(id: string): void {
  selectedInstanceId = id;
  notifyChange();
}
/** Calls `cb` now and after each change of the list. Gives the function that stops the calls. Why: the views draw the list again. */
export function onXmxlInstancesChanged(callback: (instances: XmxlInstance[]) => void): () => void {
  changeCallbacks.push(callback);
  callback(getActiveXmxlInstances());
  return () => {
    changeCallbacks = changeCallbacks.filter((registered) => registered !== callback);
  };
}
/** Calls each listener with the list. A listener that throws does not stop the others. */
function notifyChange(): void {
  const list = getActiveXmxlInstances();
  for (const callback of changeCallbacks) {
    try {
      callback(list);
    } catch (callbackError) {
      console.warn('XMXL change callback error:', callbackError);
    }
  }
}
/**
 * Scans now: the MXL ports, the TAP's NMOS and AoIP nodes, and (only from an http page) the NMOS node directly.
 * Gives the new list. During a scan, gives the list of the last scan.
 *
 * Why: the loop and the views call it to get the list.
 */
export async function scanXmxlInstances(): Promise<XmxlInstance[]> {
  if (isScanning) return discoveredInstances;
  isScanning = true;

  try {
    // Probe a CBC port only while the TAP sees its container up. Probe a port that answered nothing again once a
    // minute, not at each pass: each probe from a public page is a Local Network Access request. Always probe the
    // TAP (8467).
    const now = Date.now();
    const up = await cbcUp();
    const probePromises = CANDIDATE_TARGETS.map((target) =>
      (target.cbc && !up.has(target.cbc)) || (target.port !== 8467 && (deadUntil.get(target.port) ?? 0) > now)
        ? Promise.resolve(null)
        : probeTarget(target).then((probeResult) => {
            if (probeResult) deadUntil.delete(target.port);
            else deadUntil.set(target.port, Date.now() + DEAD_PORT_RETRY_MILLISECONDS);
            return probeResult;
          }),
    );
    const [probeResults, hostNmos, hostAoip] = await Promise.all([
      Promise.all(probePromises),
      probeNmosFromHost(),
      probeAoipFromHost(),
    ]);
    // The direct probe of the hardware node is plain http on the LAN (Local Area Network). An https page (ward-beck.ca) can never load it
    // (mixed content). So, try it only from an http page, and only when the local daemon (localhost is exempt)
    // found nothing. A page that a Tap served asks only the Tap (its own origin, #47).
    const canProbeLan = (typeof location === 'undefined' || location.protocol !== 'https:') && !servedByTap();
    const directNmos = hostNmos.length === 0 && canProbeLan ? await probeDirectNmos(NMOS_TARGETS[0]) : null;

    const validInstances = probeResults.filter((probeResult): probeResult is XmxlInstance => probeResult !== null);
    const nmosNodes = hostNmos.length > 0 ? hostNmos : (directNmos ? [directNmos] : []);
    for (const node of nmosNodes) {
      if (!validInstances.some((instance) => instance.id === node.id)) {
        validInstances.push(node);
      }
    }
    for (const aoipInstance of hostAoip) {
      if (!validInstances.some((instance) => instance.id === aoipInstance.id)) {
        validInstances.push(aoipInstance);
      }
    }

    // Add a Ward-Beck Test Signals (MXL domain) instance when the TAP has test-signal flows.
    const tapInstance = validInstances.find((instance) => instance.port === 8467);
    if (tapInstance && tapInstance.flows.some((flow) => flow.label.startsWith('⚡'))) {
      const testFlows = tapInstance.flows.filter((flow) => flow.label.startsWith('⚡'));
      if (testFlows.length > 0 && !validInstances.some((instance) => instance.id === 'xmxl-wbs-test-signals')) {
        validInstances.push({
          id: 'xmxl-wbs-test-signals',
          name: 'Ward-Beck Test Signals (MXL Domain)',
          type: 'wbs-router',
          port: 8467,
          baseUrl: tapInstance.baseUrl,
          domainId: 'domain-wbs-test-signals',
          domainLabel: 'Ward-Beck Test Signals',
          flows: testFlows,
          status: 'online',
          latencyMilliseconds: tapInstance.latencyMilliseconds,
          lastSeen: Date.now(),
        });
      }
    }

    // Keep the new list and tell the listeners.
    discoveredInstances = validInstances;
    notifyChange();
    return discoveredInstances;
  } finally {
    isScanning = false;
  }
}
/**
 * Starts the scan loop: one scan now, then each `intervalMs` (default 4500 milliseconds) while a watched view is on screen.
 *
 * Why: the list must stay current while the user looks at it, and the scan must stop when nobody looks
 * (lazy flow; user, 2026-12-07: "no watermark visible... why call it?"). The watched views are the data tab and the
 * Settings input list.
 */
export function startXmxlDiscoveryLoop(intervalMilliseconds = 4500): void {
  if (discoveryTimer) clearInterval(discoveryTimer);
  // Scan now.
  scanXmxlInstances();
  // Then scan only while a view that shows the result is on screen.
  discoveryTimer = setInterval(() => {
    if (xmxlShownBy.some((element) => element.isConnected && isShown(element))) scanXmxlInstances();
  }, intervalMilliseconds);
}
/** The views that show what the discovery finds. */
const xmxlShownBy: Element[] = [];
/** Makes the loop scan while `el` (a view that shows what the discovery finds) is on screen. Each caller gives its own element. Why: lazy off screen. */
export function watchXmxl(element: Element | null | undefined): void {
  if (element && !xmxlShownBy.includes(element)) xmxlShownBy.push(element);
}
/** Stops the scan loop. */
export function stopXmxlDiscoveryLoop(): void {
  if (discoveryTimer) {
    clearInterval(discoveryTimer);
    discoveryTimer = null;
  }
}
