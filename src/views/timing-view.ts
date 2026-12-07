/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * Timing tab: PTP grandmasters and every clock the TAP daemon hears (its built-in
 * apk-ptp sniffer, or apk-ptp over MQTT), from GET /api/aoip/multicast. Grandmasters lead as
 * chips, one per network/domain; the clock table follows. Theme colours are the
 * pipeline graph's --pg-* tokens (the container carries .rc-pipeline-graph).
 *
 * Always shown (user, 2026-12-07: "this clock selector should go"): NTP (status and config,
 * GET /api/ntp), PTP events (what changed: leaders, clocks heard / gone, contested) and PTP − NTP
 * (each leader's time against this host's NTP clock, plotted). A PTP-RX module per clock heard and
 * an NTP-RX module for what NTP receives (user, 2026-12-07: "PTP-RX modules … one per clock", "one
 * for NTP-RX module as well"). No PTP on the wire is silence: no fault colour, no empty headings, no plot.
 */

import { shownEvery } from '../modules/visible-loop';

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
  private seenGms = new Map<string, any>();
  private seenClocks = new Map<string, any>();
  /** Runtime prompt (pg-fix styles) when the sniffer needs something only the user can grant. */
  private fixEl: HTMLElement | null = null;
  private fixDismissed = new Set<string>();
  private opts = { ntp: true, events: true, offset: true };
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
      `<section class="wbs-mod tm-mod ${cls}"><div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span></span></div><div class="wbs-mod-does">${does}</div>${body}</section>`;
    this.el.innerHTML = `
      <div class="wbs-bay tm-timing">
        <!-- Only modules (docs/MODULE-CONTRACT.md): NTP-RX and NTP, PTP and a PTP-RX per clock, PTP − NTP, the event log -->
        <div class="tm-rx-set" id="tmNtpRx"></div>
        ${mod('tm-mod-ntp', 'NTP', '<div class="tm-left" id="tmNtp"></div>')}
        ${mod('tm-mod-ptp', 'PTP', '<span id="tmStatus" hidden></span><div id="tmPtp"></div>')}
        <div class="tm-rx-set" id="tmRx"></div>
        ${mod('', 'PTP − NTP', '<div id="tmOffset"></div>')}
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
    this.drawOffset();
    this.drawEvents();
    this.drawNtp();
    if (this.el.offsetParent) this.syncFix();
  }

  private static gmKey(c: any): string {
    return `${ptpName(c)} · ${portOf(c)} · ${c.network} · ${c.identity}`;
  }

  /** Sample every leader's PTP − NTP, whether or not the plot is showing. */
  private recordOffsets(): void {
    const t = Date.now() / 1000;
    for (const g of this.ptp?.grandmasters ?? []) {
      const v = g.ptp_offset?.ptp_minus_ntp_ns;
      if (typeof v !== 'number') continue;
      const k = TimingView.gmKey(g);
      const h = this.offsets.get(k) ?? [];
      h.push({ t, v });
      if (h.length > OFFSET_KEEP) h.shift();
      this.offsets.set(k, h);
    }
  }

  /** One row per leader: the latest value and a plot of the last 10 minutes. Nothing at all without PTP. */
  private drawOffset(): void {
    const host = this.el.querySelector('#tmOffset') as HTMLElement | null;
    if (!host) return;
    const live = new Set((this.ptp?.grandmasters ?? []).map((g: any) => TimingView.gmKey(g)));
    const rows = [...this.offsets].filter(([k, h]) => live.has(k) && h.length > 1);
    if (!this.opts.offset || !rows.length) { host.innerHTML = ''; return; }
    host.innerHTML = `
      <div class="tm-head">PTP − NTP</div>
      ${rows.map(([k, h], i) => {
        const g = (this.ptp.grandmasters as any[]).find((x) => TimingView.gmKey(x) === k);
        const o = g?.ptp_offset ?? {};
        return `
        <div class="tm-off-row tm-shade"${this.shade(g?.identity)} title="Leader time minus this machine's NTP clock, plus a few µs of network delay${o.utc_offset_applied ? '' : '\nTAI→UTC offset not announced: the figure includes it'}">
          <div class="tm-off-name">${esc(ptpName(g))} · ${esc(portOf(g) || g.network)}<br><span>GM ${esc(g.identity)}</span></div>
          <div class="tm-off-val">${fmtNs(h[h.length - 1].v)}${o.spread_ns != null ? `<span>± ${fmtNs(o.spread_ns).slice(1)}</span>` : ''}</div>
          <canvas class="tm-off-plot" id="tmOffPlot${i}" height="54"></canvas>
          <canvas class="tm-off-hist" id="tmOffHist${i}" height="64" title="How often each offset came up (the last 10 minutes): 0 in the middle, − left, + right${o.ptp_timescale === false ? '\nThis leader is not on the PTP timescale: offsets about its own mean' : ''}"></canvas>
        </div>`;
      }).join('')}`;
    rows.forEach(([k, h], i) => {
      this.plot(host.querySelector(`#tmOffPlot${i}`) as HTMLCanvasElement, h);
      const g = (this.ptp.grandmasters as any[]).find((x) => TimingView.gmKey(x) === k);
      this.histogram(host.querySelector(`#tmOffHist${i}`) as HTMLCanvasElement, h, g?.ptp_offset?.ptp_timescale === false);
    });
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
  private drawNtp(): void {
    const host = this.el.querySelector('#tmNtp') as HTMLElement | null;
    if (!host) return;
    const n = this.ntp;
    this.drawNtpRx(n);
    if (!this.opts.ntp || !n) { host.innerHTML = ''; return; }
    const st = n.status ?? {};
    const cell = (k: string, v: unknown) => (v != null && v !== '' ? `<div><span>${k}</span>${esc(v)}</div>` : '');
    // received, then the configuration, then the fallbacks (user, 2026-12-03)
    const list = (keep: (k: string) => boolean) => Object.entries(n.servers ?? {}).filter(([k, v]) => keep(k) && Array.isArray(v) && v.length)
      .map(([k, v]) => cell(k, (v as string[]).join(' '))).join('');
    const servers = list((k) => k !== 'fallback');
    const fallback = list((k) => k === 'fallback');
    host.innerHTML = `
      <div class="tm-head">NTP</div>
      <div class="pg-status"><span class="pg-chip pg-chip-${n.synchronized ? 'on' : 'off'}"><i></i>${n.synchronized ? 'synchronized' : n.enabled ? 'not synchronized' : 'NTP off'}</span><span class="pg-iface">${esc(n.daemon)}${n.timezone ? ` · ${esc(n.timezone)}` : ''}${n.nrc ? ' · NRC' : ''}</span>${n.fix ? `<button type="button" class="pg-fix-open" data-ntp-fix title="${esc(n.fix.title)}">${n.nrc ? 'Poll every 45 s…' : 'Use NRC time…'}</button>` : ''}</div>
      <div class="tm-kv">
        ${cell('server', st.server)}${cell('stratum', st.stratum)}${cell('offset', st.offset)}${cell('delay', st.delay)}
        ${cell('jitter', st.jitter)}${cell('poll', st.poll_interval)}${cell('root distance', st.root_distance)}${cell('leap', st.leap)}
        ${cell('frequency', st.frequency)}${cell('packets', st.packets)}
      </div>
      ${this.ntpLog(n)}
      <div class="tm-head">NTP CONFIG</div>
      <div class="tm-kv">${servers}${cell('poll min', n.poll_min)}${cell('poll max', n.poll_max)}${cell('root distance max', n.root_distance_max)}</div>
      ${(n.config ?? []).map((f: any) => `
        <div class="tm-conf"><div class="tm-conf-file">${esc(f.file)}</div><pre>${esc((f.lines ?? []).join('\n') || '(defaults: nothing set)')}</pre></div>`).join('')}
      ${fallback ? `<div class="tm-head">FALLBACK</div><div class="tm-kv">${fallback}</div>` : ''}`;
  }

  /** The NTP-RX module (user, 2026-12-07: "one for NTP-RX module as well"): the server this machine takes its time
   *  from and what came back, SYNC lit while the clock is synchronized. */
  private drawNtpRx(n: any): void {
    const host = this.el.querySelector('#tmNtpRx') as HTMLElement | null;
    if (!host) return;
    if (!n) { host.innerHTML = ''; return; }
    const st = n.status ?? {};
    const last = (n.receipts ?? [])[0] ?? {};
    const row = (k: string, v: unknown) => `<div class="tm-rx-row"><span>${k}</span><b>${esc(v ?? '—')}</b></div>`;
    host.innerHTML = `
      <section class="wbs-mod tm-rx tm-rx-ntp" title="NTP-RX: the time this machine receives over NTP">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>NTP-RX</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp tm-rx-heard${n.synchronized ? ' on' : ''}"><i></i>SYNC</span>
            <span class="tm-rx-lamp${n.nrc ? ' on' : ''}" title="Time from the NRC (National Research Council Canada)"><i></i>NRC</span>
          </div>
          <div class="tm-rx-id tm-mono">${esc(st.server ?? last.server ?? '—')}</div>
          ${row('stratum', st.stratum ?? last.stratum)}${row('offset', st.offset ?? last.offset)}${row('delay', st.delay ?? last.delay)}
          ${row('jitter', st.jitter ?? last.jitter)}${row('poll', st.poll_interval ?? last.poll)}${row('root dist.', st.root_distance)}
          ${row('frequency', st.frequency)}${row('leap', st.leap)}${row('daemon', n.daemon)}
          ${row('received', last.t ? (last.first ? 'earlier' : hms(last.t)) : '—')}
        </div>
        <div class="wbs-mod-does">NTP-RX</div>
      </section>`;
  }

  /** Every NTP answer the clock took while the TAP watched (newest first). */
  private ntpLog(n: any): string {
    const rs: any[] = n.receipts ?? [];
    if (!rs.length) return '';
    return `
      <div class="tm-head">RECEIVED</div>
      <div class="tm-table-wrap tm-ntp-log"><table class="tm-table">
        <thead><tr><th>Time</th><th>Server</th><th>Offset</th><th>Delay</th><th>Jitter</th><th>Stratum</th><th>Poll</th></tr></thead>
        <tbody>${rs.slice(0, 100).map((r) => `
          <tr${r.first ? ' class="tm-off" title="The last answer before the TAP started watching"' : ''}>
            <td class="tm-mono">${r.first ? 'earlier' : hms(r.t)}</td><td>${esc(r.server ?? '—')}</td>
            <td class="tm-num">${esc(r.offset ?? '—')}</td><td class="tm-num">${esc(r.delay ?? '—')}</td>
            <td class="tm-num">${esc(r.jitter ?? '—')}</td><td class="tm-num">${esc(r.stratum ?? '—')}</td><td>${esc(r.poll ?? '—')}</td>
          </tr>`).join('')}</tbody>
      </table></div>`;
  }

  private draw(): void {
    const host = this.el.querySelector('#tmPtp');
    const statusEl = this.el.querySelector('#tmStatus');
    if (!host || !statusEl) return;
    const p = this.ptp || {};
    const abc = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    // Keep everything ever heard; what is not reported now is drawn as gone. Alphabetical, so rows never jump.
    const keep = (seen: Map<string, any>, list: any[], key: (c: any) => string) => {
      const now = new Set<string>();
      for (const c of list) { const k = key(c); now.add(k); seen.set(k, c); }
      return [...seen].map(([k, c]) => (now.has(k) ? c : { ...c, gone: true }));
    };
    const gmKey = TimingView.gmKey;
    const clockKey = (c: any) => `${portOf(c)} · ${c.network} · ${ptpName(c)} · ${c.clock_identity}`;
    const gms: any[] = keep(this.seenGms, p.grandmasters ?? [], gmKey).sort((a, b) => abc(gmKey(a), gmKey(b)));
    const clocks: any[] = keep(this.seenClocks, p.clocks ?? [], clockKey);
    this.learnShades([...clocks.map((c) => c.clock_identity), ...gms.map((g) => g.identity)]);

    // No PTP on the wire is silence, not a fault: a grey chip and nothing below it.
    const quiet = this.online && p.listening && !clocks.length;
    const state = !this.online ? 'err' : p.listening ? (quiet ? 'off' : 'on') : 'err';
    const src = p.mode === 'passive' ? `MQTT · ${p.source || 'apk-ptp'}` : p.mode === 'apk-ptp' ? 'apk-ptp' : '224.0.1.129';
    // Offline, or an older TAP still waiting on the APK MQTT broker: point at the download.
    const getTap = !this.online || p.mode === 'passive';
    const status = !this.online
      ? 'TAP offline'
      : p.listening ? (quiet ? '' : `${src} · ${clocks.length} clock${clocks.length === 1 ? '' : 's'}${p.error ? ` · ${p.error}` : ''}`) : (p.error || 'PTP listener not running');

    const chips = gms.length
      ? gms.map((c) => {
          const contested = c.sync_health === 'contested';
          return `
            <div class="tm-gm tm-shade tm-v${c.version}${contested ? ' tm-contested' : ''}${c.gone ? ' tm-gone' : ''}"${this.shade(c.identity)} title="Grandmaster ${esc(c.identity)}${c.source_ip ? ` from ${esc(c.source_ip)}` : ''}${portOf(c) ? ` on port ${esc(portOf(c))}` : ''}${c.version === 1 ? ` (subdomain ${esc(c.domain)})` : ''}${contested ? '\nContested: more than one grandmaster on this domain and port' : ''}${c.gone ? '\nNot heard now: kept as a placeholder' : ''}">
              <div class="tm-gm-name">⏱ ${esc(ptpName(c))} · ${esc(c.network)}${c.priority1 != null ? ` · p1 ${esc(c.priority1)}` : ''}</div>
              <div class="tm-gm-id">${contested ? '⚠ contested · ' : ''}GM ${esc(c.identity)}${portOf(c) ? ` · ${esc(portOf(c))}` : ''}</div>
            </div>`;
        }).join('')
      : '';

    const sorted = clocks.slice().sort((a, b) => abc(clockKey(a), clockKey(b)));
    const rows = sorted.map((c) => `
      <tr class="tm-shade${c.online === false || c.gone ? ' tm-off' : ''}${c.gone ? ' tm-gone' : ''}${c.sync_health === 'contested' ? ' tm-row-contested' : ''}"${this.shade(c.clock_identity)}>
        <td>${c.is_grandmaster ? '<b class="tm-gm-tag">GM</b>' : ''}</td>
        <td class="tm-mono">${esc(c.clock_identity)}</td>
        <td>${esc(c.vendor || '—')}</td>
        <td>${esc(ptpName(c))}</td>
        <td>${esc(c.network)}</td>
        <td class="tm-mono">${esc(portOf(c) || '—')}</td>
        <td class="tm-num">${esc(c.priority1 ?? '—')} / ${esc(c.priority2 ?? '—')}</td>
        <td class="tm-num">${esc(c.clock_class ?? '—')}</td>
        <td>${esc(c.clock_accuracy || '—')}</td>
        <td>${esc(c.time_source || '—')}</td>
        <td>${esc(c.sync_health || '—')}</td>
        <td>${c.gone ? 'gone' : esc(c.last_seen_text || (c.age_s != null ? `${Math.round(c.age_s)} s ago` : '—'))}</td>
      </tr>`).join('');

    statusEl.innerHTML = `<span class="pg-chip pg-chip-${state}"><i></i>PTP</span><span class="pg-iface">${esc(status)}${getTap ? `${status ? ' · ' : ''}<a href="${TAP_DOWNLOAD}" target="_blank" rel="noopener">${this.online ? 'update' : 'download'} the Ward-Beck Audio Tap</a> to hear PTP clocks` : ''}</span>${p.fix && this.online ? '<button type="button" class="pg-fix-open" data-fix-open>Fix…</button>' : ''}`;
    host.innerHTML = `
      ${gms.length ? `<div class="tm-head">GRANDMASTERS</div>
      <div class="tm-gms">${chips}</div>` : ''}
      ${clocks.length ? `
      <div class="tm-head">CLOCKS</div>
      <div class="tm-table-wrap"><table class="tm-table">
        <thead><tr><th></th><th>Identity</th><th>Vendor</th><th>PTP</th><th>Network</th><th>Port</th><th>P1 / P2</th><th>Class</th><th>Accuracy</th><th>Time source</th><th>Health</th><th>Seen</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>` : ''}`;
    this.drawRx(sorted);
  }

  /** A PTP-RX module per clock heard (user, 2026-12-07: "PTP-RX modules … one per clock"): its shade down the side,
   *  GM lit while it leads, HEARD while it is heard; what it says about itself under them. */
  private drawRx(clocks: any[]): void {
    const host = this.el.querySelector('#tmRx') as HTMLElement | null;
    if (!host) return;
    const row = (k: string, v: unknown, mono = false) => `<div class="tm-rx-row"><span>${k}</span><b${mono ? ' class="tm-mono"' : ''}>${esc(v ?? '—')}</b></div>`;
    host.innerHTML = clocks.map((c) => {
      const id = String(c.clock_identity ?? '');
      const heard = !c.gone && c.online !== false;
      return `
      <section class="wbs-mod tm-rx tm-shade${heard ? '' : ' tm-gone'}"${this.shade(id)} title="${esc(`PTP-RX: clock ${id}${c.vendor ? ` (${c.vendor})` : ''} on ${ptpName(c)}${portOf(c) ? `, port ${portOf(c)}` : ''}`)}">
        <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>PTP-RX</span></div>
        <div class="tm-rx-face">
          <div class="tm-rx-lamps">
            <span class="tm-rx-lamp${c.is_grandmaster && heard ? ' on' : ''}"><i></i>GM</span>
            <span class="tm-rx-lamp tm-rx-heard${heard ? ' on' : ''}"><i></i>HEARD</span>
          </div>
          <div class="tm-rx-id tm-mono">${esc(id.slice(0, 11))}<br>${esc(id.slice(12))}</div>
          ${row('vendor', c.vendor || '—')}${row('PTP', ptpName(c))}${row('network', c.network)}${row('port', portOf(c) || '—', true)}
          ${row('P1 / P2', `${c.priority1 ?? '—'} / ${c.priority2 ?? '—'}`)}${row('class', c.clock_class ?? '—')}${row('accuracy', c.clock_accuracy || '—')}
          ${row('source', c.time_source || '—')}${row('health', c.sync_health || '—')}
          ${row('seen', c.gone ? 'gone' : c.last_seen_text || (c.age_s != null ? `${Math.round(c.age_s)} s ago` : '—'))}
        </div>
        <div class="wbs-mod-does">PTP-RX</div>
      </section>`;
    }).join('');
  }
}
