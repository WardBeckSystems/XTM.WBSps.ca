/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Timing tab: PTP grandmasters and every clock the TAP daemon hears (its built-in
 * apk-ptp sniffer, or apk-ptp over MQTT), from GET /api/aoip/multicast. Grandmasters lead as
 * chips, one per network/domain; the clock table follows. Theme colours are the
 * pipeline graph's --pg-* tokens (the container carries .rc-pipeline-graph).
 *
 * Always shown (user, 2026-12-07: "this clock selector should go"): NTP (status and config,
 * GET /api/ntp) and PTP events (what changed: leaders, clocks heard / gone, contested). A PTP-RX module per clock
 * heard (with its PTP − NTP at its foot: the leader's time against this host's NTP clock, plotted) and
 * an NTP-RX module for what NTP receives (user, 2026-12-07: "PTP-RX modules … one per clock", "one
 * for NTP-RX module as well"). No PTP on the wire is silence: no fault colour, no empty headings, no plot.
 */

import { shownEvery } from '../modules/visible-loop';
import { dotName } from './xtm/lib/dot-name';

/* The NTP / PTP modules' readings on red dot matrix, their names in the panel's silkscreen (user, 2026-12-08: "all the
   values should be red Dot matrix and the label should be silkscreen coloured on the panel"); a longer one scrolls. */
// eight letters a screen, the dots larger (user, 2026-12-09: "larger dots"); a longer value scrolls all the time ("scroll long names")
const VAL_COLS = 8;
// the dot font has no em dash: nothing known shows as a short dash
const dm = (v: unknown, cols = VAL_COLS) => dotName(String(v ?? '-').replace(/[—–]/g, '-').replace(/µ/g, 'u'), cols, 'tm-dm');

/** NTP modules: two modules wide, fifteen letters a screen, a whole IPv4 address at the same dots (user, 2026-12-09:
 *  "fit a full IP address without shrinking") */
const IP_COLS = 15;
// one module wide again, the dots smaller (user, 2026-12-09: "go back to the smaller dots... 1 module wide"): fifteen
// letters across one module, a whole IPv4 at half the dots
const NTP_W = '';
/** a reading in the row's own unit, the unit on the silkscreen not the screen (user, 2026-12-09: "put the units of
 *  measure (ms) in the silkscreen not on the dot matrix"): "+847us" → "+0.847" under OFFSET ms */
const SCALE: Record<string, number> = { ns: 1e-9, us: 1e-6, 'µs': 1e-6, ms: 1e-3, s: 1, ppm: 1 };
const inUnit = (v: unknown, unit: 'ms' | 's' | 'ppm'): string => {
  const m = /^\s*([+\-−]?)\s*([\d.]+)\s*(ns|us|µs|ms|s|ppm)?\s*$/.exec(String(v ?? ''));
  if (!m) return v == null || v === '' ? '-' : String(v);
  const x = +m[2] * (SCALE[m[3] ?? unit] ?? 1) / SCALE[unit];
  const d = unit === 'ms' ? 3 : unit === 's' ? 1 : 3;
  return `${m[1] === '−' ? '-' : m[1]}${x.toFixed(d)}`;
};

/** a row's name with its unit lower case on the silkscreen (OFFSET ms) */
const label = (k: string) => esc(k).replace(/ (ms|s|ppm)$/, ' <i class="tm-unit">$1</i>');

/** where the PTP page starts (rack-ratio.ts: a page of its own, named PTP in the TIMING drop-up) */
const PTP_ATTRS = { 'data-rack-break': 'page', 'data-rack-group': 'ptp', 'data-rack-group-name': 'PTP' };
const PTP_PAGE = Object.entries(PTP_ATTRS).map(([k, v]) => `${k}="${v}"`).join(' ');

const DAEMON = 'http://localhost:8467';
const POLL_MS = 2000;
const NTP_POLL_MS = 10000;
/** PTP − NTP history per leader: 300 polls × 2 s = 10 minutes. */
const OFFSET_KEEP = 300;
const CLOCK_ID = /[0-9A-F]{2}(?:-[0-9A-F]{2}){7}/i; // a PTP clock identity inside an event's text
const TAP_DOWNLOAD = 'https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** PTPv1 has subdomain names, not numbers: _DFLT is domain 0, _ALT1..3 are 1..3. */
const V1_DOMAIN: Record<string, number> = { _DFLT: 0, _ALT1: 1, _ALT2: 2, _ALT3: 3 };
const domainNo = (c: any) => (c.version === 1 ? V1_DOMAIN[c.domain] ?? c.domain : c.domain);
const ptpName = (c: any) => `${c.version === 1 ? 'PTPv1' : 'PTPv2'} domain ${domainNo(c)}`;
/** The network port (NIC) a clock was heard on. */
const portOf = (c: any) => c.interface || '';

/** Nanoseconds as the shortest readable unit, signed. */
const fmtNs = (ns: number) => {
  const a = Math.abs(ns), sg = ns < 0 ? '−' : '+';
  if (a < 1e3) return `${sg}${a.toFixed(0)} ns`;
  if (a < 1e6) return `${sg}${(a / 1e3).toFixed(2)} µs`;
  if (a < 1e9) return `${sg}${(a / 1e6).toFixed(3)} ms`;
  return `${sg}${(a / 1e9).toFixed(3)} s`;
};
const hms = (t: number) => new Date(t * 1000).toLocaleTimeString([], { hour12: false });

export class TimingView {
  private unwatch: (() => void) | null = null;
  private online = false;
  private ptp: any = null;
  /** Grandmasters and clocks seen this session: a dropout stays as an inactive placeholder. */
  private seenClocks = new Map<string, any>();
  /** Runtime prompt (pg-fix styles) when the sniffer needs something only the user can grant. */
  private fixEl: HTMLElement | null = null;
  private fixDismissed = new Set<string>();
  private opts = { ntp: true, events: true };
  private ntp: any = null;
  private ntpAt = 0;
  /** PTP − NTP samples per leader key, oldest first. */
  private offsets = new Map<string, { t: number; v: number }[]>();

  /** Each PTP clock's own hue, kept for the session: its chip, row, plot and events share it. */
  private hues = new Map<string, number>();

  constructor(private el: HTMLElement) {}

  /** style attribute giving a clock its shade (golden-angle hues: neighbours never look alike). */
  private shade(identity: unknown): string {
    const id = String(identity ?? '').toUpperCase();
    if (!id) return '';
    let h = this.hues.get(id);
    if (h === undefined) { h = Math.round((this.hues.size * 137.508 + 18) % 360); this.hues.set(id, h); }
    return ` style="--tm-hue:${h}"`;
  }

  /** Give every clock heard a shade, in identity order the first time they are seen together. */
  private learnShades(ids: unknown[]): void {
    [...new Set(ids.map((i) => String(i ?? '').toUpperCase()).filter(Boolean))].sort().forEach((i) => this.shade(i));
  }

  build(): this {
    const mod = (cls: string, does: string, body: string) =>
      `<section class="wbs-mod tm-mod ${cls}"${cls === 'tm-mod-events' ? ` ${PTP_PAGE}` : ''}><div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">${does}</div>${body}</section>`;
    this.el.innerHTML = `
      <div class="wbs-bay tm-timing">
        <!-- Only modules (docs/MODULE-CONTRACT.md): an NTP-RX per server and the NTP CHANGEOVER, then a rack of their own (user, 2026-12-08: "split ptp and
             NTP into 2 racks"): a PTP-RX per clock (its PTP − NTP at its foot) and the event log.
             No PTP table: every clock is its PTP-RX (user, 2026-12-07: "seems to all be there in the PTP-RX") -->
        <span id="tmStatus" hidden></span>
        <div class="tm-rx-set" id="tmNtpRx"></div>
        <div class="tm-rx-set" id="tmNtp"></div>
        <div class="tm-rx-set" id="tmRx"></div>
        ${mod('tm-mod-events', 'EVENTS', '<div id="tmEvents"></div>')}
      </div>`;
    this.el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-fix-open]')) this.syncFix(true);
      if (t.closest('[data-ntp-fix]') && this.ntp?.fix) this.showFix(this.ntp.fix, 'ntp', this.ntp.nrc ? 'This closes by itself once timesyncd polls every 45 s.' : 'This closes by itself once the clock takes its time from the NRC.');
    });
    // polled only while on screen (and once at the start)
    this.poll();
    this.unwatch = shownEvery(this.el, POLL_MS, () => this.poll());
    return this;
  }

  destroy(): void {
    this.unwatch?.();
    this.unwatch = null;
    this.closeFix();
  }

  private fixKey(fix: any): string {
    return `${fix.title}|${(fix.options ?? []).map((o: any) => o.command).join('|')}`;
  }

  private closeFix(): void {
    this.fixEl?.remove();
    this.fixEl = null;
  }

  /** PTP: ask once per fix; it closes by itself when the daemon stops reporting it. */
  private syncFix(force = false): void {
    if (this.fixEl?.dataset.src === 'ntp') {
      if (!this.ntp?.fix) this.closeFix(); // NRC now in use
      return;
    }
    const fix = this.online ? this.ptp?.fix : null;
    if (!fix) return this.closeFix();
    if (this.fixEl?.dataset.key === this.fixKey(fix) || (!force && this.fixDismissed.has(this.fixKey(fix)))) return;
    this.showFix(fix, 'ptp', 'This closes by itself once the TAP can hear the clocks.');
  }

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
    this.drawEvents();
    this.drawNtp();
    if (this.el.offsetParent) this.syncFix();
  }

  /** A clock's key: the same clock on another port or domain is another PTP-RX. */
  private static clockKey(c: any): string {
    return `${portOf(c)} · ${c.network} · ${ptpName(c)} · ${c.clock_identity}`;
  }

  /** Sample every clock's PTP − NTP (only one sending timed Syncs, a leader, has one), shown or not. */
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

  /** A PTP-RX's PTP − NTP (user, 2026-12-08: "can I get this histogram per PTP rx"): the latest value, its spread,
   *  the line of the last 10 minutes and the histogram, at the foot of the clock's own module. */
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
   * The offsets as a histogram (user, 2026-12-05): 0 in the middle, negative left, positive right. The span is the
   * 1-2-5 step that holds 95 % of the samples either side; the rest pile into the end bins. A leader off the PTP
   * timescale (an arbitrary epoch) is shown about its own mean.
   */
  private histogram(cv: HTMLCanvasElement | null, h: { t: number; v: number }[], aboutMean: boolean): void {
    if (!cv) return;
    const dpr = devicePixelRatio;
    const w = (cv.width = Math.max(120, Math.round(cv.clientWidth * dpr)));
    const ht = (cv.height = Math.round(64 * dpr));
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const css = getComputedStyle(cv);
    const bar = css.getPropertyValue('--tm-c').trim() || css.getPropertyValue('--pg-clock').trim() || '#b45309';
    const grid = css.getPropertyValue('--pg-lane-line').trim() || '#8c897b';
    const ink = css.getPropertyValue('--pg-sub').trim() || '#8c897b';
    const mean = aboutMean ? h.reduce((a, p) => a + p.v, 0) / h.length : 0;
    const vs = h.map((p) => p.v - mean);
    const mags = vs.map(Math.abs).sort((a, b) => a - b);
    const p95 = mags[Math.min(mags.length - 1, Math.floor(mags.length * 0.95))] || 1;
    let span = 1;
    while (span < p95) span *= span.toString()[0] === '2' ? 2.5 : 2; // 1, 2, 5, 10, 20, 50 … ns
    const BINS = 21; // odd: 0 has the middle bin
    const n = new Array<number>(BINS).fill(0);
    for (const v of vs) n[Math.max(0, Math.min(BINS - 1, Math.round((v / span) * ((BINS - 1) / 2)) + (BINS - 1) / 2))]++;
    const top = Math.max(...n);
    const lab = 11 * dpr, base = ht - lab - 2 * dpr, bw = w / BINS;
    ctx.clearRect(0, 0, w, ht);
    ctx.fillStyle = bar;
    n.forEach((c, i) => {
      if (!c) return;
      const bh = Math.max(dpr, (c / top) * (base - 2 * dpr));
      ctx.fillRect(i * bw + dpr, base - bh, bw - 2 * dpr, bh);
    });
    ctx.strokeStyle = grid; ctx.lineWidth = dpr;
    ctx.beginPath(); ctx.moveTo(0, base + 0.5); ctx.lineTo(w, base + 0.5); ctx.stroke();
    ctx.setLineDash([3 * dpr, 3 * dpr]);
    ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, base); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = ink; ctx.font = `${9 * dpr}px monospace`; ctx.textBaseline = 'bottom';
    const end = (v: number) => fmtNs(v).replace(/(\.\d*?)0+ /, '$1 ').replace('. ', ' '); // −200 ms, not −200.000 ms
    ctx.textAlign = 'left'; ctx.fillText(end(-span), 0, ht);
    ctx.textAlign = 'center'; ctx.fillText(aboutMean ? 'mean' : '0', w / 2, ht);
    ctx.textAlign = 'right'; ctx.fillText(end(span), w, ht);
  }

  private plot(cv: HTMLCanvasElement | null, h: { t: number; v: number }[]): void {
    if (!cv) return;
    const w = (cv.width = Math.max(120, Math.round(cv.clientWidth * devicePixelRatio)));
    const ht = (cv.height = Math.round(54 * devicePixelRatio));
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const css = getComputedStyle(cv);
    const line = css.getPropertyValue('--tm-c').trim() || css.getPropertyValue('--pg-clock').trim() || '#b45309';
    const grid = css.getPropertyValue('--pg-lane-line').trim() || '#8c897b';
    let lo = Math.min(...h.map((p) => p.v)), hi = Math.max(...h.map((p) => p.v));
    if (hi - lo < 1) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.1;
    lo -= pad; hi += pad;
    const t0 = h[0].t, t1 = Math.max(h[h.length - 1].t, t0 + 1);
    const x = (t: number) => ((t - t0) / (t1 - t0)) * (w - 2) + 1;
    const y = (v: number) => ht - 2 - ((v - lo) / (hi - lo)) * (ht - 4);
    ctx.clearRect(0, 0, w, ht);
    if (lo < 0 && hi > 0) {
      ctx.strokeStyle = grid; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(0, y(0)); ctx.lineTo(w, y(0)); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.strokeStyle = line; ctx.lineWidth = 1.5 * devicePixelRatio;
    ctx.beginPath();
    h.forEach((p, i) => (i ? ctx.lineTo(x(p.t), y(p.v)) : ctx.moveTo(x(p.t), y(p.v))));
    ctx.stroke();
  }

  /** What changed, newest first. Silent until something happens. */
  private drawEvents(): void {
    const host = this.el.querySelector('#tmEvents') as HTMLElement | null;
    if (!host) return;
    const ev: any[] = this.ptp?.events ?? [];
    if (!this.opts.events || !ev.length) { host.innerHTML = ''; return; }
    host.innerHTML = `
      <div class="tm-head">PTP EVENTS</div>
      <div class="tm-events">${ev.slice(-60).reverse().map((e) => `
        <div class="tm-ev tm-ev-${esc(e.kind)} tm-shade"${this.shade(e.identity ?? CLOCK_ID.exec(String(e.text ?? ''))?.[0])}><span class="tm-ev-t">${hms(e.t)}</span><b>${esc(e.kind)}</b> ${esc(e.text)}</div>`).join('')}
      </div>`;
  }

  /** NTP: how this machine keeps time, and the configuration behind it. */
  /** The NTP servers in the order the clock changes over to them: its own (system, link, runtime; chrony's sources),
   *  then the fallbacks. Each once. */
  private static ntpServers(n: any): { name: string; role: string }[] {
    const sv = n?.servers ?? {}, out: { name: string; role: string }[] = [];
    const add = (list: unknown, role: (i: number) => string) =>
      (Array.isArray(list) ? list : []).forEach((name: string) => { if (!out.some((x) => x.name === name)) out.push({ name, role: role(out.length) }); });
    for (const k of ['system', 'link', 'runtime', 'sources']) add(sv[k], (i) => `NTP ${i + 1}`);
    add(sv.fallback, () => 'FALLBACK');
    return out;
  }

  /** The server the clock is on: by the name it asked for (TAP status.server_name), else none known. */
  private static ntpInUse(n: any): string {
    return String(n?.status?.server_name ?? '');
  }

  /** The CHANGEOVER (user, 2026-12-08: "there should be a changeover module"): every server in the order the clock
   *  falls back through, the one it is on lit (if it glows it goes); SYNC and NRC; then how it is set (poll min /
   *  max, root distance max, zone, the files) and its fix as a key. What a server answers is on its own NTP-RX. */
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
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>NTP</span></div>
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
        <div class="wbs-mod-does">CHANGEOVER</div>
      </section>`;
  }

  /** An NTP-RX module per server (user, 2026-12-08: "each NTP server should be a module"): IN USE lit on the one
   *  the clock is on, with what came back from it; the others stand by (the clock asks one server at a time). */
  private drawNtpRx(n: any): void {
    const host = this.el.querySelector('#tmNtpRx') as HTMLElement | null;
    if (!host) return;
    if (!n) { host.innerHTML = ''; return; }
    const st = n.status ?? {};
    const last = (n.receipts ?? [])[0] ?? {};
    const using = TimingView.ntpInUse(n);
    const row = (k: string, v: unknown) => `<div class="tm-rx-row"><span>${label(k)}</span>${dm(v, IP_COLS)}</div>`;
    const ms = (v: unknown) => inUnit(v, 'ms');
    // a server standing by: what it answered the TAP's own query (cold standby; user, 2026-12-09: "this should capture
    // the values here anyway so there is still a cold standby", "it should get it"); a TAP without probes: standby
    const standby = (p: any) => !p ? row('state', 'standby')
      : p.state !== 'standby' ? `${row('state', p.state)}${p.address ? row('address', p.address) : ''}`
      : `${row('state', 'standby')}${row('address', p.address)}${row('stratum', p.stratum)}${row('offset ms', ms(p.offset))}${row('delay ms', ms(p.delay))}${row('root dist. ms', ms(p.root_distance))}${row('leap', p.leap)}${row('ref id', p.refid)}${row('received', p.t ? hms(p.t) : '—')}`;
    let servers = TimingView.ntpServers(n);
    // a clock on a server not in its lists (or a TAP without server_name): that server, as it reports it
    if (!servers.some((x) => x.name === using) && (using || st.server)) servers = [{ name: using || st.server, role: 'IN USE' }, ...servers];
    const inUse = (x: { name: string }) => x.name === (using || st.server);
    host.innerHTML = servers.map((x) => {
      const on = inUse(x);
      return `
      <section class="wbs-mod tm-rx tm-rx-ntp${on ? '' : ' tm-standby'}" ${NTP_W}${x === servers[0] ? ' data-rack-group="ntp" data-rack-group-name="NTP"' : ''} title="${esc(`NTP-RX: ${x.name} (${x.role})${on ? ', the server this machine takes its time from' : ', standing by'}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>NTP-RX</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp tm-rx-heard${on && n.synchronized ? ' on' : ''}"><i></i>IN USE</span>
          </div>
          <div class="tm-rx-id">${dm(x.name, IP_COLS)}</div>
          ${on ? `${(st.server ?? last.server) !== x.name ? row('address', st.server ?? last.server) : ''}${row('stratum', st.stratum ?? last.stratum)}${row('offset ms', ms(st.offset ?? last.offset))}${row('delay ms', ms(st.delay ?? last.delay))}
          ${row('jitter ms', ms(st.jitter ?? last.jitter))}${row('poll s', inUnit(st.poll_interval ?? last.poll, 's'))}${row('root dist. ms', ms(st.root_distance))}
          ${row('frequency ppm', inUnit(st.frequency, 'ppm'))}${row('leap', st.leap)}
          ${row('received', last.t ? (last.first ? 'earlier' : hms(last.t)) : '—')}` : standby(n.probes?.[x.name])}
        </div>
        <div class="wbs-mod-does">${esc(x.role)}</div>
      </section>`;
    }).join('');
  }

  private draw(): void {
    const statusEl = this.el.querySelector('#tmStatus');
    if (!statusEl) return;
    const p = this.ptp || {};
    const abc = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    // Keep everything ever heard; what is not reported now is drawn as gone. Alphabetical, so rows never jump.
    const keep = (seen: Map<string, any>, list: any[], key: (c: any) => string) => {
      const now = new Set<string>();
      for (const c of list) { const k = key(c); now.add(k); seen.set(k, c); }
      return [...seen].map(([k, c]) => (now.has(k) ? c : { ...c, gone: true }));
    };
    const clockKey = TimingView.clockKey;
    const clocks: any[] = keep(this.seenClocks, p.clocks ?? [], clockKey);
    this.learnShades(clocks.map((c) => c.clock_identity));

    // No PTP on the wire is silence, not a fault: a grey chip and nothing below it.
    const quiet = this.online && p.listening && !clocks.length;
    const state = !this.online ? 'err' : p.listening ? (quiet ? 'off' : 'on') : 'err';
    const src = p.mode === 'passive' ? `MQTT · ${p.source || 'apk-ptp'}` : p.mode === 'apk-ptp' ? 'apk-ptp' : '224.0.1.129';
    // Offline, or an older TAP still waiting on the APK MQTT broker: point at the download.
    const getTap = !this.online || p.mode === 'passive';
    const status = !this.online
      ? 'TAP offline'
      : p.listening ? (quiet ? '' : `${src} · ${clocks.length} clock${clocks.length === 1 ? '' : 's'}${p.error ? ` · ${p.error}` : ''}`) : (p.error || 'PTP listener not running');

    const sorted = clocks.slice().sort((a, b) => abc(clockKey(a), clockKey(b)));

    statusEl.innerHTML = `<span class="pg-chip pg-chip-${state}"><i></i>PTP</span><span class="pg-iface">${esc(status)}${getTap ? `${status ? ' · ' : ''}<a href="${TAP_DOWNLOAD}" target="_blank" rel="noopener">${this.online ? 'update' : 'download'} the Ward-Beck Audio Tap</a> to hear PTP clocks` : ''}</span>${p.fix && this.online ? '<button type="button" class="pg-fix-open" data-fix-open>Fix…</button>' : ''}`;
    this.drawRx(sorted);
  }

  /** A PTP-RX module per clock heard (user, 2026-12-07: "PTP-RX modules … one per clock"): its shade down the side,
   *  GM lit while it leads, HEARD while it is heard; what it says about itself under them. */
  private drawRx(clocks: any[]): void {
    const host = this.el.querySelector('#tmRx') as HTMLElement | null;
    if (!host) return;
    const row = (k: string, v: unknown, _mono = false) => `<div class="tm-rx-row"><span>${k}</span>${dm(v)}</div>`;
    // PTP on its own page (user, 2026-12-09: "the PTP and NTP need to be separate pages"): the first PTP-RX starts it,
    // or EVENTS with no clock heard
    const ev = this.el.querySelector<HTMLElement>('.tm-mod-events');
    for (const [k, v] of Object.entries(PTP_ATTRS)) { if (clocks.length) ev?.removeAttribute(k); else ev?.setAttribute(k, v); }
    host.innerHTML = clocks.map((c, i) => {
      const id = String(c.clock_identity ?? '');
      const heard = !c.gone && c.online !== false;
      return `
      <section class="wbs-mod tm-rx tm-shade${heard ? '' : ' tm-gone'}"${i ? '' : ` ${PTP_PAGE}`}${this.shade(id)} title="${esc(`PTP-RX: clock ${id}${c.vendor ? ` (${c.vendor})` : ''} on ${ptpName(c)}${portOf(c) ? `, port ${portOf(c)}` : ''}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>PTP-RX</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp${c.is_grandmaster && heard ? ' on' : ''}"><i></i>GM</span>
            <span class="tm-rx-lamp tm-rx-heard${heard ? ' on' : ''}"><i></i>HEARD</span>
          </div>
          <div class="tm-rx-id">${dm(id.slice(0, 11), 11)}${dm(id.slice(12), 11)}</div>
          ${row('vendor', c.vendor || '—')}${row('PTP', ptpName(c))}${row('network', c.network)}${row('port', portOf(c) || '—', true)}
          ${row('P1 / P2', `${c.priority1 ?? '—'} / ${c.priority2 ?? '—'}`)}${row('class', c.clock_class ?? '—')}${row('accuracy', c.clock_accuracy || '—')}
          ${row('source', c.time_source || '—')}${row('health', c.sync_health || '—')}
          ${row('seen', c.gone ? 'gone' : c.last_seen_text || (c.age_s != null ? `${Math.round(c.age_s)} s ago` : '—'))}
          ${this.offsetHtml(c, i)}
        </div>
        <div class="wbs-mod-does">PTP-RX</div>
      </section>`;
    }).join('');
    clocks.forEach((c, i) => {
      const h = this.offsets.get(TimingView.clockKey(c));
      if (!h || h.length < 2) return;
      this.plot(host.querySelector(`[data-off-plot="${i}"]`), h);
      this.histogram(host.querySelector(`[data-off-hist="${i}"]`), h, c.ptp_offset?.ptp_timescale === false);
    });
  }
}
