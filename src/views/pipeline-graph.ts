/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The live signal-flow graph of the layered Linux audio pipeline, on the data tab: ALSA (Advanced Linux Sound
 * Architecture) hardware, the PipeWire graph, MXL (Media eXchange Layer) shared memory and the network, with the
 * PTP (Precision Time Protocol) clocks under them.
 *
 *   1 ALSA HARDWARE → 2 PIPEWIRE GRAPH → 3 MXL SHARED MEMORY → 4 NETWORK AoIP
 *                                                        └── PTP clock band ──┘
 *
 * Why a separate file: the graph has its own poll, its own model and its own SVG (Scalable Vector Graphics). data-stream-view.ts uses it.
 *
 * The Ward-Beck Audio Tap gives the data:
 * - /api/pipeline: layers 1–3.
 * - /api/aoip: layer 4 and the "multicast" block (SAP (Session Announcement Protocol) sessions, PTP clocks, SIP).
 * The TAP reads PTP passively from the apk-ptp MQTT (Message Queuing Telemetry Transport) topic.
 * The graph makes up no data. An empty lane means that the TAP reported nothing.
 *
 * Each card is a test point. A click on a card opens a chooser of the receivers that can take it.
 * - METER clips the test point of the TAP onto the card (POST /api/testpoint). The TAP holds that point in a 10 second
 *   ring buffer, and the Audio Flux Capacitor meters it.
 * - `NETWORK RX` / `MOIP RX` point a router receiver at the card (POST /api/receiver `{slot, kind, ref, label}`). Only AoIP
 *   and MXL audio cards have them.
 * The holder is lit. A second press lifts it ({stop: true}).
 */

import { PER_RACK } from '../app/rack-ratio';
import { domainCardsFirst, startsNextRack } from './pipeline-domains';
import type { XmxlInstance } from '../audio/engine/sources/xmxl-discovery';
import { onShown, shownEvery } from '../modules/visible-loop';
import { fitTexts, forgetFittedTexts, type TextRoom } from './text-fit';
import { onLanguage, rosetta } from '../../Rosetta.WBSps.ca/web/rosetta';
import { servedByTap, tapBase } from '../core/tap-base';

/** The address of the TAP. */
const DAEMON = tapBase();
/** The poll interval of the graph, in milliseconds. */
const POLL_MILLISECONDS = 4000;

// The module ratio of The Rack (user, 2026-12-03): each lane is a module, 1.6 × 5.25 (3U). It is drawn at
// MODULE_WIDTH × MODULE_HEIGHT svg units (pixels at zoom 1). A lane with cards for another column is one module wider.
// The svg zooms with the rest of The Rack (--rack-z).
/** The width of one module, in svg units. */
const MODULE_WIDTH = 175;
/** The height of one module, in svg units (574.2). */
const MODULE_HEIGHT = MODULE_WIDTH * 5.25 / 1.6;
/** The inset of a card from the module edge. */
const PAD = 10;
/** The width of four lanes, one module each. */
const FOUR_LANE_WIDTH = 4 * MODULE_WIDTH;
/** The width of a card. */
const CARD_WIDTH = MODULE_WIDTH - 2 * PAD;
/** The gap between the columns of one lane. There is one column for each module width. */
const COLUMN_GAP = 2 * PAD;
/** The height of a card (32: room for the larger lettering; user, 2026-12-12: "this should be much larger font on the pills"). */
const NODE_HEIGHT = 32;
/** The gap between two cards. */
const NODE_GAP = 5;
/** The height of the module foot: what the module does, above its thumb screw (M460 face). */
const FOOT = 40;
/** The y of the first card, under the top row (brand · thumb screw · model). */
const TOP = 32;
/** The gap between groups of similar names. */
const GROUP_GAP = 6;

/** The kind of a card. Why: the kind sets its colour class (pg-<kind>). */
type Kind = 'hw' | 'pw' | 'mxl' | 'dante' | 'ravenna' | 'sap' | 'nmos' | 'sip' | 'moip' | 'hub';

/** One card of the graph. Why: build() makes the cards, and draw() places and draws them. */
interface GraphNode {
  id: string;
  lane: number;
  label: string;
  sub?: string;
  /** A second line that is the same as on the cards next to it. It shows only on the clicked card. */
  detail?: string;
  kind: Kind;
  /** Heard on the wire, or running. */
  live?: boolean;
  /** An MXL flow whose write head moved since the last poll (green). */
  writing?: boolean;
  title?: string;
  hub?: boolean;
  /** The test point of the card. */
  tap?: { kind: 'hw' | 'pw' | 'mxl' | 'aoip'; reference: string };
  /** A node or flow found by local discovery. A click shows it in the ring buffer. */
  pick?: { instance: string; flow: string };
  /** Seen before but not reported now: an inactive placeholder. */
  gone?: boolean;
  /** How the TAP heard it (SAP, SIP). It shows on the card, not as a global chip. */
  badges?: string[];
  /** MXL lane: the domain of a flow or app (one hub for each domain). */
  domain?: string;
}

/** One line between two cards. `clock` marks a PTP clock line. */
interface GraphEdge { from: string; to: string; clock?: boolean }

/** The state of a listener (SAP, SIP) in the /api/aoip answer. */
interface Listener { listening?: boolean; error?: string | null; packets?: number }

/** Escapes text for HTML (HyperText Markup Language). Why: names come from the network and go into innerHTML. */
const escapeHtml = (text: unknown) => String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
/** Cuts a text to a number of characters with an ellipsis. */
const truncate = (text: string, characterCount: number) => (text.length > characterCount ? text.slice(0, characterCount - 1) + '…' : text);
/** Decodes the decimal escapes of mDNS / DNS-SD names (Desk\032preMO = "Desk preMO"). */
const decodeServiceName = (serviceName: string) => serviceName.replace(/\\(\d{3})/g, (_, decimalCode) => String.fromCharCode(+decimalCode));
/** Gets JSON (JavaScript Object Notation) from the TAP with a 2.5 second time-out. Gives null on an error. */
async function getJson(path: string): Promise<any | null> {
  try {
    const abortController = new AbortController();
    const timeoutHandle = setTimeout(() => abortController.abort(), 2500);
    const response = await fetch(`${DAEMON}${path}`, { signal: abortController.signal });
    clearTimeout(timeoutHandle);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/**
 * The pipeline graph on the data tab.
 *
 * Why: the user must see where the audio goes, from the hardware to the network, and clip a test point onto it.
 */
export class PipelineGraph {
  private unwatch: (() => void) | null = null;
  private polling = false;
  private pipeline: any = null;
  private aoip: any = null;
  private online = false;
  private testPoint: any = null;
  /** The /api/receiver answer: the receivers of the router (network, MoIP) and the point of each one. */
  private receivers: Record<string, any> = {};
  /** The cards that a click can use, by id. */
  private taps = new Map<string, GraphNode>();
  /** The keys of the prompts that the user closed with "Not now". */
  private fixDismissed = new Set<string>();
  private fixElement: HTMLElement | null = null;
  private fixTimer: number | null = null;
  private local: XmxlInstance[] = [];
  /** Each node seen in this session, by id. Why: a node that drops out stays as an inactive placeholder. */
  private seenNodes = new Map<string, GraphNode>();
  /** The last write_seq of each MXL flow. Why: a flow whose sequence moves is being written. */
  private mxlWriteSequence = new Map<string, number>();
  /** The flow shown in the ring buffer. */
  private picked = '';
  /** The clicked card. It comes to the front, highlighted, with its details. */
  private focused = '';
  /** The card with the open receiver chooser ('' = closed). */
  private chooser = '';
  private onPick?:(instanceId: string, flowId: string) => void;

  /**
   * The HTML put in the free space of a lane. Lane 0 (ALSA) holds the telemetry cards. Lane 1 (PipeWire) holds the
   * INPUT 1-4 rings.
   */
  private docks: { element: HTMLElement; lane: number }[] = [];
  /** Puts an element into the free space of a lane. Why: data-stream-view.ts docks its cards into the graph. */
  setDock(element: HTMLElement | null, lane = 0): void {
    if (!element) return;
    this.docks = this.docks.filter((dock) => dock.lane !== lane);
    this.docks.push({ element, lane });
    element.classList.add('pg-dock', `pg-dock-${lane}`);
  }

  /** Connects the click and language events. Why: `onTap` tells the caller when a test point is clipped. */
  constructor(private container: HTMLElement, private onTap?: (active: boolean) => void) {
    onLanguage(() => this.draw()); // The names are cut after the translation, so draw again in the new language.
    // Use one delegated listener, because each poll draws the cards again (also the part on the second tab, page2Draw).
    this.container.addEventListener('click', this.onClick);
    this.wireDocument();
    // A drawing made while hidden has whole labels: it is drawn again when it shows.
    onShown(this.container, (shown) => { if (shown && this.unfitted) { this.drawn = ''; this.draw(); } });
    document.fonts?.addEventListener('loadingdone', () => { forgetFittedTexts(); this.drawn = ''; });
  }

  /** What the last drawing was made from. Why: a poll that changes nothing draws nothing (XTM.WBSps.ca#351). */
  private drawn = '';
  /** True when the labels of the last drawing could not be measured (it was hidden). */
  private unfitted = false;

  /** The x where the drawing is cut for the second tab (svg units). */
  private splitPosition = 0;
  /** The part of the drawing on the second tab, while there is one. */
  private page2: HTMLElement | null = null;
  /** Draws the columns after the first rack on the next tab: the same drawing from splitPosition. Why: a rack holds at most 10 modules. */
  private page2Draw(columnCount: number, totalWidth: number, height: number, body: string): void {
    const first = this.container.closest<HTMLElement>('.rc-pipeline-col');
    if (columnCount <= 0 || !first) { this.page2?.remove(); this.page2 = null; return; }
    if (!this.page2 || !this.page2.isConnected) {
      this.page2?.remove();
      this.page2 = document.createElement('div');
      this.page2.className = 'rc-deck-col rc-pipeline-col rc-pipeline-page2';
      this.page2.setAttribute('data-rack-break', 'page');
      this.page2.addEventListener('click', this.onClick);
      first.after(this.page2);
    }
    this.page2.setAttribute('data-rack-units', String(columnCount));
    const width = totalWidth - this.splitPosition;
    this.page2.innerHTML = `<div class="rc-pipeline-graph"><svg class="pg-svg" viewBox="${this.splitPosition} 0 ${width} ${height}" width="${width}" height="${height}" style="width:${width}px;height:${height}px" role="img" aria-label="Audio pipeline signal flow, continued: MXL shared memory and network AoIP">${body.replace(/url\(#/g, 'url(#p2').replace(/href="#/g, 'href="#p2')}</svg></div>`;
  }

  /** Handles a click: a fix key, a receiver key, a card. Why: one listener serves both tabs. */
  private onClick = (mouseEvent: MouseEvent): void => {
    {
      if ((mouseEvent.target as Element).closest?.('[data-fix-open]')) {
        if (this.testPoint?.fix) this.fixDismissed.delete(this.fixKey(this.testPoint.fix));
        this.syncFixPrompt();
        return;
      }
      const receiverKey = (mouseEvent.target as Element).closest?.('[data-rx]');
      if (receiverKey) {
        const chosenNode = this.taps.get(this.chooser);
        if (chosenNode) this.route(chosenNode, receiverKey.getAttribute('data-rx') || '');
        return;
      }
      if ((mouseEvent.target as Element).closest?.('.pg-chooser')) return;
      const card = (mouseEvent.target as Element).closest?.('[data-node]');
      if (card) {
        const id = card.getAttribute('data-node') || '';
        this.focused = this.focused === id ? '' : id;
      }
      const tapElement = (mouseEvent.target as Element).closest?.('[data-tap]');
      const node = tapElement ? this.taps.get(tapElement.getAttribute('data-tap') || '') : undefined;
      // A card with a test point opens or closes its chooser. A click in other places closes it.
      const was = this.chooser;
      this.chooser = node?.tap && this.chooser !== node.id ? node.id : '';
      if (card || was !== this.chooser) this.draw();
      if (node?.pick) this.onPick?.(node.pick.instance, node.pick.flow);
    }
  };

  /** Closes the chooser on Escape or on a click outside. Why: the chooser is a pop-over. */
  private wireDocument(): void {
    document.addEventListener('keydown', (keyEvent) => {
      if (keyEvent.key === 'Escape' && this.chooser) { this.chooser = ''; this.draw(); }
    });
    // Use composedPath, not contains(). The clicked card can be out of the DOM (Document Object Model) because it was drawn again.
    document.addEventListener('click', (clickEvent) => {
      if (this.chooser && !clickEvent.composedPath().includes(this.container) && !(this.page2 && clickEvent.composedPath().includes(this.page2))) { this.chooser = ''; this.draw(); }
    });
  }

  /** Gives the router receivers that can take this card: AoIP and MXL audio points, never the output of a receiver. */
  private receiverSlots(node: GraphNode): string[] {
    if (!node.tap || (node.tap.kind !== 'aoip' && node.tap.kind !== 'mxl')) return [];
    const own = new Set(Object.values(this.receivers).flatMap((receiver: any) => [receiver?.flow_id, receiver?.fold_flow_id]).filter(Boolean));
    if (node.tap.kind === 'mxl' && own.has(node.tap.reference)) return [];
    // The eight lines of the RX-8 (rx1-rx8) are picked on the RX-8, not here.
    return Object.keys(this.receivers).filter((slotKey) => !/^rx\d$/.test(slotKey));
  }

  /** Tells if a receiver slot holds the point of this card. */
  private holds(slot: string, node: GraphNode): boolean {
    const receiver = this.receivers[slot];
    return !!(node.tap && receiver?.active && receiver.point && receiver.point.kind === node.tap.kind && receiver.point.ref === node.tap.reference);
  }

  /** Does a chooser key: 'meter' clips the test point. A receiver slot points here, or lifts when it already points here. */
  private async route(node: GraphNode, slot: string): Promise<void> {
    if (slot === 'meter') return this.clip(node);
    if (!this.receiverSlots(node).includes(slot)) return;
    const body = this.holds(slot, node) ? { slot, stop: true } : { slot, kind: node.tap!.kind, ref: node.tap!.reference, label: node.label };
    try {
      const response = await fetch(`${DAEMON}/api/receiver`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const answer = response.ok ? await response.json() : null;
      if (answer && typeof answer === 'object' && !answer.error) this.receivers = answer;
    } catch { /* The next poll shows the true state. */ }
    this.draw();
  }

  /** Makes the pop-over beside the open card: push-buttons with coloured caps. The current holder is lit. */
  private chooserElement(node: GraphNode): HTMLElement {
    const element = document.createElement('div');
    element.className = 'pg-chooser';
    element.setAttribute('role', 'group');
    element.setAttribute('aria-label', `Receivers for ${node.label}`);
    const button = (slot: string, cap: string, text: string, lit: boolean) =>
      `<button type="button" class="pg-cap pg-cap-${cap}${lit ? ' lit' : ''}" data-rx="${escapeHtml(slot)}" aria-pressed="${lit}"><i></i>${escapeHtml(text)}</button>`;
    element.innerHTML = button('meter', 'red', 'METER', this.isClipped(node))
      + this.receiverSlots(node).map((receiverSlot) => button(receiverSlot, 'yellow', `${receiverSlot.toUpperCase()} RX`, this.holds(receiverSlot, node))).join('');
    return element;
  }

  /** Sets the XMXL (cross-machine Media eXchange Layer) nodes and flows found by local discovery (xmxl-discovery). Why: they show in the MXL and AoIP lanes. */
  setLocal(instances: XmxlInstance[], pickedFlow: string, onPick: (instanceId: string, flowId: string) => void): void {
    this.local = instances;
    this.picked = pickedFlow;
    this.onPick = onPick;
    this.draw();
  }

  /** Clips the test point onto a card, or lifts it when that card is clipped. Why: METER on the chooser. */
  private async clip(node: GraphNode): Promise<void> {
    const lift = this.isClipped(node);
    const body = lift ? { stop: true } : { kind: node.tap!.kind, ref: node.tap!.reference, label: node.label };
    try {
      const response = await fetch(`${DAEMON}/api/testpoint`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const answer = response.ok ? await response.json() : null;
      this.testPoint = answer?.point ?? null;
    } catch {
      this.testPoint = null;
    }
    this.onTap?.(!!this.testPoint);
    this.draw();
  }

  // ───────────────────────── runtime prompt ─────────────────────────
  // The TAP can find a step that only the user can do (for example, open the firewall). Then it
  // gives point.fix = {title, why, options:[{label, note, command}]}. The view asks at that time:
  // a prompt shows the commands to paste into a terminal. The probe continues to listen, so the
  // prompt closes when the point starts to meter.

  /** Gives the key of a fix: its title and commands. Why: a dismissed fix must not open again. */
  private fixKey(fix: any): string {
    return `${fix.title}|${(fix.options ?? []).map((option: any) => option.command).join('|')}`;
  }

  /** Opens, keeps or closes the fix prompt from the test point state. Why: draw() calls it after each poll. */
  private syncFixPrompt(): void {
    const fix = this.testPoint?.fix;
    if (!fix || this.fixDismissed.has(this.fixKey(fix))) {
      const resolved = this.fixElement && !fix && this.testPoint?.status === 'running';
      this.closeFixPrompt(resolved ? `${this.testPoint.label} is metering` : '');
      return;
    }
    if (this.fixElement?.dataset.key === this.fixKey(fix)) return;
    this.closeFixPrompt('');
    const backdrop = document.createElement('div');
    backdrop.className = 'pg-fix-backdrop';
    backdrop.dataset.key = this.fixKey(fix);
    backdrop.innerHTML = `
      <div class="pg-fix" role="dialog" aria-modal="true" aria-labelledby="pgFixTitle">
        <div class="pg-fix-kicker">Test point · ${escapeHtml(this.testPoint.label)}</div>
        <h3 id="pgFixTitle">${escapeHtml(fix.title)}</h3>
        <p class="pg-fix-why">${escapeHtml(fix.why)}</p>
        ${(fix.options ?? []).map((option: any, optionIndex: number) => `
          <div class="pg-fix-opt">
            <div class="pg-fix-opt-head"><b>${escapeHtml(option.label)}</b>${option.note ? `<span>${escapeHtml(option.note)}</span>` : ''}</div>
            <div class="pg-fix-cmd"><code>${escapeHtml(option.command)}</code><button type="button" data-fix-copy="${optionIndex}">Copy</button></div>
          </div>`).join('')}
        <p class="pg-fix-how">Paste it into a terminal and press Enter (it asks for your password).
          The test point is still listening: this prompt closes by itself when audio arrives.</p>
        <div class="pg-fix-status" aria-live="polite">Waiting for audio…</div>
        <div class="pg-fix-actions"><button type="button" data-fix-dismiss>Not now</button></div>
      </div>`;
    backdrop.addEventListener('click', (clickEvent) => {
      const target = clickEvent.target as HTMLElement;
      const copy = target.closest('[data-fix-copy]') as HTMLElement | null;
      if (copy) {
        const command = fix.options[Number(copy.dataset.fixCopy)]?.command ?? '';
        const done = () => { copy.textContent = 'Copied'; setTimeout(() => (copy.textContent = 'Copy'), 1500); };
        navigator.clipboard?.writeText(command).then(done, () => this.selectCode(copy));
        return;
      }
      if (target.closest('[data-fix-dismiss]') || target === backdrop) {
        this.fixDismissed.add(backdrop.dataset.key || '');
        this.closeFixPrompt('');
      }
    });
    document.body.appendChild(backdrop);
    this.fixElement = backdrop;
    (backdrop.querySelector('[data-fix-copy]') as HTMLElement | null)?.focus();
    // Poll fast while the user is in the terminal, so that the prompt closes when the audio comes.
    const poll = async () => {
      const answer = await getJson('/api/testpoint');
      this.testPoint = answer?.point ?? null;
      this.draw();
      if (this.fixElement) this.fixTimer = window.setTimeout(poll, 1000);
    };
    this.fixTimer = window.setTimeout(poll, 1000);
  }

  /** Selects the command text and shows `Ctrl+C`. Why: the Clipboard API (Application Programming Interface) can refuse. */
  private selectCode(button: HTMLElement): void {
    const code = button.parentElement?.querySelector('code');
    if (!code) return;
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    button.textContent = 'Ctrl+C';
  }

  /** Closes the prompt. With `success`, it shows "Receiving" for 1.4 seconds first. */
  private closeFixPrompt(success: string): void {
    if (this.fixTimer !== null) clearTimeout(this.fixTimer);
    this.fixTimer = null;
    const backdrop = this.fixElement;
    if (!backdrop) return;
    this.fixElement = null;
    if (success) {
      const statusElement = backdrop.querySelector('.pg-fix-status');
      if (statusElement) { statusElement.textContent = `✓ Receiving — ${success}`; statusElement.classList.add('ok'); }
      setTimeout(() => backdrop.remove(), 1400);
    } else {
      backdrop.remove();
    }
  }

  /** Gives the router receivers (network, MoIP) that point at the point of this card. */
  private routedBy(node: GraphNode): string[] {
    if (!node.tap) return [];
    return Object.entries(this.receivers)
      .filter(([, receiver]) => receiver?.active && receiver.point && receiver.point.kind === node.tap!.kind && receiver.point.ref === node.tap!.reference)
      .map(([name, receiver]) => (receiver.ams81 ? `${name} ${receiver.ams81}` : name));
  }

  /** Tells if the test point is on this card. */
  private isClipped(node: GraphNode): boolean {
    const testPoint = this.testPoint;
    return !!(testPoint && node.tap && testPoint.kind === node.tap.kind && testPoint.ref === node.tap.reference);
  }

  /** Draws the graph and starts the poll. Why: data-stream-view.ts calls it when the data tab opens. */
  start(): void {
    this.draw();
    // Poll only while the graph is on screen (no timer when it is off screen).
    const tick = async () => {
      if (this.polling) return;
      this.polling = true;
      try {
        const [pipelineAnswer, aoipAnswer, testPointAnswer, receiverAnswer] = await Promise.all([getJson('/api/pipeline'), getJson('/api/aoip'), getJson('/api/testpoint'), getJson('/api/receiver')]);
        this.receivers = receiverAnswer ?? {};
        this.online = !!(pipelineAnswer || aoipAnswer);
        this.pipeline = pipelineAnswer?.pipeline ?? pipelineAnswer;
        this.aoip = aoipAnswer;
        this.testPoint = testPointAnswer?.point ?? null;
        this.draw();
      } finally { this.polling = false; }
    };
    this.unwatch?.();
    this.unwatch = shownEvery(this.container, POLL_MILLISECONDS, () => void tick());
  }

  /** Stops the poll. */
  stop(): void {
    this.unwatch?.();
    this.unwatch = null;
  }

  // ───────────────────────── model ─────────────────────────

  /** Makes the cards and the lines from the TAP state and the local discovery. Why: draw() places what this gives. */
  private build(): { nodes: GraphNode[]; edges: GraphEdge[]; mc: any } {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const layers = this.pipeline?.layers ?? {};
    const alsa = layers.layer1_kernel_hardware?.telemetry ?? {};
    const pipewire = layers.layer2_graph_session?.telemetry ?? {};
    const mxl = layers.layer3_shared_memory_mxl?.telemetry ?? {};
    const aoip = this.aoip ?? layers.layer4_network_aoip?.telemetry ?? {};
    const multicast = aoip.multicast ?? null;

    // 1 · ALSA: one node for each card. The devices of one card go into one node.
    const cards = new Map<string, string[]>();
    for (const line of (alsa.cards ?? []) as string[]) {
      const cardMatch = /^card (\d+): (\S+) \[([^\]]+)\], device (\d+): (.*)$/.exec(line);
      const key = cardMatch ? `card ${cardMatch[1]} · ${cardMatch[3]}` : line;
      const deviceText = cardMatch ? `dev ${cardMatch[4]} ${cardMatch[5]}` : '';
      cards.set(key, [...(cards.get(key) ?? []), deviceText]);
    }
    [...cards].forEach(([name, devices]) => {
      const cardNumber = /^card (\d+)/.exec(name)?.[1];
      nodes.push({ id: `hw_${name}`, lane: 0, kind: 'hw', label: name, sub: `${devices.length} PCM device${devices.length === 1 ? '' : 's'}`, title: devices.join('\n'), live: true, tap: cardNumber ? { kind: 'hw', reference: cardNumber } : undefined });
    });

    // 2 · PipeWire: the graph hub, then the streams.
    const rate = pipewire.graph_sample_rate, quantum = pipewire.graph_quantum;
    nodes.push({
      id: 'pw', lane: 1, kind: 'hub', hub: true, live: pipewire.status === 'running',
      label: 'PipeWire graph', sub: rate ? `${quantum} / ${rate / 1000}k · ${pipewire.graph_quantum_ms} ms` : 'not reported',
    });
    for (const stream of (pipewire.streams ?? []) as string[]) {
      const objectId = /^(\d+)\./.exec(String(stream))?.[1];
      nodes.push({ id: `pws_${String(stream).replace(/^\d+\.\s*/, '')}`, lane: 1, kind: 'pw', label: String(stream).replace(/^\d+\.\s*/, ''), sub: 'stream', live: true, tap: objectId ? { kind: 'pw', reference: objectId } : undefined });
    }

    // 3 · MXL: the domain hub, then the flows.
    const flows: any[] = mxl.flows ?? [];
    // The domain of the TAP: from its pipeline report. If not, from the discovery of :8467. If not, a placeholder.
    const tapDomain = mxl.domain_id && mxl.domain_id !== 'none' ? mxl.domain_id
      : this.local.find((instance) => instance.port === 8467 && instance.type === 'wbs-router')?.domainId || 'MXL domain';
    const domainLabel = new Map<string, string>([[tapDomain, tapDomain]]);
    nodes.push({
      id: 'mxl', lane: 2, kind: 'hub', hub: true, live: flows.length > 0, domain: tapDomain,
      label: tapDomain,
      sub: mxl.shm_base_dir ?? '/dev/shm/mxl',
    });
    for (const flow of flows) {
      const over = (flow.overrun_count ?? 0) + (flow.underrun_count ?? 0);
      const writeSequence = Number(flow.write_seq ?? flow.write_head ?? NaN);
      const previousSequence = this.mxlWriteSequence.get(flow.flow_id);
      if (!isNaN(writeSequence)) this.mxlWriteSequence.set(flow.flow_id, writeSequence);
      const writing = previousSequence !== undefined && !isNaN(writeSequence) && writeSequence !== previousSequence;
      nodes.push({
        id: `fl_${flow.flow_id}`, lane: 2, kind: 'mxl', live: true, writing, label: flow.label || flow.flow_id, domain: tapDomain,
        sub: `${flow.channel_count}ch · ${(flow.sample_rate ?? 48000) / 1000}k${over ? ` · ${over} xrun` : ''}`, title: flow.flow_id,
        tap: { kind: 'mxl', reference: flow.flow_id },
      });
    }

    const seenFlowIds = new Set<string>(flows.map((flow) => flow.flow_id));

    // 4 · AoIP: first what the multicast listener heard, then the mDNS/NMOS announcements.
    const heardAddresses = new Set<string>();
    for (const session of multicast?.sap?.sessions ?? []) {
      heardAddresses.add(session.origin_ip);
      nodes.push({
        id: `sap_${session.id}`, lane: 3, kind: 'sap', live: true, label: session.session_name || session.multicast_ip,
        sub: `${session.multicast_ip}:${session.port} · ${session.channels ?? '?'}ch ${session.encoding ?? ''}`, badges: ['SAP'],
        title: `origin ${session.origin_ip}\nPTP GM ${session.ptp_grandmaster ?? '—'} (domain ${session.ptp_domain ?? '—'})`,
        tap: { kind: 'aoip', reference: session.id },
      });
    }
    for (const clock of multicast?.ptp?.clocks ?? []) heardAddresses.add(clock.source_ip);
    // The RAVENNA (RAVENNA audio-over-IP technology) (audio-over-IP technology) / NMOS (Networked Media Open Specifications) / Dante cards tap their SAP-announced stream (by name; if not, the first stream of the device).
    const sapNames = new Set<string>((multicast?.sap?.sessions ?? []).map((session: any) => session.session_name));
    for (const device of aoip.dante?.devices ?? [])
      nodes.push({ id: `dante_${device.ip}_${device.name}`, lane: 3, kind: 'dante', live: heardAddresses.has(device.ip), label: device.name, sub: `Dante · ${device.ip}`, title: `${device.manufacturer ?? ''} ${device.engine ?? ''} ${device.version ?? ''}`, tap: { kind: 'aoip', reference: device.ip } });
    for (const stream of aoip.ravenna?.streams ?? [])
      nodes.push({ id: `rav_${stream.ip}_${stream.name}`, lane: 3, kind: 'ravenna', live: heardAddresses.has(stream.ip), label: stream.name, sub: `RAVENNA · ${stream.ip}`, title: stream.url, tap: { kind: 'aoip', reference: sapNames.has(stream.name) ? stream.name : stream.ip }, badges: sapNames.has(stream.name) ? ['SAP'] : undefined });
    for (const nmosNode of aoip.nmos?.nodes ?? [])
      nodes.push({ id: `nmos_${nmosNode.ip}_${nmosNode.name}`, lane: 3, kind: 'nmos', live: heardAddresses.has(nmosNode.ip), label: nmosNode.name, sub: `NMOS IS-04 · ${nmosNode.ip}`, tap: { kind: 'aoip', reference: nmosNode.ip } });
    for (const sipMessage of multicast?.sip?.messages ?? [])
      nodes.push({ id: `sip_${sipMessage.method}_${sipMessage.from}`, lane: 3, kind: 'sip', live: true, label: `${sipMessage.method} ${sipMessage.from}`, sub: `${sipMessage.source_ip} · ×${sipMessage.count}`, title: sipMessage.user_agent, badges: ['SIP'] });

    // Each flow in each domain under /dev/shm/mxl (nested domains too), with its age.
    // Each flow shows one time, under its home domain (the Tap marks the copies `home: false`).
    // A click on an audio flow points the test point at it.
    const age = (seconds: number) => seconds < 90 ? `${Math.round(seconds)}s` : seconds < 5400 ? `${Math.round(seconds / 60)}m`
      : seconds < 172800 ? `${Math.round(seconds / 3600)}h` : `${Math.round(seconds / 86400)}d`;
    for (const [domainKey, domainReport] of Object.entries<any>(mxl.domains ?? {})) {
      for (const domainFlow of domainReport?.flows ?? []) {
        const flowIdentifier = String(domainFlow.flow_id ?? domainFlow.id ?? '');
        if (!flowIdentifier || domainFlow.home === false || seenFlowIds.has(flowIdentifier)) continue;
        seenFlowIds.add(flowIdentifier);
        const domainName = domainKey === mxl.domain_id ? tapDomain : domainKey;
        if (!domainLabel.has(domainName)) domainLabel.set(domainName, domainKey);
        const audio = String(domainFlow.format ?? '').includes('audio') || String(domainFlow.media_type ?? '').startsWith('audio');
        const sampleRate = typeof domainFlow.sample_rate === 'object' ? domainFlow.sample_rate?.numerator : domainFlow.sample_rate;
        const what = audio ? `${domainFlow.channel_count ?? '?'}ch · ${(sampleRate ?? 48000) / 1000}k` : String(domainFlow.media_type ?? domainFlow.format ?? 'flow').replace(/^.*[:/]/, '');
        const old = typeof domainFlow.age_sec === 'number' ? ` · ${age(domainFlow.age_sec)} old` : '';
        const started = typeof domainFlow.started_at === 'number' ? `\nstarted ${new Date(domainFlow.started_at * 1000).toLocaleString()}` : '';
        nodes.push({
          id: `fl_${flowIdentifier}`, lane: 2, kind: 'mxl', live: domainFlow.active !== false, writing: domainFlow.active === true,
          label: domainFlow.label || flowIdentifier, domain: domainName, sub: `${what}${old}`,
          title: `${flowIdentifier}\n${domainFlow.path ?? ''}${started}${domainFlow.also_in?.length ? `\nalso in ${domainFlow.also_in.join(', ')}` : ''}`,
          tap: audio ? { kind: 'mxl', reference: flowIdentifier } : undefined,
        });
      }
    }

    // Add the nodes from local discovery that the TAP did not report: MXL apps and their flows in lane 3,
    // network gateways in lane 4. A click on one shows that flow in the ring buffer below.
    const base = (name: string) => name.replace(/\s*\(.*$/, '').trim().toLowerCase();
    const seen = new Set(nodes.map((node) => base(node.label)));
    const heardSap = (multicast?.sap?.sessions ?? []).length > 0;
    const seenFlow = seenFlowIds;
    const short = (name: string) => name.replace(/^(Ward-Beck Systems|Ward-Beck|CBC\/Radio-Canada|NMOS IS-04:|Dante:|Ravenna:|AES67:|LikeDotAudio:)\s*/i, '').replace(/^⚡\s*/, '');
    const networkKind: Partial<Record<XmxlInstance['type'], Kind>> = { 'dante-node': 'dante', 'ravenna-node': 'ravenna', 'aes67-node': 'sap', 'nmos-node': 'nmos', 'moip-node': 'moip' };
    for (const instance of this.local) {
      const networkKindOfInstance = networkKind[instance.type];
      const name = short(instance.name);
      const first = instance.flows[0]?.flowId ?? '';
      if (networkKindOfInstance) {
        if (seen.has(base(name)) || (networkKindOfInstance === 'sap' && heardSap)) continue;
        seen.add(base(name));
        nodes.push({ id: `loc_${instance.id}`, lane: 3, kind: networkKindOfInstance, live: instance.status === 'online', label: name, sub: `${instance.flows.length} flow${instance.flows.length === 1 ? '' : 's'} · ${instance.latencyMs} ms`, pick: first ? { instance: instance.id, flow: first } : undefined });
        continue;
      }
      // One domain, one group. CBC (Canadian Broadcasting Corporation) apps name the domain by id ('exercise-4') or by UUID (Universally Unique Identifier) + label.
      const domainOfInstance = instance.port === 8467 && !instance.domainId ? tapDomain : instance.domainLabel || instance.domainId || 'local';
      if (!domainLabel.has(domainOfInstance)) domainLabel.set(domainOfInstance, instance.domainLabel || domainOfInstance);
      if (instance.port !== 8467)
        nodes.push({ id: `loc_${instance.id}`, lane: 2, kind: 'mxl', live: instance.status === 'online', label: name, sub: `:${instance.port} · ${instance.latencyMs} ms`, title: instance.domainId, domain: domainOfInstance, pick: first ? { instance: instance.id, flow: first } : undefined });
      for (const instanceFlow of instance.flows) {
        if (seenFlow.has(instanceFlow.flowId)) continue;
        seenFlow.add(instanceFlow.flowId);
        const label = short(instanceFlow.label || instanceFlow.flowId).replace(/\s*\(.*\)$/, '');
        if (seen.has(base(label))) continue;
        seen.add(base(label));
        // Green: a writer holds it (MXL lock), or its write head moved since the last poll.
        let writing = instanceFlow.active === true;
        if (!writing && instanceFlow.writeSeq) {
          const previousSequence = this.mxlWriteSequence.get(instanceFlow.flowId);
          this.mxlWriteSequence.set(instanceFlow.flowId, instanceFlow.writeSeq);
          writing = previousSequence !== undefined && previousSequence !== instanceFlow.writeSeq;
        }
        nodes.push({ id: `locf_${instanceFlow.flowId}`, lane: 2, kind: 'mxl', live: true, writing, label, sub: `${instanceFlow.channelCount}ch · ${instanceFlow.sampleRate / 1000}k`, title: instanceFlow.label, domain: domainOfInstance, pick: { instance: instance.id, flow: instanceFlow.flowId } });
      }
    }

    // A node that drops out stays as an inactive placeholder (pg-gone).
    // Each lane is in alphabetical order (hubs first), so that nothing moves.
    const now = new Set<string>();
    for (const node of nodes) {
      if (now.has(node.id)) continue;
      now.add(node.id);
      this.seenNodes.set(node.id, node);
    }
    // The same item under another name (local discovery or the TAP) is not a placeholder.
    const flowOf = (node: GraphNode) => node.pick?.flow ?? (node.tap?.kind === 'mxl' ? node.tap.reference : /^(?:fl|locf)_(.+)$/.exec(node.id)?.[1]);
    const alias = new Set<string>();
    for (const node of nodes) {
      alias.add('l:' + base(short(node.label)));
      const flowKey = flowOf(node);
      if (flowKey) alias.add('f:' + flowKey);
    }
    for (const [id, node] of this.seenNodes) {
      if (now.has(id) || node.hub) continue;
      const flowKey = flowOf(node);
      const sapDuplicate = heardSap && node.kind === 'sap' && id.startsWith('loc_'); // The AES67 node shows as its SAP sessions.
      if (sapDuplicate || alias.has('l:' + base(short(node.label))) || (flowKey && alias.has('f:' + flowKey))) { this.seenNodes.delete(id); continue; }
      nodes.push({ ...node, live: false, gone: true, tap: undefined, pick: undefined, title: `${node.title ? node.title + '\n' : ''}Not seen now: kept as a placeholder` });
    }
    const uniqueNodes = new Map(nodes.map((node) => [node.id, node] as const));
    nodes.length = 0;
    // MXL lane: one hub for each domain, with its flows and apps under it (the domain of the TAP first).
    const mxlNodes = [...uniqueNodes.values()].filter((node) => node.lane === 2);
    for (const domainName of new Set(mxlNodes.map((node) => node.domain ?? tapDomain))) {
      if (mxlNodes.some((node) => node.hub && (node.domain ?? tapDomain) === domainName)) continue;
      const children = mxlNodes.filter((node) => (node.domain ?? tapDomain) === domainName);
      uniqueNodes.set(`dom_${domainName}`, {
        id: `dom_${domainName}`, lane: 2, kind: 'hub', hub: true, domain: domainName, live: children.some((child) => child.live && !child.gone),
        label: domainLabel.get(domainName) ?? domainName, sub: `${children.length} flow${children.length === 1 ? '' : 's'} / app${children.length === 1 ? '' : 's'}`, title: `MXL domain ${domainName}`,
      });
    }
    // Put similar names together: group them by their first word (COMS …, FADERS …, LTC (Linear Timecode) …, M470F …; user, 2026-12-11).
    const group = (node: GraphNode) => (node.label.match(/[a-z0-9]+/i)?.[0] ?? '').toUpperCase();
    const domainRank = (node: GraphNode) => (node.lane !== 2 ? '' : (node.domain ?? tapDomain) === tapDomain ? '0' : '1' + (domainLabel.get(node.domain!) ?? node.domain));
    nodes.push(...[...uniqueNodes.values()].sort((left, right) =>
      left.lane - right.lane || domainRank(left).localeCompare(domainRank(right)) || Number(!!right.hub) - Number(!!left.hub)
      || group(left).localeCompare(group(right)) || left.label.localeCompare(right.label, undefined, { numeric: true, sensitivity: 'base' })));

    // Show a second line only when it makes this card different. A line that most cards of the column have
    // (each flow "2ch · 48k", each PipeWire node "stream") tells nothing, so it moves to the tooltip.
    for (const lane of [0, 1, 2, 3]) {
      const inLane = nodes.filter((node) => node.lane === lane && !node.hub && node.sub);
      const count = new Map<string, number>();
      inLane.forEach((node) => count.set(node.sub!, (count.get(node.sub!) ?? 0) + 1));
      for (const node of inLane) {
        if (node.sub === 'stream' || (inLane.length > 2 && count.get(node.sub!)! > inLane.length / 2)) {
          node.detail = node.sub;
          node.sub = undefined;
        }
      }
    }

    // The lines: each card feeds the graph, the graph feeds MXL, and MXL connects to the network.
    for (const node of nodes) {
      if (node.lane === 0) edges.push({ from: node.id, to: 'pw' });
      if (node.lane === 1 && !node.hub) edges.push({ from: 'pw', to: node.id });
      if (node.lane === 2 && !node.hub) edges.push({ from: (node.domain ?? tapDomain) === tapDomain ? 'mxl' : `dom_${node.domain}`, to: node.id });
    }
    edges.push({ from: 'pw', to: 'mxl' });

    return { nodes, edges, mc: multicast };
  }

  // ───────────────────────── view ─────────────────────────

  /** Gives the HTML of the test point chip, its reason and its Fix key. */
  private testPointChip(): string {
    const testPoint = this.testPoint;
    if (!testPoint) return '';
    const state = testPoint.status === 'running' ? 'on' : testPoint.status === 'error' ? 'err' : 'off';
    const ring = testPoint.ring_ms ? `${(testPoint.ring_ms / 1000).toFixed(0)} s ring · ${testPoint.ring_frames.toLocaleString()} fr · ${testPoint.packet_frames}-fr packets` : '';
    const lost = testPoint.lost_packets ? ` · ${testPoint.lost_packets} lost` : '';
    const why = [testPoint.status, ring, testPoint.source, testPoint.error || testPoint.hint].filter(Boolean).join('\n');
    return `<span class="pg-chip pg-chip-${state} pg-tp-chip" title="${escapeHtml(why)}"><i></i>TP ${escapeHtml(truncate(testPoint.label, 24))}${lost}</span>`
      + (testPoint.error || testPoint.hint ? `<span class="pg-tp-why">${escapeHtml(testPoint.error || testPoint.hint)}</span>` : '')
      + (testPoint.fix ? `<button type="button" class="pg-fix-open" data-fix-open>Fix…</button>` : '');
  }

  /** Places and draws the modules, cards, lines, docks and chooser. Why: each poll and each click call it. */
  private draw(): void {
    const { nodes, edges, mc } = this.build();

    // Put each lane from top to bottom and show each node. A small gap opens between groups of
    // similar names and between domains.
    const positions = new Map<string, { left: number; top: number }>();
    const shown: GraphNode[] = [];
    const extra: { lane: number; count: number; top: number }[] = [];
    const firstWord = (label: string) => (label.match(/[a-z0-9]+/i)?.[0] ?? '').toUpperCase();
    const groupOf = (node: GraphNode) => `${node.domain ?? ''}|${node.hub ? '' : firstWord(node.label)}`;
    let bottom = TOP;
    const laneBottom = [TOP, TOP, TOP, TOP];
    // The docked cards are at the top of their lane. The cards of the lane come below them.
    // On a phone, a wider svg scrolls inside the console.
    // One svg unit = one pixel at the zoom of The Rack.
    const scale = parseFloat(getComputedStyle(this.container).getPropertyValue('--rack-z')) || 1;
    const dockTop = [TOP, TOP, TOP, TOP];
    const laneStart = [TOP, TOP, TOP, TOP];
    for (const dock of this.docks) laneStart[dock.lane] = TOP + (dock.element.offsetHeight || 330) / scale + 8;
    // The tops and bottoms of the modules stay on screen. A lane with more cards than its module holds
    // grows sideways into another column (another module width).
    const limit = MODULE_HEIGHT - 6 - FOOT;
    const laneColumns = [1, 1, 1, 1];
    const place: { lane: number; column: number; top: number }[] = [];
    // Each MXL domain is a module of its own (user, 2026-12-11: "the mxl domains should be a module"). Its card is at
    // the top, with what it holds under it. The domain modules are side by side, and the flows come after them.
    const domainColumns = new Map<number, GraphNode>();
    for (let lane = 0; lane < 4; lane++) {
      let top = laneStart[lane], column = 0, previousGroup: string | null = null, afterDomain = false;
      // The modules of the lanes before this one: the first module of this lane in the whole drawing.
      const modulesBefore = laneColumns.slice(0, lane).reduce((sum, laneWidth) => sum + laneWidth, 0);
      // Every MXL DOMAIN card on DMF (Dynamic Media Facility of the EBU (European Broadcasting Union)) 1, in the modules that lanes 1-2 leave free (issue #60). The flows come after them.
      const inLane = lane === 2 ? domainCardsFirst(nodes.filter((node) => node.lane === 2), PER_RACK - modulesBefore)
        : nodes.filter((node) => node.lane === lane);
      for (const node of inLane) {
        const groupKey = groupOf(node);
        if (lane === 2 && node.hub) {
          if (top > laneStart[lane]) column++;
          top = column ? TOP : laneStart[lane];
          domainColumns.set(column, node);
        } else if (afterDomain) { column++; top = TOP; }
        else if (previousGroup !== null && groupKey !== previousGroup) top += GROUP_GAP;
        // Keep a group together (user, 2026-12-11: "the groups of things should be together"). A group that fits in a
        // module, but not in the space left in this one, starts the next module.
        if (!node.hub && groupKey !== previousGroup && top > TOP) {
          const size = inLane.filter((member) => !member.hub && groupOf(member) === groupKey).length, need = size * (NODE_HEIGHT + NODE_GAP) - NODE_GAP;
          if ((top + need > limit && TOP + need <= limit) || startsNextRack(modulesBefore + column, PER_RACK, top, TOP, need, limit)) { column++; top = TOP; }
        }
        afterDomain = lane === 2 && !!node.hub;
        previousGroup = groupKey;
        if (top + NODE_HEIGHT > limit && top > laneStart[lane]) { column++; top = TOP; } // The next column of this module.
        place.push({ lane, column: column, top: top });
        positions.set(node.id, { left: column, top: top }); // x is set below, after the lanes are placed.
        shown.push(node);
        top += NODE_HEIGHT + NODE_GAP;
        bottom = Math.max(bottom, top);
      }
      laneColumns[lane] = column + 1;
      laneBottom[lane] = top;
    }
    for (const dock of this.docks) bottom = Math.max(bottom, laneStart[dock.lane]);
    // Put the lane modules side by side, each as wide as its columns.
    const laneWidths = laneColumns.map((columnCount) => columnCount * MODULE_WIDTH);
    const laneLeft: number[] = []; // The x of the first card of each lane (its module starts PAD to the left).
    laneWidths.forEach((width, laneIndex) => laneLeft.push(laneIndex ? laneLeft[laneIndex - 1] + laneWidths[laneIndex - 1] : PAD));
    const totalWidth = laneWidths.reduce((sum, width) => sum + width, 0);
    // More than the ten modules of a rack (the MXL SHARED MEMORY lane alone can have many): one rack goes on the first
    // tab and the rest on a second tab (user, 2026-12-09: "this should be two pages for the MXL shared memory").
    // The drawing is cut at a module edge. The second part starts a tab (rack-ratio.ts data-rack-break="page").
    const columnCount = laneColumns.reduce((sum, laneColumnCount) => sum + laneColumnCount, 0), split = Math.min(columnCount, PER_RACK);
    this.splitPosition = split * MODULE_WIDTH;
    this.container.closest<HTMLElement>('.rc-pipeline-col')?.setAttribute('data-rack-units', String(split));
    shown.forEach((node, nodeIndex) => { const position = positions.get(node.id)!; position.left = laneLeft[place[nodeIndex].lane] + place[nodeIndex].column * (CARD_WIDTH + COLUMN_GAP); });
    const height = MODULE_HEIGHT; // The PTP clocks are in the Timing tab.

    // The network nodes connect to the MXL hub.
    const netLinks = shown.filter((node) => node.lane === 3).map((node) => ({ from: 'mxl', to: node.id, live: node.live }));

    // The x of each DOMAIN card.
    const domainLeft = [...domainColumns.keys()].map((column) => laneLeft[2] + column * (CARD_WIDTH + COLUMN_GAP));
    const curve = (from: { left: number; top: number }, to: { left: number; top: number }) => {
      const startLeft = from.left + CARD_WIDTH, startTop = from.top + NODE_HEIGHT / 2, endLeft = to.left, endTop = to.top + NODE_HEIGHT / 2;
      if (endLeft <= startLeft) { // The same lane: hub → child, drawn down the left gutter.
        const gutterLeft = from.left - 2;
        return `M ${from.left + 10} ${from.top + NODE_HEIGHT} C ${gutterLeft} ${from.top + NODE_HEIGHT + 8}, ${gutterLeft} ${endTop}, ${to.left} ${endTop}`;
      }
      // A line from a DOMAIN card runs straight, behind the next DOMAIN cards, and bends after the last one (issue #60).
      // Why: a bend across a DOMAIN module hides its counts.
      const hubLeft = domainLeft.filter((left) => left === from.left).length ? Math.max(...domainLeft.filter((left) => left < endLeft)) : from.left;
      const straightEnd = hubLeft > from.left ? hubLeft + CARD_WIDTH : startLeft, middleLeft = (straightEnd + endLeft) / 2;
      return `M ${startLeft} ${startTop}${straightEnd > startLeft ? ` H ${straightEnd}` : ''} C ${middleLeft} ${startTop}, ${middleLeft} ${endTop}, ${endLeft} ${endTop}`;
    };

    const edgeSvg = [...edges, ...netLinks].map((edge) => {
      const from = positions.get(edge.from), to = positions.get(edge.to);
      if (!from || !to) return '';
      const live = (edge as any).live !== false;
      return `<path class="pg-edge${live ? ' pg-live' : ''}" d="${curve(from, to)}"/>`;
    }).join('');

    this.taps.clear();
    const front = [...shown.filter((node) => node.id !== this.focused), ...shown.filter((node) => node.id === this.focused)];
    const nodeSvg = front.map((node) => {
      const position = positions.get(node.id)!;
      if (node.tap) this.taps.set(node.id, node);
      if (node.pick) this.taps.set(node.id, node);
      const clipped = this.isClipped(node);
      const routed = this.routedBy(node);
      const tags = [clipped ? '● METER' : '', routed.length ? '⇄ ROUTED' : ''].filter(Boolean);
      const picked = !!node.pick && node.pick.flow === this.picked;
      const tapAttribute = node.tap || node.pick ? ` data-tap="${escapeHtml(node.id)}" role="button" tabindex="0"` : '';
      const focus = node.id === this.focused;
      const line2 = node.sub ?? (focus ? node.detail : undefined);
      const tapHint = (routed.length ? `\n⇄ routed by ${routed.join(', ')}` : '')
        + (node.pick ? '\nClick to show in the ring buffer' : node.tap ? '\nClick to choose a receiver: METER' + (this.receiverSlots(node).length ? ' or a router receiver' : '') : '');
      return `
        <g class="pg-node pg-${node.kind}${node.live ? ' pg-on' : ''}${node.writing ? ' pg-writing' : ''}${node.hub ? ' pg-hub' : ''}${node.gone ? ' pg-gone' : ''}${node.tap ? ' pg-tappable' : ''}${node.pick ? ' pg-pickable' : ''}${clipped ? ' pg-tp' : ''}${routed.length ? ' pg-routed' : ''}${picked ? ' pg-pick' : ''}${focus ? ' pg-focus' : ''}" data-node="${escapeHtml(node.id)}"${tapAttribute} transform="translate(${position.left} ${position.top})">
          <title>${escapeHtml(decodeServiceName(node.label))}${node.sub ?? node.detail ? ` — ${escapeHtml(node.sub ?? node.detail!)}` : ''}${node.title ? `\n${escapeHtml(node.title)}` : ''}${escapeHtml(tapHint)}</title>
          <rect width="${CARD_WIDTH}" height="${NODE_HEIGHT}" rx="4"/>
          <circle class="pg-dot" cx="8" cy="${NODE_HEIGHT / 2}" r="3.4"/>
          <text class="pg-label notranslate" x="15" y="14">${escapeHtml(truncate(rosetta(decodeServiceName(node.label)), node.badges?.length ? 34 : 40))}</text>
          ${node.badges?.length ? `<text class="pg-badge" x="${CARD_WIDTH - 5}" y="14" text-anchor="end">${escapeHtml(node.badges.join(' '))}</text>` : ''}
          ${line2 ? `<text class="pg-sub notranslate" x="15" y="26">${escapeHtml(truncate(rosetta(line2), tags.length ? 50 - 10 * tags.length : 50))}</text>` : ''}
          ${tags.length ? `<text x="${CARD_WIDTH - 5}" y="26" text-anchor="end">${tags.map((tag) => `<tspan class="${tag.includes('METER') ? 'pg-tp-tag' : 'pg-rt-tag'}" dx="3">${tag}</tspan>`).join('')}</text>` : ''}
        </g>`;
    }).join('');

    const more = extra.map((more) => `<text class="pg-more" x="${laneLeft[more.lane] + 8}" y="${more.top + 14}">+${more.count} more</text>`).join('');


    // Each column of cards is a module on the console, with an M460 face (user, 2026-12-03: a lane two
    // columns wide is "two modules"): an anodized panel, silver trims on both edges, a thumb screw at the
    // centre of each end, the brand top left (theme: WBS (Ward-Beck Systems), MXL, none for McCurdy), the model top right and
    // what the module does at its foot.
    const laneDoes = ['ALSA HARDWARE', 'PIPEWIRE GRAPH', 'MXL SHARED MEMORY', 'NETWORK AoIP'];
    // (the numbers: the computer's inputs and its routing stand near the M490 and the M498; MXL starts with X)
    const laneModel = ['M490S', 'M498P', 'X706', 'M498N'];
    const screw = (left: number, top: number) => `<use href="#pgScrew" x="${left}" y="${top}"/>`;
    // A domain module: what the domain holds, under its card.
    const domFace = (left: number, cardBottom: number, domainCard: GraphNode) => {
      const kids = nodes.filter((node) => node.lane === 2 && !node.hub && (node.domain ?? '') === (domainCard.domain ?? ''));
      const rows = [['FLOWS', kids.filter((child) => !child.id.startsWith('loc_')).length], ['WRITING', kids.filter((child) => child.writing).length],
        ['APPS', kids.filter((child) => child.id.startsWith('loc_')).length], ['GONE', kids.filter((child) => child.gone).length]] as const;
      return rows.map(([rowLabel, rowValue], rowIndex) => `<text class="pg-sub" x="${left + 15}" y="${cardBottom + 18 + rowIndex * 16}">${rowLabel}</text><text class="pg-label" x="${left + CARD_WIDTH - 5}" y="${cardBottom + 18 + rowIndex * 16}" text-anchor="end">${rowValue}</text>`).join('');
    };
    const heads = laneDoes.map((does, laneIndex) => Array.from({ length: laneColumns[laneIndex] }, (_, column) => {
      const left = laneLeft[laneIndex] - PAD + column * MODULE_WIDTH, width = MODULE_WIDTH;
      const domainCard = laneIndex === 2 ? domainColumns.get(column) : undefined;
      const foot = domainCard ? 'MXL DOMAIN' : does;
      return `
      <rect class="pg-lane" x="${left}" y="0" width="${width}" height="${height}"/>
      <rect class="pg-trim" x="${left}" y="0" width="3.5" height="${height}"/>
      <rect class="pg-trim" x="${left + width - 3.5}" y="0" width="3.5" height="${height}"/>
      ${screw(left + width / 2, 15)}
      <text class="pg-brand pg-brand-wbs" x="${left + 10}" y="18">WBS</text><text class="pg-brand pg-brand-mxl" x="${left + 10}" y="18">MXL</text>
      <text class="pg-brand pg-model" x="${left + width - 10}" y="18" text-anchor="end">${laneModel[laneIndex]}</text>
      <text class="pg-head" x="${left + width / 2}" y="${height - 32}" text-anchor="middle">${foot}</text>
      ${screw(left + width / 2, height - 15)}`;
    }).join('')).join('');
    // The counts of each domain are drawn over the lines: the lines from a DOMAIN card to its flows cross the next
    // DOMAIN modules (issue #60), and the counts must stay easy to read.
    const faces = [...domainColumns].map(([column, domainCard]) => domFace(laneLeft[2] + column * MODULE_WIDTH, positions.get(domainCard.id)!.top + NODE_HEIGHT + 6, domainCard)).join('');
    const definitions = `<defs>
      <linearGradient id="pgPanel" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#383e44"/><stop offset="0.06" stop-color="#2c3136"/>
        <stop offset="0.94" stop-color="#25292e"/><stop offset="1" stop-color="#1d2024"/></linearGradient>
      <linearGradient id="pgTrim" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fff"/><stop offset="0.45" stop-color="#d2d6da"/>
        <stop offset="0.55" stop-color="#9ca2a8"/><stop offset="1" stop-color="#e4e7ea"/></linearGradient>
      <linearGradient id="pgPlate" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#202327"/><stop offset="1" stop-color="#16191c"/></linearGradient>
      <radialGradient id="pgLedGreen" cx="35%" cy="35%" r="65%"><stop offset="0" stop-color="#75ffad"/><stop offset="0.5" stop-color="#12a84e"/><stop offset="1" stop-color="#054a20"/></radialGradient>
      <radialGradient id="pgLedAmber" cx="35%" cy="35%" r="65%"><stop offset="0" stop-color="#ffe875"/><stop offset="0.5" stop-color="#d99b00"/><stop offset="1" stop-color="#664700"/></radialGradient>
      <radialGradient id="pgLedRed" cx="35%" cy="35%" r="65%"><stop offset="0" stop-color="#ff8a75"/><stop offset="0.5" stop-color="#d41e08"/><stop offset="1" stop-color="#5e0900"/></radialGradient>
      <radialGradient id="pgLedOff" cx="35%" cy="35%" r="65%"><stop offset="0" stop-color="#484d54"/><stop offset="0.65" stop-color="#202327"/><stop offset="1" stop-color="#0e1012"/></radialGradient>
      <filter id="pgGlow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <g id="pgScrew"><circle r="7" fill="#111315" stroke="#454b52" stroke-width="0.7"/><circle r="5" fill="#2c3136" stroke="#687078" stroke-width="0.8"/>
        <line x1="-3.3" x2="3.3" stroke="#111315" stroke-width="1.2"/><line y1="-3.3" y2="3.3" stroke="#111315" stroke-width="1.2"/></g>
    </defs>`;

    const empty = (lane: number, message: string) =>
      nodes.some((node) => node.lane === lane) ? '' : `<text class="pg-sub" x="${laneLeft[lane] + 6}" y="${TOP + 12}">${message}</text>`;

    const markup = `
      <div class="pg-status">
        ${this.online ? '' : servedByTap() ? '<span class="pg-iface">TAP offline</span>' : `<span class="pg-iface">TAP offline: <a href="https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest" target="_blank" rel="noopener">download the Ward-Beck Audio Tap</a> (Linux, Windows, macOS) and run its installer</span>`}
        ${this.testPointChip()}
      </div>
      <svg class="pg-svg" viewBox="0 0 ${this.splitPosition} ${height}" width="${this.splitPosition}" height="${height}" style="width:${this.splitPosition}px;height:${height}px" role="img" aria-label="Audio pipeline signal flow: ALSA to PipeWire to MXL to network AoIP">
        ${definitions}${heads}${edgeSvg}${faces}${nodeSvg}${more}
        ${this.online ? empty(0, 'no ALSA cards reported') : ''}
      </svg>
      ${[mc?.sap, mc?.sip].some((listener) => listener?.error) ? `<div class="pg-errors">${[['SAP', mc.sap], ['SIP', mc.sip]].filter(([, listener]) => listener?.error).map(([listenerName, listener]) => `<div><b>${listenerName}</b> ${escapeHtml(listener.error)}</div>`).join('')}</div>` : ''}
    `;
    // The same drawing, chooser, docks, language, theme and rack size as last time: nothing to write or measure.
    const look = `${document.documentElement.lang}|${Array.from(document.body.classList).filter((name) => name.startsWith('theme-')).join(' ')}`;
    const open = this.taps.get(this.chooser), at = positions.get(this.chooser);
    const chooser = open?.tap && at ? this.chooserElement(open) : null;
    const drawing = [markup, chooser?.outerHTML ?? '', this.chooser, columnCount, split, this.docks.length, look, this.container.closest<HTMLElement>('.meter-unit')?.dataset.rackZ ?? ''].join('\u0000');
    if (drawing === this.drawn && this.container.firstElementChild && (columnCount - split <= 0 || this.page2?.isConnected)) { this.syncFixPrompt(); return; }
    this.drawn = drawing;
    this.container.innerHTML = markup;
    this.page2Draw(columnCount - split, totalWidth, height, `${definitions.replace(/id="/g, 'id="p2')}${heads}${edgeSvg}${faces}${nodeSvg}${more}`);
    const svg = this.container.querySelector('.pg-svg') as SVGSVGElement | null;
    // Measure and fit: the label does not touch the badge, the sub line does not touch the METER / ROUTED tags, all in the card.
    // All the places of the badges and tags are read first, then all the labels are fitted together (text-fit.ts).
    const rooms: TextRoom[] = [];
    for (const drawingRoot of [svg, this.page2?.querySelector('.pg-svg')]) {
      drawingRoot?.querySelectorAll<SVGTextElement>('.pg-head').forEach((element) => rooms.push({ element, maximumWidth: MODULE_WIDTH - 2 * PAD }));
      drawingRoot?.querySelectorAll<SVGGElement>('.pg-node').forEach((nodeGroup) => {
        const left = (labelElement: Element | null) => (labelElement ? (labelElement as SVGTextElement).getBBox().x : CARD_WIDTH - 4);
        const label = nodeGroup.querySelector<SVGTextElement>('.pg-label'), sub = nodeGroup.querySelector<SVGTextElement>('.pg-sub');
        if (label) rooms.push({ element: label, maximumWidth: left(nodeGroup.querySelector('.pg-badge')) - 4 - 15 });
        if (sub) rooms.push({ element: sub, maximumWidth: left(nodeGroup.querySelector('text:not([class])')) - 4 - 15 });
      });
    }
    // Cut the text in the language shown (MXL logo). Do not cut it in English and then translate it (Біт Budd…).
    for (const { element } of rooms) if (!element.classList.contains('notranslate')) { element.textContent = rosetta(element.textContent ?? ''); element.classList.add('notranslate'); }
    this.unfitted = !fitTexts(rooms, look);
    if (this.unfitted) this.drawn = '';
    if (svg && this.docks.length) {
      const pixelsPerUnit = svg.getBoundingClientRect().width / totalWidth;
      const svgTop = svg.getBoundingClientRect().top - this.container.getBoundingClientRect().top;
      this.container.style.position = 'relative';
      for (const dock of this.docks) {
        Object.assign(dock.element.style, {
          position: 'absolute',
          left: `${laneLeft[dock.lane] * pixelsPerUnit}px`,
          top: `${svgTop + dockTop[dock.lane] * pixelsPerUnit}px`,
          width: `${CARD_WIDTH * pixelsPerUnit}px`,
        });
        this.container.appendChild(dock.element);
      }
    }
    // The receiver chooser is under its card. It closes when the card has no test point.
    if (!chooser || !open || !at || !svg) this.chooser = '';
    else {
      const pixelsPerUnit = svg.getBoundingClientRect().width / totalWidth;
      const svgTop = svg.getBoundingClientRect().top - this.container.getBoundingClientRect().top;
      this.container.style.position = 'relative';
      const onSecondTab = !!this.page2 && at.left >= this.splitPosition;
      // The left lanes open to the right from the left edge of the card. The network lane opens to the left from its right edge.
      const right = open.lane === 3;
      Object.assign(chooser.style, {
        left: `${(at.left - (onSecondTab ? this.splitPosition : 0) + (right ? CARD_WIDTH : 0)) * pixelsPerUnit}px`, top: `${svgTop + (at.top + NODE_HEIGHT + 2) * pixelsPerUnit}px`,
        transform: right ? 'translateX(-100%)' : '',
      });
      (onSecondTab ? this.page2!.querySelector<HTMLElement>('.rc-pipeline-graph')! : this.container).appendChild(chooser);
    }
    this.syncFixPrompt();
  }
}
