/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay views, picked from the Settings cog's drop-up menu:
 * loudness · data · routing · generators · transmitters · timing (then Settings).
 * - loudness:   dBFS (decibels relative to full scale) / BS.1770 LUFS (Loudness Units relative to Full Scale) scope
 *               (always the view on load)
 * - monitoring: the M475As (Cue/HP, one per hardware output) and the Bluetooth modules (Monitor.WBSps.ca)
 * - ifb:        the eight IFB (Interruptible Foldback) feeds of the COMS, a rack of their own
 * - loudspeakers: LOUDSPEAKERS, the place's PA (Public Address) zones, an M495 each (PLACE.STAGE.WBSps.ca web/loudspeakers.ts);
 *               then the M417 Ambient Compensator and three M402G Graphic Equalizers
 * - cinema:     CINEMA: the M419 Cinema Processor, matrixed stereo to 5.1, B-chain, pink noise (Cinema-Processor.WBSps.ca, #144)
 * - crossover:  CROSSOVER: three M418 Crossovers, each way its own flow (Crossover.WBSps.ca)
 * - data:       Audio Flux Capacitor
 * - pipeline:   DMF: MOIP (Media over Internet Protocol), the signal-flow graph of IP (Internet Protocol) and local audio: ALSA (Advanced Linux Sound Architecture) → PipeWire → MXL (Media
 *               eXchange Layer) shared memory → network AoIP (tab name DMF (Dynamic Media Facility (EBU)))
 * - filters:    the FILTERS rack: two racks of four pairs, M464 + M462 and M404 + M462A, on any router input (Filters.WBSps.ca)
 * - compressor: the COMPRESSOR rack: M466, M467 on any router input (Compressor.WBSps.ca)
 * - trim:       the TRIM rack: ten M425 Trim Modules, gain / MUTE / polarity per channel (Trim.WBSps.ca)
 * - transportstream: the M448 transport stream input (SUB MODULE - TransportStream.WBSps.ca/web, #268)
 * - telephone: the M447 telephone lines (SUB MODULE - Telephone.WBSps.ca/web, #266)
 * - assets:    the production asset management of the Tap: find, details, audition, notes, unregistered files, store (SUB MODULE - Asset-Catalogue.WBSps.ca/web)
 * - changeover: the M445 A/V automatic changeover, primary and secondary (SUB MODULE - Changeover.WBSps.ca/web, #269)
 * - shuffler:   the SHUFFLER rack: five M468S Channel Shufflers, a crosspoint matrix per flow (Channel-Shuffler.WBSps.ca)
 * - level:      the LEVEL rack: ten M466L Limiters in TRUE PEAK, look-ahead on the true peak (Compressor.WBSps.ca), ten M406L Levelers,
 *               slow AGC (Automatic Gain Control) to a loudness target (Leveler.WBSps.ca), five M467E Expanders + five M466R RMS (Root Mean Square) Limiters; src/views/level-view.ts
 * - echo:       the ECHO rack: M705E echo cancellers (KEY = the far end), M705C crosstalk cancellers (Echo.WBSps.ca)
 * - longdelay:  the LONG DELAY rack: ten M423 Long Delays, four fractional taps up to 60 s, DUMP (Long-Delay.WBSps.ca)
 * - dtmf:       the DTMF (Dual-Tone Multi-Frequency) dial pad, call progress and trunk tones (DTMFtones.WBSps.ca)
 * - gangdelay:  the GANGED DELAY rack: eight delays on one controller (Long-Delay.WBSps.ca)
 * - p160:       the P160 rack: POD16 stereo audio faders, each with its fader (P160.WBSps.ca)
 * - radiomix:   the M450 Radio Mixer: two inputs, one big knob, M1 / M2 switches, a PHONE key (PreMix.WBSps.ca web/radiomix.ts)
 * - premix:     the PRE-MIX rack: two M457 4×2 pre-mixers and the M457A master (PreMix.WBSps.ca)
 * - m460:       the M460 rack: eight M460 / M460A / M460M strips, the M460-MX crosspoint matrix and the M460-BUS
 *               master, with the Tap's audio only (M460-Router.WBSps.ca; user, 2026-12-20)
 * - stage:      the STAGE: a 3D set of positions, where each stands its pan, how tall its level (PLACE.STAGE.WBSps.ca)
 * - arena, stadium, studio, gathering, audience, concerthall, openfield: the same idea in other places
 *   (PLACE.ARENA / STADIUM / STUDIO / GATHERING / `STUDIOAUDIENCE` / `CONCERTHALL` / OPENFIELD.WBSps.ca, src/modules/venue)
 * - bobsleigh, tennis, pingpong, hockey, boxing, swimming: the SPORTS, places too (PLACE.<NAME>.WBSps.ca,
 *   src/modules/venue/sport.ts)
 * - sports, places: the picked places, one rack each, the field picked from the drop-up's columns (PLACE.SPORTS /
 *   PLACE.PLACES.WBSps.ca data, src/modules/venue/pick.ts)
 * - paging:     PAGING, the M718P Paging Router: eight page stations to the PA zones (Paging-Router.WBSps.ca, #122)
 * - faders:     the FADERS rack: ten M470F faders, FADER and ROUTE pages (Faders.WBSps.ca)
 * - summing:    the SUMMING rack: eight M473 sub-groups, any width in, onto the masters and auxes (Faders.WBSps.ca)
 * - consoleeq:  the channels' equaliser racks, M462B / M462A / M462 by bank of eight (Faders.WBSps.ca console-inserts.ts)
 * - auxiliarysends: the sends of each channel to one picked auxiliary bus on faders (Faders.WBSps.ca auxiliary-sends.ts, #431)
 * - gca:        GCA (Group Control Amplifier) 1-8, the M470G GCA masters over the strips' faders (Faders.WBSps.ca gca.ts)
 * - summingfx:  the sub-groups' M462B equaliser and M466 compressor + M466M meter (Faders.WBSps.ca console-inserts.ts)
 * - a566:       the A566 rack: the automatic microphone mixer, HOST · SIDEKICK · GUEST 1-4 · REMOTE 1-2 (A566.WBSps.ca)
 * - matrix:     the MATRIX rack: the M826 Matrix Mixer, 16 flows in × 16 out, mix-minus (Matrix-Mixer.WBSps.ca, #131)
 * - ltc:        the LTC (Linear Timecode) rack: TC24 … TC100 timecode generators, UTC (Coordinated Universal Time) / COMPUTER / OFFSET (LTC.WBSps.ca)
 * - presence:   the PRESENCE rack: eight M458S Signal Presence Indicators, dead air → lamp, yellow alarm, IS-07 tally (Signal-Presence.WBSps.ca)
 * - analyzer:   the `NORCY` rack: the M439 audio analyzer (`NORCY`'s 1120 AUDIO ANALYZER), level, frequency, `THD`+N (total harmonic
 *               distortion plus noise), `SINAD` (signal to noise and distortion), S/N, a sine source and a sweep, in the browser (Norcy-Analyzer); under it the M438 phase meter (Phase.WBSps.ca)
 * - timer:      the TIMER rack: the UP/DOWN TIMER, two keypad timers A and B, each sent as LTC (Timer.WBSps.ca)
 * - updown:     the UP/DOWN TIMERS alone: the UDT-5701, the APK-4483 and the parliamentary prototype (Studio-Clock.WBSps.ca)
 * - clocks:     the LEITCH (Leitch Technology) CLOCKS rack: M752R | M752C-L LED clock | M752C-D desk clock | M752C-A analog clock | M752R
 *               (Studio-Clock.WBSps.ca); the first view on leitchclocks.com
 * - timeframe:  the TIME FRAME racks, PTP (Precision Time Protocol) clocks: M752F TIME CODE FRAME (`PTP-RX 1-4`, NTP (Network Time Protocol) 1/2, CHANGEOVER, WATCH, TCG (Timecode Generator) 1-8) and M752N
 *               GNSS (Global Navigation Satellite System) / NTP COMPARE (Time-Frame.WBSps.ca); the brand of each theme
 * - coms:       the COMS rack: M451 talkback, eight coms lines, talk crosspoints (COMS.WBSps.ca)
 * - distribution: DISTRIBUTION, ten DAs: one stream in, eight outputs announced under new SDPs (Distribution.WBSps.ca)
 * - sprockets:  SPROCKETS, the magnetic-film recorder and player: M411 amps, heads, timecoded WAV (Waveform Audio File Format), 10-minute files (Sprockets.WBSps.ca)
 * - scanalyzers: SCANALYZERS, the Scanalyzer's data tools live: CHORDS, NOTES, RHYTHM, GUITAR (Song Glide), then SPECTRUM, WATERFALL, ASSAY (Scanalyzers.WBSps.ca); rack 3 two CM-14 Real-time Analysers (RTA.WBSps.ca) and a CM-15 Transfer Function Analyser (Transfer-Function.WBSps.ca), src/views/scanalyzers-view.ts
 * - browser:    BROWSER, first in INPUTS: M490W, the WEB BROWSER RECEIVER (a shared tab into the TAP), and M470W, the WEB
 *               BROWSER MICROPHONE + HEADPHONE MONITOR (this browser's microphone in, any flow out to its headphones) (Browser.WBSps.ca)
 * - routing:    Web Router (inputs × outputs grid) in the XTM (Ward-Beck XTM console)
 * - discovery:  every flow heard (SAP (Session Announcement Protocol), RAVENNA (RAVENNA audio-over-IP technology), NMOS (Networked Media Open Specifications), Dante), the TAP's own, and the ones it wraps
 * - receivers:  RECEIVERS, sixteen S482 audio monitors (`RX 1` … `RX 16`: four presets A-D) each with its AMS-81 (2-mix), tabs by range (RECEIVERS 1-2 …);
 *               `CH 8` key: router `CH 8`
 * - (hardware: now the `HW` OUT module at the end of routing; #hardware opens routing)
 * - reftones:   `Ref Tones`, the POD-33's four reference tones (align to loudness standards)
 * - generators: Spitters: M452S Bit Spitter and its set (mode name kept for links)
 * - arpeggio:   the M452M arpeggio (an 8-channel song, its own flow and transmitter)
 * - scte:       `SCTE` 104 triggers: M5041S splice, M5041T signal, M5041B breaks, M5041R receiver and judge (ANC.WBSps.ca web/scte.ts)
 * - anc:        the ANC (Ancillary data) rack: M5040G ST 2110-40 ancillary data generator, M5040R receiver (ANC.WBSps.ca)
 * - crew:       CREW: who sits where in the control, replay and acquisitions rooms (Timer.WBSps.ca sports)
 * - remote:     REMOTE: a touch panel built from the tree of a device found on the network (src/views/remote-panel-view.ts)
 * - onair:      ON AIR SCREEN: clock, ON AIR, microphone and telephone lamps and a warning line (src/views/onair-view.ts)
 * - touchpanel: the TOUCH PANEL BUILDER: pages of controls that the user draws; each is a block of LOGIC
 *               (Touch-Panel-Builder.WBSps.ca)
 * - streamdeck: the STREAM DECK rack: pages of keys and knobs bound to any control, on screen and pushed to an Elgato
 *               Stream Deck + XL (Stream-Deck.WBSps.ca)
 * - obs:        the OBS (Open Broadcaster Software) bucket: M830 OBS PLUGIN (the download that ties the console into OBS) and M830L OBS LINK
 *               (SUB MODULE - Ward-Beck-OBS-Plugin/web)
 * - rpc:        the RPC (Remote Procedure Call) rack: XML-RPC / JSON-RPC gets and sets of every IS-12 parameter on :9016 (RPC.WBSps.ca)
 * - ndi:        the NDI (Network Device Interface) rack: four NDI audio transmitters (MXL flow out) and four receivers (into the MXL pool) (NDI.WBSps.ca)
 * - mxlexplorer: MXL DOMAIN EXPLORER: each MXL domain on the Tap's machine, its flows, their state and loudness
 *               (MXL-Explorer.WBSps.ca)
 * - nmosexplorer: NMOS EXPLORER: each NMOS node, its resources and the picked one (NMOS-Explorer.WBSps.ca)
 * - signalmap:  SIGNAL MAP: every flow of the Tap and what feeds it, origins left, outputs right, a root fault as a
 *               dot alarm (src/views/graph-view.ts, GET /api/graph, XTM #107)
 * - webrtc:     the WEB RTC (Real-Time Communication) rack: one module for each WebRTC session (WHIP peers into wbs-webrtc-<peer>, WHEP (WebRTC-HTTP Egress Protocol) players),
 *               the COMS backup leg (WebRTC.WBSps.ca, XTM #91); only in a build that has the clone
 * - codec:      the CODEC rack: ten M429 Codec Link modules, MP3 / AAC (Advanced Audio Coding) / Opus to and from one far address over
 *               RTP (Real-time Transport Protocol) or HTTP (HyperText Transfer Protocol) into wbs-codec-rx-<n> (Codec-Link.WBSps.ca, XTM #123); only in a build that has the clone
 * - cld:        the CLD (Crazy Long Delay (the M423C rack of the XTM, CLD.WBSps.ca)) rack: the Crazy Long Delay, outputs 15, 30, 60, 120 minutes late (CLD.WBSps.ca)
 * - carts:      the CARTS rack: the cart LIBRARY, four PL400 cart players (Cart-Library.WBSps.ca, PL400.WBSps.ca) and PL800 loop players 1-2 (Loop-Player.WBSps.ca); rack 2 PL800 3-5
 * - mxl:        one EBU (European Broadcasting Union) DMF / MXL ring buffer per transmitter
 * - timing:     PTP grandmasters and clocks
 * - schematic:  the signal flow as a hand-drawn Ward-Beck schematic (devices, IPs, selectors, levels, VU (Volume Unit) meters)
 * - logging:    telemetry export and the TAP's live log
 * - snapshots:  SNAPSHOTS: store and recall the console, the recall scope and safes, and the cue list with GO and BACK (XTM #253)
 * - channelpath: `CH PATH`, one channel's whole signal path as the real module faces in signal order, hop by hop from
 *               the SDP (Session Description Protocol) texts of the Tap (src/views/channel-path-view.ts); opened by a channel number on the
 *               M526 CHANNEL STATUS glass, BACK or Escape goes back to the bucket before it
 *
 * Why the folder switcher/: the views, the groups, the menu, FIND, the window layouts and the parts of the initialise
 * function are each in their own file. This file is what the rest of the console imports.
 */

import { buildStages } from './switcher/launch-stages';
import { buildTabAddresses } from './switcher/tab-addresses';
import { buildBankKeys } from './switcher/bank-keys';
import { buildMenuKeys } from './switcher/menu-keys';
import { buildGroupKeys } from './switcher/group-keys';
import { buildFooterFit } from './switcher/footer-fit';
import { buildSettingsPage } from './switcher/settings-page';
import { buildAddressWriter } from './switcher/address-writer';
import { buildSetMode } from './switcher/set-mode';
import { buildCornerRacks } from './switcher/corner-racks';
import { buildSidePanels } from './switcher/side-panels';
import { buildSideLayout } from './switcher/side-layout';
import { buildViewEvents } from './switcher/view-events';
import { buildAuxiliarySends } from './switcher/auxiliary-sends';
import { buildRackTabs } from './switcher/rack-tabs';
import { buildLaunchAddress } from './switcher/launch-address';
import { buildWindowHooks } from './switcher/window-hooks';
import type { Switcher } from './switcher/context';

export { PANEL, CLOCK_SOLO, POPOUT, panelPort, panelUrl, popOutPanel, panelOut, onPanels, popOutRack, popOutUrl } from './switcher/panel-windows';
export { type LowerUnitMode } from './switcher/view-table';
export { viewOfName } from './switcher/view-catalogue';
export { viewGroups } from './switcher/view-groups';

/**
 * The meter's MODE key (every face; the vintage face's AC lamp too) steps the racks (user, 2026-12-06: "mode should
 * change the racks"): the first page of the next bucket in the footer's order (GROUPS), round to the first; `direction` -1 the one before.
 */
let stepRack: (direction: 1 | -1) => void = () => {};
export const nextRack = (direction: 1 | -1 = 1): void => stepRack(direction);

export function initialiseLowerUnitSwitcher(): void {
  // each part adds what the later ones (and, when a key is pushed, the earlier ones) call
  const switcher = {} as Switcher;
  buildStages(switcher);
  buildTabAddresses(switcher);
  buildBankKeys(switcher);
  buildMenuKeys(switcher);
  buildGroupKeys(switcher);
  buildFooterFit(switcher);
  buildSettingsPage(switcher);
  buildAddressWriter(switcher);
  buildSetMode(switcher);
  buildCornerRacks(switcher);
  buildSidePanels(switcher);
  buildSideLayout(switcher);
  buildViewEvents(switcher);
  buildAuxiliarySends(switcher);
  buildRackTabs(switcher);
  buildLaunchAddress(switcher);
  buildWindowHooks(switcher);
  stepRack = switcher.stepRackNow;
}
