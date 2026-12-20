/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The live signal-flow graph of the layered Linux audio pipeline, on the data tab.
 *
 *   1 ALSA HARDWARE → 2 PIPEWIRE GRAPH → 3 MXL SHARED MEMORY → 4 NETWORK AoIP
 *                                                        └── PTP clock band ──┘
 *
 * Why a separate file: the graph has its own poll, its own model and its own SVG. data-stream-view.ts uses it.
 *
 * The Ward-Beck Audio Tap gives the data:
 * - /api/pipeline: layers 1–3.
 * - /api/aoip: layer 4 and the "multicast" block (SAP sessions, PTP clocks, SIP).
 * The TAP reads PTP passively from the apk-ptp MQTT topic.
 * The graph makes up no data. An empty lane means that the TAP reported nothing.
 *
 * Each card is a test point. A click on a card opens a chooser of the receivers that can take it.
 * - METER clips the test point of the TAP onto the card (POST /api/testpoint). The TAP holds that point in a 10 s
 *   ring buffer, and the Audio Flux Capacitor meters it.
 * - NETWORK RX / MOIP RX point a router receiver at the card (POST /api/receiver {slot, kind, ref, label}). Only AoIP
 *   and MXL audio cards have them.
 * The holder is lit. A second press lifts it ({stop: true}).
 */

import { PER_RACK } from '../app/rack-ratio';
import { domainCardsFirst, startsNextRack } from './pipeline-domains';
import type { XmxlInstance } from '../audio/engine/sources/xmxl-discovery';
import { shownEvery } from '../modules/visible-loop';
import { onLanguage, rosetta } from '../../Rosetta.WBSps.ca/web/rosetta';
import { servedByTap, tapBase } from '../core/tap-base';

/** The address of the TAP. */
const DAEMON = tapBase();
/** The poll interval of the graph, in ms. */
const POLL_MS = 4000;

// The module ratio of The Rack (user, 2026-12-03): each lane is a module, 1.6 × 5.25 (3U). It is drawn at
// MOD_W × MOD_H svg units (px at zoom 1). A lane with cards for another column is one module wider.
// The svg zooms with the rest of The Rack (--rack-z).
/** The width of one module, in svg units. */
const MOD_W = 175;
/** The height of one module, in svg units (574.2). */
const MOD_H = MOD_W * 5.25 / 1.6;
/** The inset of a card from the module edge. */
const PAD = 10;
/** The width of four lanes, one module each. */
const W = 4 * MOD_W;
/** The width of a card. */
const LANE_W = MOD_W - 2 * PAD;
/** The gap between the columns of one lane. There is one column for each module width. */
const COL_GAP = 2 * PAD;
/** The height of a card (32: room for the larger lettering; user, 2026-12-12: "this should be much larger font on the pills"). */
const NODE_H = 32;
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
interface GNode {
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
  tap?: { kind: 'hw' | 'pw' | 'mxl' | 'aoip'; ref: string };
  /** A node or flow found by local discovery. A click shows it in the ring buffer. */
  pick?: { inst: string; flow: string };
  /** Seen before but not reported now: an inactive placeholder. */
  gone?: boolean;
  /** How the TAP heard it (SAP, SIP). It shows on the card, not as a global chip. */
  badges?: string[];
  /** MXL lane: the domain of a flow or app (one hub for each domain). */
  domain?: string;
}

/** One line between two cards. `clock` marks a PTP clock line. */
interface GEdge { from: string; to: string; clock?: boolean }

/** The state of a listener (SAP, SIP) in the /api/aoip answer. */
interface Listener { listening?: boolean; error?: string | null; packets?: number }

/** Escapes text for HTML. Why: names come from the network and go into innerHTML. */
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Cuts a text to n characters with an ellipsis. */
const trunc = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
/** Decodes the decimal escapes of mDNS / DNS-SD names (Desk\032preMO = "Desk preMO"). */
const dnsName = (s: string) => s.replace(/\\(\d{3})/g, (_, d) => String.fromCharCode(+d));
/**
 * Shortens an SVG <text> with an ellipsis until it is not wider than maxW (user units).
 *
 * Why: trunc() counts characters and only guesses. This function measures, so that badges and tags do not touch.
 */
function fitText(t: SVGTextContentElement | null, maxW: number): void {
  if (!t || maxW <= 0) return;
  // Cut the text in the language shown (MXL logo). Do not cut it in English and then translate it (Біт Budd…).
  if (!t.classList.contains('notranslate')) { t.textContent = rosetta(t.textContent ?? ''); t.classList.add('notranslate'); }
  const full = t.textContent ?? '';
  if (t.getComputedTextLength() <= maxW) return;
  let lo = 0, hi = full.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    t.textContent = full.slice(0, mid).trimEnd() + '…';
    if (t.getComputedTextLength() <= maxW) lo = mid; else hi = mid - 1;
  }
  t.textContent = full.slice(0, lo).trimEnd() + '…';
}

/** Gets JSON from the TAP with a 2.5 s time-out. Gives null on an error. */
async function getJson(path: string): Promise<any | null> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 2500);
    const res = await fetch(`${DAEMON}${path}`, { signal: ctl.signal });
    clearTimeout(t);
    return res.ok ? await res.json() : null;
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
  private taps = new Map<string, GNode>();
  /** The keys of the prompts that the user closed with "Not now". */
  private fixDismissed = new Set<string>();
  private fixEl: HTMLElement | null = null;
  private fixTimer: number | null = null;
  private local: XmxlInstance[] = [];
  /** Each node seen in this session, by id. Why: a node that drops out stays as an inactive placeholder. */
  private seenNodes = new Map<string, GNode>();
  /** The last write_seq of each MXL flow. Why: a flow whose sequence moves is being written. */
  private mxlSeq = new Map<string, number>();
  /** The flow shown in the ring buffer. */
  private picked = '';
  /** The clicked card. It comes to the front, highlighted, with its details. */
  private focused = '';
  /** The card with the open receiver chooser ('' = closed). */
  private chooser = '';
  private onPick?:(instId: string, flowId: string) => void;

  /**
   * The HTML put in the free space of a lane. Lane 0 (ALSA) holds the telemetry cards. Lane 1 (PipeWire) holds the
   * INPUT 1-4 rings.
   */
  private docks: { el: HTMLElement; lane: number }[] = [];
  /** Puts an element into the free space of a lane. Why: data-stream-view.ts docks its cards into the graph. */
  setDock(el: HTMLElement | null, lane = 0): void {
    if (!el) return;
    this.docks = this.docks.filter((d) => d.lane !== lane);
    this.docks.push({ el, lane });
    el.classList.add('pg-dock', `pg-dock-${lane}`);
  }

  /** Connects the click and language events. Why: `onTap` tells the caller when a test point is clipped. */
  constructor(private el: HTMLElement, private onTap?: (active: boolean) => void) {
    onLanguage(() => this.draw()); // The names are cut after the translation, so draw again in the new language.
    // Use one delegated listener, because each poll draws the cards again (also the part on the second tab, page2Draw).
    this.el.addEventListener('click', this.onClick);
    this.wireDoc();
  }

  /** The x where the drawing is cut for the second tab (svg units). */
  private splitX = 0;
  /** The part of the drawing on the second tab, while there is one. */
  private page2: HTMLElement | null = null;
  /** Draws the columns after the first rack on the next tab: the same drawing from splitX. Why: a rack holds max. 10 modules. */
  private page2Draw(cols: number, WT: number, H: number, body: string): void {
    const first = this.el.closest<HTMLElement>('.rc-pipeline-col');
    if (cols <= 0 || !first) { this.page2?.remove(); this.page2 = null; return; }
    if (!this.page2 || !this.page2.isConnected) {
      this.page2?.remove();
      this.page2 = document.createElement('div');
      this.page2.className = 'rc-deck-col rc-pipeline-col rc-pipeline-page2';
      this.page2.setAttribute('data-rack-break', 'page');
      this.page2.addEventListener('click', this.onClick);
      first.after(this.page2);
    }
    this.page2.setAttribute('data-rack-units', String(cols));
    const w = WT - this.splitX;
    this.page2.innerHTML = `<div class="rc-pipeline-graph"><svg class="pg-svg" viewBox="${this.splitX} 0 ${w} ${H}" width="${w}" height="${H}" style="width:${w}px;height:${H}px" role="img" aria-label="Audio pipeline signal flow, continued: MXL shared memory and network AoIP">${body.replace(/url\(#/g, 'url(#p2').replace(/href="#/g, 'href="#p2')}</svg></div>`;
  }

  /** Handles a click: a fix key, a receiver key, a card. Why: one listener serves both tabs. */
  private onClick = (e: MouseEvent): void => {
    {
      if ((e.target as Element).closest?.('[data-fix-open]')) {
        if (this.testPoint?.fix) this.fixDismissed.delete(this.fixKey(this.testPoint.fix));
        this.syncFixPrompt();
        return;
      }
      const rx = (e.target as Element).closest?.('[data-rx]');
      if (rx) {
        const n = this.taps.get(this.chooser);
        if (n) this.route(n, rx.getAttribute('data-rx') || '');
        return;
      }
      if ((e.target as Element).closest?.('.pg-chooser')) return;
      const card = (e.target as Element).closest?.('[data-node]');
      if (card) {
        const id = card.getAttribute('data-node') || '';
        this.focused = this.focused === id ? '' : id;
      }
      const g = (e.target as Element).closest?.('[data-tap]');
      const node = g ? this.taps.get(g.getAttribute('data-tap') || '') : undefined;
      // A card with a test point opens or closes its chooser. A click in other places closes it.
      const was = this.chooser;
      this.chooser = node?.tap && this.chooser !== node.id ? node.id : '';
      if (card || was !== this.chooser) this.draw();
      if (node?.pick) this.onPick?.(node.pick.inst, node.pick.flow);
    }
  };

  /** Closes the chooser on Escape or on a click outside. Why: the chooser is a pop-over. */
  private wireDoc(): void {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.chooser) { this.chooser = ''; this.draw(); }
    });
    // Use composedPath, not contains(). The clicked card can be out of the DOM because it was drawn again.
    document.addEventListener('click', (e) => {
      if (this.chooser && !e.composedPath().includes(this.el) && !(this.page2 && e.composedPath().includes(this.page2))) { this.chooser = ''; this.draw(); }
    });
  }

  /** Gives the router receivers that can take this card: AoIP and MXL audio points, never the output of a receiver. */
  private rxSlots(n: GNode): string[] {
    if (!n.tap || (n.tap.kind !== 'aoip' && n.tap.kind !== 'mxl')) return [];
    const own = new Set(Object.values(this.receivers).flatMap((r: any) => [r?.flow_id, r?.fold_flow_id]).filter(Boolean));
    if (n.tap.kind === 'mxl' && own.has(n.tap.ref)) return [];
    // The eight lines of the RX-8 (rx1-rx8) are picked on the RX-8, not here.
    return Object.keys(this.receivers).filter((k) => !/^rx\d$/.test(k));
  }

  /** Tells if a receiver slot holds the point of this card. */
  private holds(slot: string, n: GNode): boolean {
    const r = this.receivers[slot];
    return !!(n.tap && r?.active && r.point && r.point.kind === n.tap.kind && r.point.ref === n.tap.ref);
  }

  /** Does a chooser key: 'meter' clips the test point. A receiver slot points here, or lifts when it already points here. */
  private async route(n: GNode, slot: string): Promise<void> {
    if (slot === 'meter') return this.clip(n);
    if (!this.rxSlots(n).includes(slot)) return;
    const body = this.holds(slot, n) ? { slot, stop: true } : { slot, kind: n.tap!.kind, ref: n.tap!.ref, label: n.label };
    try {
      const res = await fetch(`${DAEMON}/api/receiver`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const d = res.ok ? await res.json() : null;
      if (d && typeof d === 'object' && !d.error) this.receivers = d;
    } catch { /* The next poll shows the true state. */ }
    this.draw();
  }

  /** Makes the pop-over beside the open card: push-buttons with coloured caps. The current holder is lit. */
  private chooserEl(n: GNode): HTMLElement {
    const el = document.createElement('div');
    el.className = 'pg-chooser';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', `Receivers for ${n.label}`);
    const btn = (slot: string, cap: string, text: string, lit: boolean) =>
      `<button type="button" class="pg-cap pg-cap-${cap}${lit ? ' lit' : ''}" data-rx="${esc(slot)}" aria-pressed="${lit}"><i></i>${esc(text)}</button>`;
    el.innerHTML = btn('meter', 'red', 'METER', this.isClipped(n))
      + this.rxSlots(n).map((s) => btn(s, 'yellow', `${s.toUpperCase()} RX`, this.holds(s, n))).join('');
    return el;
  }

  /** Sets the XMXL nodes and flows found by local discovery (xmxl-discovery). Why: they show in the MXL and AoIP lanes. */
  setLocal(instances: XmxlInstance[], pickedFlow: string, onPick: (instId: string, flowId: string) => void): void {
    this.local = instances;
    this.picked = pickedFlow;
    this.onPick = onPick;
    this.draw();
  }

  /** Clips the test point onto a card, or lifts it when that card is clipped. Why: METER on the chooser. */
  private async clip(n: GNode): Promise<void> {
    const lift = this.isClipped(n);
    const body = lift ? { stop: true } : { kind: n.tap!.kind, ref: n.tap!.ref, label: n.label };
    try {
      const res = await fetch(`${DAEMON}/api/testpoint`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const d = res.ok ? await res.json() : null;
      this.testPoint = d?.point ?? null;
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
    return `${fix.title}|${(fix.options ?? []).map((o: any) => o.command).join('|')}`;
  }

  /** Opens, keeps or closes the fix prompt from the test point state. Why: draw() calls it after each poll. */
  private syncFixPrompt(): void {
    const fix = this.testPoint?.fix;
    if (!fix || this.fixDismissed.has(this.fixKey(fix))) {
      const resolved = this.fixEl && !fix && this.testPoint?.status === 'running';
      this.closeFixPrompt(resolved ? `${this.testPoint.label} is metering` : '');
      return;
    }
    if (this.fixEl?.dataset.key === this.fixKey(fix)) return;
    this.closeFixPrompt('');
    const el = document.createElement('div');
    el.className = 'pg-fix-backdrop';
    el.dataset.key = this.fixKey(fix);
    el.innerHTML = `
      <div class="pg-fix" role="dialog" aria-modal="true" aria-labelledby="pgFixTitle">
        <div class="pg-fix-kicker">Test point · ${esc(this.testPoint.label)}</div>
        <h3 id="pgFixTitle">${esc(fix.title)}</h3>
        <p class="pg-fix-why">${esc(fix.why)}</p>
        ${(fix.options ?? []).map((o: any, i: number) => `
          <div class="pg-fix-opt">
            <div class="pg-fix-opt-head"><b>${esc(o.label)}</b>${o.note ? `<span>${esc(o.note)}</span>` : ''}</div>
            <div class="pg-fix-cmd"><code>${esc(o.command)}</code><button type="button" data-fix-copy="${i}">Copy</button></div>
          </div>`).join('')}
        <p class="pg-fix-how">Paste it into a terminal and press Enter (it asks for your password).
          The test point is still listening: this prompt closes by itself when audio arrives.</p>
        <div class="pg-fix-status" aria-live="polite">Waiting for audio…</div>
        <div class="pg-fix-actions"><button type="button" data-fix-dismiss>Not now</button></div>
      </div>`;
    el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const copy = t.closest('[data-fix-copy]') as HTMLElement | null;
      if (copy) {
        const cmd = fix.options[Number(copy.dataset.fixCopy)]?.command ?? '';
        const done = () => { copy.textContent = 'Copied'; setTimeout(() => (copy.textContent = 'Copy'), 1500); };
        navigator.clipboard?.writeText(cmd).then(done, () => this.selectCode(copy));
        return;
      }
      if (t.closest('[data-fix-dismiss]') || t === el) {
        this.fixDismissed.add(el.dataset.key || '');
        this.closeFixPrompt('');
      }
    });
    document.body.appendChild(el);
    this.fixEl = el;
    (el.querySelector('[data-fix-copy]') as HTMLElement | null)?.focus();
    // Poll fast while the user is in the terminal, so that the prompt closes when the audio comes.
    const poll = async () => {
      const t = await getJson('/api/testpoint');
      this.testPoint = t?.point ?? null;
      this.draw();
      if (this.fixEl) this.fixTimer = window.setTimeout(poll, 1000);
    };
    this.fixTimer = window.setTimeout(poll, 1000);
  }

  /** Selects the command text and shows Ctrl+C. Why: the Clipboard API can refuse. */
  private selectCode(btn: HTMLElement): void {
    const code = btn.parentElement?.querySelector('code');
    if (!code) return;
    const r = document.createRange();
    r.selectNodeContents(code);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(r);
    btn.textContent = 'Ctrl+C';
  }

  /** Closes the prompt. With `success`, it shows "Receiving" for 1.4 s first. */
  private closeFixPrompt(success: string): void {
    if (this.fixTimer !== null) clearTimeout(this.fixTimer);
    this.fixTimer = null;
    const el = this.fixEl;
    if (!el) return;
    this.fixEl = null;
    if (success) {
      const st = el.querySelector('.pg-fix-status');
      if (st) { st.textContent = `✓ Receiving — ${success}`; st.classList.add('ok'); }
      setTimeout(() => el.remove(), 1400);
    } else {
      el.remove();
    }
  }

  /** Gives the router receivers (network, MoIP) that point at the point of this card. */
  private routedBy(n: GNode): string[] {
    if (!n.tap) return [];
    return Object.entries(this.receivers)
      .filter(([, r]) => r?.active && r.point && r.point.kind === n.tap!.kind && r.point.ref === n.tap!.ref)
      .map(([name, r]) => (r.ams81 ? `${name} ${r.ams81}` : name));
  }

  /** Tells if the test point is on this card. */
  private isClipped(n: GNode): boolean {
    const tp = this.testPoint;
    return !!(tp && n.tap && tp.kind === n.tap.kind && tp.ref === n.tap.ref);
  }

  /** Draws the graph and starts the poll. Why: data-stream-view.ts calls it when the data tab opens. */
  start(): void {
    this.draw();
    // Poll only while the graph is on screen (no timer when it is off screen).
    const tick = async () => {
      if (this.polling) return;
      this.polling = true;
      try {
        const [p, a, t, r] = await Promise.all([getJson('/api/pipeline'), getJson('/api/aoip'), getJson('/api/testpoint'), getJson('/api/receiver')]);
        this.receivers = r ?? {};
        this.online = !!(p || a);
        this.pipeline = p?.pipeline ?? p;
        this.aoip = a;
        this.testPoint = t?.point ?? null;
        this.draw();
      } finally { this.polling = false; }
    };
    this.unwatch?.();
    this.unwatch = shownEvery(this.el, POLL_MS, () => void tick());
  }

  /** Stops the poll. */
  stop(): void {
    this.unwatch?.();
    this.unwatch = null;
  }

  // ───────────────────────── model ─────────────────────────

  /** Makes the cards and the lines from the TAP state and the local discovery. Why: draw() places what this gives. */
  private build(): { nodes: GNode[]; edges: GEdge[]; mc: any } {
    const nodes: GNode[] = [];
    const edges: GEdge[] = [];
    const layers = this.pipeline?.layers ?? {};
    const alsa = layers.layer1_kernel_hardware?.telemetry ?? {};
    const pw = layers.layer2_graph_session?.telemetry ?? {};
    const mxl = layers.layer3_shared_memory_mxl?.telemetry ?? {};
    const aoip = this.aoip ?? layers.layer4_network_aoip?.telemetry ?? {};
    const mc = aoip.multicast ?? null;

    // 1 · ALSA: one node for each card. The devices of one card go into one node.
    const cards = new Map<string, string[]>();
    for (const line of (alsa.cards ?? []) as string[]) {
      const m = /^card (\d+): (\S+) \[([^\]]+)\], device (\d+): (.*)$/.exec(line);
      const key = m ? `card ${m[1]} · ${m[3]}` : line;
      const dev = m ? `dev ${m[4]} ${m[5]}` : '';
      cards.set(key, [...(cards.get(key) ?? []), dev]);
    }
    [...cards].forEach(([name, devs]) => {
      const idx = /^card (\d+)/.exec(name)?.[1];
      nodes.push({ id: `hw_${name}`, lane: 0, kind: 'hw', label: name, sub: `${devs.length} PCM device${devs.length === 1 ? '' : 's'}`, title: devs.join('\n'), live: true, tap: idx ? { kind: 'hw', ref: idx } : undefined });
    });

    // 2 · PipeWire: the graph hub, then the streams.
    const rate = pw.graph_sample_rate, q = pw.graph_quantum;
    nodes.push({
      id: 'pw', lane: 1, kind: 'hub', hub: true, live: pw.status === 'running',
      label: 'PipeWire graph', sub: rate ? `${q} / ${rate / 1000}k · ${pw.graph_quantum_ms} ms` : 'not reported',
    });
    for (const s of (pw.streams ?? []) as string[]) {
      const oid = /^(\d+)\./.exec(String(s))?.[1];
      nodes.push({ id: `pws_${String(s).replace(/^\d+\.\s*/, '')}`, lane: 1, kind: 'pw', label: String(s).replace(/^\d+\.\s*/, ''), sub: 'stream', live: true, tap: oid ? { kind: 'pw', ref: oid } : undefined });
    }

    // 3 · MXL: the domain hub, then the flows.
    const flows: any[] = mxl.flows ?? [];
    // The domain of the TAP: from its pipeline report. If not, from the discovery of :8467. If not, a placeholder.
    const tapDomain = mxl.domain_id && mxl.domain_id !== 'none' ? mxl.domain_id
      : this.local.find((i) => i.port === 8467 && i.type === 'wbs-router')?.domainId || 'MXL domain';
    const domainLabel = new Map<string, string>([[tapDomain, tapDomain]]);
    nodes.push({
      id: 'mxl', lane: 2, kind: 'hub', hub: true, live: flows.length > 0, domain: tapDomain,
      label: tapDomain,
      sub: mxl.shm_base_dir ?? '/dev/shm/mxl',
    });
    for (const f of flows) {
      const over = (f.overrun_count ?? 0) + (f.underrun_count ?? 0);
      const seq = Number(f.write_seq ?? f.write_head ?? NaN);
      const prev = this.mxlSeq.get(f.flow_id);
      if (!isNaN(seq)) this.mxlSeq.set(f.flow_id, seq);
      const writing = prev !== undefined && !isNaN(seq) && seq !== prev;
      nodes.push({
        id: `fl_${f.flow_id}`, lane: 2, kind: 'mxl', live: true, writing, label: f.label || f.flow_id, domain: tapDomain,
        sub: `${f.channel_count}ch · ${(f.sample_rate ?? 48000) / 1000}k${over ? ` · ${over} xrun` : ''}`, title: f.flow_id,
        tap: { kind: 'mxl', ref: f.flow_id },
      });
    }

    const seenFlowIds = new Set<string>(flows.map((f) => f.flow_id));

    // 4 · AoIP: first what the multicast listener heard, then the mDNS/NMOS announcements.
    const heardIps = new Set<string>();
    for (const s of mc?.sap?.sessions ?? []) {
      heardIps.add(s.origin_ip);
      nodes.push({
        id: `sap_${s.id}`, lane: 3, kind: 'sap', live: true, label: s.session_name || s.multicast_ip,
        sub: `${s.multicast_ip}:${s.port} · ${s.channels ?? '?'}ch ${s.encoding ?? ''}`, badges: ['SAP'],
        title: `origin ${s.origin_ip}\nPTP GM ${s.ptp_grandmaster ?? '—'} (domain ${s.ptp_domain ?? '—'})`,
        tap: { kind: 'aoip', ref: s.id },
      });
    }
    for (const c of mc?.ptp?.clocks ?? []) heardIps.add(c.source_ip);
    // The RAVENNA / NMOS / Dante cards tap their SAP-announced stream (by name; if not, the first stream of the device).
    const sapNames = new Set<string>((mc?.sap?.sessions ?? []).map((s: any) => s.session_name));
    for (const d of aoip.dante?.devices ?? [])
      nodes.push({ id: `dante_${d.ip}_${d.name}`, lane: 3, kind: 'dante', live: heardIps.has(d.ip), label: d.name, sub: `Dante · ${d.ip}`, title: `${d.manufacturer ?? ''} ${d.engine ?? ''} ${d.version ?? ''}`, tap: { kind: 'aoip', ref: d.ip } });
    for (const r of aoip.ravenna?.streams ?? [])
      nodes.push({ id: `rav_${r.ip}_${r.name}`, lane: 3, kind: 'ravenna', live: heardIps.has(r.ip), label: r.name, sub: `RAVENNA · ${r.ip}`, title: r.url, tap: { kind: 'aoip', ref: sapNames.has(r.name) ? r.name : r.ip }, badges: sapNames.has(r.name) ? ['SAP'] : undefined });
    for (const n of aoip.nmos?.nodes ?? [])
      nodes.push({ id: `nmos_${n.ip}_${n.name}`, lane: 3, kind: 'nmos', live: heardIps.has(n.ip), label: n.name, sub: `NMOS IS-04 · ${n.ip}`, tap: { kind: 'aoip', ref: n.ip } });
    for (const m of mc?.sip?.messages ?? [])
      nodes.push({ id: `sip_${m.method}_${m.from}`, lane: 3, kind: 'sip', live: true, label: `${m.method} ${m.from}`, sub: `${m.source_ip} · ×${m.count}`, title: m.user_agent, badges: ['SIP'] });

    // Each flow in each domain under /dev/shm/mxl (nested domains too), with its age.
    // Each flow shows one time, under its home domain (the Tap marks the copies `home: false`).
    // A click on an audio flow points the test point at it.
    const age = (sec: number) => sec < 90 ? `${Math.round(sec)}s` : sec < 5400 ? `${Math.round(sec / 60)}m`
      : sec < 172800 ? `${Math.round(sec / 3600)}h` : `${Math.round(sec / 86400)}d`;
    for (const [dlbl, dom] of Object.entries<any>(mxl.domains ?? {})) {
      for (const f of dom?.flows ?? []) {
        const fid = String(f.flow_id ?? f.id ?? '');
        if (!fid || f.home === false || seenFlowIds.has(fid)) continue;
        seenFlowIds.add(fid);
        const d = dlbl === mxl.domain_id ? tapDomain : dlbl;
        if (!domainLabel.has(d)) domainLabel.set(d, dlbl);
        const audio = String(f.format ?? '').includes('audio') || String(f.media_type ?? '').startsWith('audio');
        const sr = typeof f.sample_rate === 'object' ? f.sample_rate?.numerator : f.sample_rate;
        const what = audio ? `${f.channel_count ?? '?'}ch · ${(sr ?? 48000) / 1000}k` : String(f.media_type ?? f.format ?? 'flow').replace(/^.*[:/]/, '');
        const old = typeof f.age_sec === 'number' ? ` · ${age(f.age_sec)} old` : '';
        const started = typeof f.started_at === 'number' ? `\nstarted ${new Date(f.started_at * 1000).toLocaleString()}` : '';
        nodes.push({
          id: `fl_${fid}`, lane: 2, kind: 'mxl', live: f.active !== false, writing: f.active === true,
          label: f.label || fid, domain: d, sub: `${what}${old}`,
          title: `${fid}\n${f.path ?? ''}${started}${f.also_in?.length ? `\nalso in ${f.also_in.join(', ')}` : ''}`,
          tap: audio ? { kind: 'mxl', ref: fid } : undefined,
        });
      }
    }

    // Add the nodes from local discovery that the TAP did not report: MXL apps and their flows in lane 3,
    // network gateways in lane 4. A click on one shows that flow in the ring buffer below.
    const base = (s: string) => s.replace(/\s*\(.*$/, '').trim().toLowerCase();
    const seen = new Set(nodes.map((n) => base(n.label)));
    const heardSap = (mc?.sap?.sessions ?? []).length > 0;
    const seenFlow = seenFlowIds;
    const short = (s: string) => s.replace(/^(Ward-Beck Systems|Ward-Beck|CBC\/Radio-Canada|NMOS IS-04:|Dante:|Ravenna:|AES67:|LikeDotAudio:)\s*/i, '').replace(/^⚡\s*/, '');
    const netKind: Partial<Record<XmxlInstance['type'], Kind>> = { 'dante-node': 'dante', 'ravenna-node': 'ravenna', 'aes67-node': 'sap', 'nmos-node': 'nmos', 'moip-node': 'moip' };
    for (const inst of this.local) {
      const nk = netKind[inst.type];
      const name = short(inst.name);
      const first = inst.flows[0]?.flowId ?? '';
      if (nk) {
        if (seen.has(base(name)) || (nk === 'sap' && heardSap)) continue;
        seen.add(base(name));
        nodes.push({ id: `loc_${inst.id}`, lane: 3, kind: nk, live: inst.status === 'online', label: name, sub: `${inst.flows.length} flow${inst.flows.length === 1 ? '' : 's'} · ${inst.latencyMs} ms`, pick: first ? { inst: inst.id, flow: first } : undefined });
        continue;
      }
      // One domain, one group. CBC apps name the domain by id ('exercise-4') or by UUID + label.
      const dom = inst.port === 8467 && !inst.domainId ? tapDomain : inst.domainLabel || inst.domainId || 'local';
      if (!domainLabel.has(dom)) domainLabel.set(dom, inst.domainLabel || dom);
      if (inst.port !== 8467)
        nodes.push({ id: `loc_${inst.id}`, lane: 2, kind: 'mxl', live: inst.status === 'online', label: name, sub: `:${inst.port} · ${inst.latencyMs} ms`, title: inst.domainId, domain: dom, pick: first ? { inst: inst.id, flow: first } : undefined });
      for (const f of inst.flows) {
        if (seenFlow.has(f.flowId)) continue;
        seenFlow.add(f.flowId);
        const label = short(f.label || f.flowId).replace(/\s*\(.*\)$/, '');
        if (seen.has(base(label))) continue;
        seen.add(base(label));
        // Green: a writer holds it (MXL lock), or its write head moved since the last poll.
        let writing = f.active === true;
        if (!writing && f.writeSeq) {
          const prev = this.mxlSeq.get(f.flowId);
          this.mxlSeq.set(f.flowId, f.writeSeq);
          writing = prev !== undefined && prev !== f.writeSeq;
        }
        nodes.push({ id: `locf_${f.flowId}`, lane: 2, kind: 'mxl', live: true, writing, label, sub: `${f.channelCount}ch · ${f.sampleRate / 1000}k`, title: f.label, domain: dom, pick: { inst: inst.id, flow: f.flowId } });
      }
    }

    // A node that drops out stays as an inactive placeholder (pg-gone).
    // Each lane is in alphabetical order (hubs first), so that nothing moves.
    const now = new Set<string>();
    for (const n of nodes) {
      if (now.has(n.id)) continue;
      now.add(n.id);
      this.seenNodes.set(n.id, n);
    }
    // The same item under another name (local discovery or the TAP) is not a placeholder.
    const flowOf = (n: GNode) => n.pick?.flow ?? (n.tap?.kind === 'mxl' ? n.tap.ref : /^(?:fl|locf)_(.+)$/.exec(n.id)?.[1]);
    const alias = new Set<string>();
    for (const n of nodes) {
      alias.add('l:' + base(short(n.label)));
      const f = flowOf(n);
      if (f) alias.add('f:' + f);
    }
    for (const [id, n] of this.seenNodes) {
      if (now.has(id) || n.hub) continue;
      const f = flowOf(n);
      const sapDup = heardSap && n.kind === 'sap' && id.startsWith('loc_'); // The AES67 node shows as its SAP sessions.
      if (sapDup || alias.has('l:' + base(short(n.label))) || (f && alias.has('f:' + f))) { this.seenNodes.delete(id); continue; }
      nodes.push({ ...n, live: false, gone: true, tap: undefined, pick: undefined, title: `${n.title ? n.title + '\n' : ''}Not seen now: kept as a placeholder` });
    }
    const uniq = new Map(nodes.map((n) => [n.id, n] as const));
    nodes.length = 0;
    // MXL lane: one hub for each domain, with its flows and apps under it (the domain of the TAP first).
    const mxlNodes = [...uniq.values()].filter((n) => n.lane === 2);
    for (const d of new Set(mxlNodes.map((n) => n.domain ?? tapDomain))) {
      if (mxlNodes.some((n) => n.hub && (n.domain ?? tapDomain) === d)) continue;
      const kids = mxlNodes.filter((n) => (n.domain ?? tapDomain) === d);
      uniq.set(`dom_${d}`, {
        id: `dom_${d}`, lane: 2, kind: 'hub', hub: true, domain: d, live: kids.some((k) => k.live && !k.gone),
        label: domainLabel.get(d) ?? d, sub: `${kids.length} flow${kids.length === 1 ? '' : 's'} / app${kids.length === 1 ? '' : 's'}`, title: `MXL domain ${d}`,
      });
    }
    // Put similar names together: group them by their first word (COMS …, FADERS …, LTC …, M470F …; user, 2026-12-11).
    const group = (n: GNode) => (n.label.match(/[a-z0-9]+/i)?.[0] ?? '').toUpperCase();
    const domRank = (n: GNode) => (n.lane !== 2 ? '' : (n.domain ?? tapDomain) === tapDomain ? '0' : '1' + (domainLabel.get(n.domain!) ?? n.domain));
    nodes.push(...[...uniq.values()].sort((a, b) =>
      a.lane - b.lane || domRank(a).localeCompare(domRank(b)) || Number(!!b.hub) - Number(!!a.hub)
      || group(a).localeCompare(group(b)) || a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' })));

    // Show a second line only when it makes this card different. A line that most cards of the column have
    // (each flow "2ch · 48k", each PipeWire node "stream") tells nothing, so it moves to the tooltip.
    for (const lane of [0, 1, 2, 3]) {
      const inLane = nodes.filter((n) => n.lane === lane && !n.hub && n.sub);
      const count = new Map<string, number>();
      inLane.forEach((n) => count.set(n.sub!, (count.get(n.sub!) ?? 0) + 1));
      for (const n of inLane) {
        if (n.sub === 'stream' || (inLane.length > 2 && count.get(n.sub!)! > inLane.length / 2)) {
          n.detail = n.sub;
          n.sub = undefined;
        }
      }
    }

    // The lines: each card feeds the graph, the graph feeds MXL, and MXL connects to the network.
    for (const n of nodes) {
      if (n.lane === 0) edges.push({ from: n.id, to: 'pw' });
      if (n.lane === 1 && !n.hub) edges.push({ from: 'pw', to: n.id });
      if (n.lane === 2 && !n.hub) edges.push({ from: (n.domain ?? tapDomain) === tapDomain ? 'mxl' : `dom_${n.domain}`, to: n.id });
    }
    edges.push({ from: 'pw', to: 'mxl' });

    return { nodes, edges, mc };
  }

  // ───────────────────────── view ─────────────────────────

  /** Gives the HTML of the test point chip, its reason and its Fix key. */
  private tpChip(): string {
    const tp = this.testPoint;
    if (!tp) return '';
    const state = tp.status === 'running' ? 'on' : tp.status === 'error' ? 'err' : 'off';
    const ring = tp.ring_ms ? `${(tp.ring_ms / 1000).toFixed(0)} s ring · ${tp.ring_frames.toLocaleString()} fr · ${tp.packet_frames}-fr packets` : '';
    const lost = tp.lost_packets ? ` · ${tp.lost_packets} lost` : '';
    const why = [tp.status, ring, tp.source, tp.error || tp.hint].filter(Boolean).join('\n');
    return `<span class="pg-chip pg-chip-${state} pg-tp-chip" title="${esc(why)}"><i></i>TP ${esc(trunc(tp.label, 24))}${lost}</span>`
      + (tp.error || tp.hint ? `<span class="pg-tp-why">${esc(tp.error || tp.hint)}</span>` : '')
      + (tp.fix ? `<button type="button" class="pg-fix-open" data-fix-open>Fix…</button>` : '');
  }

  /** Places and draws the modules, cards, lines, docks and chooser. Why: each poll and each click call it. */
  private draw(): void {
    const { nodes, edges, mc } = this.build();

    // Put each lane from top to bottom and show each node. A small gap opens between groups of
    // similar names and between domains.
    const pos = new Map<string, { x: number; y: number }>();
    const shown: GNode[] = [];
    const extra: { lane: number; n: number; y: number }[] = [];
    const firstWord = (l: string) => (l.match(/[a-z0-9]+/i)?.[0] ?? '').toUpperCase();
    const groupOf = (n: GNode) => `${n.domain ?? ''}|${n.hub ? '' : firstWord(n.label)}`;
    let bottom = TOP;
    const laneBottom = [TOP, TOP, TOP, TOP];
    // The docked cards are at the top of their lane. The cards of the lane come below them.
    // On a phone, a wider svg scrolls inside the console.
    // One svg unit = one px at the zoom of The Rack.
    const scale = parseFloat(getComputedStyle(this.el).getPropertyValue('--rack-z')) || 1;
    const dockTop = [TOP, TOP, TOP, TOP];
    const laneStart = [TOP, TOP, TOP, TOP];
    for (const d of this.docks) laneStart[d.lane] = TOP + (d.el.offsetHeight || 330) / scale + 8;
    // The tops and bottoms of the modules stay on screen. A lane with more cards than its module holds
    // grows sideways into another column (another module width).
    const limit = MOD_H - 6 - FOOT;
    const laneCols = [1, 1, 1, 1];
    const place: { lane: number; c: number; y: number }[] = [];
    // Each MXL domain is a module of its own (user, 2026-12-11: "the mxl domains should be a module"). Its card is at
    // the top, with what it holds under it. The domain modules are side by side, and the flows come after them.
    const domCols = new Map<number, GNode>();
    for (let lane = 0; lane < 4; lane++) {
      let y = laneStart[lane], c = 0, prev: string | null = null, afterDom = false;
      // The modules of the lanes before this one: the first module of this lane in the whole drawing.
      const off = laneCols.slice(0, lane).reduce((a, b) => a + b, 0);
      // Every MXL DOMAIN card on DMF 1, in the modules that lanes 1-2 leave free (issue #60). The flows come after them.
      const inLane = lane === 2 ? domainCardsFirst(nodes.filter((n) => n.lane === 2), PER_RACK - off)
        : nodes.filter((n) => n.lane === lane);
      for (const n of inLane) {
        const g = groupOf(n);
        if (lane === 2 && n.hub) {
          if (y > laneStart[lane]) c++;
          y = c ? TOP : laneStart[lane];
          domCols.set(c, n);
        } else if (afterDom) { c++; y = TOP; }
        else if (prev !== null && g !== prev) y += GROUP_GAP;
        // Keep a group together (user, 2026-12-11: "the groups of things should be together"). A group that fits in a
        // module, but not in the space left in this one, starts the next module.
        if (!n.hub && g !== prev && y > TOP) {
          const size = inLane.filter((m) => !m.hub && groupOf(m) === g).length, need = size * (NODE_H + NODE_GAP) - NODE_GAP;
          if ((y + need > limit && TOP + need <= limit) || startsNextRack(off + c, PER_RACK, y, TOP, need, limit)) { c++; y = TOP; }
        }
        afterDom = lane === 2 && !!n.hub;
        prev = g;
        if (y + NODE_H > limit && y > laneStart[lane]) { c++; y = TOP; } // The next column of this module.
        place.push({ lane, c, y });
        pos.set(n.id, { x: c, y }); // x is set below, after the lanes are placed.
        shown.push(n);
        y += NODE_H + NODE_GAP;
        bottom = Math.max(bottom, y);
      }
      laneCols[lane] = c + 1;
      laneBottom[lane] = y;
    }
    for (const d of this.docks) bottom = Math.max(bottom, laneStart[d.lane]);
    // Put the lane modules side by side, each as wide as its columns.
    const laneW = laneCols.map((c) => c * MOD_W);
    const LX: number[] = []; // The x of the first card of each lane (its module starts PAD to the left).
    laneW.forEach((w, i) => LX.push(i ? LX[i - 1] + laneW[i - 1] : PAD));
    const WT = laneW.reduce((a, b) => a + b, 0);
    // More than the ten modules of a rack (the MXL SHARED MEMORY lane alone can have many): one rack goes on the first
    // tab and the rest on a second tab (user, 2026-12-09: "this should be two pages for the MXL shared memory").
    // The drawing is cut at a module edge. The second part starts a tab (rack-ratio.ts data-rack-break="page").
    const cols = laneCols.reduce((a, b) => a + b, 0), split = Math.min(cols, PER_RACK);
    this.splitX = split * MOD_W;
    this.el.closest<HTMLElement>('.rc-pipeline-col')?.setAttribute('data-rack-units', String(split));
    shown.forEach((n, i) => { const p = pos.get(n.id)!; p.x = LX[place[i].lane] + place[i].c * (LANE_W + COL_GAP); });
    const H = MOD_H; // The PTP clocks are in the Timing tab.

    // The network nodes connect to the MXL hub.
    const netLinks = shown.filter((n) => n.lane === 3).map((n) => ({ from: 'mxl', to: n.id, live: n.live }));

    // The x of each DOMAIN card.
    const domX = [...domCols.keys()].map((c) => LX[2] + c * (LANE_W + COL_GAP));
    const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      const x1 = a.x + LANE_W, y1 = a.y + NODE_H / 2, x2 = b.x, y2 = b.y + NODE_H / 2;
      if (x2 <= x1) { // The same lane: hub → child, drawn down the left gutter.
        const gx = a.x - 2;
        return `M ${a.x + 10} ${a.y + NODE_H} C ${gx} ${a.y + NODE_H + 8}, ${gx} ${y2}, ${b.x} ${y2}`;
      }
      // A line from a DOMAIN card runs straight, behind the next DOMAIN cards, and bends after the last one (issue #60).
      // Why: a bend across a DOMAIN module hides its counts.
      const hubX = domX.filter((x) => x === a.x).length ? Math.max(...domX.filter((x) => x < x2)) : a.x;
      const sx = hubX > a.x ? hubX + LANE_W : x1, mx = (sx + x2) / 2;
      return `M ${x1} ${y1}${sx > x1 ? ` H ${sx}` : ''} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
    };

    const edgeSvg = [...edges, ...netLinks].map((e) => {
      const a = pos.get(e.from), b = pos.get(e.to);
      if (!a || !b) return '';
      const live = (e as any).live !== false;
      return `<path class="pg-edge${live ? ' pg-live' : ''}" d="${curve(a, b)}"/>`;
    }).join('');

    this.taps.clear();
    const front = [...shown.filter((n) => n.id !== this.focused), ...shown.filter((n) => n.id === this.focused)];
    const nodeSvg = front.map((n) => {
      const p = pos.get(n.id)!;
      if (n.tap) this.taps.set(n.id, n);
      if (n.pick) this.taps.set(n.id, n);
      const clipped = this.isClipped(n);
      const routed = this.routedBy(n);
      const tags = [clipped ? '● METER' : '', routed.length ? '⇄ ROUTED' : ''].filter(Boolean);
      const picked = !!n.pick && n.pick.flow === this.picked;
      const tapAttr = n.tap || n.pick ? ` data-tap="${esc(n.id)}" role="button" tabindex="0"` : '';
      const focus = n.id === this.focused;
      const line2 = n.sub ?? (focus ? n.detail : undefined);
      const tapHint = (routed.length ? `\n⇄ routed by ${routed.join(', ')}` : '')
        + (n.pick ? '\nClick to show in the ring buffer' : n.tap ? '\nClick to choose a receiver: METER' + (this.rxSlots(n).length ? ' or a router receiver' : '') : '');
      return `
        <g class="pg-node pg-${n.kind}${n.live ? ' pg-on' : ''}${n.writing ? ' pg-writing' : ''}${n.hub ? ' pg-hub' : ''}${n.gone ? ' pg-gone' : ''}${n.tap ? ' pg-tappable' : ''}${n.pick ? ' pg-pickable' : ''}${clipped ? ' pg-tp' : ''}${routed.length ? ' pg-routed' : ''}${picked ? ' pg-pick' : ''}${focus ? ' pg-focus' : ''}" data-node="${esc(n.id)}"${tapAttr} transform="translate(${p.x} ${p.y})">
          <title>${esc(dnsName(n.label))}${n.sub ?? n.detail ? ` — ${esc(n.sub ?? n.detail!)}` : ''}${n.title ? `\n${esc(n.title)}` : ''}${tapHint}</title>
          <rect width="${LANE_W}" height="${NODE_H}" rx="4"/>
          <circle class="pg-dot" cx="8" cy="${NODE_H / 2}" r="3.4"/>
          <text class="pg-label notranslate" x="15" y="14">${esc(trunc(rosetta(dnsName(n.label)), n.badges?.length ? 34 : 40))}</text>
          ${n.badges?.length ? `<text class="pg-badge" x="${LANE_W - 5}" y="14" text-anchor="end">${esc(n.badges.join(' '))}</text>` : ''}
          ${line2 ? `<text class="pg-sub notranslate" x="15" y="26">${esc(trunc(rosetta(line2), tags.length ? 50 - 10 * tags.length : 50))}</text>` : ''}
          ${tags.length ? `<text x="${LANE_W - 5}" y="26" text-anchor="end">${tags.map((t) => `<tspan class="${t.includes('METER') ? 'pg-tp-tag' : 'pg-rt-tag'}" dx="3">${t}</tspan>`).join('')}</text>` : ''}
        </g>`;
    }).join('');

    const more = extra.map((e) => `<text class="pg-more" x="${LX[e.lane] + 8}" y="${e.y + 14}">+${e.n} more</text>`).join('');


    // Each column of cards is a module on the console, with an M460 face (user, 2026-12-03: a lane two
    // columns wide is "two modules"): an anodized panel, silver trims on both edges, a thumb screw at the
    // centre of each end, the brand top left (theme: WBS, MXL, none for McCurdy), the model top right and
    // what the module does at its foot.
    const laneDoes = ['ALSA HARDWARE', 'PIPEWIRE GRAPH', 'MXL SHARED MEMORY', 'NETWORK AoIP'];
    // (the numbers: the computer's inputs and its routing stand near the M490 and the M498; MXL starts with X)
    const laneModel = ['M490S', 'M498P', 'X706', 'M498N'];
    const screw = (x: number, y: number) => `<use href="#pgScrew" x="${x}" y="${y}"/>`;
    // A domain module: what the domain holds, under its card.
    const domFace = (x: number, y0: number, d: GNode) => {
      const kids = nodes.filter((n) => n.lane === 2 && !n.hub && (n.domain ?? '') === (d.domain ?? ''));
      const rows = [['FLOWS', kids.filter((k) => !k.id.startsWith('loc_')).length], ['WRITING', kids.filter((k) => k.writing).length],
        ['APPS', kids.filter((k) => k.id.startsWith('loc_')).length], ['GONE', kids.filter((k) => k.gone).length]] as const;
      return rows.map(([k, v], i) => `<text class="pg-sub" x="${x + 15}" y="${y0 + 18 + i * 16}">${k}</text><text class="pg-label" x="${x + LANE_W - 5}" y="${y0 + 18 + i * 16}" text-anchor="end">${v}</text>`).join('');
    };
    const heads = laneDoes.map((does, i) => Array.from({ length: laneCols[i] }, (_, c) => {
      const x = LX[i] - PAD + c * MOD_W, w = MOD_W, h = H;
      const dom = i === 2 ? domCols.get(c) : undefined;
      const foot = dom ? 'MXL DOMAIN' : does;
      return `
      <rect class="pg-lane" x="${x}" y="0" width="${w}" height="${h}"/>
      <rect class="pg-trim" x="${x}" y="0" width="3.5" height="${h}"/>
      <rect class="pg-trim" x="${x + w - 3.5}" y="0" width="3.5" height="${h}"/>
      ${screw(x + w / 2, 15)}
      <text class="pg-brand pg-brand-wbs" x="${x + 10}" y="18">WBS</text><text class="pg-brand pg-brand-mxl" x="${x + 10}" y="18">MXL</text>
      <text class="pg-brand pg-model" x="${x + w - 10}" y="18" text-anchor="end">${laneModel[i]}</text>
      <text class="pg-head" x="${x + w / 2}" y="${H - 32}" text-anchor="middle">${foot}</text>
      ${screw(x + w / 2, H - 15)}`;
    }).join('')).join('');
    // The counts of each domain are drawn over the lines: the lines from a DOMAIN card to its flows cross the next
    // DOMAIN modules (issue #60), and the counts must stay easy to read.
    const faces = [...domCols].map(([c, d]) => domFace(LX[2] + c * MOD_W, pos.get(d.id)!.y + NODE_H + 6, d)).join('');
    const defs = `<defs>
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

    const empty = (lane: number, msg: string) =>
      nodes.some((n) => n.lane === lane) ? '' : `<text class="pg-sub" x="${LX[lane] + 6}" y="${TOP + 12}">${msg}</text>`;

    this.el.innerHTML = `
      <div class="pg-status">
        ${this.online ? '' : servedByTap() ? '<span class="pg-iface">TAP offline</span>' : `<span class="pg-iface">TAP offline: <a href="https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest" target="_blank" rel="noopener">download the Ward-Beck Audio Tap</a> (Linux, Windows, macOS) and run its installer</span>`}
        ${this.tpChip()}
      </div>
      <svg class="pg-svg" viewBox="0 0 ${this.splitX} ${H}" width="${this.splitX}" height="${H}" style="width:${this.splitX}px;height:${H}px" role="img" aria-label="Audio pipeline signal flow: ALSA to PipeWire to MXL to network AoIP">
        ${defs}${heads}${edgeSvg}${faces}${nodeSvg}${more}
        ${this.online ? empty(0, 'no ALSA cards reported') : ''}
      </svg>
      ${[mc?.sap, mc?.sip].some((l) => l?.error) ? `<div class="pg-errors">${[['SAP', mc.sap], ['SIP', mc.sip]].filter(([, l]) => l?.error).map(([n, l]) => `<div><b>${n}</b> ${esc(l.error)}</div>`).join('')}</div>` : ''}
    `;
    this.page2Draw(cols - split, WT, H, `${defs.replace(/id="/g, 'id="p2')}${heads}${edgeSvg}${faces}${nodeSvg}${more}`);
    const svg = this.el.querySelector('.pg-svg') as SVGSVGElement | null;
    // Measure and fit: the label does not touch the badge, the sub line does not touch the METER / ROUTED tags, all in the card.
    svg?.querySelectorAll<SVGTextElement>('.pg-head').forEach((t) => fitText(t, MOD_W - 2 * PAD));
    svg?.querySelectorAll<SVGGElement>('.pg-node').forEach((g) => {
      const left = (e: Element | null, dflt: number) => (e ? (e as SVGTextElement).getBBox().x : dflt);
      const badge = g.querySelector('.pg-badge'), tag = g.querySelector('text:not([class])');
      fitText(g.querySelector('.pg-label'), left(badge, LANE_W - 4) - 4 - 15);
      fitText(g.querySelector('.pg-sub'), left(tag, LANE_W - 4) - 4 - 15);
    });
    if (svg && this.docks.length) {
      const k = svg.getBoundingClientRect().width / WT;
      const top0 = svg.getBoundingClientRect().top - this.el.getBoundingClientRect().top;
      this.el.style.position = 'relative';
      for (const d of this.docks) {
        Object.assign(d.el.style, {
          position: 'absolute',
          left: `${LX[d.lane] * k}px`,
          top: `${top0 + dockTop[d.lane] * k}px`,
          width: `${LANE_W * k}px`,
        });
        this.el.appendChild(d.el);
      }
    }
    // The receiver chooser is under its card. It closes when the card has no test point.
    const open = this.taps.get(this.chooser), at = pos.get(this.chooser);
    if (!open?.tap || !at || !svg) this.chooser = '';
    else {
      const k = svg.getBoundingClientRect().width / WT;
      const top0 = svg.getBoundingClientRect().top - this.el.getBoundingClientRect().top;
      this.el.style.position = 'relative';
      const c = this.chooserEl(open);
      const on2 = !!this.page2 && at.x >= this.splitX;
      // The left lanes open to the right from the left edge of the card. The network lane opens to the left from its right edge.
      const right = open.lane === 3;
      Object.assign(c.style, {
        left: `${(at.x - (on2 ? this.splitX : 0) + (right ? LANE_W : 0)) * k}px`, top: `${top0 + (at.y + NODE_H + 2) * k}px`,
        transform: right ? 'translateX(-100%)' : '',
      });
      (on2 ? this.page2!.querySelector<HTMLElement>('.rc-pipeline-graph')! : this.el).appendChild(c);
    }
    this.syncFixPrompt();
  }
}
