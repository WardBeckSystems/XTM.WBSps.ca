/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A rack of insert modules (the FILTERS and COMPRESSOR racks and others). Each module is a WBS (Ward-Beck Systems) module face (the module
 * contract, docs/MODULE-CONTRACT.md) that controls its Rust DSP (Digital Signal Processing) in the Audio Tap (src/audio/engine/racks.ts →
 * /api/racks).
 *
 *   RECEIVER  The MXL (Media eXchange Layer) flow that the module takes (any domain, 1 … 64 channels; the output of a different module
 *             makes a chain). Below it: what the module transmits: <source>.Filtered / .Equalized / .Compressed /
 *             .Gated. The TAP runs it (src/audio/engine/racks.ts → /api/racks). Without the TAP, the module shows in
 *             colour but idle (nothing lit), with a note that it needs the TAP (user, 2026-12-04).
 *   IN / OUT  A small monitor: one bar for each channel in and out (5.1, 7.1.4, 22.2 … as many as the flow has).
 *   IN        The in / out switch of the module (its EQUALISER IN, INSERT, GATE …): a latching key.
 *   knobs     Drag up / down (or use the wheel) to turn. Double-click to set the default of the panel. The value
 *             shows below the knob.
 *   lamps     The lamps of the module (compressor `COMP` / LIMIT / -6 / -12 on the M466, the gate on the M467). Its meters light them.
 *   model     Hold it (0.6 s): the module goes to the first place of the bucket, and its circuit board fills the rest
 *             (module-board.ts, with the parts that deep-panel.ts gives it).
 *
 * The faces are data (`InsertFace`, insert-face.ts). The folders of the racks (Filters.WBSps.ca, Compressor.WBSps.ca)
 * describe their modules. This file draws the racks and controls them. insert-panel.ts draws the knobs, VUs and
 * panels. This file re-exports the public items of both files, so the faces import from this file as before.
 *
 * Used by: the faces of Filters, Compressor, Reverb, Echo, DIST.WBSps.ca, Faders, P160, PreMix, Sprockets, PLACE.STAGE, COMS,
 * Browser, Loudness, Generators and WebRouter, and deep-panel.ts, venue/faces.ts and venue/view.ts.
 */

import { patchRack } from './rack-patch';
import { moveDial } from './square-vu';
import { inserts, modelOf } from '../audio/engine/inserts';
import { racks, type RackFlow } from '../audio/engine/racks';
import { flowOptions } from './flow-options';
import { isShown, onShown, shownFrames } from './visible-loop';
import { registerApiHover, type ApiTarget } from '../app/api-hover';
import { boardChanged, boardSource, type Extra } from './board-parts';
import { editTape } from './masking-tape';
import { setDotName } from '../views/xtm/lib/dot-name';
import { signalTypeAttribute } from '../core/signal-types';
import type { Control, InsertFace, PanelKnob, Setting } from './insert-face';
import { KNOB_WHEEL, knobDrag, knobPositions, wheelNotches, wheelTurn } from './knob-drag';
import { formatOf, travelOf, valueAtTravel, knobSvg, controlHtml, oneStep, knobTransform, moveVane, moveReverberationTime, panelHtml, installKnobDefinitions } from './insert-panel';
import { escapeMarkup } from '../core/escape-markup';
import { pairFootKeyHtml, pairKeyHtml } from './insert-pair';
import type { ControlRange } from '../core/own-controls';

/** Gives the range of a knob of a face as numbers, or nothing for another control. Why: a copy of the knob (OWN CONTROLS, #442) turns over the range of the face when the Audio Tap gives an open one. */
function limitsOf(control: Control | undefined): ControlRange | undefined {
  if (control?.kind !== 'knob') return undefined;
  return { minimum: control.minimum, maximum: control.maximum, ...(control.step ? { step: control.step } : {}), ...(control.unit ? { unit: control.unit } : {}), ...(control.log ? { logarithmic: true } : {}) };
}

export type { Setting, Cap, KnobControl, StepsControl, KeyControl, ChoiceControl, Control, InsertFace, At, PanelKnob, PanelPush, PanelLed, PanelWire, PanelText, PanelVu, PanelSlotIn, PanelItem, Panel } from './insert-face';
export { vuSize, fitVuMeters, travelOf, valueAtTravel, vuMeterSvg, ribbedEdge, elmaKnobSvg, moveVane, FACE_BUMP, panelHtml, installKnobDefinitions } from './insert-panel';
// The names that the module repositories still import: they go when those repositories take the full names (issue 242).
export { fitVuMeters as fitVus, travelOf as toT, valueAtTravel as fromT, installKnobDefinitions as installKnobDefs } from './insert-panel';

/** The localStorage key prefix of the keys of a meter module (xtm.ir.local.<id>). */
const LOCAL = 'xtm.ir.local.';
/** Gives the settings of a meter module: its defaults, then the keys that this browser keeps. Why: a meter module has no DSP in the TAP. */
export function localOf(face: InsertFace): Record<string, Setting> {
  let saved: Record<string, Setting> = {};
  try { saved = JSON.parse(localStorage.getItem(LOCAL + face.id) || '{}'); } catch { /* Nothing kept. */ }
  return { ...face.local, ...saved };
}
/** Keeps one key of a meter module in this browser. */
function setLocal(face: InsertFace, key: string, setting: Setting): void {
  const all = { ...localOf(face), [key]: setting };
  try { localStorage.setItem(LOCAL + face.id, JSON.stringify(all)); } catch { /* This session only. */ }
}

/** The time of the last push of the TAP key of each module (performance.now). */
const taps = new Map<string, number>();

/** Gives the id of the output flow of a rack module (out_flow_id in racks.rs of the TAP). Why: a module must not pick its own output. */
const rackFlowId = (id: string) => `wbs-rack-${id.toLowerCase().replace('.', '-')}`;
/** The channel names of the 2.0, 5.1 and 7.1 layouts, by speaker. */
const LAYOUTS: Record<number, string[]> = { 2: ['L', 'R'], 6: ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'], 8: ['L', 'R', 'C', 'LFE', 'Ls', 'Rs', 'Lrs', 'Rrs'] };
/** Gives the name of channel `c` of `n`: by speaker for a known layout, else by number. */
const channelName = (channelIndex: number, channelCount: number) => LAYOUTS[channelCount]?.[channelIndex] ?? `${channelIndex + 1}`;
/** Gives the height of a monitor bar for a level in dBFS, -60 … 0. */
const barHeight = (decibels: number) => `${Math.max(0, Math.min(100, ((decibels + 60) / 60) * 100)).toFixed(0)}%`;

/**
 * The ids of the open RECEIVERs. The RECEIVER is hidden in the screw below its module (user, 2026-12-05: "this should
 * all be hidden in the screw"). The slot below a module shows only its screw. A click on the screw opens the receiver
 * (the flow, what it transmits, the monitor) over the foot of the module. A second click closes it. The open state
 * stays when the rack draws again.
 */
const receiverOpen = new Set<string>();
/**
 * Gives the screw that hides the RECEIVER of a module. `id`: the key of the slot. `said`: what it receives (its tooltip).
 *
 * Why: other racks whose slots have a receiver (TURRET, INTERCOM) use the same screw.
 */
export const receiverScrew = (id: string, said: string, failed = false): string =>
  `<button type="button" class="ir-rx-screw${failed ? ' ir-rx-err' : ''}" data-ir-rx-screw="${escapeMarkup(id)}" aria-expanded="${receiverOpen.has(id)}" title="${escapeMarkup(`RECEIVER: ${said}`)}" aria-label="${escapeMarkup(`${id} receiver: ${said}`)}"></button>`;
/** Gives ' ir-rx-open' for a slot whose receiver is open. Why: the other racks with a screw draw their slots with it. */
export const receiverSlotOpen = (id: string): string => (receiverOpen.has(id) ? ' ir-rx-open' : '');
/** Handles a click on the screw of a receiver: it opens or closes the receiver. Returns true when the click was on a screw. Why: each rack with screws calls it first. */
export function receiverScrewClick(event: Event): boolean {
  const screw = (event.target as HTMLElement).closest<HTMLElement>('[data-ir-rx-screw]');
  if (!screw) return false;
  const id = screw.dataset.irRxScrew!;
  const open = !receiverOpen.delete(id);
  if (open) receiverOpen.add(id);
  screw.closest('.ir-slot')?.classList.toggle('ir-rx-open', open);
  screw.setAttribute('aria-expanded', String(open));
  return true;
}

/**
 * The rack and channel ID of each module (user, 2026-12-09: "they each need a rack and channel ID"): the code of the
 * rack, its rack number and the place of the module in it ("EQ2·3"), at the bottom left of the foot. InsertRack sets
 * them when it is made.
 */
const moduleIds = new Map<string, string>();
/** Gives the HTML (HyperText Markup Language) of a module ID. Why: other racks show the same ID on their modules. */
export const moduleIdHtml = (id: string | undefined) => (id ? `<div class="mod-id" aria-hidden="true">${id}</div>` : '');
/**
 * The name of each module in words: the model number on its face and its copy, M705E.2. Why: the id of the DSP (AEC-1.2)
 * stays the key of the Tap, the flows and the saved settings, but the user sees and hears the number on the face.
 */
const faceIds = new Map<string, string>();
/** Gives that name; an id of no face is given as it is. */
const faceId = (id: string): string => faceIds.get(id) ?? id;
/** Numbers `faces`, rack by rack: a new rack at a rackBreak or after ten modules. It starts at rack `rack`, with `ch` places used. */
function numberRacks(faces: InsertFace[], code: string, rack = 1, firstChannel = 0): void {
  for (const face of faces) {
    const units = face.units ?? 1; // a wide module takes its places (it is numbered by its first)
    if ((face.rackBreak && firstChannel) || firstChannel + units > 10) { rack++; firstChannel = 0; }
    faceIds.set(face.id, face.model ? face.model + face.id.slice(modelOf(face.id).length) : face.id);
    moduleIds.set(face.id, `${code}${rack}·${firstChannel + 1}`);
    firstChannel += units;
  }
}

/**
 * Gives the RECEIVER of a module (its source picker, what it transmits, the IN/OUT bars) and the screw that opens it
 * on the rack.
 *
 * Why: in the deep view, the INPUT circuit card holds the receiver itself (user, 2026-12-10: "details about the
 * reciever and the reciver selection shall be in the circuit card"). So the rack and the deep view both need it.
 */
function receiverParts(face: InsertFace): { receiver: string; screw: string } {
  const liveModule = racks.live(face.id);
  const own = rackFlowId(face.id);
  // The options of the flows are built one time and shared by the pickers of all modules. A picker holds only its
  // picked flow until it opens (#65).
  const rateTitle = { title: (flow: RackFlow) => `${flow.domain} · ${flow.channels} ch · ${flow.rate / 1000} kHz` };
  const { attribute: optionsAttribute, options: optionsHtml } = flowOptions('ir-rx', () => false, liveModule?.source, rateTitle, own);
  const lost = liveModule && !racks.flows.some((flow) => flow.id === liveModule.source) ? `<option value="${escapeMarkup(liveModule.source)}" selected>${escapeMarkup(liveModule.source_label || liveModule.source)}</option>` : '';
  const bars = (io: string) => `<div class="ir-mon-row" data-io="${io}">${Array.from({ length: liveModule?.channels || 6 }, (_, channelIndex) => `<i title="${escapeMarkup(channelName(channelIndex, liveModule?.channels || 6))}"></i>`).join('')}</div>`;
  // The receiver is above the module, not on its face (user, 2026-12-03: "this should be above the module").
  // A keyed module (the M467 gate) also has a KEY input: the flow that opens it. It is the module itself unless the
  // user picks a different flow (user, 2026-12-04: "the Gate needs a key input" … "default is itself").
  const keyed = face.keyed || !!liveModule?.keyed;
  const key = liveModule?.key ?? '';
  const keyLost = key && !racks.flows.some((flow) => flow.id === key) ? `<option value="${escapeMarkup(key)}" selected>${escapeMarkup(liveModule?.key_label || key)}</option>` : '';
  const { attribute: keyAttribute, options: keyOptionsHtml } = flowOptions('ir-key', () => false, key, { ...rateTitle, prefix: 'KEY ' }, own);
  // What the KEY does: it opens the gate (M467), or its detector hears it (the M466 and its parts, XTM (Ward-Beck XTM console)#133).
  const keyDoes = face.keyDoes ?? (face.id.startsWith('M467') ? 'what opens the gate' : 'what its detector hears');
  const keyPick = keyed
    ? `<select class="ir-rx-pick ir-key-pick"${keyAttribute} data-ir-key-rx="${face.id}" aria-label="${escapeMarkup(`${faceId(face.id)} KEY: ${keyDoes}`)}" title="${escapeMarkup(`KEY: ${keyDoes}`)}"${liveModule ? '' : ' disabled'}><option value="">KEY: itself</option>${keyLost}${keyOptionsHtml}</select>`
    : '';
  const said = liveModule?.error || (liveModule ? `${liveModule.source_label || liveModule.source || 'receiving'}${liveModule.out_label ? ` → ${liveModule.out_label}` : ''}` : racks.online ? 'receiving nothing' : 'needs the Ward-Beck Audio Tap');
  const screw = `<button type="button" class="ir-rx-screw${liveModule ? ' ir-rx-live' : ''}${liveModule?.error ? ' ir-rx-err' : ''}" data-ir-rx-screw="${face.id}" aria-expanded="${receiverOpen.has(face.id)}" title="${escapeMarkup(`RECEIVER: ${said}`)}" aria-label="${escapeMarkup(`${faceId(face.id)} receiver: ${said}`)}"></button>`;
  const receiver = `<div class="wbs-mod-grp ir-rx${keyed ? ' ir-rx-keyed' : ''}" data-title="RECEIVER">
      <select class="ir-rx-pick"${optionsAttribute} data-ir-rx="${face.id}" aria-label="${escapeMarkup(`${faceId(face.id)} receives`)}"${racks.online ? '' : ' disabled title="Start the Ward-Beck Audio Tap: it runs the buckets"'}><option value="">${racks.online ? '— none —' : 'no TAP'}</option>${lost}${optionsHtml}</select>${keyPick}
      <div class="ir-tx${liveModule?.error ? ' ir-tx-err' : ''}${racks.online ? '' : ' ir-tx-note'}" title="${escapeMarkup(liveModule?.error || (liveModule?.out_flow ? `transmits ${liveModule.out_flow}` : racks.online ? '' : 'The Ward-Beck Audio Tap runs the buckets: start it to put this module on a router input'))}">${escapeMarkup(liveModule?.error || liveModule?.out_label || (racks.online ? '' : 'needs the Ward-Beck Audio Tap'))}</div>
      <div class="ir-mon${liveModule ? '' : ' wbs-dim'}" data-ir-mon="${face.id}" title="IN above, OUT below: a bar per channel">${bars('in')}${bars('out')}</div>
    </div>`;
  return { receiver, screw };
}

/**
 * Gives the settings that a face is drawn with. A module with a DSP: those of the TAP (when it receives nothing, the
 * defaults of the panel and its face's initialise), and a face with its own settings has those over them. A standalone
 * face: only its own. A meter module: those of the module that it follows, and its own keys over them.
 *
 * Why: the whole drawing of a face and the drawing of one of its screens (paintSlot) must show the same values.
 */
function drawnSettings(face: InsertFace): Record<string, Setting> {
  if (face.follows) return { ...racks.settingsOf(face.follows), ...localOf(face) };
  if (face.own?.standalone) return face.own.settings();
  return { ...racks.settingsOf(face.id, face.initial), ...face.own?.settings() };
}

/** Gives the HTML of the slot of one module: the receiver, the screw and the face. Why: the rack and the deep view draw each face with it. */
function faceHtml(face: InsertFace, adjusting?: string): string {
  if (face.follows) return meterFaceHtml(face, adjusting);
  if (face.own?.standalone) return standaloneFaceHtml(face, adjusting);
  const liveModule = racks.live(face.id);
  const settings = drawnSettings(face);
  const moduleInformation = inserts.modules.find((candidate) => candidate.id === modelOf(face.id));
  const row = liveModule || face.own ? 0 : -1;
  const { receiver, screw } = receiverParts(face);
  const groups = face.groups.map((group) => {
    const knobs = group.controls.filter((control) => control.kind === 'knob' || control.kind === 'steps');
    const keys = group.controls.filter((control) => control.kind === 'key' || control.kind === 'choice');
    return `<div class="wbs-mod-grp${row < 0 ? ' ir-idle' : ''}" data-title="${escapeMarkup(group.title)}">
      ${keys.length ? `<div class="wbs-keys" style="--wbs-keys:${Math.min(3, keys.reduce((columns, control) => columns + (control.kind === 'choice' ? control.choices.length : 1), 0))}">${keys.map((control) => controlHtml(face, control, settings)).join('')}</div>` : ''}
      ${knobs.length ? `<div class="ir-knobs">${knobs.map((control) => controlHtml(face, control, settings)).join('')}</div>` : ''}
    </div>`;
  }).join('');
  const lamps = face.lamps?.length
    ? `<div class="wbs-mod-grp ir-lamps${row < 0 ? ' ir-idle' : ''}">${face.lamps.map(([lampKey, lampLabel, colour]) => `<span class="ir-lamp ir-lamp-${colour}" data-ir-lamp="${lampKey}"><i></i>${escapeMarkup(lampLabel)}</span>`).join('')}</div>`
    : '';
  const inKey = face.inKey
    ? `<button type="button" class="wbs-key wbs-key-power${settings[face.inKey] ? ' active' : ''}" data-ir-mod="${face.id}" data-ir-key="${face.inKey}" data-ir-kind="key" aria-pressed="${!!settings[face.inKey]}" title="Switch the ${escapeMarkup(faceId(face.id))} in / out">IN</button>`
    : '';
  const units = face.units ?? 1;
  return `<div class="ir-slot${receiverOpen.has(face.id) ? ' ir-rx-open' : ''}" data-rack-units="${units}"${units > 1 ? ` style="--rack-units:${units}"` : ''}${face.rackBreak ? ` data-rack-break="${face.rackBreak === 'page' ? 'page' : 'rack'}"` : ''}>${receiver}${screw}<section class="wbs-mod ir-mod" data-ir-face="${face.id}"${signalTypeAttribute(face.signalType)} aria-label="${escapeMarkup(`${faceId(face.id).replace('.', ' #')} ${moduleInformation?.name ?? face.label}`)}" title="${escapeMarkup(`${moduleInformation?.name ?? face.label}${moduleInformation ? ` (${moduleInformation.year}|${moduleInformation.year - 1967})` : ''}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span${face.homage ? ` data-homage="${escapeMarkup(face.homage)}"` : ''}>${escapeMarkup(face.model ?? modelOf(face.id))}</span></div>
    <div class="wbs-mod-does">${escapeMarkup(face.label)}</div>${moduleIdHtml(moduleIds.get(face.id))}
    ${face.panel ? `<div class="wbs-mod-grp ir-panel-grp${row < 0 ? ' ir-idle' : ''}">${panelHtml(face, face.panel, settings, face.html?.(settings, adjusting), pairKeyHtml(face, faceId(face.id)))}</div>` : `${lamps}${groups}
    <div class="ir-foot${row < 0 ? ' ir-idle' : ''}">${inKey}${pairFootKeyHtml(face, faceId(face.id))}</div>`}
  </section></div>`;
}

/** Gives the HTML of a module with no DSP: only its panel, with its own settings (InsertFace.own.standalone). */
function standaloneFaceHtml(face: InsertFace, adjusting?: string): string {
  const units = face.units ?? 1;
  return `<div class="ir-slot" data-rack-units="${units}"${units > 1 ? ` style="--rack-units:${units}"` : ''}><section class="wbs-mod ir-mod" data-ir-face="${face.id}"${signalTypeAttribute(face.signalType)} aria-label="${escapeMarkup(face.label)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${escapeMarkup(face.model ?? modelOf(face.id))}</span></div>
    <div class="wbs-mod-does">${escapeMarkup(face.label)}</div>${moduleIdHtml(moduleIds.get(face.id))}
    <div class="wbs-mod-grp ir-panel-grp">${panelHtml(face, face.panel!, drawnSettings(face), face.html?.(drawnSettings(face), adjusting))}</div>
  </section></div>`;
}

/** Gives the HTML of a meter module next to another module: only its panel, with its own keys. It is dim while the module that it follows receives nothing. */
function meterFaceHtml(face: InsertFace, adjusting?: string): string {
  const idle = !racks.live(face.follows!);
  return `<div class="ir-slot" data-rack-units="1"${face.rackBreak ? ' data-rack-break="rack"' : ''}><section class="wbs-mod ir-mod" data-ir-face="${face.id}"${signalTypeAttribute(face.signalType)} data-ir-follows="${face.follows}" aria-label="${escapeMarkup(`${faceId(face.id).replace('.', ' #')} ${face.label} of ${faceId(face.follows ?? '')}`)}" title="${escapeMarkup(`${face.label}: ${faceId(face.follows ?? '')}'s meter`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${escapeMarkup(face.model ?? modelOf(face.id))}</span></div>
    <div class="wbs-mod-does">${escapeMarkup(face.label)}</div>${moduleIdHtml(moduleIds.get(face.id))}
    ${face.panel ? `<div class="wbs-mod-grp ir-panel-grp${idle ? ' ir-idle' : ''}">${(() => { const settings = drawnSettings(face); return panelHtml(face, face.panel, settings, face.html?.(settings, adjusting)); })()}</div>` : ''}
  </section></div>`;
}

/**
 * The host of a rack of faces in the bay of a different view (the turret chains of the INTERCOM, COMS.WBSps.ca; user,
 * 2026-12-10: "Right beside each announcer turret I would like an `EQ` and Compressor and GATE"). The element of the rack
 * is a display: contents wrapper in the bay of the host. So the faces have no bay of their own, and the layout puts
 * them with the modules of the host.
 */
export interface InsertHost {
  /** The element that starts the rack when it shows (the element of the rack has no box to watch). */
  seen: HTMLElement;
  /** For the module IDs: the rack number, and the places that the module of the host uses before the first face. */
  rack?: number;
  places?: number;
}

/** Gives the step of a trimmer as a part of its travel: its own step, or one hundredth when it has none (or is `log`). */
const trimmerStep = (control: Control) => oneStep(control) || KNOB_WHEEL;

/** How long the screen of a module shows the value of a trimmer after its last turn. */
const READOUT_MILLISECONDS = 1500;

/**
 * Draws a rack of `faces` into `el` and controls it. `host`: the rack is in the bay of a different view (InsertHost).
 *
 * Why: each insert rack (FILTERS, COMPRESSOR, the console inserts, the turret chains …) is one InsertRack.
 */
export class InsertRack {
  /** The open circuit board of one of the modules: the element of its boards, and deep-panel.ts. */
  private boards: { id: string; root: HTMLElement | null; panel: typeof import('./deep-panel') } | null = null;
  /** What the lamps last drew from: the poll count of racks, the element of the rack, a vane that still moves. */
  private stamp = -1;
  private drawn: Element | null = null;
  private moving = false;
  /** `code`: the short name of the rack in the ID of each module (EQUALISER, DYNAMIC, EFFECTS). */
  constructor(private rackElement: HTMLElement, private faces: InsertFace[], private code = '', private host?: InsertHost) { numberRacks(faces, code, host?.rack, host?.places); }
  /** The element that the lazy loops watch: the element of the rack, or of the host. */
  private get seen(): HTMLElement { return this.host?.seen ?? this.rackElement; }
  /** Gives what module `id` adds to its circuit board (board-parts.ts). Its code loads on the first hold. */
  private async extra(face: InsertFace): Promise<Extra> {
    const panel = await import('./deep-panel');
    const mine: NonNullable<InsertRack['boards']> = this.boards = { id: face.id, root: null, panel };
    return panel.insertExtra(face, (control, value) => controlHtml(face, control, { [control.key]: value }), () => receiverParts(face).receiver,
      (root) => { mine.root = root; this.boards = mine; this.wire(root); }, () => { if (this.boards === mine) this.boards = null; }); // (asked twice, the first one closes: not the second)
  }

  /** Gives what a meter module adds to its circuit board: the dynamics chart of the module that it follows. */
  private async followerExtra(face: InsertFace): Promise<Extra> {
    const { followerExtra } = await import('./deep-panel');
    return followerExtra(this.faces.find((candidate) => candidate.id === face.follows) ?? { id: face.follows!, label: '', groups: [] });
  }

  /**
   * Draws the rack and starts its listeners and its lazy loops.
   *
   * Why: the view that owns the rack calls it one time.
   */
  build(): this {
    installKnobDefinitions();
    // No work off screen (#66, a trace 2026-12-11: each hidden insert rack drew its HTML again at each poll, approximately
    // 0.2 s). A change while the rack is hidden is drawn when the rack shows.
    racks.onChange(() => { if (isShown(this.seen)) this.render(); else this.owed = true; });
    onShown(this.seen, (on) => { if (on && this.owed) { this.owed = false; this.render(); } });
    racks.watch(this.seen); // Lazy: the poll runs only while the rack is on screen.
    void inserts.whenReady().then(() => this.render()); // The defaults of the panels.
    // The circuit board of a module (hold its model number). A meter next to a module shows the chart of that module.
    const face = (id?: string) => this.faces.find((candidate) => candidate.id === id), address = (face: InsertFace) => faceId(face.id).toLowerCase();
    boardSource({
      root: this.rackElement,
      of: (moduleElement) => {
        const found = face(moduleElement.dataset.irFace);
        return found && !found.own?.standalone ? { id: address(found), model: found.model ?? modelOf(found.id), copy: +(/\.(\d+)$/.exec(found.id)?.[1] ?? 1), open: found.follows ? () => this.followerExtra(found) : () => this.extra(found) } : null;
      },
      // (the id of the DSP opens it too: a link from before the face had its own number)
      find: (id) => this.rackElement.querySelector<HTMLElement>(`[data-ir-face="${CSS.escape((this.faces.find((candidate) => address(candidate) === id) ?? this.faces.find((candidate) => candidate.id.toLowerCase() === id))?.id ?? '')}"]`),
    });
    this.render();
    // The pair tape's crease follows the seam when the rack's size changes (seamTapes).
    this.seamObserver.observe(this.rackElement);
    this.wire(this.rackElement);
    // Lazy: the frame loop of the lamps runs only while the rack is on screen. It draws only when the TAP sent new data,
    // the rack drew again, or a vane still moves.
    shownFrames(this.seen, () => {
      // In the bay of a host: do nothing while the faces are on a different tab of the host (rack-ratio.ts .rack-spill).
      if (this.host && this.rackElement.querySelector('.ir-slot')?.classList.contains('rack-spill')) return;
      if (racks.stamp === this.stamp && !this.moving && this.rackElement.firstElementChild === this.drawn) return;
      this.stamp = racks.stamp;
      this.drawn = this.rackElement.firstElementChild;
      this.moving = this.lamps();
    });
    registerApiHover((element) => this.apiOf(element));
    return this;
  }
  /** Starts the listeners of the controls on `root`: the bucket, or the circuit board of one of its modules. */
  private wire(root: HTMLElement): void {
    root.addEventListener('click', (clickEvent) => this.click(clickEvent));
    root.addEventListener('change', (changeEvent) => {
      const receiverSelect = (changeEvent.target as HTMLElement).closest<HTMLSelectElement>('select[data-ir-rx]');
      if (receiverSelect) racks.receive(receiverSelect.dataset.irRx!, receiverSelect.value, this.faces.find((candidate) => candidate.id === receiverSelect.dataset.irRx)?.initial);
      const keySelect = (changeEvent.target as HTMLElement).closest<HTMLSelectElement>('select[data-ir-key-rx]');
      if (keySelect) racks.key(keySelect.dataset.irKeyRx!, keySelect.value);
    });
    root.addEventListener('dblclick', (clickEvent) => this.reset(clickEvent));
    root.addEventListener('pointerdown', (pointerEvent) => this.drag(pointerEvent));
    root.addEventListener('wheel', (wheelEvent) => this.wheel(wheelEvent), { passive: false });
    root.addEventListener('keydown', (keyEvent) => this.keys(keyEvent));
  }

  /** Gives the API (Application Programming Interface) of a control on the Audio Tap. Why: a pointer that rests on a control opens a card with it (src/app/api-hover.ts). */
  private apiOf(element: Element): ApiTarget | null {
    if (!this.rackElement.contains(element) && !this.boards?.root?.contains(element)) return null;
    const moduleElement = element.closest<HTMLElement>('[data-ir-face]') ?? (this.boards?.root?.contains(element) ? this.rackElement.querySelector<HTMLElement>(`[data-ir-face="${CSS.escape(this.boards.id)}"]`) : null) ?? element.closest('.ir-slot')?.querySelector<HTMLElement>('[data-ir-face]');
    const id = (element as HTMLElement).dataset?.irMod ?? (element as HTMLElement).dataset?.irRx;
    if (!id || !moduleElement) return null;
    const module = moduleElement.getAttribute('aria-label') ?? id;
    const does = moduleElement.title || undefined;
    if (element.matches('select[data-ir-rx]')) {
      const liveModule = racks.live(id);
      return { module, does, control: 'RECEIVER', value: liveModule?.source_label || liveModule?.source || 'nothing', range: 'any MXL flow: GET /api/racks/flows',
        method: 'POST', path: '/api/racks', body: { id, source: (element as HTMLSelectElement).value || '<flow id>' }, read: `/api/racks → racks["${id}"].source` };
    }
    const key = (element as HTMLElement).dataset.irKey;
    if (!key) return null;
    const control = this.controlOf(id, key);
    const now = racks.settingsOf(id)[key];
    const kind = (element as HTMLElement).dataset.irKind;
    let send: unknown = now, range: string | undefined;
    if (kind === 'choice') send = (element as HTMLElement).dataset.irVal;
    else if (kind === 'radio') send = +(element as HTMLElement).dataset.irVal!;
    else if (kind === 'key') { send = !now; range = 'true | false'; }
    if (control && control.kind === 'knob') range = `${control.minimum} … ${control.maximum}${control.unit ? ` ${control.unit}` : ''}${control.log ? ' (log)' : ''}`;
    else if (control && control.kind === 'steps') range = `0 … ${control.legends.length - 1}: ${control.legends.join(' · ')}`;
    else if (control && control.kind === 'choice') range = control.choices.map(([choice]) => choice).join(' | ');
    const label = control?.label ?? (element as HTMLElement).getAttribute('aria-label') ?? key;
    return { module, does, control: label, value: String(now ?? '—'), range, range_limits: limitsOf(control),
      method: 'POST', path: '/api/racks',
      ...(key === 'key_db' ? { body: { id, key_db: send }, read: `/api/racks → racks["${id}"].key_db` }
        : { body: { id, settings: { [key]: send } }, read: `/api/racks → racks["${id}"].settings.${key}` }) };
  }

  /** True when a change came while the rack was hidden. */
  private owed = false;
  /** Puts the pair tapes' creases on their seams after a layout of the rack (seamTapes). */
  private readonly seamObserver: ResizeObserver = new ResizeObserver(() => seamTapes(this.rackElement));
  /**
   * Draws the rack again now (when it shows; else when it next shows).
   *
   * Why: a rack whose faces show what another view owns (a turret's tape fed down its microphone chain, COMS) redraws when
   * that changes.
   */
  redraw(): void { if (isShown(this.seen)) this.render(); else this.owed = true; }
  /** Gives the rack other faces (the same modules laid out again: the CONSOLE EQUALISER's banks a row) and draws it again. */
  setFaces(faces: InsertFace[]): void { this.faces = faces; numberRacks(faces, this.code, this.host?.rack, this.host?.places); this.redraw(); }

  /** Draws the bucket, and the parts of an open circuit board. Why: each change of the racks or the settings calls it. */
  private render(): void {
    if (this.dragging) return; // The knob that turns keeps its element.
    if (this.boards) boardChanged();
    // A value that the user types keeps its field.
    const active = document.activeElement;
    if (active && this.rackElement.contains(active) && active.matches('input')) return;
    // Keep the keyboard focus through a redraw (product review 2.7): the same focusable item, counted in order.
    // (the name of a module has its tab stop from module-page.ts: a module drawn again has none)
    const REACH = 'button, select, a[href], [tabindex="0"], .wbs-mod-top > span:last-child';
    const at = active && this.rackElement.contains(active) ? [...this.rackElement.querySelectorAll(REACH)].indexOf(active) : -1;
    const refocus = () => {
      const focusable = at >= 0 && document.activeElement === document.body ? this.rackElement.querySelectorAll<HTMLElement>(REACH)[at] : undefined;
      if (focusable?.matches('span:not([tabindex])')) focusable.tabIndex = -1;
      focusable?.focus({ preventScroll: true });
    };
    const faces = this.faces.map((faceEntry) => faceHtml(faceEntry, this.adjustingKey(faceEntry.id)) + (faceEntry.after?.() ?? '')).join('');
    // Draw again only the modules that changed (rack-patch.ts).
    patchRack(this.rackElement, this.host ? faces : `<div class="wbs-bay ir-bay">${faces}</div>`);
    // Not measured here: the rack was just built, so a read now would lay out the whole new page (XTM.WBSps.ca#351).
    // Watched anew, the observer calls after the browser's own layout and before the paint.
    this.seamObserver.unobserve(this.rackElement);
    this.seamObserver.observe(this.rackElement);
    refocus();
  }

  /** Gives the settings of a module: for a meter module, its own (kept in this browser); for others, from the TAP. Null when it receives nothing. */
  private settingsOf(id: string): Record<string, Setting> | null {
    const ownFace = this.faces.find((candidate) => candidate.id === id && candidate.own);
    if (ownFace) return ownFace.own!.settings();
    const followingFace = this.faces.find((candidate) => candidate.id === id && candidate.follows);
    return followingFace ? localOf(followingFace) : racks.live(id)?.settings ?? null;
  }
  /** Writes a setting: for a meter module, here (returns false: nothing drawn again); for others, to the TAP (racks.set). */
  private write(id: string, key: string, setting: Setting): boolean {
    const ownFace = this.faces.find((candidate) => candidate.id === id && candidate.own);
    if (ownFace) { ownFace.own!.set(key, setting); return false; }
    const followingFace = this.faces.find((candidate) => candidate.id === id && candidate.follows);
    if (!followingFace) return !!racks.set(id, { [key]: setting });
    setLocal(followingFace, key, setting);
    return false;
  }

  /** Finds the control of `key` on module `id`: in its groups, on its panel, or in the preamp. */
  private controlOf(id: string, key: string): Control | undefined {
    const candidate = this.faces.find((found) => found.id === id);
    return [...(candidate?.groups.flatMap((group) => group.controls) ?? []), ...(candidate?.panel?.items.filter((item): item is PanelKnob => item.kind === 'knob') ?? []), ...(this.boards?.panel.PREAMPLIFIER_CONTROLS ?? [])].find((control) => control.key === key);
  }

  /** Handles a click in the rack: screws, tapes, the deep view and the keys. */
  private click(clickEvent: Event): void {
    if (receiverScrewClick(clickEvent)) return;
    // The masking tape of a module: open its editor (the store of its face).
    const tape = (clickEvent.target as HTMLElement).closest<HTMLElement>('.mtape[data-mtape]');
    const tapeFace = tape && this.faces.find((candidate) => candidate.id === tape.closest<HTMLElement>('[data-ir-face]')?.dataset.irFace);
    if (tape && tapeFace?.tapes) { clickEvent.stopPropagation(); editTape(tape, tapeFace.tapes, () => this.render(), tapeFace.tapeMaximum ?? 12); return; }
    const button = (clickEvent.target as HTMLElement).closest<HTMLElement>('button[data-ir-mod]');
    if (!button) return;
    const id = button.dataset.irMod!;
    // The keys of a meter module are its own (kept here), whatever the module that it follows does.
    const followingFace = this.faces.find((candidate) => candidate.id === id && candidate.follows);
    if (followingFace) {
      const key = button.dataset.irKey!;
      setLocal(followingFace, key, button.dataset.irKind === 'radio' ? +button.dataset.irVal! : !localOf(followingFace)[key]);
      this.render();
      return;
    }
    const ownFace = this.faces.find((candidate) => candidate.id === id && candidate.own);
    if (ownFace) {
      const key = button.dataset.irKey!, current = ownFace.own!.settings()[key];
      ownFace.own!.set(key, button.dataset.irKind === 'step'
        ? Math.max(+(button.dataset.irMin ?? -Infinity), Math.min(+(button.dataset.irMax ?? Infinity), +(current ?? 0) + +button.dataset.irStep!))
        : !current);
      this.render();
      return;
    }
    const liveModule = racks.live(id);
    if (!liveModule) return; // It receives nothing: there is nothing to switch.
    const key = button.dataset.irKey!;
    if (button.dataset.irKind === 'step') {
      const lowest = +(button.dataset.irMin ?? -Infinity), highest = +(button.dataset.irMax ?? Infinity);
      racks.set(id, { [key]: Math.max(lowest, Math.min(highest, +(liveModule.settings[key] ?? 0) + +button.dataset.irStep!)) });
    } else if (button.dataset.irKind === 'tap') {
      // TAP: the time between two pushes (user, 2026-12-09: "a tap feature"), in the range of the setting.
      const now = performance.now(), last = taps.get(id) ?? 0, interval = Math.round(now - last);
      taps.set(id, now);
      if (interval >= +(button.dataset.irMin ?? 1) && interval <= +(button.dataset.irMax ?? 1000)) racks.set(id, { [key]: interval });
    } else if (button.dataset.irKind === 'bpm') {
      // BPM: the tempo of the BPM module (Tap /api/bpm, LOGGING ▸ BPM), rounded, in the range of the setting
      // (M465E Multi-tap Echo, XTM.WBSps.ca#140: "tempo from the BPM module"). Loaded on the first push only.
      const lowest = +(button.dataset.irMin ?? 1), highest = +(button.dataset.irMax ?? 999);
      void import('../app/bpm-feed').then(async ({ bpmFeed }) => {
        if (!bpmFeed.now) await bpmFeed.poll();
        const beatsPerMinute = bpmFeed.now?.bpm;
        if (beatsPerMinute && Number.isFinite(beatsPerMinute)) { racks.set(id, { [key]: Math.max(lowest, Math.min(highest, Math.round(beatsPerMinute))) }); this.render(); }
      });
    } else if (button.dataset.irKind === 'choice') racks.set(id, { [key]: button.dataset.irVal! });
    else if (button.dataset.irKind === 'radio') racks.set(id, { [key]: +button.dataset.irVal! });
    else racks.set(id, { [key]: !liveModule.settings[key] });
    this.render();
  }

  /** The trimmer that a hand turns now, or turned a moment ago: the screen of its module shows its value. */
  private adjusting: { id: string; key: string; slot: string; timer: number } | null = null;
  private adjustingKey(id: string): string | undefined { return this.adjusting?.id === id ? this.adjusting.key : undefined; }
  /** Draws one `html` part of a module again (InsertFace.html), while the knob that turns keeps its element. */
  private paintSlot(id: string, slot: string): void {
    const face = this.faces.find((candidate) => candidate.id === id);
    const element = this.rackElement.querySelector(`[data-ir-face="${CSS.escape(id)}"] [data-ir-slot="${slot}"]`);
    const markup = face?.html?.(drawnSettings(face), this.adjustingKey(id))[slot];
    if (element && markup !== undefined) element.innerHTML = markup;
  }
  /** Shows the value of a trimmer on its module's screen while a hand holds it, and for a short time after the last turn. */
  private showAdjusting(id: string, knob: PanelKnob): void {
    const slot = knob.trimmer?.screen;
    if (!slot) return;
    window.clearTimeout(this.adjusting?.timer);
    const before = this.adjusting;
    // a different screen that still shows a trimmer goes back to its own text first
    this.adjusting = null;
    if (before && (before.id !== id || before.slot !== slot)) this.paintSlot(before.id, before.slot);
    this.adjusting = { id, key: knob.key, slot, timer: 0 };
    this.paintSlot(id, slot);
    if (!this.dragging) this.releaseAdjusting();
  }
  /** Gives the screen its own text back after the readout time. Why: a held trimmer keeps its value on the screen, so the time starts when the hand lets go. */
  private releaseAdjusting(): void {
    const shown = this.adjusting;
    if (!shown) return;
    window.clearTimeout(shown.timer);
    shown.timer = window.setTimeout(() => { this.adjusting = null; this.paintSlot(shown.id, shown.slot); }, READOUT_MILLISECONDS);
  }

  /** Turns a knob by `dt` (knobs: a fraction of the travel; steps: positions) and writes the new value. */
  private turn(knob: HTMLElement, change: number, from?: number): void {
    const id = knob.dataset.irMod!, key = knob.dataset.irKey!;
    const control = this.controlOf(id, key);
    const settings = this.settingsOf(id);
    if (!control || !settings) return;
    const words = control.kind === 'knob' ? (control as PanelKnob).values : undefined;
    const current = words ? Math.max(0, words.indexOf(String(settings[key]))) : typeof settings[key] === 'number' ? (settings[key] as number) : 0;
    let value: number;
    if (control.kind === 'steps') value = Math.max(0, Math.min(control.legends.length - 1, Math.round((from ?? current) + change)));
    else if (control.kind === 'knob') value = valueAtTravel(control, Math.max(0, Math.min(1, (from ?? travelOf(control, current)) + change)));
    else return;
    if (value === current) return;
    if (this.write(id, key, words ? words[value] : value)) return;
    if (this.boards?.id === id && this.boards.root) this.boards.panel.paintCurve(this.boards.root, id);
    // Draw only this knob again while it turns.
    const travel = control.kind === 'steps' ? value / (control.legends.length - 1) : travelOf(control, value);
    const rot = knob.querySelectorAll('.ir-rot');
    // A panel knob turns on its own arc (the knobs of the M402B are switches whose group control is a steps).
    const panelKnob = knob.classList.contains('ir-pknob') ? this.faces.find((candidate) => candidate.id === id)?.panel?.items.find((item): item is PanelKnob => item.kind === 'knob' && item.key === key) : undefined;
    if (rot.length && panelKnob) {
      rot.forEach((group) => group.setAttribute('transform', knobTransform(travel, panelKnob)));
      knob.title = `${panelKnob.label} ${formatOf(panelKnob)(value)}`;
      if (panelKnob.trimmer) this.showAdjusting(id, panelKnob);
    } else {
      knob.querySelector('svg')!.outerHTML = knobSvg(travel, control, control.kind === 'steps' ? control.legends.length : undefined);
      knob.querySelector('.ir-val')!.textContent = control.kind === 'steps' ? control.legends[value] : formatOf(control)(value);
    }
    knob.setAttribute('aria-valuenow', String(value));
  }

  /** True while the user drags a knob. */
  private dragging = false;
  /**
   * Turns a knob by the drag law (knob-drag.ts): up / down, 200 pixels for the sweep, a step for each 24 pixels of a stepped
   * knob, Shift / Control / a second finger 4× finer, a tap changes nothing.
   */
  private drag(pointerEvent: PointerEvent): void {
    const knob = (pointerEvent.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob || !this.settingsOf(knob.dataset.irMod!)) return;
    const control = this.controlOf(knob.dataset.irMod!, knob.dataset.irKey!);
    const settings = this.settingsOf(knob.dataset.irMod!);
    if (!control || !settings) return;
    const words = control.kind === 'knob' ? (control as PanelKnob).values : undefined;
    const current = words ? Math.max(0, words.indexOf(String(settings[control.key]))) : (settings[control.key] as number);
    const start = () => { this.dragging = true; };
    const end = () => { this.dragging = false; this.releaseAdjusting(); this.render(); };
    start();
    if (control.kind === 'steps') { knobDrag(pointerEvent, knob, { steps: control.legends.length, from: current, to: (position) => this.turn(knob, position, 0), end }); return; }
    if (control.kind !== 'knob') { this.dragging = false; return; }
    const trimmer = (control as PanelKnob).trimmer;
    // (a finger's second tap lands on the touch bar, not on the knob: it gets the centring itself, and the drag is over)
    const centre = () => { this.dragging = false; this.centre(knob.dataset.irMod!, control as PanelKnob); };
    if (trimmer && this.adjustingKey(knob.dataset.irMod!) === control.key) window.clearTimeout(this.adjusting?.timer);
    if (trimmer) { knobDrag(pointerEvent, knob, { turns: trimmer.turns, quantum: oneStep(control), from: travelOf(control, current), to: (travel) => this.turn(knob, travel, 0), start, end, reset: centre }); return; }
    const positions = knobPositions(control);
    if (positions) knobDrag(pointerEvent, knob, { steps: positions, from: Math.round(travelOf(control, current) * (positions - 1)), to: (position) => this.turn(knob, position / (positions - 1), 0), end });
    else knobDrag(pointerEvent, knob, { from: travelOf(control, current), to: (travel) => this.turn(knob, travel, 0), start, end });
  }

  /** Turns a knob by the wheel: one notch is 1 % of the travel (at least its own step), or one step of a stepped knob. */
  private wheel(wheelEvent: WheelEvent): void {
    const knob = (wheelEvent.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob || !this.settingsOf(knob.dataset.irMod!)) return;
    wheelEvent.preventDefault();
    const control = this.controlOf(knob.dataset.irMod!, knob.dataset.irKey!);
    const positions = control?.kind === 'knob' ? knobPositions(control) : undefined;
    if (control?.kind === 'steps') { const notches = wheelNotches(wheelEvent); if (notches) this.turn(knob, notches); return; }
    if (positions) { const notches = wheelNotches(wheelEvent); if (notches) this.turn(knob, notches / (positions - 1)); return; }
    // a trimmer: one step for each notch of the wheel
    if (control?.kind === 'knob' && (control as PanelKnob).trimmer) { const notches = wheelNotches(wheelEvent); if (notches) this.turn(knob, notches * trimmerStep(control)); return; }
    const turned = wheelTurn(wheelEvent, oneStep(control));
    if (turned) this.turn(knob, turned);
  }

  /** Turns a knob with the arrow keys. */
  private keys(keyEvent: KeyboardEvent): void {
    const knob = (keyEvent.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob) return;
    const control = this.controlOf(knob.dataset.irMod!, knob.dataset.irKey!);
    const direction = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[keyEvent.key];
    if (!direction) return;
    keyEvent.preventDefault();
    const trimmer = control?.kind === 'knob' && !!(control as PanelKnob).trimmer;
    this.turn(knob, direction * (control?.kind === 'steps' ? 1 : trimmer ? trimmerStep(control) : Math.max(0.01, oneStep(control))));
  }

  /** Sets a knob to its default on a double-click. */
  private reset(clickEvent: Event): void {
    const knob = (clickEvent.target as HTMLElement).closest<HTMLElement>('.ir-knob');
    if (!knob) return;
    const id = knob.dataset.irMod!, key = knob.dataset.irKey!;
    const followingFace = this.faces.find((candidate) => candidate.id === id && candidate.follows);
    const defaultValue = this.faces.find((candidate) => candidate.id === id)?.own?.defaults?.[key] ?? (followingFace ? followingFace.local?.[key] : inserts.defaultsOf(id)[key]);
    // a trimmer goes to the centre of its range, whatever its DSP starts with
    const control = this.controlOf(id, key);
    if (control?.kind === 'knob' && (control as PanelKnob).trimmer) { this.centre(id, control as PanelKnob); return; }
    if (typeof defaultValue === 'number' && this.settingsOf(id)) { this.write(id, key, defaultValue); this.render(); }
  }

  /** Puts a trimmer at the centre of its range: its screw upright, its value on the screen. */
  private centre(id: string, trimmer: PanelKnob): void {
    if (!this.settingsOf(id)) return;
    const value = valueAtTravel(trimmer, 0.5);
    this.write(id, trimmer.key, value);
    this.render();
    // the screw may have been turned in place since the last draw: turn it, also when the rack's markup reads the same
    const knob = this.rackElement.querySelector(`[data-ir-face="${CSS.escape(id)}"] [data-ir-key="${trimmer.key}"]`);
    knob?.querySelector('.ir-rot')?.setAttribute('transform', knobTransform(travelOf(trimmer, value), trimmer));
    knob?.setAttribute('aria-valuenow', String(value));
    knob?.setAttribute('title', `${trimmer.label} ${formatOf(trimmer)(value)}`);
    this.showAdjusting(id, trimmer);
  }

  /** Lights the lamps and moves the meters of the modules from their meters. Returns true while a vane moves. Why: the frame loop calls it when something changed. */
  private lamps(): boolean {
    let moving = false;
    this.rackElement.querySelectorAll<HTMLElement>('[data-ir-face]').forEach((moduleElement) => {
      const id = moduleElement.dataset.irFace!;
      // A meter module reads the module that it follows, through its own keys.
      const followingFace = moduleElement.dataset.irFollows ? this.faces.find((candidate) => candidate.id === id) : undefined;
      const live = racks.live(moduleElement.dataset.irFollows ?? id);
      // The monitor: one bar for each channel, in and out.
      moduleElement.querySelectorAll<HTMLElement>('.ir-mon-row').forEach((row) => {
        const levels = row.dataset.io === 'in' ? live?.in_dbfs : live?.out_dbfs;
        row.querySelectorAll<HTMLElement>('i').forEach((bar, channelIndex) => {
          const decibels = levels?.[channelIndex] ?? -120;
          const height = barHeight(decibels);
          if (bar.style.getPropertyValue('--h') !== height) bar.style.setProperty('--h', height);
          bar.classList.toggle('hot', decibels > -12 && decibels <= -3);
          bar.classList.toggle('over', decibels > -3);
        });
      });
      // A face that draws its readings (the CM-14's bars, the CM-15's curves) draws them from its meters.
      const drawn = this.faces.find((candidate) => candidate.id === id && candidate.draw);
      if (drawn && !followingFace) drawn.draw!(moduleElement, (racks.meters(id) as Record<string, unknown> | null) ?? null);
      const lamps = moduleElement.querySelectorAll<HTMLElement>('[data-ir-lamp]');
      const vuMeters = moduleElement.querySelectorAll<HTMLElement>('[data-ir-vu]');
      if (!lamps.length && !vuMeters.length) return;
      const meters = followingFace?.meters ? (live ? followingFace.meters(live, localOf(followingFace)) : null) : racks.meters(id);
      const settings = followingFace && live ? { ...live.settings, ...localOf(followingFace) } : live?.settings;
      lamps.forEach((lamp) => {
        const lampKey = lamp.dataset.irLamp ?? '', not = lampKey.startsWith('!'), key = not ? lampKey.slice(1) : lampKey;
        const metered = !key || (!!meters && (not ? !meters[key] : !!meters[key]));
        const when = (lamp.dataset.irWhen ?? '').split(',').filter(Boolean).every((condition) => !!settings?.[condition]);
        const lit = !!settings && metered && when;
        lamp.classList.toggle('lit', lit);
        // A lamp that a key lights (no meter behind it) pulses 20 % at 1 PPS (Pulse Per Second) (user, 2026-12-05), all on the second.
        const pulse = lit && !key && !!lamp.dataset.irWhen;
        if (pulse !== lamp.classList.contains('ir-pulse')) {
          lamp.style.animationDelay = pulse ? `-${Date.now() % 1000}ms` : '';
          lamp.classList.toggle('ir-pulse', pulse);
        }
      });
      const face = followingFace ?? this.faces.find((candidate) => candidate.id === id);
      if (face?.screens) {
        const screenTexts = face.screens((meters as Record<string, unknown> | null) ?? null);
        moduleElement.querySelectorAll<HTMLElement>('[data-ir-screen]').forEach((screenElement) => setDotName(screenElement, screenTexts[screenElement.dataset.irScreen!] ?? '', +(screenElement.dataset.irCols ?? 8)));
      }
      vuMeters.forEach((meter) => {
        const decibels = typeof meters?.[meter.dataset.irVu!] === 'number' ? (meters[meter.dataset.irVu!] as number) : -30;
        const dial = meter.querySelector('.ir-vusq-needle');
        // the plate's remote: the pointer at the reverberation time that LONG / SHORT set (1: 4.5 s, 0: 1.8 s)
        if (meter.dataset.irRt) { if (moveReverberationTime(meter.querySelector('.ir-vu-needle')!, settings?.[meter.dataset.irRt] ? 4.5 : 1.8)) moving = true; return; }
        if (dial ? moveDial(dial, decibels) : moveVane(meter.querySelector('.ir-vu-needle')!, decibels)) moving = true;
      });
    });
    return moving;
  }
}

/**
 * Puts the crease of each pair tape (a meter module's tape over the module it follows) on the seam of the two modules.
 *
 * Why: the tape sits in the panel's text box, narrower than the module, so CSS (Cascading Style Sheets) alone centres it on that box's edge, not
 * on the module's edge (user, 2026-12-13: "this masking tape line should be AT the border of the two modules"). Sets
 * --ir-seam-dx on the tape: how far the box's left edge is in from the module's (insert-rack.css reads it).
 */
function seamTapes(root: HTMLElement): void {
  // all the reads first, then all the writes: one layout for the whole rack
  const at = [...root.querySelectorAll<HTMLElement>('.ir-mod[data-ir-follows] .ir-tape-4')].flatMap((tape): [HTMLElement, number][] => {
    const box = tape.parentElement;
    const moduleElement = tape.closest<HTMLElement>('.ir-mod');
    if (!box || !moduleElement || !box.offsetWidth) return [];
    const boxRectangle = box.getBoundingClientRect();
    const scale = boxRectangle.width / box.offsetWidth || 1; // a rack drawn scaled: back to CSS pixels of the tape
    return [[tape, (boxRectangle.left - moduleElement.getBoundingClientRect().left) / scale]];
  });
  at.forEach(([tape, offset]) => tape.style.setProperty('--ir-seam-dx', `${offset.toFixed(2)}px`));
}
