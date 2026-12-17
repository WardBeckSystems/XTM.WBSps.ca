/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Timing tab: the NTP and PTP clocks that the TAP hears.
 *
 * Why: the user asked for one module for each clock (user, 2026-12-07: "PTP-RX modules … one per clock", "one for
 * NTP-RX module as well") and for no clock selector (user, 2026-12-07: "this clock selector should go").
 * Why a separate file: the tab has its own poll and its own modules. app.ts uses it. timing-plots.ts draws the
 * offset plots.
 *
 * - PTP: the TAP hears PTP grandmasters and clocks with its built-in apk-ptp sniffer, or apk-ptp over MQTT
 *   (GET /api/aoip/multicast). There is one PTP-RX module for each clock heard. Its PTP − NTP shows at its foot:
 *   the time of the leader against the NTP clock of this host, plotted.
 * - NTP: the status and configuration (GET /api/ntp). There is one NTP-RX module for each server and one CHANGEOVER.
 * - What changed in PTP (leaders, clocks heard or gone, contested) goes into the log of the TAP, read in LOGGING
 *   (user, 2026-12-13: the EVENTS module retired, its heard / gone lines to the log).
 * No PTP on the wire is silence: no fault colour, no empty headings, no plot.
 * The theme colours are the --pg-* tokens of the pipeline graph.
 */

import { shownEvery } from '../modules/visible-loop';
import { dotName } from './xtm/lib/dot-name';
import { fmtNs, plot, histogram } from './timing-plots';
import { servedByTap, tapBase } from '../core/tap-base';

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
const VAL_COLS = 8;
/** Gives a value on a red dot-matrix screen. Why: the dot font has no em dash, so an unknown value shows as a short dash. */
const dm = (v: unknown, cols = VAL_COLS) => dotName(String(v ?? '-').replace(/[—–]/g, '-').replace(/µ/g, 'u'), cols, 'tm-dm');

/**
 * Gives a server name or address on two screens of eight, as the PTP-RX shows its clock identity: cut after the last
 * dot that keeps the first screen full ("132.246." / "11.231"). A second part longer than eight scrolls.
 *
 * Why: the user asked for the NTP-RX readouts as the PTP-RX's (user, 2026-12-13: "taller brighter!", "like this").
 */
const dm2 = (v: unknown): string => {
  const t = String(v ?? '-');
  if (t.length <= VAL_COLS) return dm(t);
  const cut = t.lastIndexOf('.', VAL_COLS - 1) + 1;
  const at = cut > 0 ? cut : VAL_COLS;
  return `${dm(t.slice(0, at))}${dm(t.slice(at))}`;
};

/**
 * The number of letters on one NTP screen: a full IPv4 address.
 *
 * Why: the user asked for a full IP address (user, 2026-12-09: "fit a full IP address without shrinking").
 */
const IP_COLS = 15;
/**
 * The width attribute of the NTP modules: empty, so one module wide.
 *
 * Why: the user asked for one module again with smaller dots (user, 2026-12-09: "go back to the smaller dots...
 * 1 module wide"). Fifteen letters fit across one module, so a full IPv4 address shows at half the dots.
 */
const NTP_W = '';
/** The value of each unit in seconds (ppm = 1). Why: inUnit converts a reading into the unit of its row. */
const SCALE: Record<string, number> = { ns: 1e-9, us: 1e-6, 'µs': 1e-6, ms: 1e-3, s: 1, ppm: 1 };
/**
 * Gives a reading in the unit of its row, without the unit. For example, "+847us" gives "+0.847" under OFFSET ms.
 *
 * Why: the unit goes on the silkscreen, not on the screen (user, 2026-12-09: "put the units of measure (ms) in the
 * silkscreen not on the dot matrix").
 */
const inUnit = (v: unknown, unit: 'ms' | 's' | 'ppm'): string => {
  const m = /^\s*([+\-−]?)\s*([\d.]+)\s*(ns|us|µs|ms|s|ppm)?\s*$/.exec(String(v ?? ''));
  if (!m) return v == null || v === '' ? '-' : String(v);
  const x = +m[2] * (SCALE[m[3] ?? unit] ?? 1) / SCALE[unit];
  const d = unit === 'ms' ? 3 : unit === 's' ? 1 : 3;
  return `${m[1] === '−' ? '-' : m[1]}${x.toFixed(d)}`;
};

/** Gives the name of a row with its unit in lower case on the silkscreen (OFFSET ms). Why: see inUnit. */
const label = (k: string) => esc(k).replace(/ (ms|s|ppm)$/, ' <i class="tm-unit">$1</i>');

/** The attributes that start the PTP page. Why: rack-ratio.ts makes PTP a page of its own, named PTP in the TIMING drop-up. */
const PTP_ATTRS = { 'data-rack-break': 'page', 'data-rack-group': 'ptp', 'data-rack-group-name': 'PTP' };
/** The PTP_ATTRS as HTML attribute text. */
const PTP_PAGE = Object.entries(PTP_ATTRS).map(([k, v]) => `${k}="${v}"`).join(' ');

/** The address of the TAP. */
const DAEMON = tapBase();
/** The poll interval of the PTP state, in ms. */
const POLL_MS = 2000;
/** The poll interval of the NTP state, in ms. Why: NTP changes slowly. */
const NTP_POLL_MS = 10000;
/** The length of the PTP − NTP history of each leader: 300 polls × 2 s = 10 min. */
const OFFSET_KEEP = 300;
/** The download page of the TAP. Why: the status line links to it when the TAP is offline or old. */
const TAP_DOWNLOAD = 'https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';

/** Escapes text for HTML. Why: clock and server names come from the network and go into innerHTML. */
const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The domain number of each PTPv1 subdomain name: _DFLT is domain 0, _ALT1..3 are 1..3. Why: PTPv1 has names, not numbers. */
const V1_DOMAIN: Record<string, number> = { _DFLT: 0, _ALT1: 1, _ALT2: 2, _ALT3: 3 };
/** Gives the domain number of a clock (PTPv1 or PTPv2). */
const domainNo = (c: any) => (c.version === 1 ? V1_DOMAIN[c.domain] ?? c.domain : c.domain);
/** Gives "PTPv2 domain 0" for a clock. */
const ptpName = (c: any) => `${c.version === 1 ? 'PTPv1' : 'PTPv2'} domain ${domainNo(c)}`;
/** Gives the network port (NIC) on which the TAP heard a clock. */
const portOf = (c: any) => c.interface || '';

/** Gives the local time (24 h) of a Unix time in s. */
const hms = (t: number) => new Date(t * 1000).toLocaleTimeString([], { hour12: false });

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
  private fixEl: HTMLElement | null = null;
  /** The keys of the prompts that the user closed with "Not now". */
  private fixDismissed = new Set<string>();
  private opts = { ntp: true };
  private ntp: any = null;
  private ntpAt = 0;
  /** The PTP − NTP samples of each leader key, oldest first. */
  private offsets = new Map<string, { t: number; v: number }[]>();

  /** Keeps the host element. Why: build() draws into it later. */
  constructor(private el: HTMLElement) {}

  /** Draws the bay, connects the fix keys and starts the poll. Why: app.ts calls it once. */
  build(): this {
    this.el.innerHTML = `
      <div class="wbs-bay tm-timing">
        <!-- Only modules (docs/MODULE-CONTRACT.md): an NTP-RX per server and the NTP CHANGEOVER, then a rack of their own (user, 2026-12-08: "split ptp and
             NTP into 2 racks"): a PTP-RX per clock (its PTP − NTP at its foot), then the CLOCK (data-stream-view.ts).
             No EVENTS module: what changed in PTP is in the TAP's log, in LOGGING (user, 2026-12-13).
             No PTP table: every clock is its PTP-RX (user, 2026-12-07: "seems to all be there in the PTP-RX") -->
        <span id="tmStatus" hidden></span>
        <div class="tm-rx-set" id="tmNtpRx"></div>
        <div class="tm-rx-set" id="tmNtp"></div>
        <div class="tm-rx-set" id="tmRx"></div>
      </div>`;
    this.el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-fix-open]')) this.syncFix(true);
      if (t.closest('[data-ntp-fix]') && this.ntp?.fix) this.showFix(this.ntp.fix, 'ntp', this.ntp.nrc ? 'This closes by itself once timesyncd polls every 45 s.' : 'This closes by itself once the clock takes its time from the NRC.');
    });
    // Poll only while the tab is on screen (lazy fast load: no poll at the start).
    this.unwatch = shownEvery(this.el, POLL_MS, () => this.poll());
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
    return `${fix.title}|${(fix.options ?? []).map((o: any) => o.command).join('|')}`;
  }

  /** Closes the prompt. */
  private closeFix(): void {
    this.fixEl?.remove();
    this.fixEl = null;
  }

  /** Opens or closes the PTP prompt. It asks once for each fix. It closes when the TAP stops reporting the fix. */
  private syncFix(force = false): void {
    if (this.fixEl?.dataset.src === 'ntp') {
      if (!this.ntp?.fix) this.closeFix(); // The NRC is now in use.
      return;
    }
    const fix = this.online ? this.ptp?.fix : null;
    if (!fix) return this.closeFix();
    if (this.fixEl?.dataset.key === this.fixKey(fix) || (!force && this.fixDismissed.has(this.fixKey(fix)))) return;
    this.showFix(fix, 'ptp', 'This closes by itself once the TAP can hear the clocks.');
  }

  /** Shows a prompt with the commands of a fix. Why: a sudo fix is asked for at runtime, in the app (UI runtime prompts). */
  private showFix(fix: any, src: 'ptp' | 'ntp', closes: string): void {
    const key = this.fixKey(fix);
    this.closeFix();
    const el = document.createElement('div');
    el.className = 'pg-fix-backdrop';
    el.dataset.key = key;
    el.dataset.src = src;
    el.innerHTML = `
      <div class="pg-fix" role="dialog" aria-modal="true" aria-labelledby="tmFixTitle">
        <div class="pg-fix-kicker">Timing · ${src.toUpperCase()}</div>
        <h3 id="tmFixTitle">${esc(fix.title)}</h3>
        <p class="pg-fix-why">${esc(fix.why)}</p>
        ${(fix.options ?? []).map((o: any, i: number) => `
          <div class="pg-fix-opt">
            <div class="pg-fix-opt-head"><b>${esc(o.label)}</b>${o.note ? `<span>${esc(o.note)}</span>` : ''}</div>
            <div class="pg-fix-cmd"><code>${esc(o.command)}</code><button type="button" data-fix-copy="${i}">Copy</button></div>
          </div>`).join('')}
        <p class="pg-fix-how">Paste it into a terminal and press Enter (it asks for your password).
          ${esc(closes)}</p>
        <div class="pg-fix-actions"><button type="button" data-fix-dismiss>Not now</button></div>
      </div>`;
    el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const copy = t.closest('[data-fix-copy]') as HTMLElement | null;
      if (copy) {
        const cmd = fix.options[Number(copy.dataset.fixCopy)]?.command ?? '';
        navigator.clipboard?.writeText(cmd).then(() => {
          copy.textContent = 'Copied';
          setTimeout(() => (copy.textContent = 'Copy'), 1500);
        });
        return;
      }
      if (t.closest('[data-fix-dismiss]') || t === el) {
        this.fixDismissed.add(key);
        this.closeFix();
      }
    });
    document.body.appendChild(el);
    this.fixEl = el;
  }

  /** Gets the PTP state (and the NTP state each 10 s) and draws the tab. Why: the modules are live. */
  private async poll(): Promise<void> {
    try {
      const r = await fetch(`${DAEMON}/api/aoip/multicast`, { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      this.ptp = (await r.json())?.ptp ?? {};
      this.online = true;
    } catch {
      this.online = false;
      this.ptp = this.ptp ?? {};
    }
    if (this.online && this.opts.ntp && performance.now() - this.ntpAt > NTP_POLL_MS) {
      this.ntpAt = performance.now();
      try {
        const r = await fetch(`${DAEMON}/api/ntp`, { cache: 'no-store' });
        this.ntp = r.ok ? await r.json() : null;
      } catch { this.ntp = null; }
    }
    this.recordOffsets();
    this.draw();
    this.drawNtp();
    if (this.el.offsetParent) this.syncFix();
  }

  /** Gives the key of a clock. Why: the same clock on another port or domain is another PTP-RX. */
  private static clockKey(c: any): string {
    return `${portOf(c)} · ${c.network} · ${ptpName(c)} · ${c.clock_identity}`;
  }

  /** Records the PTP − NTP of each clock that has one, shown or not. Only a leader (it sends timed Syncs) has one. */
  private recordOffsets(): void {
    const t = Date.now() / 1000;
    for (const c of this.ptp?.clocks ?? []) {
      const v = c.ptp_offset?.ptp_minus_ntp_ns;
      if (typeof v !== 'number') continue;
      const k = TimingView.clockKey(c);
      const h = this.offsets.get(k) ?? [];
      h.push({ t, v });
      if (h.length > OFFSET_KEEP) h.shift();
      this.offsets.set(k, h);
    }
  }

  /**
   * Gives the PTP − NTP foot of a PTP-RX: the latest value, its spread, the line of the last 10 min and the histogram.
   *
   * Why: the user asked for it on each module (user, 2026-12-08: "can I get this histogram per PTP rx").
   */
  private offsetHtml(c: any, i: number): string {
    const h = this.offsets.get(TimingView.clockKey(c));
    if (c.gone || !h || h.length < 2) return '';
    const o = c.ptp_offset ?? {};
    return `
          <div class="tm-rx-off" title="PTP − NTP: this clock's time minus this machine's NTP clock, plus a few µs of network delay${o.utc_offset_applied ? '' : '\nTAI→UTC offset not announced: the figure includes it'}">
            <div class="tm-rx-off-val">${dm(fmtNs(h[h.length - 1].v))}${o.spread_ns != null ? dm(`± ${fmtNs(o.spread_ns).slice(1)}`) : ''}</div>
            <canvas class="tm-off-plot" data-off-plot="${i}" height="54"></canvas>
            <canvas class="tm-off-hist" data-off-hist="${i}" height="64" title="How often each offset came up (the last 10 minutes): 0 in the middle, − left, + right${o.ptp_timescale === false ? '\nThis clock is not on the PTP timescale: offsets about its own mean' : ''}"></canvas>
          </div>`;
  }

  /**
   * Gives the NTP servers in the order that the clock changes over to them, each one time.
   *
   * Why: the CHANGEOVER and the NTP-RX modules show this order. The own servers come first (system, link, runtime;
   * the sources of chrony). The fallbacks come last.
   */
  private static ntpServers(n: any): { name: string; role: string }[] {
    const sv = n?.servers ?? {}, out: { name: string; role: string }[] = [];
    const add = (list: unknown, role: (i: number) => string) =>
      (Array.isArray(list) ? list : []).forEach((name: string) => { if (!out.some((x) => x.name === name)) out.push({ name, role: role(out.length) }); });
    for (const k of ['system', 'link', 'runtime', 'sources']) add(sv[k], (i) => `NTP ${i + 1}`);
    add(sv.fallback, () => 'FALLBACK');
    return out;
  }

  /** Gives the server that the clock uses, by the name that it asked for (TAP status.server_name), or an empty string. */
  private static ntpInUse(n: any): string {
    return String(n?.status?.server_name ?? '');
  }

  /**
   * Draws the CHANGEOVER module and the NTP-RX modules.
   *
   * Why: the user asked for it (user, 2026-12-08: "there should be a changeover module").
   * - Each server, in the order of the fallback. The server in use is lit ("if it glows it goes").
   * - The SYNC and NRC lamps.
   * - The settings: poll min / max, root distance max, zone, the files.
   * - The fix as a key.
   * What a server answers is on its own NTP-RX.
   */
  private drawNtp(): void {
    const host = this.el.querySelector('#tmNtp') as HTMLElement | null;
    if (!host) return;
    const n = this.ntp;
    this.drawNtpRx(n);
    if (!this.opts.ntp || !n) { host.innerHTML = ''; return; }
    const row = (k: string, v: unknown, title = '') => `<div class="tm-rx-row"${title ? ` title="${esc(title)}"` : ''}><span>${label(k)}</span>${dm(v, IP_COLS)}</div>`;
    const using = TimingView.ntpInUse(n);
    const servers = TimingView.ntpServers(n);
    host.innerHTML = `
      <section class="wbs-mod tm-rx tm-ntp" ${NTP_W} title="NTP changeover: the servers in the order the clock falls back through, the one it is on lit">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M123</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp tm-rx-heard${n.synchronized ? ' on' : ''}"><i></i>SYNC</span>
            <span class="tm-rx-lamp${n.nrc ? ' on' : ''}" title="Time from the NRC (National Research Council Canada)"><i></i>NRC</span>
          </div>
          <div class="tm-rx-id">${dm(n.daemon ?? "—", IP_COLS)}</div>
          <div class="tm-co">${servers.map((x) => `
            <div class="tm-co-row${x.name === using ? ' on' : ''}" title="${esc(`${x.role}: ${x.name}${x.name === using ? ' (in use)' : ''}`)}"><i></i><span>${esc(x.role)}</span>${dm(x.name, IP_COLS)}</div>`).join('')}
          </div>
          ${row('poll min s', inUnit(n.poll_min, 's'))}${row('poll max s', inUnit(n.poll_max, 's'))}${row('root dist. max s', inUnit(n.root_distance_max, 's'))}
          ${row('zone', n.timezone)}
          ${(n.config ?? []).map((f: any) => row('file', String(f.file ?? '').split('/').pop(), `${f.file}\n${(f.lines ?? []).join('\n') || '(defaults: nothing set)'}`)).join('')}
          ${n.fix ? `<button type="button" class="wbs-key tm-ntp-fix" data-ntp-fix title="${esc(n.fix.title)}">${n.nrc ? 'POLL 45 s' : 'USE NRC'}</button>` : ''}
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
  private drawNtpRx(n: any): void {
    const host = this.el.querySelector('#tmNtpRx') as HTMLElement | null;
    if (!host) return;
    if (!n) { host.innerHTML = ''; return; }
    const st = n.status ?? {};
    const last = (n.receipts ?? [])[0] ?? {};
    const using = TimingView.ntpInUse(n);
    // The readouts of the PTP-RX: eight big letters a screen, a longer one scrolls (user, 2026-12-13: "taller
    // brighter!", "like this", the PTP-RX). The server's name above them takes two screens (dm2).
    // drop: the order a row gives way in when the module is too short for all of them (fitRows; 1 goes first)
    const row = (k: string, v: unknown, drop = 0) => `<div class="tm-rx-row"${drop ? ` data-drop="${drop}"` : ''}><span>${label(k)}</span>${dm(v)}</div>`;
    const ms = (v: unknown) => inUnit(v, 'ms');
    // A server on standby shows its answer to the own query of the TAP (cold standby; user, 2026-12-09: "this should
    // capture the values here anyway so there is still a cold standby", "it should get it"). A TAP without probes shows standby.
    const standby = (p: any) => !p ? row('state', 'standby')
      : p.state !== 'standby' ? `${row('state', p.state)}${p.address ? row('address', p.address) : ''}`
      : `${row('state', 'standby')}${row('address', p.address)}${row('stratum', p.stratum, 3)}${row('offset ms', ms(p.offset))}${row('delay ms', ms(p.delay), 4)}${row('root dist. ms', ms(p.root_distance), 1)}${row('leap', p.leap)}${row('ref id', p.refid, 2)}${row('received', p.t ? hms(p.t) : '—')}`;
    let servers = TimingView.ntpServers(n);
    // When the clock uses a server that is not in its lists (or the TAP has no server_name), add that server as reported.
    if (!servers.some((x) => x.name === using) && (using || st.server)) servers = [{ name: using || st.server, role: 'IN USE' }, ...servers];
    const inUse = (x: { name: string }) => x.name === (using || st.server);
    host.innerHTML = servers.map((x) => {
      const on = inUse(x);
      return `
      <section class="wbs-mod tm-rx tm-rx-ntp${on ? '' : ' tm-standby'}" ${NTP_W}${x === servers[0] ? ' data-rack-group="ntp" data-rack-group-name="NTP"' : ''} title="${esc(`NTP-RX: ${x.name} (${x.role})${on ? ', the server this machine takes its time from' : ', standing by'}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M123R</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp tm-rx-heard${on && n.synchronized ? ' on' : ''}"><i></i>IN USE</span>
          </div>
          <div class="tm-rx-id">${dm2(x.name)}</div>
          ${on ? `${(st.server ?? last.server) !== x.name ? row('address', st.server ?? last.server, 6) : ''}${row('stratum', st.stratum ?? last.stratum, 5)}${row('offset ms', ms(st.offset ?? last.offset))}${row('delay ms', ms(st.delay ?? last.delay), 4)}
          ${row('jitter ms', ms(st.jitter ?? last.jitter), 3)}${row('poll s', inUnit(st.poll_interval ?? last.poll, 's'), 2)}${row('root dist. ms', ms(st.root_distance), 1)}
          ${row('frequency ppm', inUnit(st.frequency, 'ppm'), 1)}${row('leap', st.leap)}
          ${row('received', last.t ? (last.first ? 'earlier' : hms(last.t)) : '—')}` : standby(n.probes?.[x.name])}
        </div>
        <div class="wbs-mod-does">${esc(x.role.replace(/^(NTP )?/, 'NTP-RX '))}</div>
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
    this.rowsFit ??= new ResizeObserver((es) => es.forEach((e) => TimingView.fitFace(e.target as HTMLElement)));
    // every poll redraws the faces: let go of the ones it replaced (an observer holds its targets, so they would pile up)
    this.fitFaces.forEach((f) => { if (!f.isConnected) { this.rowsFit!.unobserve(f); this.fitFaces.delete(f); } });
    host.querySelectorAll<HTMLElement>('.tm-rx-face').forEach((f) => { this.rowsFit!.observe(f); this.fitFaces.add(f); TimingView.fitFace(f); });
  }

  private rowsFit?: ResizeObserver;
  private readonly fitFaces = new Set<HTMLElement>();

  /** fitRows for one face. Why: the ResizeObserver calls it again when the rack's height changes. */
  private static fitFace(face: HTMLElement): void {
    if (!face.isConnected || !face.clientHeight) return;
    const rows = [...face.querySelectorAll<HTMLElement>('[data-drop]')].sort((a, b) => +a.dataset.drop! - +b.dataset.drop!);
    rows.forEach((r) => { r.hidden = false; });
    for (const r of rows) {
      if (face.scrollHeight <= face.clientHeight + 1) break;
      r.hidden = true;
    }
  }

  /** Draws the PTP status and the PTP-RX modules. Why: the poll calls it. */
  private draw(): void {
    const statusEl = this.el.querySelector('#tmStatus');
    if (!statusEl) return;
    const p = this.ptp || {};
    const abc = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    // Keep each clock that the TAP heard. A clock that is not reported now shows as gone. Sort by name, so that rows do not move.
    const keep = (seen: Map<string, any>, list: any[], key: (c: any) => string) => {
      const now = new Set<string>();
      for (const c of list) { const k = key(c); now.add(k); seen.set(k, c); }
      return [...seen].map(([k, c]) => (now.has(k) ? c : { ...c, gone: true }));
    };
    const clockKey = TimingView.clockKey;
    const clocks: any[] = keep(this.seenClocks, p.clocks ?? [], clockKey);

    // No PTP on the wire is silence, not a fault: a grey chip and nothing below it.
    const quiet = this.online && p.listening && !clocks.length;
    const state = !this.online ? 'err' : p.listening ? (quiet ? 'off' : 'on') : 'err';
    const src = p.mode === 'passive' ? `MQTT · ${p.source || 'apk-ptp'}` : p.mode === 'apk-ptp' ? 'apk-ptp' : '224.0.1.129';
    // When the TAP is offline, or an older TAP waits for the APK MQTT broker, show the download link. Not on a page
    // that a Tap served: the Tap is there, so offline means stopped, not missing (#47).
    const getTap = !servedByTap() && (!this.online || p.mode === 'passive');
    const status = !this.online
      ? 'TAP offline'
      : p.listening ? (quiet ? '' : `${src} · ${clocks.length} clock${clocks.length === 1 ? '' : 's'}${p.error ? ` · ${p.error}` : ''}`) : (p.error || 'PTP listener not running');

    const sorted = clocks.slice().sort((a, b) => abc(clockKey(a), clockKey(b)));

    statusEl.innerHTML = `<span class="pg-chip pg-chip-${state}"><i></i>PTP</span><span class="pg-iface">${esc(status)}${getTap ? `${status ? ' · ' : ''}<a href="${TAP_DOWNLOAD}" target="_blank" rel="noopener">${this.online ? 'update' : 'download'} the Ward-Beck Audio Tap</a> to hear PTP clocks` : ''}</span>${p.fix && this.online ? '<button type="button" class="pg-fix-open" data-fix-open>Fix…</button>' : ''}`;
    this.drawRx(sorted);
  }

  /**
   * Draws one PTP-RX module for each clock heard: GM lit while it leads, HEARD lit while the
   * TAP hears it, and what the clock says about itself.
   *
   * Why: the user asked for it (user, 2026-12-07: "PTP-RX modules … one per clock").
   */
  private drawRx(clocks: any[]): void {
    const host = this.el.querySelector('#tmRx') as HTMLElement | null;
    if (!host) return;
    const row = (k: string, v: unknown, drop = 0) => `<div class="tm-rx-row"${drop ? ` data-drop="${drop}"` : ''}><span>${k}</span>${dm(v)}</div>`;
    // PTP is on its own page (user, 2026-12-09: "the PTP and NTP need to be separate pages"). The first PTP-RX starts
    // the page. With no clock heard, the CLOCK starts it.
    const ev = this.el.querySelector<HTMLElement>('.tm-clock-mod');
    for (const [k, v] of Object.entries(PTP_ATTRS)) { if (clocks.length) ev?.removeAttribute(k); else ev?.setAttribute(k, v); }
    host.innerHTML = clocks.map((c, i) => {
      const id = String(c.clock_identity ?? '');
      const heard = !c.gone && c.online !== false;
      return `
      <section class="wbs-mod tm-rx${heard ? '' : ' tm-gone'}"${i ? '' : ` ${PTP_PAGE}`} title="${esc(`PTP-RX: clock ${id}${c.vendor ? ` (${c.vendor})` : ''} on ${ptpName(c)}${portOf(c) ? `, port ${portOf(c)}` : ''}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>M319R</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp${c.is_grandmaster && heard ? ' on' : ''}"><i></i>GM</span>
            <span class="tm-rx-lamp tm-rx-heard${heard ? ' on' : ''}"><i></i>HEARD</span>
          </div>
          <div class="tm-rx-id">${dm(id.slice(0, 11), 11)}${dm(id.slice(12), 11)}</div>
          ${row('vendor', c.vendor || '—', 7)}${row('PTP', ptpName(c))}${row('network', c.network, 5)}${row('port', portOf(c) || '—', 6)}
          ${row('P1 / P2', `${c.priority1 ?? '—'} / ${c.priority2 ?? '—'}`, 3)}${row('class', c.clock_class ?? '—', 4)}${row('accuracy', c.clock_accuracy || '—', 1)}
          ${row('source', c.time_source || '—', 2)}${row('health', c.sync_health || '—')}
          ${row('seen', c.gone ? 'gone' : c.last_seen_text || (c.age_s != null ? `${Math.round(c.age_s)} s ago` : '—'))}
          ${this.offsetHtml(c, i)}
        </div>
        <div class="wbs-mod-does">PTP-RX</div>
      </section>`;
    }).join('');
    clocks.forEach((c, i) => {
      const h = this.offsets.get(TimingView.clockKey(c));
      if (!h || h.length < 2) return;
      plot(host.querySelector(`[data-off-plot="${i}"]`), h);
      histogram(host.querySelector(`[data-off-hist="${i}"]`), h, c.ptp_offset?.ptp_timescale === false);
    });
    this.fitRows(host);
  }
}
