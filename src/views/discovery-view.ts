/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Discovery view: the face of the flow discovery engine of the TAP (GET / POST /api/discovery).
 *
 * Why: the user asked for it (user, 2026-12-08: "the RAV2SAP here should be a whole page that announces the streams it
 * has created and the tone generators … also the conversion of making announcements of things it found").
 * Why a separate file: this file holds the Discovery and RAV2SAP tabs and hosts the NMOS (Networked Media Open Specifications), EMBER+, SNMP (Simple Network Management Protocol), ST 2138,
 * MIDI (Musical Instrument Digital Interface) and OSC (Open Sound Control) tabs. app.ts uses it.
 *
 * The view has two tabs of its own:
 * - DISCOVERY: what the TAP found (WILD), and the SDP (Session Description Protocol) of the clicked flow.
 * - RAV2SAP: what the TAP announces. This is the streams that it made (CREATED families), its tone generators (TONES
 *   families), the found streams that it announces again (WRAPPED) and the WRAP module (AUTO, paste, import / export).
 *   The SAP (Session Announcement Protocol) and RAV lamps are lit while the flow is on the wire. The tab also shows the SDP of the clicked flow.
 *
 * The racks:
 * - WILD: each stream and device that the TAP hears: SAP, RAVENNA (RAVENNA audio-over-IP technology) (SDP by RTSP (Real Time Streaming Protocol)), NMOS, Dante.
 *   → wraps a stream (it announces the stream on the other side, as RAVENNA-2-SAP does).
 *   W = the TAP waits for the SAP time-out. A = this TAP announces it.
 * - MINE: the transmitters of this TAP (native and ipMXL-67-30-gst). A row is lit while it sends.
 * - WRAPPED: pseudo devices. The SAP, RAV and NMOS keys glow while the TAP announces them (NMOS: the read-only IS-04
 *   node of the TAP on :9012). A pasted SDP or an rtsp:// URL (Uniform Resource Locator) makes a new one. The AUTO keys translate all streams
 *   (RAV→SAP, SAP→RAV, new → both). Import and export use .r2s lists.
 *
 * A click on a row shows its SDP. `RX` on a WILD row lists the `RX` 1 … 16 lines of the router (product audit 2026-12-10:
 * a found stream into a receiver in two clicks). The picked line receives the stream (the RX-8 of the router). It uses
 * the announced name when the receiver pickers list it. If not, it uses the SDP.
 * The theme colours are the --pg-* tokens of the pipeline graph.
 */

import { registerApiHover, type ApiTarget } from '../app/api-hover';
import { discoveryRowOf, noteDiscoveryNames, rowTaken, wantedRow } from '../app/find-names';
import { servedByTap, tapBase } from '../core/tap-base';

/**
 * The URL of the RAVENNA-2-SAP Converter guide v1.3 of ALC NetworX (in public/docs, not changed).
 *
 * Why: the RAV2SAP modules refer to the RAV-2-SAP of RAVENNA, in the RAVENNA green with its lettering (user,
 * 2026-12-12). The mark opens this guide. Its licence lets us copy it and give it free with its notice.
 * The source is https://www.ravenna-network.com/downloads/rav-2-sap/
 */
const RAV2SAP_URL = `${import.meta.env.BASE_URL}docs/RAVENNA-2-SAP-Guide-v1.3.pdf`;
import { isShown, putVariable, shownEvery } from '../modules/visible-loop';
import { openDotMenu } from './xtm/lib/dot-select';
import { keyRefused, paintRefused, refusedOf } from './xtm/lib/refused-key';
import { Is04View } from '../../SUB MODULE - NMOS-IS-04.WBSps.ca/web';
import { Is05View } from '../../SUB MODULE - NMOS-IS-05.WBSps.ca/web';
import { Is07View } from '../../SUB MODULE - NMOS-IS-07.WBSps.ca/web';
import { Is12View } from '../../SUB MODULE - NMOS-IS-12.WBSps.ca/web';
import { Bcp008View } from '../../SUB MODULE - NMOS-BCP-008.WBSps.ca/web';
import { EmberView } from '../../SUB MODULE - Ember-Plus.WBSps.ca/web';
import { SnmpView } from '../../SUB MODULE - SNMP.WBSps.ca/web';
import { MidiView } from '../../SUB MODULE - MIDI.WBSps.ca/web';
import { St2138View } from '../../SUB MODULE - SMPTE-ST2138.WBSps.ca/web';
import { OscView } from '../../SUB MODULE - OSC.WBSps.ca/web';
import { Aes70View } from '../../SUB MODULE - AES70.WBSps.ca/web';
import { watchNewerTap } from '../app/newer-tap';
import { MosView } from '../../SUB MODULE - MOS.WBSps.ca/web';
import { escapeMarkup } from '../core/escape-markup';

/** The address of the TAP. */
const DAEMON = tapBase();

/**
 * The receivers of the router, as the `RX` key on a WILD row needs them (WebRouter receiveLineList / receiveFound).
 *
 * Why: the view must not import the router. The router puts this object on window.xtmWebRouter.
 */
interface ReceiverLines {
  receiveLineList(): { line: number; name: string; busy: boolean; reference: string }[];
  receiveFound(lineIndex: number, name: string, sdp: string): string | null;
}
/** Gives the router's receivers, or null when the router is not loaded. */
const receiverHost = (): ReceiverLines | null => (window as unknown as { xtmWebRouter?: ReceiverLines | null }).xtmWebRouter ?? null;
/** The poll interval of /api/discovery, in milliseconds. */
const POLL_MILLISECONDS = 2000;
/** The download page of the TAP. Why: the view shows this link when the TAP does not answer. */
const TAP_DOWNLOAD = 'https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';


/** The short pill text of each protocol. */
const PILL: Record<string, string> = { sap: 'SAP', ravenna: 'RAV', nmos: 'NMOS', dante: 'DANTE' };

/** Gives `"8 ch 48k · 1 ms"` from the facts of a row. It leaves out the empty parts. Why: each label shows the format. */
const formatOf = (stream: any) => {
  const rate = stream.sample_rate ? `${+(stream.sample_rate / 1000).toFixed(2)}k` : '';
  const channels = stream.channels ? `${stream.channels} ch` : '';
  const packetTime = stream.ptime ? `${stream.ptime} ms` : '';
  return [[channels, rate].filter(Boolean).join(' '), packetTime].filter(Boolean).join(' · ');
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
const hueOf = (text: string) => { let hue = 0; for (const character of text) hue = (hue * 31 + character.charCodeAt(0)) % 360; return hue; };
/** The fixed hue of each usual channel count. */
const CHANNELS_HUE: Record<number, number> = { 1: 0, 2: 210, 4: 130, 8: 35, 16: 280, 32: 175, 64: 320 };
/** The fixed hue of each usual ptime, in milliseconds. */
const PACKET_TIME_HUE: Record<number, number> = { 0.125: 0, 0.25: 90, 0.333: 150, 1: 200, 4: 300 };
/** The fixed hue of each usual sample rate, in hertz. */
const RATE_HUE: Record<number, number> = { 44100: 50, 48000: 200, 88200: 100, 96000: 340, 192000: 260 };
/** Gives the style attribute with the label colours of a row. Why: see hueOf. */
const tint = (stream: any) => {
  const name = String(stream.name ?? '').replace(/^\W+/, '').slice(0, 10).toLowerCase();
  const channelsHue = CHANNELS_HUE[+stream.channels] ?? (stream.channels ? hueOf(String(stream.channels)) : null);
  const rate = RATE_HUE[+stream.sample_rate] ?? (stream.sample_rate ? hueOf(String(stream.sample_rate)) : null);
  // Use the multicast group (its first three octets) and the packet rate (ptime).
  const multicastGroup = stream.multicast_ip ? String(stream.multicast_ip).split('.').slice(0, 3).join('.') : '';
  const packetTimeHue = stream.ptime ? PACKET_TIME_HUE[+stream.ptime] ?? hueOf(String(stream.ptime)) : null;
  return ` style="--dv-name-hue:${hueOf(name)}${channelsHue !== null ? `;--dv-ch-hue:${channelsHue}` : ''}${rate !== null ? `;--dv-rate-hue:${rate}` : ''}${multicastGroup ? `;--dv-grp-hue:${hueOf(multicastGroup)}` : ''}${packetTimeHue !== null ? `;--dv-pt-hue:${packetTimeHue}` : ''}"`;
};
/** Gives "ip:port" of a row, or an empty string. Why: the SDP column shows it for a MINE row. */
const addressOf = (stream: any) => (stream.multicast_ip ? `${stream.multicast_ip}${stream.port ? `:${stream.port}` : ''}` : '');
/** Gives the small line of a label under the bold name: the format, then a note. Why: the user does not want the address or port (user: "we dont need IP (Internet Protocol)"). */
const details = (stream: any, _ip?: unknown, note = '') =>
  [formatOf(stream)].filter(Boolean).map((text) => `<span class="dv-sub">${escapeMarkup(String(text))}</span>`).join('') + note;

/**
 * The view of the Discovery tabs.
 *
 * Why: the user must see, wrap and announce the flows on the network.
 */
export class DiscoveryView {
  private unwatch: (() => void) | null = null;
  private reply: any = null;
  private online: boolean | null = null;
  /** The row with the open SDP ("wild|key", "mine|key", "wrapped|id"). */
  private open = '';
  /** The key of the last drawn state. Why: render() skips the work when nothing changed. */
  private key = '';

  /** Keeps the host element. Why: build() draws into it later. */
  constructor(private element: HTMLElement) {}
  /** Sets the module height to the bay. Why: build() makes it, and render() calls it after each draw. */
  private fitModules: () => void = () => {};

  /** Draws the tabs, connects the events, starts the poll and builds the NMOS and other tabs. Why: app.ts calls it once. */
  build(): this {
    this.element.innerHTML = `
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
              <button type="button" class="wbs-key dv-key" data-auto="sap" title="Every RAVENNA session also on SAP (after 35 s, never doubled)">RAV→SAP</button>
              <button type="button" class="wbs-key dv-key" data-auto="ravenna" title="Every SAP session also on RAVENNA (never doubled)">SAP→RAV</button>
              <button type="button" class="wbs-key dv-key" data-auto="local" title="A new wrapped stream goes on both">NEW→BOTH</button>
            </div>
            <div class="dv-add">
              <textarea id="dvAddText" rows="3" spellcheck="false" placeholder="Paste an SDP, or rtsp://host:port/by-name/…" aria-label="SDP or RTSP URL to wrap"></textarea>
              <div class="dv-add-row">
                <button type="button" class="wbs-key dv-btn" data-act="add">Wrap</button>
                <button type="button" class="wbs-key dv-btn" data-act="import" title="Load an .r2s list (SDPs between ### ### ### lines)">Import</button>
                <button type="button" class="wbs-key dv-btn" data-act="export" title="Save the wrapped SDPs as an .r2s list">Export</button>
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
          <!-- NMOS IS-04 and IS-05: a tab each (SUB MODULE - NMOS-IS-04.WBSps.ca/web: everything found, the NMOS toolkit;
               SUB MODULE - NMOS-IS-05.WBSps.ca/web: every sender and receiver's connection) -->
          <div class="dv-rack nmos-bay" id="dvIs04" aria-label="NMOS IS-04"></div>
          <div class="dv-rack nmos-bay" id="dvIs05" aria-label="NMOS IS-05"></div>
          <!-- NMOS IS-07: a tab of its own (SUB MODULE - NMOS-IS-07.WBSps.ca/web: every lamp and key a tally event) -->
          <section class="dv-rack" id="dvIs07" aria-label="NMOS IS-07 tallies"></section>
          <!-- NMOS IS-12: a tab of its own (SUB MODULE - NMOS-IS-12.WBSps.ca/web: every module an IS-12 device, and a controller) -->
          <div class="dv-rack is12-bay" id="dvIs12" aria-label="NMOS IS-12"></div>
          <!-- NMOS BCP-008: a tab of its own (SUB MODULE - NMOS-BCP-008.WBSps.ca/web: traffic-light status, GENERATOR and MONITOR) -->
          <div class="dv-rack b8-bay" id="dvBcp008" aria-label="NMOS BCP-008"></div>
          <!-- EMBER+: a tab of its own (SUB MODULE - Ember-Plus.WBSps.ca/web: the WBS Ember tree, an Ember+ viewer and tester) -->
          <div class="dv-rack em-bay" id="dvEmber" aria-label="EMBER+"></div>
          <!-- SNMP: a tab of its own (SUB MODULE - SNMP.WBSps.ca/web: the MIBs received, a module each, and the TAP's agent; an
               install option of the TAP) -->
          <div class="dv-rack snmp-bay" id="dvSnmp" aria-label="SNMP"></div>
          <!-- SMPTE ST 2138 (Catena): a tab of its own (SUB MODULE - SMPTE-ST2138.WBSps.ca/web: every module a device in a slot, the
               TAP's test tool at /ST2138) -->
          <div class="dv-rack st2138-bay" id="dvSt2138" aria-label="SMPTE ST 2138"></div>
          <!-- MIDI: a tab of CONTROL (SUB MODULE - MIDI.WBSps.ca/web: the TAP's MIDI layer, CC or HUI, and the MIDI ANALYZER) -->
          <div class="dv-rack midi-bay" id="dvMidi" aria-label="MIDI"></div>
          <!-- OSC: a tab of CONTROL (SUB MODULE - OSC.WBSps.ca/web: Open Sound Control, one more protocol of the tree: the TAP's OSC
               SERVER on :9017, TRY · SEND and the MONITOR) -->
          <div class="dv-rack osc-bay" id="dvOsc" aria-label="OSC"></div>
          <!-- AES70: a tab of CONTROL (SUB MODULE - AES70.WBSps.ca/web: every parameter an AES70 object on :9018) -->
          <div class="dv-rack aes70-bay" id="dvAes70" aria-label="AES70"></div>
          <!-- MOS: a tab of CONTROL (SUB MODULE - MOS.WBSps.ca/web: the Media Object Server protocol both ways, the TAP a MOS device
               and a newsroom system: LINK, RUNNING ORDERS, OBJECTS and the MONITOR) -->
          <div class="dv-rack mos-bay" id="dvMos" aria-label="MOS"></div>
        </div>
        <div class="dv-events" id="dvEvents"></div>
      </div></div>`;
    this.element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    if (!this.hoverOn) { this.hoverOn = true; registerApiHover((element) => this.apiOf(element)); }
    // The modules take the visible height of the bay. Their tops and bottoms stay on screen.
    // #86 (a trace 2026-12-12): this fit read sizes inside each view switch (the window 'resize' that the switch sends,
    // and a watch of the style of the view), 21 forced style recalcs, 0.4 s. Now it reads only after a layout: in the
    // ResizeObserver (it reports the view when it shows and when its size changes), or one frame after a draw.
    const columns = this.element.querySelector<HTMLElement>('.dv-cols')!;
    /** Sets the height of the columns from the height of the view. Why: called only where the layout is done. */
    const measure = () => {
      const height = this.element.clientHeight;
      if (!height) return;
      const room = height - (columns.getBoundingClientRect().top - this.element.getBoundingClientRect().top + this.element.scrollTop) - 14;
      putVariable(columns, '--dv-h', `${Math.max(260, room)}px`);
    };
    let animationFrame = 0;
    // After a draw: one frame later, and only when the view shows (isShown reads no layout).
    this.fitModules = () => { if (!animationFrame && isShown(this.element)) animationFrame = requestAnimationFrame(() => { animationFrame = 0; measure(); }); };
    new ResizeObserver(measure).observe(this.element);
    this.element.querySelector<HTMLInputElement>('#dvFile')!.addEventListener('change', async (changeEvent) => {
      const file = (changeEvent.target as HTMLInputElement).files?.[0];
      if (file) this.post({ import: await file.text() });
      (changeEvent.target as HTMLInputElement).value = '';
    });
    // Poll only while the view is on screen (lazy fast load: no poll at the start).
    this.unwatch = shownEvery(this.element, POLL_MILLISECONDS, () => this.poll());
    // FIND picked a stream (#324): its row opens at once when the state is here already.
    window.addEventListener('xtm-find-row', () => this.render());
    new Is04View(this.element.querySelector<HTMLElement>('#dvIs04')!).build();
    new Is05View(this.element.querySelector<HTMLElement>('#dvIs05')!).build();
    new Is07View(this.element.querySelector<HTMLElement>('#dvIs07')!).build();
    new Is12View(this.element.querySelector<HTMLElement>('#dvIs12')!).build();
    new Bcp008View(this.element.querySelector<HTMLElement>('#dvBcp008')!).build();
    new EmberView(this.element.querySelector<HTMLElement>('#dvEmber')!).build();
    new SnmpView(this.element.querySelector<HTMLElement>('#dvSnmp')!).build();
    new St2138View(this.element.querySelector<HTMLElement>('#dvSt2138')!).build();
    new MidiView(this.element.querySelector<HTMLElement>('#dvMidi')!).build();
    new OscView(this.element.querySelector<HTMLElement>('#dvOsc')!).build();
    new Aes70View(this.element.querySelector<HTMLElement>('#dvAes70')!).build();
    watchNewerTap('#dvAes70 > :first-child');
    new MosView(this.element.querySelector<HTMLElement>('#dvMos')!).build();
    return this;
  }

  /** True after the API (Application Programming Interface) hover is registered. Why: build() must register it only once. */
  private hoverOn = false;

  /** Gives the Audio Tap API of a Discovery control. Why: a resting pointer opens a card with it (src/app/api-hover.ts). */
  private apiOf(element: Element): ApiTarget | null {
    const target = element as HTMLElement, data = target.dataset;
    const ours = data.auto || data.wrap || data.ann || data.rm || data.act || data.row || target.id === 'dvAddText';
    if (!ours || !this.element.contains(target)) return null;
    const foot = target.closest('.dv-m498')?.querySelector<HTMLElement>('.wbs-mod-does');
    // (a foot in two halves, src/modules/foot-title.ts, keeps its words in data-does)
    const moduleName = ((foot?.classList.contains('does-split') && foot.dataset.does) || foot?.textContent || '').trim();
    const module = `Discovery${moduleName ? ` · ${moduleName}` : ''}`;
    const does = "The Audio Tap's flow discovery: SAP, RAVENNA, NMOS and Dante heard; a stream wrapped onto the other side (like RAVENNA-2-SAP)";
    const reply = this.reply ?? {};
    const post = (control: string, value: string, range: string, body: Record<string, unknown>, read: string): ApiTarget =>
      ({ module, does, control, value, range, method: 'POST', path: '/api/discovery', body, read: `/api/discovery → ${read}` });
    const wrapped = (id: string) => (reply.wrapped ?? []).find((entry: any) => entry.id === id);
    if (data.auto) {
      const on = !!reply.auto?.[data.auto];
      return post(`AUTO ${target.textContent?.trim()}`, on ? 'on' : 'off', 'true | false', { auto: { [data.auto]: !on } }, `auto.${data.auto}`);
    }
    if (data.wrap) {
      const heard = (reply.wild ?? []).find((entry: any) => entry.key === data.wrap);
      return post('WRAP →', heard?.name ?? data.wrap, `announce it on ${heard?.protocol === 'sap' ? 'RAVENNA' : 'SAP'} (never a double)`, { wrap: { from: data.wrap } }, 'wrapped[].from');
    }
    if (data.ann) {
      const [id, side] = data.ann.split('|');
      const wrappedStream = wrapped(id);
      const live = wrappedStream?.[`on_${side}`];
      return post(`${wrappedStream?.name ?? id} on ${PILL[side] ?? side.toUpperCase()}`, live ? 'on the wire' : wrappedStream?.[side] ? 'held back (a double)' : 'off', 'true | false',
        { id, [side]: !wrappedStream?.[side] }, `wrapped[id = ${id}].${side}, on_${side}`);
    }
    if (data.rm) return post('REMOVE', wrapped(data.rm)?.name ?? data.rm, 'removes the wrapped stream (withdrawn first)', { id: data.rm, remove: true }, 'wrapped[]');
    if (data.act === 'add' || target.id === 'dvAddText') {
      const pasted = this.element.querySelector<HTMLTextAreaElement>('#dvAddText')?.value.trim() ?? '';
      return post('WRAP', pasted ? `${pasted.slice(0, 40)}${pasted.length > 40 ? '…' : ''}` : 'nothing pasted', 'an SDP, or an rtsp:// URL (its SDP is fetched by DESCRIBE)',
        { wrap: pasted.startsWith('rtsp://') ? { rtsp: pasted } : { sdp: pasted || '<the SDP>' } }, 'wrapped[]');
    }
    if (data.act === 'import') return post('IMPORT', `${(reply.wrapped ?? []).length} wrapped`, 'an .r2s list: SDPs between ### ### ### lines (doubles skipped)', { import: '<.r2s text>' }, 'wrapped[]');
    if (data.act === 'export') {
      return { module, does, control: 'EXPORT', value: `${(reply.wrapped ?? []).length} wrapped`, range: 'saves wrapped.r2s', method: 'GET', path: '/api/discovery/export', read: '/api/discovery/export → r2s' };
    }
    if (data.row) {
      const [column, key] = data.row.split(/\|(.*)/s);
      const list = column === 'wild' ? reply.wild : column === 'mine' ? reply.mine : reply.wrapped;
      const found = (list ?? []).find((entry: any) => (column === 'wrapped' ? entry.id : entry.key) === key);
      const live = column === 'wild' ? !!found?.multicast_ip : column === 'mine' ? !!found?.running : !!(found?.on_sap || found?.on_ravenna || found?.on_nmos);
      return { module, does, control: found?.name ?? key, value: [live ? 'live' : 'quiet', formatOf(found ?? {})].filter(Boolean).join(' · '), method: 'LOCAL',
        path: 'click shows its SDP beside the buckets', read: `/api/discovery → ${column}[].${column === 'mine' ? 'running' : 'sdp'}` };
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
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((answer) => { this.online = true; this.reply = answer; noteDiscoveryNames(answer); this.render(); })
      .catch(() => { this.online = false; this.reply = null; noteDiscoveryNames(null); this.render(); });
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
      .then(async (response) => [response.status, await response.json()] as const)
      .then(([code, answer]) => {
        const why = refusedOf(code, answer);
        if (why) {
          // The key says it (less is more): no second line in the status.
          if (key) keyRefused(this.element, key, why);
          else this.status(`Refused: ${why}`, true);
          return;
        }
        if (answer?.error) { this.status(answer.error, true); return; }
        this.reply = answer;
        this.key = '';
        this.render();
      })
      .catch((failure) => this.status(String(failure), true));
  }

  /** Writes the status line. Why: the user must see the counts and the errors. */
  private status(message: string, bad = false): void {
    const statusElement = this.element.querySelector<HTMLElement>('#dvStatus');
    if (statusElement) { statusElement.textContent = message; statusElement.classList.toggle('dv-bad', bad); }
  }

  /** Handles a click on a key or a row. Why: each click becomes one command or opens one SDP. */
  private click(clickEvent: Event): void {
    const target = clickEvent.target as HTMLElement;
    // `RX` on a WILD row: click 1 shows the router lines in the red list. Click 2 picks the line that receives the stream.
    // When a line takes it, the key shows that line (`RX` n, lit). With no router or no SDP, the key stays unlit.
    const receiveKey = target.closest<HTMLElement>('[data-rx-to]');
    if (receiveKey) {
      const heard = (this.reply?.wild ?? []).find((entry: any) => entry.key === receiveKey.dataset.rxTo);
      const host = receiverHost();
      if (!heard || !host) return;
      const on = host.receiveLineList().find((line) => line.reference && (line.reference === heard.name || line.reference === heard.sdp.trim()));
      // Show a plain list of the sixteen lines in two groups (not the families of the stream manager).
      openDotMenu(receiveKey, host.receiveLineList().map((line) => ({ value: String(line.line), group: line.line < 8 ? 'RX 1 – 8' : 'RX 9 – 16', label: `RX ${line.line + 1}${line.busy ? ` ${line.name}` : ''}`, title: line.busy ? `RX ${line.line + 1} receives ${line.name}: picked, it takes this one instead` : `RX ${line.line + 1}: free` })),
        on ? String(on.line) : '', (value) => { host.receiveFound(+value, String(heard.name ?? ''), String(heard.sdp ?? '')); this.key = ''; this.render(); }, receiveKey, `Receive ${heard.name} on`);
      return;
    }
    const auto = target.closest<HTMLElement>('[data-auto]');
    if (auto && this.reply) { const protocol = auto.dataset.auto!; this.post({ auto: { [protocol]: !this.reply.auto?.[protocol] } }); return; }
    const wrap = target.closest<HTMLElement>('[data-wrap]');
    if (wrap) { this.post({ wrap: { from: wrap.dataset.wrap } }, `[data-wrap="${CSS.escape(wrap.dataset.wrap!)}"]`); return; }
    const ann = target.closest<HTMLElement>('[data-ann]');
    if (ann) {
      const [id, side] = ann.dataset.ann!.split('|');
      const wrappedStream = (this.reply?.wrapped ?? []).find((entry: any) => entry.id === id);
      if (wrappedStream) this.post({ id, [side]: !wrappedStream[side] }, `[data-ann="${CSS.escape(ann.dataset.ann!)}"]`);
      return;
    }
    const rm = target.closest<HTMLElement>('[data-rm]');
    if (rm) { this.post({ id: rm.dataset.rm, remove: true }); return; }
    const act = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'add') {
      const box = this.element.querySelector<HTMLTextAreaElement>('#dvAddText')!;
      const pasted = box.value.trim();
      if (!pasted) return;
      this.post({ wrap: pasted.startsWith('rtsp://') ? { rtsp: pasted } : { sdp: pasted } }, '[data-act="add"]');
      box.value = '';
      return;
    }
    if (act === 'import') { this.element.querySelector<HTMLInputElement>('#dvFile')!.click(); return; }
    if (act === 'export') {
      fetch(`${DAEMON}/api/discovery/export`).then((response) => response.json()).then((answer) => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([answer.r2s ?? ''], { type: 'text/plain' }));
        link.download = 'wrapped.r2s';
        link.click();
        URL.revokeObjectURL(link.href);
      });
      return;
    }
    const row = target.closest<HTMLElement>('[data-row]');
    if (row) { this.open = this.open === row.dataset.row ? '' : row.dataset.row!; this.key = ''; this.render(); }
  }

  /** Draws the racks, the SDP columns and the events from the state. Why: the poll and each post call it. */
  private render(): void {
    if (this.online === false) {
      this.status('');
      const statusElement = this.element.querySelector<HTMLElement>('#dvStatus');
      // A page that a Tap served has the Tap: offline means stopped, so no download link (#47).
      if (statusElement) statusElement.innerHTML = servedByTap() ? 'The TAP is not answering.' : `The TAP is not running on this machine. <a href="${TAP_DOWNLOAD}" target="_blank" rel="noopener">Get the Ward-Beck Audio Tap</a>`;
      for (const id of ['dvWild', 'dvMine', 'dvWrapped', 'dvEvents']) this.element.querySelector(`#${id}`)!.innerHTML = '';
      this.element.querySelectorAll<HTMLElement>('.dv-sdp-col').forEach((column) => { column.hidden = true; });
      return;
    }
    const reply = this.reply;
    if (!reply) return;
    // The row that FIND asked for (#324): open, and in sight once drawn.
    const wanted = wantedRow('discovery');
    const wantedKey = wanted ? discoveryRowOf(reply, wanted) : null;
    if (wantedKey) {
      rowTaken('discovery');
      this.open = wantedKey;
      requestAnimationFrame(() => this.element.querySelector('.dv-row.dv-open')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    }
    const key = JSON.stringify([reply.wild?.map((heard: any) => [heard.key, heard.state, heard.multicast_ip, heard.channels, heard.error]), reply.mine?.map((sent: any) => [sent.key, sent.running, sent.name]),
      reply.wrapped?.map((wrappedStream: any) => [wrappedStream.id, wrappedStream.name, wrappedStream.sap, wrappedStream.ravenna, wrappedStream.nmos, wrappedStream.on_sap, wrappedStream.on_ravenna, wrappedStream.on_nmos, wrappedStream.double, wrappedStream.error]), reply.auto, reply.events?.length, this.open, reply.refused, receiverHost()?.receiveLineList().map((line) => line.reference)]);
    if (key === this.key) return;
    this.key = key;
    const wild: any[] = reply.wild ?? [];
    const streams = wild.filter((heard) => heard.multicast_ip).length;
    this.status(reply.listening === false ? 'SAP listener could not start (another program holds port 9875?)' :
      `${wild.length} heard (${streams} streams) · ${(reply.mine ?? []).filter((sent: any) => sent.running).length} sending · ${(reply.wrapped ?? []).length} wrapped${reply.dry_run ? ' · dry run: nothing announced' : ''}`, reply.listening === false);
    this.element.querySelectorAll<HTMLElement>('[data-auto]').forEach((autoKey) => {
      const on = !!reply.auto?.[autoKey.dataset.auto!];
      autoKey.classList.toggle('dv-on', on);
      autoKey.setAttribute('aria-pressed', String(on));
    });
    const openClass = (rowKey: string) => (this.open === rowKey ? ' dv-open' : '');
    // One module holds 8 flows (a designation strip beside 8 square lit keys). More flows make more modules.
    // rav: a module of the RAV2SAP tab (RAVENNA green, with the RAV-2-SAP mark that links to the RAVENNA guide).
    // The model number is top right (user, 2026-12-12: "these should be called SAP modules and MDS modules not M498").
    // Since 2026-12-17 the number is the port: M9875 (SAP) for what this TAP announces, M5353 (MDS) for what it found
    // (WILD). The word SAP or MDS starts the foot name.
    const rackModule = (label: string, rows: string[], empty = '', first = '', ravenna = false, model = 'M9875') => {
      const chunks: string[][] = [];
      for (let chunkStart = 0; chunkStart < Math.max(1, rows.length); chunkStart += 8) chunks.push(rows.slice(chunkStart, chunkStart + 8));
      return chunks.map((chunk, chunkIndex) => `<div class="dv-m498${ravenna ? ' dv-rav' : ''}"${chunkIndex ? '' : first}>
        <div class="dv-m498-top"><span>WBS</span><i class="dv-screw"></i>${ravenna ? `<a class="dv-rav-mark" href="${RAV2SAP_URL}" target="_blank" rel="noopener" title="RAVENNA-2-SAP Converter guide v1.3 (ALC NetworX; ravenna-network.com/downloads/rav-2-sap)">${model}</a>` : `<span>${model}</span>`}</div><div class="wbs-mod-does">${model === 'M5353' ? 'MDS' : 'SAP'} ${label}${chunks.length > 1 ? ` ${chunkIndex + 1}` : ''}</div>
        <div class="dv-m498-body">${chunk.length ? chunk.join('') : `<div class="dv-empty">${empty}</div>`}</div>
        <i class="dv-screw dv-screw-bottom"></i>
      </div>`).join('');
    };
    const KEY = '<span class="dv-sq" aria-hidden="true"></span>';
    // `RX`: the router lines. The key shows the line that receives this stream.
    const receiverLines = receiverHost()?.receiveLineList() ?? [];
    const receiveKeyOf = (heard: any) => {
      if (!receiverLines.length || !String(heard.sdp ?? '').trim().startsWith('v=')) return ''; // There is no router or no SDP to receive it with.
      const on = receiverLines.find((line) => line.reference && (line.reference === heard.name || line.reference === String(heard.sdp).trim()));
      return `<button type="button" class="dv-go dv-rx${on ? ' dv-on' : ''}" data-rx-to="${escapeMarkup(heard.key)}" aria-haspopup="listbox" aria-label="Receive ${escapeMarkup(heard.name)} on a receiver line" title="${on ? `RX ${on.line + 1} receives it` : 'Receive it on a receiver line (RX 1 … 16)'}">${on ? `RX ${on.line + 1}` : 'RX'}</button>`;
    };

    this.element.querySelector('#dvWild')!.innerHTML = rackModule('WILD', wild.map((heard) => {
      const rowKey = `wild|${heard.key}`;
      const st = heard.state ? `<span class="dv-state dv-state-${escapeMarkup(heard.state)}" title="${heard.state === 'W' ? 'Waiting out the SAP time-out' : 'Announced by this TAP'}">${escapeMarkup(heard.state)}</span>` : '';
      // Show → only for a stream that the other side does not have (never a double).
      const go = heard.translatable ? `<button type="button" class="dv-go" data-wrap="${escapeMarkup(heard.key)}" title="Wrap: announce it on ${heard.protocol === 'sap' ? 'RAVENNA' : 'SAP'}">→</button>` : '';
      return `<div class="dv-row${openClass(rowKey)}${heard.multicast_ip ? ' dv-live' : ''}" data-row="${escapeMarkup(rowKey)}"><span class="dv-strip"${tint(heard)}>
        <span class="dv-pill dv-pill-${escapeMarkup(heard.protocol)}">${escapeMarkup(PILL[heard.protocol] ?? heard.protocol)}</span>
        <span class="dv-name" title="${escapeMarkup(heard.name)}">${escapeMarkup(heard.name)}</span>${st}<span class="dv-acts">${go}${receiveKeyOf(heard)}</span>
        ${details(heard, undefined, heard.error ? `<b class="dv-sub dv-err">${escapeMarkup(heard.error)}</b>` : '')}
      </span>${KEY}</div>`;
    }), reply.listening ? 'Listening…' : '', '', false, 'M5353');

    // Put the transmitters that send first (lit). Then put the others in group order.
    const mine: any[] = [...(reply.mine ?? [])].sort((first: any, second: any) => Number(!!second.running) - Number(!!first.running));
    // Group by family, with one or two modules for each family (user, 2026-12-04: "too much to discover … need more groups").
    // There is one row for each name. Its GStreamer twin and its doubles go into that row (`GST` lit when the twin sends, ×n for doubles).
    const base = (sent: any) => String(sent.name).replace(/\s*\(gst\)$/, '');
    const rowsOf = new Map<string, any[]>();
    for (const sent of mine) { const baseName = base(sent); rowsOf.set(baseName, [...(rowsOf.get(baseName) ?? []), sent]); }
    const mineHtml = ([name, all]: [string, any[]]) => {
      const sent = all.find((transmitter) => transmitter.engine !== 'gst') ?? all[0];
      const gstreamer = all.filter((transmitter) => transmitter.engine === 'gst');
      const transmitterCount = all.length - gstreamer.length;
      const on = all.some((transmitter) => transmitter.running);
      const rowKey = `mine|${sent.key}`;
      // The TAP announces its own flows while they send. SAP and RAV are lamps, not keys.
      const lamp = (side: string, label: string) => {
        const lit = all.some((transmitter) => transmitter[side]);
        return `<span class="dv-key dv-lamp${lit ? ' dv-on' : ''}" title="${lit ? `On ${label}` : `Not on ${label}: not sending`}">${label}</span>`;
      };
      return `<div class="dv-row${openClass(rowKey)}${on ? ' dv-live' : ''}" data-row="${escapeMarkup(rowKey)}" aria-label="${escapeMarkup(name)} ${on ? 'sending' : 'off'}"><span class="dv-strip"${tint(sent)}>
        <span class="dv-name" title="${escapeMarkup(name)}">${escapeMarkup(name)}</span>${transmitterCount > 1 ? `<b class="dv-dup" title="${transmitterCount} transmitters of this name">×${transmitterCount}</b>` : ''}${gstreamer.length ? `<b class="dv-gst${gstreamer.some((transmitter) => transmitter.running) ? ' dv-on' : ''}" title="A GStreamer twin too">GST</b>` : ''}
        <span class="dv-keys">${lamp('sap', 'SAP')}${lamp('ravenna', 'RAV')}</span>
        ${details(sent, undefined, sent.error ? `<b class="dv-sub dv-err">${escapeMarkup(sent.error)}</b>` : '')}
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
    const families = new Map<string, [string, any[]][]>();
    for (const entry of rowsOf) { const family = familyOf(entry); families.set(family, [...(families.get(family) ?? []), entry]); }
    // The RAV2SAP tab starts here (rack-ratio.ts: data-rack-break="page", named by data-rack-group).
    const tab = ' data-rack-break="page" data-rack-group="RAV2SAP"';
    this.element.querySelector('#dvMine')!.innerHTML = FAMILIES.filter(([family]) => families.has(family))
      .map(([family], familyIndex) => rackModule(TONES.has(family) ? `TONES · ${family}` : family, families.get(family)!.map(mineHtml), '', familyIndex ? '' : tab, true)).join('')
      || rackModule('CREATED', [], 'Nothing sending', tab, true);

    const wrapped: any[] = reply.wrapped ?? [];
    this.element.querySelector('#dvWrapped')!.innerHTML = rackModule('WRAPPED', wrapped.map((wrappedStream) => {
      const rowKey = `wrapped|${wrappedStream.id}`;
      // Lit = on the wire. Dashed = wanted but held back (a double).
      const key = (side: string, label: string) => {
        const live = side === 'sap' ? wrappedStream.on_sap : side === 'ravenna' ? wrappedStream.on_ravenna : wrappedStream.on_nmos;
        const held = wrappedStream[side] && !live;
        return `<button type="button" class="wbs-key dv-key${live ? ' dv-on' : ''}${held ? ' dv-held' : ''}" data-ann="${escapeMarkup(wrappedStream.id)}|${side}" aria-pressed="${wrappedStream[side]}"${held && wrappedStream.double ? ` title="${escapeMarkup(wrappedStream.double)}"` : ''}>${label}</button>`;
      };
      return `<div class="dv-row${openClass(rowKey)}${wrappedStream.on_sap || wrappedStream.on_ravenna || wrappedStream.on_nmos ? ' dv-live' : ''}" data-row="${escapeMarkup(rowKey)}"><span class="dv-strip"${tint(wrappedStream)}>
        <span class="dv-name" title="${escapeMarkup(wrappedStream.name)}">${escapeMarkup(wrappedStream.name)}</span>${wrappedStream.auto ? '<span class="dv-gst">auto</span>' : ''}
        <span class="dv-keys">${key('sap', 'SAP')}${key('ravenna', 'RAV')}${key('nmos', 'NMOS')}<button type="button" class="dv-x" data-rm="${escapeMarkup(wrappedStream.id)}" aria-label="Remove ${escapeMarkup(wrappedStream.name)}">×</button></span>
        ${details(wrappedStream, undefined, (wrappedStream.double ? `<b class="dv-sub dv-dup">${escapeMarkup(wrappedStream.double)}</b>` : '') + (wrappedStream.error ? `<b class="dv-sub dv-err">${escapeMarkup(wrappedStream.error)}</b>` : ''))}
      </span>${KEY}</div>`;
    }), '', '', true);

    // Show the SDP of the open row.
    const [openColumn, id] = this.open.split(/\|(.*)/s);
    const row = openColumn === 'wild' ? wild.find((candidate) => candidate.key === id) : openColumn === 'wrapped' ? wrapped.find((candidate) => candidate.id === id) : null;
    const mineRow = openColumn === 'mine' ? mine.find((candidate) => candidate.key === id) : null;
    const text = row?.sdp ?? (mineRow ? `${mineRow.name}: ${addressOf(mineRow)} · ${formatOf(mineRow)} · ${mineRow.engine} · flow ${mineRow.source_flow}` : '');
    // The SDP of a found flow goes on the DISCOVERY tab. The SDP of an announced flow goes on RAV2SAP.
    (['A', 'B'] as const).forEach((side) => {
      const sdpColumn = this.element.querySelector<HTMLElement>(`#dvSdpCol${side}`)!;
      const mine = (openColumn === 'wild') === (side === 'A');
      sdpColumn.hidden = !text || !mine;
      // a found stream's SDP as a file from the TAP (GET /api/discovery/sdp/<tag>.sdp): open it in VLC (VideoLAN Client) / ffplay
      // (user, 2026-12-12: "the SDP writer for VLC is great"); the TAP also keeps every heard SAP session in its sdp/ folder
      const url = openColumn === 'wild' && (row as any)?.sdp_url ? `${DAEMON}${(row as any).sdp_url}` : '';
      sdpColumn.querySelector('[data-sdp-head]')!.innerHTML = `SDP · ${escapeMarkup(String(row?.name ?? mineRow?.name ?? ''))}`
        + (url ? ` <a class="dv-sdp-file" href="${escapeMarkup(url)}" download title="This SDP as a .sdp file: open it in VLC (Media ▸ Open File) or ffplay to listen">.sdp</a>` : '');
      sdpColumn.querySelector('[data-sdp]')!.textContent = text && mine ? String(text).replace(/\r/g, '') : '';
    });

    this.fitModules();
    const events: any[] = reply.events ?? [];
    this.element.querySelector('#dvEvents')!.innerHTML = events.slice(-30).reverse().map((event) =>
      `<div class="dv-ev"><span class="dv-ev-t">${new Date(event.t * 1000).toLocaleTimeString([], { hour12: false })}</span>${escapeMarkup(event.msg)}</div>`).join('');
    // TEST MODE (Tap #10): the refused keys keep their yellow alarm until the Tap refuses nothing.
    paintRefused(this.element, reply.refused ?? null);
  }
}
