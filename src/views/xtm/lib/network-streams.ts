/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The AES67 streams of the network in the POOL MANAGER, one box for each machine, shaped as an ethernet (RJ45, Registered
 * Jack 45) plug socket: ME (this computer) and THEM (each other sender).
 *
 * Why: user, 2026-12-23: "in the pool manager there is Me, us this computer.... then THEM too", "anything that is AES67
 * should be in an ethernet shaped box".
 */
import { tapBase } from '../../../core/tap-base';

/** One AES67 stream as the box shows it. */
export interface NetworkStream { name: string; address: string; format: string }
/** One machine that sends AES67 streams. */
export interface Machine { address: string; name: string; own: boolean; streams: NetworkStream[] }

/** An entry of GET /api/discovery, as far as the boxes need it. */
interface Entry {
  protocol?: string; name?: string; origin_ip?: string; multicast_ip?: string | null; port?: number | null;
  encoding?: string | null; sample_rate?: number | null; channels?: number | null; running?: boolean;
}

const NAMESPACE = 'http://www.w3.org/2000/svg';
/** The half sizes of the canvas units: a box, a row of a stream, the title, the tab under the box. */
const BOX_WIDTH = 230, ROW_HEIGHT = 16, HEAD_HEIGHT = 34, TAB_HEIGHT = 22, GAP = 24;

const streamOf = (entry: Entry): NetworkStream => ({
  name: entry.name ?? '',
  address: entry.multicast_ip ? `${entry.multicast_ip}:${entry.port ?? 5004}` : '',
  format: entry.channels ? `${entry.encoding ?? 'L24'} / ${entry.sample_rate ?? 48000} / ${entry.channels}` : '',
});

/** Reads the machines from the TAP: ME first (the transmitters that run here), then each other sender by name. */
export async function readMachines(): Promise<Machine[]> {
  let discovery: { wild?: Entry[]; mine?: Entry[] };
  try {
    discovery = await (await fetch(`${tapBase()}/api/discovery`, { cache: 'no-store' })).json();
  } catch {
    return [];
  }
  const wild = discovery.wild ?? [];
  const others = new Map<string, Map<string, NetworkStream>>();
  for (const entry of wild) {
    if ((entry.protocol !== 'sap' && entry.protocol !== 'ravenna') || !entry.origin_ip || !entry.name) continue;
    const streams = others.get(entry.origin_ip) ?? new Map<string, NetworkStream>();
    others.set(entry.origin_ip, streams);
    // one stream is announced by SAP (Session Announcement Protocol) and by RAVENNA (RAVENNA audio-over-IP technology): the one with a group address wins
    if (!streams.get(entry.name)?.address) streams.set(entry.name, streamOf(entry));
  }
  // a Ward-Beck machine tells its name in its NMOS (Networked Media Open Specifications) node record
  const nameOf = (address: string): string => {
    const node = wild.find((entry) => entry.protocol === 'nmos' && entry.origin_ip === address && /^Ward-Beck Tap (?!IS-)/.test(entry.name ?? ''));
    return node?.name?.replace(/^Ward-Beck Tap /, '').replace(/ IS-\d+$/, '') ?? address;
  };
  const byName = (first: { name: string }, second: { name: string }) => first.name.localeCompare(second.name, undefined, { numeric: true });
  const own: Machine = { address: '', name: 'this computer', own: true, streams: (discovery.mine ?? []).filter((entry) => entry.running).map(streamOf).sort(byName) };
  const them = [...others].map(([address, streams]) => ({ address, name: nameOf(address), own: false, streams: [...streams.values()].sort(byName) }));
  return [own, ...them.sort(byName)];
}

/** Makes an SVG (Scalable Vector Graphics) element under `parent`. */
function element(parent: Element, tag: string, attributes: Record<string, string | number>, text?: string): SVGElement {
  const made = document.createElementNS(NAMESPACE, tag) as SVGElement;
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, String(value));
  if (text !== undefined) made.textContent = text;
  parent.appendChild(made);
  return made;
}

/** The outline of an ethernet socket: the body, then the two steps of the latch under it. */
function jackPath(left: number, top: number, width: number, height: number): string {
  const right = left + width, bottom = top + height, step = TAB_HEIGHT / 2;
  return `M${left},${top} H${right} V${bottom} H${left + width * 0.72} v${step} H${left + width * 0.62} v${step}`
    + ` H${left + width * 0.38} v${-step} H${left + width * 0.28} v${-step} H${left} Z`;
}

/**
 * Draws the boxes under `top` across `width` canvas units. Gives the bottom of the lowest box.
 * Each stream has the class `pool-net-dot` and carries its machine and stream numbers.
 */
export function drawMachines(svg: SVGElement, machines: Machine[], top: number, width: number): number {
  let left = GAP, rowTop = top + GAP, rowHeight = 0;
  machines.forEach((machine, machineNumber) => {
    const height = HEAD_HEIGHT + Math.max(1, machine.streams.length) * ROW_HEIGHT + 8;
    if (left + BOX_WIDTH > width && left > GAP) {
      left = GAP; rowTop += rowHeight + GAP; rowHeight = 0;
    }
    const group = element(svg, 'g', { class: `pool-jack ${machine.own ? 'pool-jack-me' : 'pool-jack-them'}` });
    element(group, 'path', { d: jackPath(left, rowTop, BOX_WIDTH, height), class: 'pool-jack-body' });
    // the eight contacts of the socket
    for (let contact = 0; contact < 8; contact++) {
      element(group, 'rect', { x: left + BOX_WIDTH * 0.3 + contact * BOX_WIDTH * 0.052, y: rowTop + 3, width: 4, height: 8, class: 'pool-jack-contact' });
    }
    element(group, 'text', { x: left + BOX_WIDTH / 2, y: rowTop + 26, class: 'pool-jack-name' }, `${machine.own ? 'ME' : 'THEM'} · ${machine.name} (${machine.streams.length})`);
    machine.streams.forEach((stream, streamNumber) => {
      const middle = rowTop + HEAD_HEIGHT + streamNumber * ROW_HEIGHT + ROW_HEIGHT / 2;
      const row = element(group, 'g', { class: 'pool-net-dot', 'data-machine': machineNumber, 'data-stream': streamNumber, tabindex: 0 });
      element(row, 'circle', { cx: left + 14, cy: middle, r: 5 });
      element(row, 'text', { x: left + 26, y: middle + 3 }, stream.name.length > 32 ? `${stream.name.slice(0, 31)}…` : stream.name);
    });
    if (!machine.streams.length) element(group, 'text', { x: left + BOX_WIDTH / 2, y: rowTop + HEAD_HEIGHT + 11, class: 'pool-jack-none' }, 'nothing on air');
    left += BOX_WIDTH + GAP;
    rowHeight = Math.max(rowHeight, height + TAB_HEIGHT);
  });
  return machines.length ? rowTop + rowHeight + GAP : top;
}
