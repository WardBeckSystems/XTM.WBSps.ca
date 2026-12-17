/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Discovery view: the face of the flow discovery engine of the TAP (GET / POST /api/discovery).
 *
 * Why: the user asked for it (user, 2026-12-08: "the RAV2SAP here should be a whole page that announces the streams it
 * has created and the tone generators … also the conversion of making announcements of things it found").
 * Why a separate file: this file holds the Discovery and RAV2SAP tabs and hosts the NMOS, EMBER+, SNMP, ST 2138,
 * MIDI and OSC tabs. app.ts uses it.
 *
 * The view has two tabs of its own:
 * - DISCOVERY: what the TAP found (WILD), and the SDP of the clicked flow.
 * - RAV2SAP: what the TAP announces. This is the streams that it made (CREATED families), its tone generators (TONES
 *   families), the found streams that it announces again (WRAPPED) and the WRAP module (AUTO, paste, import / export).
 *   The SAP and RAV lamps are lit while the flow is on the wire. The tab also shows the SDP of the clicked flow.
 *
 * The racks:
 * - WILD: each stream and device that the TAP hears: SAP, RAVENNA (SDP by RTSP), NMOS, Dante.
 *   → wraps a stream (it announces the stream on the other side, as RAVENNA-2-SAP does).
 *   W = the TAP waits for the SAP time-out. A = this TAP announces it.
 * - MINE: the transmitters of this TAP (native and ipMXL-67-30-gst). A row is lit while it sends.
 * - WRAPPED: pseudo devices. The SAP, RAV and NMOS keys glow while the TAP announces them (NMOS: the read-only IS-04
 *   node of the TAP on :9012). A pasted SDP or an rtsp:// URL makes a new one. The AUTO keys translate all streams
 *   (RAV→SAP, SAP→RAV, new → both). Import and export use .r2s lists.
 *
 * A click on a row shows its SDP. RX on a WILD row lists the RX 1 … 16 lines of the router (product audit 2026-12-10:
 * a found stream into a receiver in two clicks). The picked line receives the stream (the RX-8 of the router). It uses
 * the announced name when the receiver pickers list it. If not, it uses the SDP.
 * The theme colours are the --pg-* tokens of the pipeline graph.
 */

import { registerApiHover, type ApiTarget } from '../app/api-hover';
import { servedByTap, tapBase } from '../core/tap-base';

/**
 * The URL of the RAVENNA-2-SAP Converter guide v1.3 of ALC NetworX (in public/docs, not changed).
 *
 * Why: the RAV2SAP modules refer to the RAV-2-SAP of RAVENNA, in the RAVENNA green with its lettering (user,
 * 2026-12-12). The mark opens this guide. Its licence lets us copy it and give it free with its notice.
 * The source is https://www.ravenna-network.com/downloads/rav-2-sap/
 */
const RAV2SAP_URL = `${import.meta.env.BASE_URL}docs/RAVENNA-2-SAP-Guide-v1.3.pdf`;
import { isShown, putVar, shownEvery } from '../modules/visible-loop';
import { openDotMenu } from './xtm/lib/dot-select';
import { keyRefused, paintRefused, refusedOf } from './xtm/lib/refused-key';
import { Is04View } from '../../NMOS-IS-04.WBSps.ca/web';
import { Is05View } from '../../NMOS-IS-05.WBSps.ca/web';
import { Is07View } from '../../NMOS-IS-07.WBSps.ca/web';
import { Is12View } from '../../NMOS-IS-12.WBSps.ca/web';
import { Bcp008View } from '../../NMOS-BCP-008.WBSps.ca/web';
import { EmberView } from '../../Ember-Plus.WBSps.ca/web';
import { SnmpView } from '../../SNMP.WBSps.ca/web';
import { MidiView } from '../../MIDI.WBSps.ca/web';
import { St2138View } from '../../SMPTE-ST2138.WBSps.ca/web';
import { OscView } from '../../OSC.WBSps.ca/web';

/** The address of the TAP. */
const DAEMON = tapBase();

/**
 * The receivers of the router, as the RX key on a WILD row needs them (WebRouter rxLineList / receiveFound).
 *
 * Why: the view must not import the router. The router puts this object on window.xtmWebRouter.
 */
interface RxLines {
  rxLineList(): { n: number; name: string; busy: boolean; ref: string }[];
  receiveFound(n: number, name: string, sdp: string): string | null;
}
/** Gives the router's receivers, or null when the router is not loaded. */
const rxHost = (): RxLines | null => (window as unknown as { xtmWebRouter?: RxLines | null }).xtmWebRouter ?? null;
/** The poll interval of /api/discovery, in ms. */
const POLL_MS = 2000;
/** The download page of the TAP. Why: the view shows this link when the TAP does not answer. */
const TAP_DOWNLOAD = 'https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';

/** Escapes text for HTML. Why: names and SDPs come from the network and go into innerHTML. */
const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The short pill text of each protocol. */
const PILL: Record<string, string> = { sap: 'SAP', ravenna: 'RAV', nmos: 'NMOS', dante: 'DANTE' };

/** Gives "8 ch 48k · 1 ms" from the facts of a row. It leaves out the empty parts. Why: each label shows the format. */
const fmt = (r: any) => {
  const k = r.sample_rate ? `${+(r.sample_rate / 1000).toFixed(2)}k` : '';
  const ch = r.channels ? `${r.channels} ch` : '';
  const pt = r.ptime ? `${r.ptime} ms` : '';
  return [[ch, k].filter(Boolean).join(' '), pt].filter(Boolean).join(' · ');
};
/**
 * Gives a hue (0…359) from a text.
 *
 * Why: the label colours show the groups at a glance:
 * - the background: the first 10 letters of the name (one family of streams, one colour),
 * - the left edge: the channel count,
 * - the right edge: the sample rate,
 * - the top edge: the multicast group,
 * - the bottom edge: the packet rate (ptime).
 */
const hueOf = (t: string) => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
/** The fixed hue of each usual channel count. */
const CH_HUE: Record<number, number> = { 1: 0, 2: 210, 4: 130, 8: 35, 16: 280, 32: 175, 64: 320 };
/** The fixed hue of each usual ptime, in ms. */
const PT_HUE: Record<number, number> = { 0.125: 0, 0.25: 90, 0.333: 150, 1: 200, 4: 300 };
/** The fixed hue of each usual sample rate, in Hz. */
const RATE_HUE: Record<number, number> = { 44100: 50, 48000: 200, 88200: 100, 96000: 340, 192000: 260 };
/** Gives the style attribute with the label colours of a row. Why: see hueOf. */
const tint = (r: any) => {
  const name = String(r.name ?? '').replace(/^\W+/, '').slice(0, 10).toLowerCase();
  const ch = CH_HUE[+r.channels] ?? (r.channels ? hueOf(String(r.channels)) : null);
  const rate = RATE_HUE[+r.sample_rate] ?? (r.sample_rate ? hueOf(String(r.sample_rate)) : null);
  // Use the multicast group (its first three octets) and the packet rate (ptime).
  const grp = r.multicast_ip ? String(r.multicast_ip).split('.').slice(0, 3).join('.') : '';
  const pt = r.ptime ? PT_HUE[+r.ptime] ?? hueOf(String(r.ptime)) : null;
  return ` style="--dv-name-hue:${hueOf(name)}${ch !== null ? `;--dv-ch-hue:${ch}` : ''}${rate !== null ? `;--dv-rate-hue:${rate}` : ''}${grp ? `;--dv-grp-hue:${hueOf(grp)}` : ''}${pt !== null ? `;--dv-pt-hue:${pt}` : ''}"`;
};
/** Gives "ip:port" of a row, or an empty string. Why: the SDP column shows it for a MINE row. */
const addr = (r: any) => (r.multicast_ip ? `${r.multicast_ip}${r.port ? `:${r.port}` : ''}` : '');
/** Gives the small line of a label under the bold name: the format, then a note. Why: the user does not want the address or port (user: "we dont need IP"). */
const misc = (r: any, _ip?: unknown, note = '') =>
  [fmt(r)].filter(Boolean).map((t) => `<span class="dv-sub">${esc(String(t))}</span>`).join('') + note;

/**
 * The view of the Discovery tabs.
 *
 * Why: the user must see, wrap and announce the flows on the network.
 */
export class DiscoveryView {
  private unwatch: (() => void) | null = null;
  private d: any = null;
  private online: boolean | null = null;
  /** The row with the open SDP ("wild|key", "mine|key", "wrapped|id"). */
  private open = '';
  /** The key of the last drawn state. Why: render() skips the work when nothing changed. */
  private key = '';

  /** Keeps the host element. Why: build() draws into it later. */
  constructor(private el: HTMLElement) {}
  /** Sets the module height to the bay. Why: build() makes it, and render() calls it after each draw. */
  private fitModules: () => void = () => {};

  /** Draws the tabs, connects the events, starts the poll and builds the NMOS and other tabs. Why: app.ts calls it once. */
  build(): this {
    this.el.innerHTML = `
      <div class="routing-console-rack"><div class="rc-pipeline-graph dv-discovery">
        <div class="dv-bar">
          <div class="pg-status" id="dvStatus"></div>
        </div>
        <!-- Three modules: WILD, MINE, WRAPPED (its AUTO switches on its face). Each fits the bay's
             height and grows sideways into more columns; the bay scrolls left-right. -->
        <!-- DISCOVERY: what it found, then its SDP. RAV2SAP (a tab of its own, from the first CREATED module): what it
             announces, then the WRAP module and an SDP of its own. Each module (SAP announced, MDS found) holds 8 flows; the rack lays them out. -->
        <div class="dv-cols wbs-bay">
          <section class="dv-rack" aria-label="Sources in the wild" id="dvWild"></section>
          <section class="dv-m498 dv-sdp-col" id="dvSdpColA" aria-label="The found flow's SDP" hidden>
            <div class="dv-m498-top"><span>WBS</span><i class="dv-screw"></i><span>M9875</span></div><div class="wbs-mod-does">SAP SDP</div>
            <div class="dv-head" data-sdp-head></div>
            <pre class="dv-sdp" data-sdp></pre>
            <i class="dv-screw dv-screw-bottom"></i>
          </section>
          <section class="dv-rack" aria-label="This TAP's streams and tone generators, announced" id="dvMine"></section>
          <section class="dv-rack" aria-label="Found streams announced again (wrapped)" id="dvWrapped"></section>
          <!-- the wrap tools: AUTO and a stream pasted by hand, a module of their own -->
          <section class="dv-m498 dv-m498-tools dv-rav" id="dvTools" aria-label="Wrap">
            <div class="dv-m498-top"><span>WBS</span><i class="dv-screw"></i><a class="dv-rav-mark" href="${RAV2SAP_URL}" target="_blank" rel="noopener" title="RAVENNA-2-SAP Converter guide v1.3 (ALC NetworX; ravenna-network.com/downloads/rav-2-sap)">M9875</a></div><div class="wbs-mod-does">SAP WRAP</div>
            <div class="dv-auto" role="group" aria-label="Automatic translation">
              <span class="dv-auto-tag">AUTO</span>
              <button type="button" class="dv-key" data-auto="sap" title="Every RAVENNA session also on SAP (after 35 s, never doubled)">RAV→SAP</button>
              <button type="button" class="dv-key" data-auto="ravenna" title="Every SAP session also on RAVENNA (never doubled)">SAP→RAV</button>
              <button type="button" class="dv-key" data-auto="local" title="A new wrapped stream goes on both">NEW→BOTH</button>
            </div>
            <div class="dv-add">
              <textarea id="dvAddText" rows="3" spellcheck="false" placeholder="Paste an SDP, or rtsp://host:port/by-name/…" aria-label="SDP or RTSP URL to wrap"></textarea>
              <div class="dv-add-row">
                <button type="button" class="dv-btn" data-act="add">Wrap</button>
                <button type="button" class="dv-btn" data-act="import" title="Load an .r2s list (SDPs between ### ### ### lines)">Import</button>
                <button type="button" class="dv-btn" data-act="export" title="Save the wrapped SDPs as an .r2s list">Export</button>
                <input type="file" id="dvFile" accept=".r2s,.sdp,.txt" hidden>
              </div>
            </div>
            <i class="dv-screw dv-screw-bottom"></i>
          </section>
          <section class="dv-m498 dv-sdp-col dv-rav" id="dvSdpColB" aria-label="The announced flow's SDP" hidden>
            <div class="dv-m498-top"><span>WBS</span><i class="dv-screw"></i><a class="dv-rav-mark" href="${RAV2SAP_URL}" target="_blank" rel="noopener" title="RAVENNA-2-SAP Converter guide v1.3 (ALC NetworX; ravenna-network.com/downloads/rav-2-sap)">M9875</a></div><div class="wbs-mod-does">SAP SDP</div>
            <div class="dv-head" data-sdp-head></div>
            <pre class="dv-sdp" data-sdp></pre>
            <i class="dv-screw dv-screw-bottom"></i>
          </section>
          <!-- NMOS IS-04 and IS-05: a tab each (NMOS-IS-04.WBSps.ca/web: everything found, the NMOS toolkit;
               NMOS-IS-05.WBSps.ca/web: every sender and receiver's connection) -->
          <div class="dv-rack nmos-bay" id="dvIs04" aria-label="NMOS IS-04"></div>
          <div class="dv-rack nmos-bay" id="dvIs05" aria-label="NMOS IS-05"></div>
          <!-- NMOS IS-07: a tab of its own (NMOS-IS-07.WBSps.ca/web: every lamp and key a tally event) -->
          <section class="dv-rack" id="dvIs07" aria-label="NMOS IS-07 tallies"></section>
          <!-- NMOS IS-12: a tab of its own (NMOS-IS-12.WBSps.ca/web: every module an IS-12 device, and a controller) -->
          <div class="dv-rack is12-bay" id="dvIs12" aria-label="NMOS IS-12"></div>
          <!-- NMOS BCP-008: a tab of its own (NMOS-BCP-008.WBSps.ca/web: traffic-light status, GENERATOR and MONITOR) -->
          <div class="dv-rack b8-bay" id="dvBcp008" aria-label="NMOS BCP-008"></div>
          <!-- EMBER+: a tab of its own (Ember-Plus.WBSps.ca/web: the WBS Ember tree, an Ember+ viewer and tester) -->
          <div class="dv-rack em-bay" id="dvEmber" aria-label="EMBER+"></div>
          <!-- SNMP: a tab of its own (SNMP.WBSps.ca/web: the MIBs received, a module each, and the TAP's agent; an
               install option of the TAP) -->
          <div class="dv-rack snmp-bay" id="dvSnmp" aria-label="SNMP"></div>
          <!-- SMPTE ST 2138 (Catena): a tab of its own (SMPTE-ST2138.WBSps.ca/web: every module a device in a slot, the
               TAP's test tool at /ST2138) -->
          <div class="dv-rack st2138-bay" id="dvSt2138" aria-label="SMPTE ST 2138"></div>
          <!-- MIDI: a tab of CONTROL (MIDI.WBSps.ca/web: the TAP's MIDI layer, CC or HUI, and the MIDI ANALYZER) -->
          <div class="dv-rack midi-bay" id="dvMidi" aria-label="MIDI"></div>
          <!-- OSC: a tab of CONTROL (OSC.WBSps.ca/web: Open Sound Control, one more protocol of the tree: the TAP's OSC
               SERVER on :9017, TRY · SEND and the MONITOR) -->
          <div class="dv-rack osc-bay" id="dvOsc" aria-label="OSC"></div>
        </div>
        <div class="dv-events" id="dvEvents"></div>
      </div></div>`;
    this.el.addEventListener('click', (e) => this.click(e));
    if (!this.hoverOn) { this.hoverOn = true; registerApiHover((el) => this.apiOf(el)); }
    // The modules take the visible height of the bay. Their tops and bottoms stay on screen.
    // #86 (a trace 2026-12-12): this fit read sizes inside each view switch (the window 'resize' that the switch sends,
    // and a watch of the style of the view), 21 forced style recalcs, 0.4 s. Now it reads only after a layout: in the
    // ResizeObserver (it reports the view when it shows and when its size changes), or one frame after a draw.
    const cols = this.el.querySelector<HTMLElement>('.dv-cols')!;
    /** Sets the height of the columns from the height of the view. Why: called only where the layout is done. */
    const measure = () => {
      const h = this.el.clientHeight;
      if (!h) return;
      const room = h - (cols.getBoundingClientRect().top - this.el.getBoundingClientRect().top + this.el.scrollTop) - 14;
      putVar(cols, '--dv-h', `${Math.max(260, room)}px`);
    };
    let raf = 0;
    // After a draw: one frame later, and only when the view shows (isShown reads no layout).
    this.fitModules = () => { if (!raf && isShown(this.el)) raf = requestAnimationFrame(() => { raf = 0; measure(); }); };
    new ResizeObserver(measure).observe(this.el);
    this.el.querySelector<HTMLInputElement>('#dvFile')!.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (f) this.post({ import: await f.text() });
      (e.target as HTMLInputElement).value = '';
    });
    // Poll only while the view is on screen (lazy fast load: no poll at the start).
    this.unwatch = shownEvery(this.el, POLL_MS, () => this.poll());
    new Is04View(this.el.querySelector<HTMLElement>('#dvIs04')!).build();
    new Is05View(this.el.querySelector<HTMLElement>('#dvIs05')!).build();
    new Is07View(this.el.querySelector<HTMLElement>('#dvIs07')!).build();
    new Is12View(this.el.querySelector<HTMLElement>('#dvIs12')!).build();
    new Bcp008View(this.el.querySelector<HTMLElement>('#dvBcp008')!).build();
    new EmberView(this.el.querySelector<HTMLElement>('#dvEmber')!).build();
    new SnmpView(this.el.querySelector<HTMLElement>('#dvSnmp')!).build();
    new St2138View(this.el.querySelector<HTMLElement>('#dvSt2138')!).build();
    new MidiView(this.el.querySelector<HTMLElement>('#dvMidi')!).build();
    new OscView(this.el.querySelector<HTMLElement>('#dvOsc')!).build();
    return this;
  }

  /** True after the API hover is registered. Why: build() must register it only once. */
  private hoverOn = false;

  /** Gives the Audio Tap API of a Discovery control. Why: a resting pointer opens a card with it (src/app/api-hover.ts). */
  private apiOf(el: Element): ApiTarget | null {
    const h = el as HTMLElement, d = h.dataset;
    const ours = d.auto || d.wrap || d.ann || d.rm || d.act || d.row || h.id === 'dvAddText';
    if (!ours || !this.el.contains(h)) return null;
    const foot = h.closest('.dv-m498')?.querySelector<HTMLElement>('.wbs-mod-does');
    // (a foot in two halves, src/modules/foot-title.ts, keeps its words in data-does)
    const mod = ((foot?.classList.contains('does-split') && foot.dataset.does) || foot?.textContent || '').trim();
    const module = `Discovery${mod ? ` · ${mod}` : ''}`;
    const does = "The Audio Tap's flow discovery: SAP, RAVENNA, NMOS and Dante heard; a stream wrapped onto the other side (like RAVENNA-2-SAP)";
    const D = this.d ?? {};
    const post = (control: string, value: string, range: string, body: Record<string, unknown>, read: string): ApiTarget =>
      ({ module, does, control, value, range, method: 'POST', path: '/api/discovery', body, read: `/api/discovery → ${read}` });
    const wrapped = (id: string) => (D.wrapped ?? []).find((x: any) => x.id === id);
    if (d.auto) {
      const on = !!D.auto?.[d.auto];
      return post(`AUTO ${h.textContent?.trim()}`, on ? 'on' : 'off', 'true | false', { auto: { [d.auto]: !on } }, `auto.${d.auto}`);
    }
    if (d.wrap) {
      const w = (D.wild ?? []).find((x: any) => x.key === d.wrap);
      return post('WRAP →', w?.name ?? d.wrap, `announce it on ${w?.protocol === 'sap' ? 'RAVENNA' : 'SAP'} (never a double)`, { wrap: { from: d.wrap } }, 'wrapped[].from');
    }
    if (d.ann) {
      const [id, side] = d.ann.split('|');
      const w = wrapped(id);
      const live = w?.[`on_${side}`];
      return post(`${w?.name ?? id} on ${PILL[side] ?? side.toUpperCase()}`, live ? 'on the wire' : w?.[side] ? 'held back (a double)' : 'off', 'true | false',
        { id, [side]: !w?.[side] }, `wrapped[id = ${id}].${side}, on_${side}`);
    }
    if (d.rm) return post('REMOVE', wrapped(d.rm)?.name ?? d.rm, 'removes the wrapped stream (withdrawn first)', { id: d.rm, remove: true }, 'wrapped[]');
    if (d.act === 'add' || h.id === 'dvAddText') {
      const v = this.el.querySelector<HTMLTextAreaElement>('#dvAddText')?.value.trim() ?? '';
      return post('WRAP', v ? `${v.slice(0, 40)}${v.length > 40 ? '…' : ''}` : 'nothing pasted', 'an SDP, or an rtsp:// URL (its SDP is fetched by DESCRIBE)',
        { wrap: v.startsWith('rtsp://') ? { rtsp: v } : { sdp: v || '<the SDP>' } }, 'wrapped[]');
    }
    if (d.act === 'import') return post('IMPORT', `${(D.wrapped ?? []).length} wrapped`, 'an .r2s list: SDPs between ### ### ### lines (doubles skipped)', { import: '<.r2s text>' }, 'wrapped[]');
    if (d.act === 'export') {
      return { module, does, control: 'EXPORT', value: `${(D.wrapped ?? []).length} wrapped`, range: 'saves wrapped.r2s', method: 'GET', path: '/api/discovery/export', read: '/api/discovery/export → r2s' };
    }
    if (d.row) {
      const [col, key] = d.row.split(/\|(.*)/s);
      const list = col === 'wild' ? D.wild : col === 'mine' ? D.mine : D.wrapped;
      const r = (list ?? []).find((x: any) => (col === 'wrapped' ? x.id : x.key) === key);
      const live = col === 'wild' ? !!r?.multicast_ip : col === 'mine' ? !!r?.running : !!(r?.on_sap || r?.on_ravenna || r?.on_nmos);
      return { module, does, control: r?.name ?? key, value: [live ? 'live' : 'quiet', fmt(r ?? {})].filter(Boolean).join(' · '), method: 'LOCAL',
        path: 'click shows its SDP beside the buckets', read: `/api/discovery → ${col}[].${col === 'mine' ? 'running' : 'sdp'}` };
    }
    return null;
  }

  /** Stops the poll. Why: the view must not load the TAP after it closes. */
  destroy(): void {
    this.unwatch?.();
    this.unwatch = null;
  }

  /** Gets the discovery state from the TAP. Why: the racks are live. */
  private poll(): void {
    fetch(`${DAEMON}/api/discovery`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { this.online = true; this.d = d; this.render(); })
      .catch(() => { this.online = false; this.d = null; this.render(); });
  }

  /**
   * Sends a change to the TAP and draws the answer.
   *
   * - `key`: the selector of the key that sent it. When TEST MODE is off, the Tap refuses a new wrap or a side switched
   *   on with 409, and that key shows the yellow dot alarm (Tap #10).
   *
   * Why: each key and the WRAP module change the state.
   */
  private post(body: unknown, key?: string): void {
    fetch(`${DAEMON}/api/discovery`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => [r.status, await r.json()] as const)
      .then(([code, d]) => {
        const why = refusedOf(code, d);
        if (why) {
          // The key says it (less is more): no second line in the status.
          if (key) keyRefused(this.el, key, why);
          else this.status(`Refused: ${why}`, true);
          return;
        }
        if (d?.error) { this.status(d.error, true); return; }
        this.d = d;
        this.key = '';
        this.render();
      })
      .catch((err) => this.status(String(err), true));
  }

  /** Writes the status line. Why: the user must see the counts and the errors. */
  private status(msg: string, bad = false): void {
    const s = this.el.querySelector<HTMLElement>('#dvStatus');
    if (s) { s.textContent = msg; s.classList.toggle('dv-bad', bad); }
  }

  /** Handles a click on a key or a row. Why: each click becomes one command or opens one SDP. */
  private click(e: Event): void {
    const t = e.target as HTMLElement;
    // RX on a WILD row: click 1 shows the router lines in the red list. Click 2 picks the line that receives the stream.
    // When a line takes it, the key shows that line (RX n, lit). With no router or no SDP, the key stays unlit.
    const rx = t.closest<HTMLElement>('[data-rx-to]');
    if (rx) {
      const w = (this.d?.wild ?? []).find((x: any) => x.key === rx.dataset.rxTo);
      const host = rxHost();
      if (!w || !host) return;
      const on = host.rxLineList().find((l) => l.ref && (l.ref === w.name || l.ref === w.sdp));
      // Show a plain list of the sixteen lines in two groups (not the families of the stream manager).
      openDotMenu(rx, host.rxLineList().map((l) => ({ value: String(l.n), group: l.n < 8 ? 'RX 1 – 8' : 'RX 9 – 16', label: `RX ${l.n + 1}${l.busy ? ` ${l.name}` : ''}`, title: l.busy ? `RX ${l.n + 1} receives ${l.name}: picked, it takes this one instead` : `RX ${l.n + 1}: free` })),
        on ? String(on.n) : '', (v) => { host.receiveFound(+v, String(w.name ?? ''), String(w.sdp ?? '')); this.key = ''; this.render(); }, rx, `Receive ${w.name} on`);
      return;
    }
    const auto = t.closest<HTMLElement>('[data-auto]');
    if (auto && this.d) { const k = auto.dataset.auto!; this.post({ auto: { [k]: !this.d.auto?.[k] } }); return; }
    const wrap = t.closest<HTMLElement>('[data-wrap]');
    if (wrap) { this.post({ wrap: { from: wrap.dataset.wrap } }, `[data-wrap="${CSS.escape(wrap.dataset.wrap!)}"]`); return; }
    const ann = t.closest<HTMLElement>('[data-ann]');
    if (ann) {
      const [id, side] = ann.dataset.ann!.split('|');
      const w = (this.d?.wrapped ?? []).find((x: any) => x.id === id);
      if (w) this.post({ id, [side]: !w[side] }, `[data-ann="${CSS.escape(ann.dataset.ann!)}"]`);
      return;
    }
    const rm = t.closest<HTMLElement>('[data-rm]');
    if (rm) { this.post({ id: rm.dataset.rm, remove: true }); return; }
    const act = t.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'add') {
      const box = this.el.querySelector<HTMLTextAreaElement>('#dvAddText')!;
      const v = box.value.trim();
      if (!v) return;
      this.post({ wrap: v.startsWith('rtsp://') ? { rtsp: v } : { sdp: v } }, '[data-act="add"]');
      box.value = '';
      return;
    }
    if (act === 'import') { this.el.querySelector<HTMLInputElement>('#dvFile')!.click(); return; }
    if (act === 'export') {
      fetch(`${DAEMON}/api/discovery/export`).then((r) => r.json()).then((d) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([d.r2s ?? ''], { type: 'text/plain' }));
        a.download = 'wrapped.r2s';
        a.click();
        URL.revokeObjectURL(a.href);
      });
      return;
    }
    const row = t.closest<HTMLElement>('[data-row]');
    if (row) { this.open = this.open === row.dataset.row ? '' : row.dataset.row!; this.key = ''; this.render(); }
  }

  /** Draws the racks, the SDP columns and the events from the state. Why: the poll and each post call it. */
  private render(): void {
    if (this.online === false) {
      this.status('');
      const s = this.el.querySelector<HTMLElement>('#dvStatus');
      // A page that a Tap served has the Tap: offline means stopped, so no download link (#47).
      if (s) s.innerHTML = servedByTap() ? 'The TAP is not answering.' : `The TAP is not running on this machine. <a href="${TAP_DOWNLOAD}" target="_blank" rel="noopener">Get the Ward-Beck Audio Tap</a>`;
      for (const id of ['dvWild', 'dvMine', 'dvWrapped', 'dvEvents']) this.el.querySelector(`#${id}`)!.innerHTML = '';
      this.el.querySelectorAll<HTMLElement>('.dv-sdp-col').forEach((c) => { c.hidden = true; });
      return;
    }
    const d = this.d;
    if (!d) return;
    const key = JSON.stringify([d.wild?.map((w: any) => [w.key, w.state, w.multicast_ip, w.channels, w.error]), d.mine?.map((m: any) => [m.key, m.running, m.name]),
      d.wrapped?.map((w: any) => [w.id, w.name, w.sap, w.ravenna, w.nmos, w.on_sap, w.on_ravenna, w.on_nmos, w.double, w.error]), d.auto, d.events?.length, this.open, d.refused]);
    if (key === this.key) return;
    this.key = key;
    const wild: any[] = d.wild ?? [];
    const streams = wild.filter((w) => w.multicast_ip).length;
    this.status(d.listening === false ? 'SAP listener could not start (another program holds port 9875?)' :
      `${wild.length} heard (${streams} streams) · ${(d.mine ?? []).filter((m: any) => m.running).length} sending · ${(d.wrapped ?? []).length} wrapped${d.dry_run ? ' · dry run: nothing announced' : ''}`, d.listening === false);
    this.el.querySelectorAll<HTMLElement>('[data-auto]').forEach((b) => {
      const on = !!d.auto?.[b.dataset.auto!];
      b.classList.toggle('dv-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const sel = (r: string) => (this.open === r ? ' dv-open' : '');
    // One module holds 8 flows (a designation strip beside 8 square lit keys). More flows make more modules.
    // rav: a module of the RAV2SAP tab (RAVENNA green, with the RAV-2-SAP mark that links to the RAVENNA guide).
    // The model number is top right (user, 2026-12-12: "these should be called SAP modules and MDS modules not M498").
    // Since 2026-12-17 the number is the port: M9875 (SAP) for what this TAP announces, M5353 (MDS) for what it found
    // (WILD). The word SAP or MDS starts the foot name.
    const m498 = (label: string, rows: string[], empty = '', first = '', rav = false, model = 'M9875') => {
      const chunks: string[][] = [];
      for (let i = 0; i < Math.max(1, rows.length); i += 8) chunks.push(rows.slice(i, i + 8));
      return chunks.map((c, i) => `<div class="dv-m498${rav ? ' dv-rav' : ''}"${i ? '' : first}>
        <div class="dv-m498-top"><span>WBS</span><i class="dv-screw"></i>${rav ? `<a class="dv-rav-mark" href="${RAV2SAP_URL}" target="_blank" rel="noopener" title="RAVENNA-2-SAP Converter guide v1.3 (ALC NetworX; ravenna-network.com/downloads/rav-2-sap)">${model}</a>` : `<span>${model}</span>`}</div><div class="wbs-mod-does">${model === 'M5353' ? 'MDS' : 'SAP'} ${label}${chunks.length > 1 ? ` ${i + 1}` : ''}</div>
        <div class="dv-m498-body">${c.length ? c.join('') : `<div class="dv-empty">${empty}</div>`}</div>
        <i class="dv-screw dv-screw-bottom"></i>
      </div>`).join('');
    };
    const KEY = '<span class="dv-sq" aria-hidden="true"></span>';
    // RX: the router lines. The key shows the line that receives this stream.
    const rxl = rxHost()?.rxLineList() ?? [];
    const rxKey = (w: any) => {
      if (!rxl.length || !String(w.sdp ?? '').trim().startsWith('v=')) return ''; // There is no router or no SDP to receive it with.
      const on = rxl.find((l) => l.ref && (l.ref === w.name || l.ref === w.sdp));
      return `<button type="button" class="dv-go dv-rx${on ? ' dv-on' : ''}" data-rx-to="${esc(w.key)}" aria-haspopup="listbox" aria-label="Receive ${esc(w.name)} on a receiver line" title="${on ? `RX ${on.n + 1} receives it` : 'Receive it on a receiver line (RX 1 … 16)'}">${on ? `RX ${on.n + 1}` : 'RX'}</button>`;
    };

    this.el.querySelector('#dvWild')!.innerHTML = m498('WILD', wild.map((w) => {
      const r = `wild|${w.key}`;
      const st = w.state ? `<span class="dv-state dv-state-${w.state}" title="${w.state === 'W' ? 'Waiting out the SAP time-out' : 'Announced by this TAP'}">${w.state}</span>` : '';
      // Show → only for a stream that the other side does not have (never a double).
      const go = w.translatable ? `<button type="button" class="dv-go" data-wrap="${esc(w.key)}" title="Wrap: announce it on ${w.protocol === 'sap' ? 'RAVENNA' : 'SAP'}">→</button>` : '';
      return `<div class="dv-row${sel(r)}${w.multicast_ip ? ' dv-live' : ''}" data-row="${esc(r)}"><span class="dv-strip"${tint(w)}>
        <span class="dv-pill dv-pill-${w.protocol}">${PILL[w.protocol] ?? w.protocol}</span>
        <span class="dv-name" title="${esc(w.name)}">${esc(w.name)}</span>${st}<span class="dv-acts">${go}${rxKey(w)}</span>
        ${misc(w, undefined, w.error ? `<b class="dv-sub dv-err">${esc(w.error)}</b>` : '')}
      </span>${KEY}</div>`;
    }), d.listening ? 'Listening…' : '', '', false, 'M5353');

    // Put the transmitters that send first (lit). Then put the others in group order.
    const mine: any[] = [...(d.mine ?? [])].sort((a: any, b: any) => Number(!!b.running) - Number(!!a.running));
    // Group by family, with one or two modules for each family (user, 2026-12-04: "too much to discover … need more groups").
    // There is one row for each name. Its GStreamer twin and its doubles go into that row (GST lit when the twin sends, ×n for doubles).
    const base = (m: any) => String(m.name).replace(/\s*\(gst\)$/, '');
    const rowsOf = new Map<string, any[]>();
    for (const m of mine) { const k = base(m); rowsOf.set(k, [...(rowsOf.get(k) ?? []), m]); }
    const mineHtml = ([name, all]: [string, any[]]) => {
      const m = all.find((x) => x.engine !== 'gst') ?? all[0];
      const gst = all.filter((x) => x.engine === 'gst');
      const n = all.length - gst.length;
      const on = all.some((x) => x.running);
      const r = `mine|${m.key}`;
      // The TAP announces its own flows while they send. SAP and RAV are lamps, not keys.
      const lamp = (side: string, label: string) => {
        const lit = all.some((x) => x[side]);
        return `<span class="dv-key dv-lamp${lit ? ' dv-on' : ''}" title="${lit ? `On ${label}` : `Not on ${label}: not sending`}">${label}</span>`;
      };
      return `<div class="dv-row${sel(r)}${on ? ' dv-live' : ''}" data-row="${esc(r)}" aria-label="${esc(name)} ${on ? 'sending' : 'off'}"><span class="dv-strip"${tint(m)}>
        <span class="dv-name" title="${esc(name)}">${esc(name)}</span>${n > 1 ? `<b class="dv-dup" title="${n} transmitters of this name">×${n}</b>` : ''}${gst.length ? `<b class="dv-gst${gst.some((x) => x.running) ? ' dv-on' : ''}" title="A GStreamer twin too">GST</b>` : ''}
        <span class="dv-keys">${lamp('sap', 'SAP')}${lamp('ravenna', 'RAV')}</span>
        ${misc(m, undefined, m.error ? `<b class="dv-sub dv-err">${esc(m.error)}</b>` : '')}
      </span>${KEY}</div>`;
    };
    // Put the streams that the TAP made first. Then put its tone generators (TONES: what the generators send).
    // The id of the flow tells the family of the spitters first. Then the name does: with the numbers of today (M452S, M452F,
    // M452M) and those of a Tap from before 2026-12-17 (ABB-1, ABP-1, ABS-1). No family: CREATED.
    const FAMILIES: [string, RegExp | null, RegExp?][] = [
      ['MASTER BUS', /^Master Bus/i], ['8-CHANNEL', /^WBS 8-Channel/i], ['POD16', /^POD16/i], ['CREATED', null],
      ['BIT SPITTERS', /^(Bit Spitter|ABB-1|ABP-1|ABS-1 Bit|M452[SM])/i, /^wbs-flow-bit-spitter/], ['BATCH', /^(Batch\b|ABS-1 Batch|M452F)/i, /^wbs-flow-batch/],
      ['POD-33', /^POD-33/i], ['LTC', /^LTC\b/i],
    ];
    const familyOf = ([name, all]: [string, any[]]): string =>
      (FAMILIES.find(([, , id]) => id?.test(String(all[0].key))) ?? FAMILIES.find(([, re]) => re?.test(name)))?.[0] ?? 'CREATED';
    const TONES = new Set(['BIT SPITTERS', 'BATCH', 'POD-33', 'LTC']);
    const fam = new Map<string, [string, any[]][]>();
    for (const e of rowsOf) { const f = familyOf(e); fam.set(f, [...(fam.get(f) ?? []), e]); }
    // The RAV2SAP tab starts here (rack-ratio.ts: data-rack-break="page", named by data-rack-group).
    const tab = ' data-rack-break="page" data-rack-group="RAV2SAP"';
    this.el.querySelector('#dvMine')!.innerHTML = FAMILIES.filter(([f]) => fam.has(f))
      .map(([f], i) => m498(TONES.has(f) ? `TONES · ${f}` : f, fam.get(f)!.map(mineHtml), '', i ? '' : tab, true)).join('')
      || m498('CREATED', [], 'Nothing sending', tab, true);

    const wrapped: any[] = d.wrapped ?? [];
    this.el.querySelector('#dvWrapped')!.innerHTML = m498('WRAPPED', wrapped.map((w) => {
      const r = `wrapped|${w.id}`;
      // Lit = on the wire. Dashed = wanted but held back (a double).
      const key = (side: string, label: string) => {
        const live = side === 'sap' ? w.on_sap : side === 'ravenna' ? w.on_ravenna : w.on_nmos;
        const held = w[side] && !live;
        return `<button type="button" class="dv-key${live ? ' dv-on' : ''}${held ? ' dv-held' : ''}" data-ann="${esc(w.id)}|${side}" aria-pressed="${w[side]}"${held && w.double ? ` title="${esc(w.double)}"` : ''}>${label}</button>`;
      };
      return `<div class="dv-row${sel(r)}${w.on_sap || w.on_ravenna || w.on_nmos ? ' dv-live' : ''}" data-row="${esc(r)}"><span class="dv-strip"${tint(w)}>
        <span class="dv-name" title="${esc(w.name)}">${esc(w.name)}</span>${w.auto ? '<span class="dv-gst">auto</span>' : ''}
        <span class="dv-keys">${key('sap', 'SAP')}${key('ravenna', 'RAV')}${key('nmos', 'NMOS')}<button type="button" class="dv-x" data-rm="${esc(w.id)}" aria-label="Remove ${esc(w.name)}">×</button></span>
        ${misc(w, undefined, (w.double ? `<b class="dv-sub dv-dup">${esc(w.double)}</b>` : '') + (w.error ? `<b class="dv-sub dv-err">${esc(w.error)}</b>` : ''))}
      </span>${KEY}</div>`;
    }), '', '', true);

    // Show the SDP of the open row.
    const [col, id] = this.open.split(/\|(.*)/s);
    const row = col === 'wild' ? wild.find((w) => w.key === id) : col === 'wrapped' ? wrapped.find((w) => w.id === id) : null;
    const mineRow = col === 'mine' ? mine.find((m) => m.key === id) : null;
    const text = row?.sdp ?? (mineRow ? `${mineRow.name}: ${addr(mineRow)} · ${fmt(mineRow)} · ${mineRow.engine} · flow ${mineRow.source_flow}` : '');
    // The SDP of a found flow goes on the DISCOVERY tab. The SDP of an announced flow goes on RAV2SAP.
    (['A', 'B'] as const).forEach((k) => {
      const c = this.el.querySelector<HTMLElement>(`#dvSdpCol${k}`)!;
      const mine = (col === 'wild') === (k === 'A');
      c.hidden = !text || !mine;
      // a found stream's SDP as a file from the TAP (GET /api/discovery/sdp/<tag>.sdp): open it in VLC / ffplay
      // (user, 2026-12-12: "the SDP writer for VLC is great"); the TAP also keeps every heard SAP session in its sdp/ folder
      const url = col === 'wild' && (row as any)?.sdp_url ? `${DAEMON}${(row as any).sdp_url}` : '';
      c.querySelector('[data-sdp-head]')!.innerHTML = `SDP · ${esc(String(row?.name ?? mineRow?.name ?? ''))}`
        + (url ? ` <a class="dv-sdp-file" href="${esc(url)}" download title="This SDP as a .sdp file: open it in VLC (Media ▸ Open File) or ffplay to listen">.sdp</a>` : '');
      c.querySelector('[data-sdp]')!.textContent = text && mine ? String(text).replace(/\r/g, '') : '';
    });

    this.fitModules();
    const ev: any[] = d.events ?? [];
    this.el.querySelector('#dvEvents')!.innerHTML = ev.slice(-30).reverse().map((e) =>
      `<div class="dv-ev"><span class="dv-ev-t">${new Date(e.t * 1000).toLocaleTimeString([], { hour12: false })}</span>${esc(e.msg)}</div>`).join('');
    // TEST MODE (Tap #10): the refused keys keep their yellow alarm until the Tap refuses nothing.
    paintRefused(this.el, d.refused ?? null);
  }
}
