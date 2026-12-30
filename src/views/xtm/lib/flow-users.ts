/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Who sends and who takes one flow, from the devices of the Tap (GET /api/plugins: `writes`, `reads`) and its AES67
 * transmitters (GET /api/aes67: `source_flow`). The POOL MANAGER draws them under the picked name, on dotted lines:
 * `>` a transmitter, `<` a receiver.
 *
 * Why: user, 2026-12-29: "i want to be able to see the receivers that are using the signal as well", "in a name i
 * want the dotted lines to show the > transmitters and the < receivers".
 *
 * Used by: pool-manager.ts. Style: css/components/pool-manager.css (.pool-users).
 */
import { tapBase } from '../../../core/tap-base';

/** The senders and the takers of one flow, by name. */
export interface FlowUsers { transmitters: string[]; receivers: string[] }
/** The part of a device of GET /api/plugins that is read here. */
interface Device { label?: string; id?: string; reads?: string[]; writes?: string[] }
/** The part of a transmitter of GET /api/aes67 that is read here. */
interface Transmitter { name?: string; flow_id?: string; source_flow?: string | null }

/** How long one answer of the Tap serves. Why: a pick of one name after the other must not read the Tap each time. */
const KEPT_MILLISECONDS = 5000;
let kept: { at: number; reply: Promise<{ devices: Device[]; transmitters: Transmitter[] }> } | null = null;

/** Reads the devices and the transmitters. A Tap that does not answer gives none. */
async function read(): Promise<{ devices: Device[]; transmitters: Transmitter[] }> {
  const get = async (path: string): Promise<unknown> => {
    try { const reply = await fetch(`${tapBase()}${path}`, { cache: 'no-store' }); return reply.ok ? await reply.json() : null; } catch { return null; }
  };
  const [plugins, network] = await Promise.all([get('/api/plugins'), get('/api/aes67')]);
  return {
    devices: Array.isArray(plugins) ? plugins.flatMap((plugin: { devices?: Device[] }) => plugin.devices ?? []) : [],
    transmitters: (network as { transmitters?: Transmitter[] } | null)?.transmitters ?? [],
  };
}

/** Gives who sends flow `flow` and who takes it. */
export async function flowUsers(flow: string): Promise<FlowUsers> {
  if (!kept || Date.now() - kept.at > KEPT_MILLISECONDS) kept = { at: Date.now(), reply: read() };
  const { devices, transmitters } = await kept.reply;
  const names = (list: Device[]) => [...new Set(list.map((device) => device.label || device.id || '').filter(Boolean))];
  const sent = transmitters.filter((transmitter) => (transmitter.source_flow || transmitter.flow_id) === flow).map((transmitter) => `AES67 ${transmitter.name ?? transmitter.flow_id}`);
  return {
    transmitters: [...names(devices.filter((device) => device.writes?.includes(flow))), ...sent],
    receivers: names(devices.filter((device) => device.reads?.includes(flow))),
  };
}
