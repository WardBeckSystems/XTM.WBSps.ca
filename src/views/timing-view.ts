/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Timing tab: the NTP (Network Time Protocol) and PTP (Precision Time Protocol) clocks that the TAP hears.
 *
 * Why: the user asked for one module for each clock (user, 2026-12-07: "PTP-RX modules … one per clock", "one for
 * NTP-RX module as well") and for no clock selector (user, 2026-12-07: "this clock selector should go").
 * Why a separate file: the tab has its own poll and its own modules. app.ts uses it. timing-plots.ts draws the
 * offset plots.
 *
 * - PTP: the TAP hears PTP grandmasters and clocks with its built-in apk-ptp sniffer, or apk-ptp over MQTT (Message Queuing Telemetry Transport)
 *   (GET /api/aoip/multicast). There is one PTP-RX module for each clock heard. Its PTP − NTP shows at its foot:
 *   the time of the leader against the NTP clock of this host, plotted.
 * - NTP: the status and configuration (GET /api/ntp). There is one NTP-RX module for each server and one CHANGEOVER.
 * - What changed in PTP (leaders, clocks heard or gone, contested) goes into the log of the TAP, read in LOGGING
 *   (user, 2026-12-13: the EVENTS module retired, its heard / gone lines to the log).
 * No PTP on the wire is silence: no fault colour, no empty headings, no plot.
 * The theme colours are the --pg-* tokens of the pipeline graph.
 */

import { shownEvery } from '../modules/visible-loop';
import { clearDotAlarm, dotName, setDotAlarm } from './xtm/lib/dot-name';
import { formatNanoseconds, plot, histogram } from './timing-plots';
import { servedByTap, tapBase } from '../core/tap-base';
import { escapeMarkup } from '../core/escape-markup';

/*
 * The NTP and PTP modules show their values on red dot matrix and their names in the silkscreen colour of the panel
 * (user, 2026-12-08: "all the values should be red Dot matrix and the label should be silkscreen coloured on the panel").
 * A longer value scrolls.
 */
/**
 * The number of letters on one value screen.
 *
 * Why: eight letters give larger dots (user, 2026-12-09: "larger dots"). A longer value scrolls all the time
 * ("scroll long names").
 */
const VALUE_COLUMNS = 8;
/** Gives a value on a red dot-matrix screen. Why: the dot font has no em dash, so an unknown value shows as a short dash. */
const dotMatrix = (value: unknown, columns = VALUE_COLUMNS) => dotName(String(value ?? '-').replace(/[—–]/g, '-').replace(/µ/g, 'u'), columns, 'tm-dm');

/**
 * Gives a server name or address on two screens of eight, as the PTP-RX shows its clock identity: cut after the last
 * dot that keeps the first screen full ("132.246." / "11.231"). A second part longer than eight scrolls.
 *
 * Why: the user asked for the NTP-RX readouts as the PTP-RX's (user, 2026-12-13: "taller brighter!", "like this").
 */
const dotMatrixTwoLines = (value: unknown): string => {
  const text = String(value ?? '-');
  if (text.length <= VALUE_COLUMNS) return dotMatrix(text);
  const cut = text.lastIndexOf('.', VALUE_COLUMNS - 1) + 1;
  const at = cut > 0 ? cut : VALUE_COLUMNS;
  return `${dotMatrix(text.slice(0, at))}${dotMatrix(text.slice(at))}`;
};

/**
 * The number of letters on one NTP screen: a full IPv4 address.
 *
 * Why: the user asked for a full IP (Internet Protocol) address (user, 2026-12-09: "fit a full IP address without shrinking").
 */
const ADDRESS_COLUMNS = 15;
/**
 * The width attribute of the NTP modules: empty, so one module wide.
 *
 * Why: the user asked for one module again with smaller dots (user, 2026-12-09: "go back to the smaller dots...
 * 1 module wide"). Fifteen letters fit across one module, so a full IPv4 address shows at half the dots.
 */
const NTP_WIDTH = '';
/** The value of each unit in seconds (ppm = 1). Why: inUnit converts a reading into the unit of its row. */
const SCALE: Record<string, number> = { ns: 1e-9, us: 1e-6, 'µs': 1e-6, ms: 1e-3, s: 1, ppm: 1 };
/**
 * Gives a reading in the unit of its row, without the unit. For example, `"+847us"` gives `"+0.847"` under `OFFSET ms`.
 *
 * Why: the unit goes on the silkscreen, not on the screen (user, 2026-12-09: "put the units of measure `(ms)` in the
 * silkscreen not on the dot matrix").
 */
const inUnit = (value: unknown, unit: 'ms' | 's' | 'ppm'): string => {
  const match = /^\s*([+\-−]?)\s*([\d.]+)\s*(ns|us|µs|ms|s|ppm)?\s*$/.exec(String(value ?? ''));
  if (!match) return value == null || value === '' ? '-' : String(value);
  const converted = +match[2] * (SCALE[match[3] ?? unit] ?? 1) / SCALE[unit];
  const decimals = unit === 'ms' ? 3 : unit === 's' ? 1 : 3;
  return `${match[1] === '−' ? '-' : match[1]}${converted.toFixed(decimals)}`;
};

/** Gives the name of a row with its unit in lower case on the silkscreen (`OFFSET ms`). Why: see inUnit. */
const label = (key: string) => escapeMarkup(key).replace(/ (ms|s|ppm)$/, ' <i class="tm-unit">$1</i>');

/** The attributes that start the PTP page. Why: rack-ratio.ts makes PTP a page of its own, named PTP in the TIMING drop-up. */
const PTP_ATTRIBUTES = { 'data-rack-break': 'page', 'data-rack-group': 'ptp', 'data-rack-group-name': 'PTP' };
/** The PTP_ATTRS as HTML (HyperText Markup Language) attribute text. */
const PTP_PAGE = Object.entries(PTP_ATTRIBUTES).map(([attribute, value]) => `${attribute}="${value}"`).join(' ');

/** The address of the TAP. */
const DAEMON = tapBase();
/** The poll interval of the PTP state, in milliseconds. */
const POLL_MILLISECONDS = 2000;
/** The poll interval of the NTP state, in milliseconds. Why: NTP changes slowly. */
const NTP_POLL_MILLISECONDS = 10000;
/** The length of the PTP − NTP history of each leader: 300 polls × 2 s = 10 minutes. */
const OFFSET_KEEP = 300;
/** The download page of the TAP. Why: the status line links to it when the TAP is offline or old. */
const TAP_DOWNLOAD = 'https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';


/** The domain number of each PTPv1 subdomain name: _DFLT is domain 0, _ALT1..3 are 1..3. Why: PTPv1 has names, not numbers. */
const V1_DOMAIN: Record<string, number> = { _DFLT: 0, _ALT1: 1, _ALT2: 2, _ALT3: 3 };
/** Gives the domain number of a clock (PTPv1 or PTPv2). */
const domainNumber = (clock: any) => (clock.version === 1 ? V1_DOMAIN[clock.domain] ?? clock.domain : clock.domain);
/** Gives "PTPv2 domain 0" for a clock. */
const ptpName = (clock: any) => `${clock.version === 1 ? 'PTPv1' : 'PTPv2'} domain ${domainNumber(clock)}`;
/** Gives the network port (NIC (Network Interface Card)) on which the TAP heard a clock. */
const portOf = (clock: any) => clock.interface || '';

/** Gives the local time (24 h) of a Unix time in s. */
const clockTime = (seconds: number) => new Date(seconds * 1000).toLocaleTimeString([], { hour12: false });

/** The words of each lock state on the M319N. Why: the Tap gives the state as one word (GET /api/aoip/clock). */
const LOCK_WORDS: Record<string, string> = { locked: 'LOCKED', unlocked: 'NOT LOCKED', lost: 'LOCK LOST', missing: 'NO ANSWER', not_used: 'NO PTP' };

/** The most flows that the M319N lists. */
const FLOWS_SHOWN = 16;

/**
 * Gives the words of a flow's sample-rate drift, in parts per million, or a dash while it is not measured.
 *
 * Why: the screen holds 8 characters and a longer value scrolls, so that a glance reads it wrong. From 10 parts per
 * million there is no decimal.
 */
const driftWords = (drift: unknown): string => (typeof drift === 'number' ? `${drift > 0 ? '+' : ''}${drift.toFixed(Math.abs(drift) < 9.95 ? 1 : 0)} PPM` : '-');

/** Gives the flows in the order of the M319N: the ones that slipped first, then the ones that drift most. */
const sortedFlows = (flows: any[]): any[] =>
  [...flows].sort((first, second) => second.slips - first.slips || Math.abs(second.drift_parts_per_million ?? 0) - Math.abs(first.drift_parts_per_million ?? 0));

/** Gives the tooltip of a flow's row on the M319N. */
const flowAbout = (flow: any): string => [`${flow.label || flow.id}: ${flow.slips} slips`,
  typeof flow.drift_parts_per_million === 'number' ? `drift ${driftWords(flow.drift_parts_per_million)} over ${flow.window_seconds} s` : 'drift not measured yet',
  flow.written ? '' : 'not written now'].filter(Boolean).join('\n');

/**
 * Gives the rows of the flows on the M319N, and a last row with the count of the flows that are not listed.
 *
 * Why: the slips and the sample-rate drift of each flow show in one place, beside the lock of each node
 * (XTM.WBSps.ca#280).
 */
function flowRows(shown: any[], notShown: number): string {
  const rows = shown.map((flow) => `
            <div class="tm-co-row${flow.written && !flow.slips ? ' on' : ''}"><i></i><span>SLIPS ${escapeMarkup(flow.slips)}</span>${dotMatrix(flow.label || flow.id)}${dotMatrix(driftWords(flow.drift_parts_per_million))}</div>`).join('');
  return notShown > 0 ? `${rows}
            <div class="tm-co-row"><i></i><span>+${escapeMarkup(notShown)} MORE</span></div>` : rows;
}

/**
 * The view of the Timing tab.
 *
 * Why: the user must see which clocks the machine and the network use.
 */
export class TimingView {
  private unwatch: (() => void) | null = null;
  private online = false;
  private ptp: any = null;
  /** The grandmasters and clocks seen in this session. Why: a clock that drops out stays as an inactive module. */
  private seenClocks = new Map<string, any>();
  /** The runtime prompt (pg-fix styles). Why: the sniffer can need a permission that only the user can give. */
  private fixElement: HTMLElement | null = null;
  /** The keys of the prompts that the user closed with "Not now". */
  private fixDismissed = new Set<string>();
  private options = { ntp: true };
  private ntp: any = null;
  private ntpAt = 0;
  /** GET /api/aoip/clock: each node with its offset and lock state. Null from an older TAP. */
  private nodes: any = null;
  /** The rows that the M319N shows now. Why: an unchanged list is not drawn again. */
  private nodeRows = '';
  /**
   * What the flow rows of the M319N show now. Why: an unchanged list is not drawn again. The markup of a scrolling
   * screen holds the time of its draw, so the values are compared, not the markup.
   */
  private shownFlows = '';
  /** The PTP − NTP samples of each leader key, oldest first. */
  private offsets = new Map<string, { time: number; value: number }[]>();

  /** Keeps the host element. Why: build() draws into it later. */
  constructor(private element: HTMLElement) {}

  /** Draws the bay, connects the fix keys and starts the poll. Why: app.ts calls it once. */
  build(): this {
    this.element.innerHTML = `
      <div class="wbs-bay tm-timing">
        <!-- Only modules (docs/MODULE-CONTRACT.md): an NTP-RX per server and the NTP CHANGEOVER, then a rack of their own (user, 2026-12-08: "split ptp and
             NTP into 2 racks"): a PTP-RX per clock (its PTP − NTP at its foot), then PTP NODES (each node's offset and lock), then the CLOCK (data-stream-view.ts).
             No EVENTS module: what changed in PTP is in the TAP's log, in LOGGING (user, 2026-12-13).
             No PTP table: every clock is its PTP-RX (user, 2026-12-07: "seems to all be there in the PTP-RX") -->
        <span id="tmStatus" hidden></span>
        <div class="tm-rx-set" id="tmNtpRx"></div>
        <div class="tm-rx-set" id="tmNtp"></div>
        <div class="tm-rx-set" id="tmRx"></div>
        <div class="tm-rx-set" id="tmNodes"></div>
      </div>`;
    this.element.addEventListener('click', (clickEvent) => {
      const target = clickEvent.target as HTMLElement;
      if (target.closest('[data-fix-open]')) this.syncFix(true);
      if (target.closest('[data-ntp-fix]') && this.ntp?.fix) this.showFix(this.ntp.fix, 'ntp', this.ntp.nrc ? 'This closes by itself once timesyncd polls every 45 s.' : 'This closes by itself once the clock takes its time from the NRC.');
    });
    // Poll only while the tab is on screen (lazy fast load: no poll at the start).
    this.unwatch = shownEvery(this.element, POLL_MILLISECONDS, () => this.poll());
    return this;
  }

  /** Stops the poll and closes the prompt. Why: the view must not load the TAP after it closes. */
  destroy(): void {
    this.unwatch?.();
    this.unwatch = null;
    this.closeFix();
    this.rowsFit?.disconnect();
    this.rowsFit = undefined;
    this.fitFaces.clear();
  }

  /** Gives the key of a fix: its title and commands. Why: a dismissed fix must not open again. */
  private fixKey(fix: any): string {
    return `${fix.title}|${(fix.options ?? []).map((option: any) => option.command).join('|')}`;
  }

  /** Closes the prompt. */
  private closeFix(): void {
    this.fixElement?.remove();
    this.fixElement = null;
  }

  /** Opens or closes the PTP prompt. It asks once for each fix. It closes when the TAP stops reporting the fix. */
  private syncFix(force = false): void {
    if (this.fixElement?.dataset.src === 'ntp') {
      if (!this.ntp?.fix) this.closeFix(); // The NRC (National Research Council Canada time service) is now in use.
      return;
    }
    const fix = this.online ? this.ptp?.fix : null;
    if (!fix) return this.closeFix();
    if (this.fixElement?.dataset.key === this.fixKey(fix) || (!force && this.fixDismissed.has(this.fixKey(fix)))) return;
    this.showFix(fix, 'ptp', 'This closes by itself once the TAP can hear the clocks.');
  }

  /** Shows a prompt with the commands of a fix. Why: a sudo fix is asked for at runtime, in the app (UI (User Interface) runtime prompts). */
  private showFix(fix: any, source: 'ptp' | 'ntp', closes: string): void {
    const key = this.fixKey(fix);
    this.closeFix();
    const element = document.createElement('div');
    element.className = 'pg-fix-backdrop';
    element.dataset.key = key;
    element.dataset.src = source;
    element.innerHTML = `
      <div class="pg-fix" role="dialog" aria-modal="true" aria-labelledby="tmFixTitle">
        <div class="pg-fix-kicker">Timing · ${source.toUpperCase()}</div>
        <h3 id="tmFixTitle">${escapeMarkup(fix.title)}</h3>
        <p class="pg-fix-why">${escapeMarkup(fix.why)}</p>
        ${(fix.options ?? []).map((option: any, optionIndex: number) => `
          <div class="pg-fix-opt">
            <div class="pg-fix-opt-head"><b>${escapeMarkup(option.label)}</b>${option.note ? `<span>${escapeMarkup(option.note)}</span>` : ''}</div>
            <div class="pg-fix-cmd"><code>${escapeMarkup(option.command)}</code><button type="button" data-fix-copy="${optionIndex}">Copy</button></div>
          </div>`).join('')}
        <p class="pg-fix-how">Paste it into a terminal and press Enter (it asks for your password).
          ${escapeMarkup(closes)}</p>
        <div class="pg-fix-actions"><button type="button" data-fix-dismiss>Not now</button></div>
      </div>`;
    element.addEventListener('click', (clickEvent) => {
      const target = clickEvent.target as HTMLElement;
      const copy = target.closest('[data-fix-copy]') as HTMLElement | null;
      if (copy) {
        const command = fix.options[Number(copy.dataset.fixCopy)]?.command ?? '';
        navigator.clipboard?.writeText(command).then(() => {
          copy.textContent = 'Copied';
          setTimeout(() => (copy.textContent = 'Copy'), 1500);
        });
        return;
      }
      if (target.closest('[data-fix-dismiss]') || target === element) {
        this.fixDismissed.add(key);
        this.closeFix();
      }
    });
    document.body.appendChild(element);
    this.fixElement = element;
  }

  /** Gets the PTP state (and the NTP state each 10 s) and draws the tab. Why: the modules are live. */
  private async poll(): Promise<void> {
    try {
      const response = await fetch(`${DAEMON}/api/aoip/multicast`, { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      this.ptp = (await response.json())?.ptp ?? {};
      this.online = true;
    } catch {
      this.online = false;
      this.ptp = this.ptp ?? {};
    }
    if (this.online) {
      try {
        const response = await fetch(`${DAEMON}/api/aoip/clock`, { cache: 'no-store' });
        this.nodes = response.ok ? await response.json() : null;
      } catch { this.nodes = null; }
    }
    if (this.online && this.options.ntp && performance.now() - this.ntpAt > NTP_POLL_MILLISECONDS) {
      this.ntpAt = performance.now();
      try {
        const response = await fetch(`${DAEMON}/api/ntp`, { cache: 'no-store' });
        this.ntp = response.ok ? await response.json() : null;
      } catch { this.ntp = null; }
    }
    this.recordOffsets();
    this.draw();
    this.drawNodes();
    this.drawNtp();
    if (this.element.offsetParent) this.syncFix();
  }

  /**
   * Draws the PTP NODES module: a lamp, the lock state and the offset from the grandmaster for this node and for each
   * NMOS (Networked Media Open Specifications) node that the TAP found. A node that lost its lock raises the alarm
   * screen, which the rack report also sends on (XTM.WBSps.ca#280). Below, the slips and drift of this TAP's flows.
   *
   * Why: a node that drifts from the house reference must show in one place. With no PTP anywhere and no flow that
   * slipped, there is no module.
   */
  private drawNodes(): void {
    const host = this.element.querySelector('#tmNodes') as HTMLElement | null;
    if (!host) return;
    const nodes: any[] = this.online ? this.nodes?.nodes ?? [] : [];
    const flows: any[] = this.online ? this.nodes?.flows ?? [] : [];
    if (!nodes.some((node) => node.state !== 'not_used') && !flows.some((flow) => flow.slips > 0)) {
      clearDotAlarm(host.querySelector('[data-nodes-alarm]'));
      host.innerHTML = '';
      this.nodeRows = '';
      this.shownFlows = '';
      this.placePtpPage();
      return;
    }
    if (!host.firstElementChild) {
      host.innerHTML = `
        <section class="wbs-mod tm-rx tm-nodes" title="PTP NODES: the offset and lock state of each node">
          <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M319N</span></div>
          <div class="tm-rx-face">
            <div class="tm-rx-id" data-nodes-alarm></div>
            <div class="tm-co" data-nodes-list></div>
            <div class="tm-co" data-flows-list></div>
          </div>
          <div class="wbs-mod-does">PTP NODES</div>
        </section>`;
    }
    const alarms = nodes.filter((node) => node.alarm);
    const screen = host.querySelector('[data-nodes-alarm]') as HTMLElement;
    if (alarms.length) setDotAlarm(screen, `NO LOCK ${alarms.length} NODE${alarms.length === 1 ? '' : 'S'}: ${alarms.map((node) => node.name).join(', ')}`);
    else clearDotAlarm(screen);
    const rows = nodes.map((node) => {
      const offset = typeof node.offset_nanoseconds === 'number' ? formatNanoseconds(node.offset_nanoseconds) : '-';
      const about = [`${node.name}${node.local ? ' (this TAP)' : ''}: ${LOCK_WORDS[node.state] ?? node.state}`,
        node.grandmaster ? `grandmaster ${node.grandmaster}` : '', node.message ?? ''].filter(Boolean).join('\n');
      return `
            <div class="tm-co-row${node.alarm ? ' alarm' : node.state === 'locked' ? ' on' : ''}" title="${escapeMarkup(about)}"><i></i><span>${escapeMarkup(LOCK_WORDS[node.state] ?? node.state)}</span>${dotMatrix(node.name)}${dotMatrix(offset)}</div>`;
    }).join('');
    if (rows !== this.nodeRows) {
      this.nodeRows = rows;
      (host.querySelector('[data-nodes-list]') as HTMLElement).innerHTML = rows;
    }
    const shown = sortedFlows(flows).slice(0, FLOWS_SHOWN);
    const notShown = flows.length - shown.length;
    const values = JSON.stringify([notShown, shown.map((flow) => [flow.id, flow.label, flow.slips, flow.written, driftWords(flow.drift_parts_per_million)])]);
    const flowList = host.querySelector('[data-flows-list]') as HTMLElement;
    if (values !== this.shownFlows) {
      this.shownFlows = values;
      flowList.innerHTML = flowRows(shown, notShown);
    }
    // The tooltip changes with each poll while the drift is measured: it is set on the row that is there.
    shown.forEach((flow, flowIndex) => { (flowList.children[flowIndex] as HTMLElement).title = flowAbout(flow); });
    this.placePtpPage();
  }

  /**
   * Puts the start of the PTP page on one module: the first PTP-RX (drawReceiver). With no clock heard, the PTP NODES
   * starts it, and with no PTP NODES, the CLOCK.
   *
   * Why: two modules that each start a page make two pages, PTP and PTP 2.
   */
  private placePtpPage(): void {
    const nodesModule = this.element.querySelector<HTMLElement>('.tm-nodes');
    const clockModule = this.element.querySelector<HTMLElement>('.tm-clock-mod');
    const starts = this.seenClocks.size ? null : nodesModule ?? clockModule;
    for (const element of [nodesModule, clockModule]) {
      for (const [attribute, value] of Object.entries(PTP_ATTRIBUTES)) { if (element === starts) element?.setAttribute(attribute, value); else element?.removeAttribute(attribute); }
    }
  }

  /** Gives the key of a clock. Why: the same clock on another port or domain is another PTP-RX. */
  private static clockKey(clock: any): string {
    return `${portOf(clock)} · ${clock.network} · ${ptpName(clock)} · ${clock.clock_identity}`;
  }

  /** Records the PTP − NTP of each clock that has one, shown or not. Only a leader (it sends timed Syncs) has one. */
  private recordOffsets(): void {
    const now = Date.now() / 1000;
    for (const clock of this.ptp?.clocks ?? []) {
      const value = clock.ptp_offset?.ptp_minus_ntp_ns;
      if (typeof value !== 'number') continue;
      const key = TimingView.clockKey(clock);
      const history = this.offsets.get(key) ?? [];
      history.push({ time: now, value });
      if (history.length > OFFSET_KEEP) history.shift();
      this.offsets.set(key, history);
    }
  }

  /**
   * Gives the PTP − NTP foot of a PTP-RX: the latest value, its spread, the line of the last 10 minutes and the histogram.
   *
   * Why: the user asked for it on each module (user, 2026-12-08: "can I get this histogram per `PTP rx`").
   */
  private offsetHtml(clock: any, clockIndex: number): string {
    const history = this.offsets.get(TimingView.clockKey(clock));
    if (clock.gone || !history || history.length < 2) return '';
    const offset = clock.ptp_offset ?? {};
    return `
          <div class="tm-rx-off" title="PTP − NTP: this clock's time minus this machine's NTP clock, plus a few µs of network delay${offset.utc_offset_applied ? '' : '\nTAI→UTC offset not announced: the figure includes it'}">
            <div class="tm-rx-off-val">${dotMatrix(formatNanoseconds(history[history.length - 1].value))}${offset.spread_ns != null ? dotMatrix(`± ${formatNanoseconds(offset.spread_ns).slice(1)}`) : ''}</div>
            <canvas class="tm-off-plot" data-off-plot="${clockIndex}" height="54"></canvas>
            <canvas class="tm-off-hist" data-off-hist="${clockIndex}" height="64" title="How often each offset came up (the last 10 minutes): 0 in the middle, − left, + right${offset.ptp_timescale === false ? '\nThis clock is not on the PTP timescale: offsets about its own mean' : ''}"></canvas>
          </div>`;
  }

  /**
   * Gives the NTP servers in the order that the clock changes over to them, each one time.
   *
   * Why: the CHANGEOVER and the NTP-RX modules show this order. The own servers come first (system, link, runtime;
   * the sources of chrony). The fallbacks come last.
   */
  private static ntpServers(ntp: any): { name: string; role: string }[] {
    const servers = ntp?.servers ?? {}, out: { name: string; role: string }[] = [];
    const add = (list: unknown, role: (serverIndex: number) => string) =>
      (Array.isArray(list) ? list : []).forEach((name: string) => { if (!out.some((server) => server.name === name)) out.push({ name, role: role(out.length) }); });
    for (const group of ['system', 'link', 'runtime', 'sources']) add(servers[group], (serverIndex) => `NTP ${serverIndex + 1}`);
    add(servers.fallback, () => 'FALLBACK');
    return out;
  }

  /** Gives the server that the clock uses, by the name that it asked for (TAP status.server_name), or an empty string. */
  private static ntpInUse(ntp: any): string {
    return String(ntp?.status?.server_name ?? '');
  }

  /**
   * Draws the CHANGEOVER module and the NTP-RX modules.
   *
   * Why: the user asked for it (user, 2026-12-08: "there should be a changeover module").
   * - Each server, in the order of the fallback. The server in use is lit ("if it glows it goes").
   * - The SYNC and NRC lamps.
   * - The settings: poll minimum / maximum, root distance maximum, zone, the files.
   * - The fix as a key.
   * What a server answers is on its own NTP-RX.
   */
  private drawNtp(): void {
    const host = this.element.querySelector('#tmNtp') as HTMLElement | null;
    if (!host) return;
    const ntp = this.ntp;
    this.drawNtpReceiver(ntp);
    if (!this.options.ntp || !ntp) { host.innerHTML = ''; return; }
    const row = (key: string, value: unknown, title = '') => `<div class="tm-rx-row"${title ? ` title="${escapeMarkup(title)}"` : ''}><span>${label(key)}</span>${dotMatrix(value, ADDRESS_COLUMNS)}</div>`;
    const using = TimingView.ntpInUse(ntp);
    const servers = TimingView.ntpServers(ntp);
    host.innerHTML = `
      <section class="wbs-mod tm-rx tm-ntp" ${NTP_WIDTH} title="NTP changeover: the servers in the order the clock falls back through, the one it is on lit">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M123</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp tm-rx-heard${ntp.synchronized ? ' on' : ''}"><i></i>SYNC</span>
            <span class="tm-rx-lamp${ntp.nrc ? ' on' : ''}" title="Time from the NRC (National Research Council Canada)"><i></i>NRC</span>
          </div>
          <div class="tm-rx-id">${dotMatrix(ntp.daemon ?? "—", ADDRESS_COLUMNS)}</div>
          <div class="tm-co">${servers.map((server) => `
            <div class="tm-co-row${server.name === using ? ' on' : ''}" title="${escapeMarkup(`${server.role}: ${server.name}${server.name === using ? ' (in use)' : ''}`)}"><i></i><span>${escapeMarkup(server.role)}</span>${dotMatrix(server.name, ADDRESS_COLUMNS)}</div>`).join('')}
          </div>
          ${row('poll min s', inUnit(ntp.poll_min, 's'))}${row('poll max s', inUnit(ntp.poll_max, 's'))}${row('root dist. max s', inUnit(ntp.root_distance_max, 's'))}
          ${row('zone', ntp.timezone)}
          ${(ntp.config ?? []).map((file: any) => row('file', String(file.file ?? '').split('/').pop(), `${file.file}\n${(file.lines ?? []).join('\n') || '(defaults: nothing set)'}`)).join('')}
          ${ntp.fix ? `<button type="button" class="wbs-key tm-ntp-fix" data-ntp-fix title="${escapeMarkup(ntp.fix.title)}">${ntp.nrc ? 'POLL 45 s' : 'USE NRC'}</button>` : ''}
        </div>
        <div class="wbs-mod-does">NTP CHANGEOVER</div>
      </section>`;
  }

  /**
   * Draws one NTP-RX module for each server. IN USE is lit on the server that the clock uses, with its answer.
   * The other servers stand by, because the clock asks one server at a time.
   *
   * Why: the user asked for it (user, 2026-12-08: "each NTP server should be a module").
   */
  private drawNtpReceiver(ntp: any): void {
    const host = this.element.querySelector('#tmNtpRx') as HTMLElement | null;
    if (!host) return;
    if (!ntp) { host.innerHTML = ''; return; }
    const st = ntp.status ?? {};
    const last = (ntp.receipts ?? [])[0] ?? {};
    const using = TimingView.ntpInUse(ntp);
    // The readouts of the PTP-RX: eight big letters a screen, a longer one scrolls (user, 2026-12-13: "taller
    // brighter!", "like this", the PTP-RX). The server's name above them takes two screens (dm2).
    // drop: the order a row gives way in when the module is too short for all of them (fitRows; 1 goes first)
    const row = (key: string, value: unknown, drop = 0) => `<div class="tm-rx-row"${drop ? ` data-drop="${drop}"` : ''}><span>${label(key)}</span>${key === 'address' || key === 'ref id' ? dotMatrixTwoLines(String(value ?? '—')) : dotMatrix(value)}</div>`;
    // (an IP (Internet Protocol) address does not fit one row of the screen: two rows, above; user, 2026-12-23)
    const milliseconds = (value: unknown) => inUnit(value, 'ms');
    // A server on standby shows its answer to the own query of the TAP (cold standby; user, 2026-12-09: "this should
    // capture the values here anyway so there is still a cold standby", "it should get it"). A TAP without probes shows standby.
    const standby = (peer: any) => !peer ? row('state', 'standby')
      : peer.state !== 'standby' ? `${row('state', peer.state)}${peer.address ? row('address', peer.address) : ''}`
      : `${row('state', 'standby')}${row('address', peer.address)}${row('stratum', peer.stratum, 3)}${row('offset ms', milliseconds(peer.offset))}${row('delay ms', milliseconds(peer.delay), 4)}${row('root dist. ms', milliseconds(peer.root_distance), 1)}${row('leap', peer.leap)}${row('ref id', peer.refid, 2)}${row('received', peer.t ? clockTime(peer.t) : '—')}`;
    let servers = TimingView.ntpServers(ntp);
    // When the clock uses a server that is not in its lists (or the TAP has no server_name), add that server as reported.
    if (!servers.some((server) => server.name === using) && (using || st.server)) servers = [{ name: using || st.server, role: 'IN USE' }, ...servers];
    const inUse = (server: { name: string }) => server.name === (using || st.server);
    host.innerHTML = servers.map((server) => {
      const on = inUse(server);
      return `
      <section class="wbs-mod tm-rx tm-rx-ntp${on ? '' : ' tm-standby'}" ${NTP_WIDTH}${server === servers[0] ? ' data-rack-group="ntp" data-rack-group-name="NTP"' : ''} title="${escapeMarkup(`NTP-RX: ${server.name} (${server.role})${on ? ', the server this machine takes its time from' : ', standing by'}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M123R</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp tm-rx-heard${on && ntp.synchronized ? ' on' : ''}"><i></i>IN USE</span>
          </div>
          <div class="tm-rx-id">${dotMatrixTwoLines(server.name)}</div>
          ${on ? `${(st.server ?? last.server) !== server.name ? row('address', st.server ?? last.server, 6) : ''}${row('stratum', st.stratum ?? last.stratum, 5)}${row('offset ms', milliseconds(st.offset ?? last.offset))}${row('delay ms', milliseconds(st.delay ?? last.delay), 4)}
          ${row('jitter ms', milliseconds(st.jitter ?? last.jitter), 3)}${row('poll s', inUnit(st.poll_interval ?? last.poll, 's'), 2)}${row('root dist. ms', milliseconds(st.root_distance), 1)}
          ${row('frequency ppm', inUnit(st.frequency, 'ppm'), 1)}${row('leap', st.leap)}
          ${row('received', last.t ? (last.first ? 'earlier' : clockTime(last.t)) : '—')}` : standby(ntp.probes?.[server.name])}
        </div>
        <div class="wbs-mod-does">${escapeMarkup(server.role.replace(/^(NTP )?/, 'NTP-RX '))}</div>
      </section>`;
    }).join('');
    this.fitRows(host);
  }

  /**
   * Hides the readout rows that give way first (data-drop 1, then 2 …) until each NTP-RX / PTP-RX face fits its
   * module, and shows them again when the rack is taller; LEAP and RECEIVED (SEEN, HEALTH and PTP − NTP on a PTP-RX)
   * never give way.
   *
   * Why: the in-use NTP-RX has up to eleven big readouts and its LEAP and RECEIVED fell off the foot at rack height
   * (issue #148; modules fit the height). A face out of sight (no height) is left as it is until it shows.
   */
  private fitRows(host: HTMLElement): void {
    this.rowsFit ??= new ResizeObserver((entries) => entries.forEach((entry) => TimingView.fitFace(entry.target as HTMLElement)));
    // every poll redraws the faces: let go of the ones it replaced (an observer holds its targets, so they would pile up)
    this.fitFaces.forEach((face) => { if (!face.isConnected) { this.rowsFit!.unobserve(face); this.fitFaces.delete(face); } });
    host.querySelectorAll<HTMLElement>('.tm-rx-face').forEach((face) => { this.rowsFit!.observe(face); this.fitFaces.add(face); TimingView.fitFace(face); });
  }

  private rowsFit?: ResizeObserver;
  private readonly fitFaces = new Set<HTMLElement>();

  /** fitRows for one face. Why: the ResizeObserver calls it again when the rack's height changes. */
  private static fitFace(face: HTMLElement): void {
    if (!face.isConnected || !face.clientHeight) return;
    const rows = [...face.querySelectorAll<HTMLElement>('[data-drop]')].sort((first, second) => +first.dataset.drop! - +second.dataset.drop!);
    rows.forEach((row) => { row.hidden = false; });
    // Read all heights once, then write: a read after each hidden row was one layout per row.
    let overflow = face.scrollHeight - face.clientHeight - 1;
    if (overflow <= 0) return;
    const gap = parseFloat(getComputedStyle(face).rowGap) || 0;
    const heights = rows.map((row) => row.offsetHeight);
    rows.forEach((row, position) => { if (overflow > 0) { row.hidden = true; overflow -= heights[position]! + gap; } });
  }

  /** Draws the PTP status and the PTP-RX modules. Why: the poll calls it. */
  private draw(): void {
    const statusElement = this.element.querySelector('#tmStatus');
    if (!statusElement) return;
    const ptp = this.ptp || {};
    const abc = (first: string, second: string) => first.localeCompare(second, undefined, { numeric: true, sensitivity: 'base' });
    // Keep each clock that the TAP heard. A clock that is not reported now shows as gone. Sort by name, so that rows do not move.
    const keep = (seen: Map<string, any>, list: any[], key: (clock: any) => string) => {
      const now = new Set<string>();
      for (const clock of list) { const seenKey = key(clock); now.add(seenKey); seen.set(seenKey, clock); }
      return [...seen].map(([seenKey, clock]) => (now.has(seenKey) ? clock : { ...clock, gone: true }));
    };
    const clockKey = TimingView.clockKey;
    const clocks: any[] = keep(this.seenClocks, ptp.clocks ?? [], clockKey);

    // No PTP on the wire is silence, not a fault: a grey chip and nothing below it.
    const quiet = this.online && ptp.listening && !clocks.length;
    const state = !this.online ? 'err' : ptp.listening ? (quiet ? 'off' : 'on') : 'err';
    const source = ptp.mode === 'passive' ? `MQTT · ${ptp.source || 'apk-ptp'}` : ptp.mode === 'apk-ptp' ? 'apk-ptp' : '224.0.1.129';
    // When the TAP is offline, or an older TAP waits for the APK (APK.audio (the two-rack APK.audio layout and site)) MQTT broker, show the download link. Not on a page
    // that a Tap served: the Tap is there, so offline means stopped, not missing (#47).
    const getTap = !servedByTap() && (!this.online || ptp.mode === 'passive');
    const status = !this.online
      ? 'TAP offline'
      : ptp.listening ? (quiet ? '' : `${source} · ${clocks.length} clock${clocks.length === 1 ? '' : 's'}${ptp.error ? ` · ${ptp.error}` : ''}`) : (ptp.error || 'PTP listener not running');

    const sorted = clocks.slice().sort((first, second) => abc(clockKey(first), clockKey(second)));

    statusElement.innerHTML = `<span class="pg-chip pg-chip-${state}"><i></i>PTP</span><span class="pg-iface">${escapeMarkup(status)}${getTap ? `${status ? ' · ' : ''}<a href="${TAP_DOWNLOAD}" target="_blank" rel="noopener">${this.online ? 'update' : 'download'} the Ward-Beck Audio Tap</a> to hear PTP clocks` : ''}</span>${ptp.fix && this.online ? '<button type="button" class="pg-fix-open" data-fix-open>Fix…</button>' : ''}`;
    this.drawReceiver(sorted);
  }

  /**
   * Draws one PTP-RX module for each clock heard: GM lit while it leads, HEARD lit while the
   * TAP hears it, and what the clock says about itself.
   *
   * Why: the user asked for it (user, 2026-12-07: "PTP-RX modules … one per clock").
   */
  private drawReceiver(clocks: any[]): void {
    const host = this.element.querySelector('#tmRx') as HTMLElement | null;
    if (!host) return;
    const row = (key: string, value: unknown, drop = 0) => `<div class="tm-rx-row"${drop ? ` data-drop="${drop}"` : ''}><span>${key}</span>${dotMatrix(value)}</div>`;
    // PTP is on its own page (user, 2026-12-09: "the PTP and NTP need to be separate pages"). The first PTP-RX starts
    // the page. With no clock heard, placePtpPage() picks the module that starts it.
    host.innerHTML = clocks.map((clock, clockIndex) => {
      const id = String(clock.clock_identity ?? '');
      const heard = !clock.gone && clock.online !== false;
      return `
      <section class="wbs-mod tm-rx${heard ? '' : ' tm-gone'}"${clockIndex ? '' : ` ${PTP_PAGE}`} title="${escapeMarkup(`PTP-RX: clock ${id}${clock.vendor ? ` (${clock.vendor})` : ''} on ${ptpName(clock)}${portOf(clock) ? `, port ${portOf(clock)}` : ''}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M319R</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp${clock.is_grandmaster && heard ? ' on' : ''}"><i></i>GM</span>
            <span class="tm-rx-lamp tm-rx-heard${heard ? ' on' : ''}"><i></i>HEARD</span>
          </div>
          <div class="tm-rx-id">${dotMatrix(id.slice(0, 11), 11)}${dotMatrix(id.slice(12), 11)}</div>
          ${row('vendor', clock.vendor || '—', 7)}${row('PTP', ptpName(clock))}${row('network', clock.network, 5)}${row('port', portOf(clock) || '—', 6)}
          ${row('P1 / P2', `${clock.priority1 ?? '—'} / ${clock.priority2 ?? '—'}`, 3)}${row('class', clock.clock_class ?? '—', 4)}${row('accuracy', clock.clock_accuracy || '—', 1)}
          ${row('source', clock.time_source || '—', 2)}${row('health', clock.sync_health || '—')}
          ${row('seen', clock.gone ? 'gone' : clock.last_seen_text || (clock.age_s != null ? `${Math.round(clock.age_s)} s ago` : '—'))}
          ${this.offsetHtml(clock, clockIndex)}
        </div>
        <div class="wbs-mod-does">PTP-RX</div>
      </section>`;
    }).join('');
    clocks.forEach((clock, clockIndex) => {
      const history = this.offsets.get(TimingView.clockKey(clock));
      if (!history || history.length < 2) return;
      plot(host.querySelector(`[data-off-plot="${clockIndex}"]`), history);
      histogram(host.querySelector(`[data-off-hist="${clockIndex}"]`), history, clock.ptp_offset?.ptp_timescale === false);
    });
    this.fitRows(host);
  }
}
