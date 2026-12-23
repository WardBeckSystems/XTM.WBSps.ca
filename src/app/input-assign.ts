/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The input assignment: each of the XTM-4's INPUT 1-4 keys plays any input.
 *
 * Why it is a separate file: the assignment state (which input is on which key) and its playback are one job. Many
 * parts read it. Used by: src/app.ts, model-bindings.ts, src/views/data-stream-view.ts and the XTM (Ward-Beck XTM console) skins
 * (src/views/xtm/skins/mccurdy/center.ts, wbs/vintage-center.ts).
 * - The list holds all the inputs that the console knows: each item of the input device list (sound cards, TAP buses,
 *   the Linux host, MXL (Media eXchange Layer) flows, NMOS (Networked Media Open Specifications) nodes), the shared browser tab, the POD-33 and the Bit Buddy.
 * - Hold or right-click a key to select its input (the picker is in input-picker.ts). The key's caption shows the
 *   name of the input.
 * - Each browser keeps its own assignments.
 */

import type { AppContext } from './app-context';
import { onConsentBanner } from './consent-banner';
import { captureAllowed, onAudioNotice } from './audio-notice';
import { onTapDownload } from './no-tap';
import type { AudioSync } from './audio-sync';
import { isPopOut } from '../audio/engine/sources/system-audio';
import { fullDeviceList } from './device-selector';

export { openInputPicker } from './input-picker';

/** One input in the list: its id, full name, short caption and group. Why: the picker and the captions use it. */
export interface InputChoice { id: string; name: string; short: string; group: string }

/** The localStorage key of the assignments. */
const KEY = 'xtm.inputAssign';
/** The default input of each key. The tone is input 4 (the TEST `GEN` key of the XTM-4). */
const DEFAULTS = ['dev:', 'tab', 'bitbuddy', 'pod33'];
/** The inputs that are not in the device list: the tab, the generators and the network receiver. */
const BUILTIN: InputChoice[] = [
  { id: 'tab', name: 'Browser Tab', short: 'TAB', group: 'Console' },
  { id: 'pod33', name: 'POD-33 REF 1', short: 'POD-33', group: 'Console' },
  { id: 'pod33:2', name: 'POD-33 REF 2', short: 'POD-33 REF 2', group: 'Console' },
  { id: 'pod33:3', name: 'POD-33 REF 3', short: 'POD-33 REF 3', group: 'Console' },
  { id: 'pod33:4', name: 'POD-33 REF 4', short: 'POD-33 REF 4', group: 'Console' },
  { id: 'bitbuddy', name: 'Bit Buddy', short: 'BIT BUDDY', group: 'Console' },
  { id: 'netrx', name: 'Network Receiver (CH 8)', short: 'NETWORK', group: 'AoIP' },
];
/** The router input index of the built-in generators and the tab. */
const ROUTER_INDEXES: Record<string, number> = { tab: 1, pod33: 2, 'pod33:2': 3, 'pod33:3': 4, 'pod33:4': 5, bitbuddy: 6, netrx: 7 };
/**
 * The Web Router input rows (`CH` 1-8) as key assignments.
 * `CH` 1 (Soundcard In) is the default input. `CH` 3-6 are the four reference tones of the POD-33 (`REF` 1-4). `CH` 8 is the
 * network receiver. (`CH` 9 MoIP left the router on 2026-12-08.)
 */
const ROUTER_ROWS = ['dev:', 'tab', 'pod33', 'pod33:2', 'pod33:3', 'pod33:4', 'bitbuddy', 'netrx'];
/** The functions to call after each assignment. Why: the router mirrors the assignments (bindRouterMeterInputs). */
const assignListeners = new Set<() => void>();

/** The input id of each key (index 0 = INPUT 1). 'none' = nothing routed. */
let assigned: string[] = load();
/** id → caption, from the device list. */
const names = new Map<string, string>();

/** Reads the assignments from localStorage, or gives the defaults. */
function load(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || 'null');
    // Pink noise is removed. The sweep and noise sources of the Bit Spitter replace it.
    if (Array.isArray(stored) && stored.length === 4) return stored.map((inputId, inputIndex) => (String(inputId) === 'pink' ? DEFAULTS[inputIndex] : String(inputId)));
  } catch { /* A private window. */ }
  return [...DEFAULTS];
}
/** Writes the assignments to localStorage. A blocked storage is ignored. */
function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(assigned)); } catch { /* Ignore. */ }
}

/** Gives a clean device name: "📡 [XMXL (cross-machine Media eXchange Layer) 8467] ⚡ Master Bus (Float32 Stereo)" → "Master Bus". It decodes mDNS escapes (\\032). */
function cleanLabel(text: string): string {
  const cleaned = text
    .replace(/\\(\d{3})/g, (_, octalCode) => String.fromCharCode(parseInt(octalCode, 10)))
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/\s+/g, ' ')
    .trim();
  const head = cleaned.split(' (')[0].trim();
  return head || cleaned || text.trim();
}
/** Gives a short caption in capitals, maximum 11 characters. Why: the caption must fit on the key. */
function shortOf(name: string): string {
  const upperName = name.toUpperCase().replace(/^MONITOR OF\s+/, '').replace(/^WARD-BECK\s+(TAP\s+\d:\s*)?/, '').replace(/[^A-Z0-9 \-/.]/g, '').trim();
  return upperName.length > 11 ? upperName.slice(0, 10).trim() + '…' : upperName || 'INPUT';
}
/** Gives the group of a device-list value: Sound cards, MXL or AoIP. */
function groupOf(value: string): string {
  if (value === '' ) return 'Sound cards';
  if (value.startsWith('__NMOS_')) return 'AoIP';
  if (value.startsWith('__XMXL_') || value === '__WBS_LINUX_HOST__') return 'MXL';
  return 'Sound cards';
}

/** Gives all the inputs that a key can play, in list order (by group). Why: the picker shows this list. */
export function inputChoices(): InputChoice[] {
  fullDeviceList(); // the hidden select holds only the selected flow until a list asks for all (#39)
  const deviceSelect = document.getElementById('selectDevice') as HTMLSelectElement | null;
  const devices: InputChoice[] = [];
  const seen = new Set<string>();
  for (const option of Array.from(deviceSelect?.options ?? [])) {
    const name = option.value === '' ? 'Default input' : cleanLabel(option.text);
    const choice = { id: 'dev:' + option.value, name, short: option.value === '' ? 'SOUNDCARD' : shortOf(name), group: groupOf(option.value) };
    names.set(choice.id, choice.short);
    const key = choice.group + '|' + name.toLowerCase();
    if (seen.has(key)) continue; // The same flow found two times (for example by NMOS and by SAP (Session Announcement Protocol)).
    seen.add(key);
    devices.push(choice);
  }
  const order = ['Sound cards', 'Console', 'MXL', 'AoIP'];
  return [...devices, ...BUILTIN].sort((first, second) => order.indexOf(first.group) - order.indexOf(second.group));
}

/** Gives the input id of key n (1-4). Why: many parts must know what a key plays. */
export function inputAssignment(inputNumber: number): string {
  return assigned[inputNumber - 1] || DEFAULTS[inputNumber - 1];
}

/** Gives the stored id of key n with no default (undefined when none). Why: the picker marks the stored item only. */
export function assignedId(inputNumber: number): string {
  return assigned[inputNumber - 1];
}

/**
 * Gives the TAP's flow of a POD-33 `REF` input: 'pod33' is `REF` 1 (wbs-flow-ref-tone), 'pod33:2' … 'pod33:4' are
 * wbs-flow-ref-tone-2 … -4 (WebRouter refFlow). Why: before, every `REF` read `REF` 1's ring.
 */
function referenceFlowId(id: string): string {
  const reference = id === 'pod33' ? 1 : Number(id.split(':')[1]) || 1;
  return reference === 1 ? 'wbs-flow-ref-tone' : `wbs-flow-ref-tone-${reference}`;
}

/** Gives the TAP's MXL ring that carries input `id`, or null (the browser tab, a sound card). Why: the meters read that ring. */
export function inputFlowId(id: string): string | null {
  if (id.startsWith('pod33')) return referenceFlowId(id);
  if (id === 'bitbuddy') return 'wbs-flow-bit-spitter';
  if (id === 'netrx') return 'wbs-network-ams81'; // The AMS-81 stereo fold-down.
  if (id === 'moiprx') return 'wbs-moip-ams81';
  if (id === 'dev:' || id === 'dev:__WBS_LINUX_HOST__') return 'wbs-flow-master-stereo';
  const captureMatch = /^dev:__XMXL_\d+_(.+)__$/.exec(id);
  return captureMatch ? captureMatch[1] : null;
}

/**
 * Gives the alias of a router input ('' = none). The alias is the name on the yellow screens of the M498
 * (WebRouter m498.ts, localStorage key wr.inAlias, by router row).
 */
function routerAlias(id: string): string {
  const row = id === 'dev:' ? 0 : ROUTER_INDEXES[id];
  if (row === undefined) return '';
  try { const aliases = JSON.parse(localStorage.getItem('wr.inAlias') || '[]'); return Array.isArray(aliases) ? String(aliases[row] ?? '').toUpperCase() : ''; } catch { return ''; }
}

/**
 * Gives the caption of key n (1-4): the router alias, else the short name, else "INPUT n". '—' = nothing routed.
 *
 * Why: the skins draw the caption on the panel art.
 */
export function inputCaption(inputNumber: number): string {
  const id = assigned[inputNumber - 1];
  if (id === 'none') return '—';
  const alias = routerAlias(id);
  if (alias) return alias; // The input's name in all places (user, 2026-12-06: the input selectors' aliases).
  const builtin = BUILTIN.find((choice) => choice.id === id);
  if (builtin) return builtin.short;
  if (id === 'dev:') return 'SOUNDCARD';
  if (!names.has(id)) inputChoices();
  return names.get(id) || 'INPUT ' + inputNumber;
}

/**
 * Plays the input of key n. Call it directly from the click, because the tab picker of the browser needs the gesture.
 *
 * Why: each INPUT key, SOURCE and the router's meter columns use it. It also sets the meter mode for the kind of input.
 */
export function selectAssignedInput(context: AppContext, sync: AudioSync, inputNumber: number): void {
  const { model, audio, webRouter } = context;
  const id = assigned[inputNumber - 1] || DEFAULTS[inputNumber - 1];
  if (!model.power) return;
  if (id === 'none') { silenceInput(context, sync, inputNumber); return; } // Removed from the router: nothing plays.

  // The mode follows the kind of source (reference level, meter law). Tell the hardware-mode sync that the source
  // is in place, so that it does not connect another source over it.
  if (id === 'tab') { model.mode = 'D'; model.d.src = 1; }
  else if (id.startsWith('dev:') || id === 'netrx' || id === 'moiprx') { model.mode = 'A'; model.a.src = 0; }
  else { model.mode = 'S'; }
  sync.isAudioStarted = true;
  model.selectedInput = inputNumber;
  model.inputAssigned = true;
  model.flash(inputCaption(inputNumber).slice(0, 9));
  model.saveEEPROM();

  // One input at a time: else the Bit Buddy plays under this input. (The `REF`s of the POD-33 run on their own.)
  if (webRouter && !id.startsWith('pod33')) webRouter.quietPod33();
  if (webRouter && id !== 'bitbuddy' && webRouter.bitBuddyEngaged) webRouter.setBitBuddy(false);

  if (id === 'dev:' && (webRouter as any)?.daemonOnline) {
    // The default input with the TAP on: the meters read the TAP's master bus (what the system plays). This is the
    // ring that this key shows. A named device has its own meter (below).
    window.dispatchEvent(new CustomEvent('xtm:meter-flow', { detail: { port: 8467, flowId: 'wbs-flow-master-stereo' } }));
    webRouter?.markInput(0); // The router's Soundcard In row is this input. It also comes on there.
  } else if (id.startsWith('dev:')) {
    webRouter?.markInput(0);
    fullDeviceList(); // the key's flow may not be drawn in the hidden select (#39)
    const deviceSelect = document.getElementById('selectDevice') as HTMLSelectElement | null;
    const value = id.slice(4);
    if (deviceSelect && Array.from(deviceSelect.options).some((option) => option.value === value)) {
      deviceSelect.value = value;
      deviceSelect.dispatchEvent(new Event('change'));
    } else {
      model.flash('NO INPUT');
    }
  } else if (id.startsWith('pod33') && !(webRouter as any)?.daemonOnline) {
    // The router's POD-33 needs the Tap: without it, the page plays the tone (#162).
    void audio.ensureContext().then(() => { if (model.selectedInput === inputNumber) audio.startTestGenerator('sine1k'); });
  } else if (webRouter && ROUTER_INDEXES[id] !== undefined) {
    webRouter.selectInput(ROUTER_INDEXES[id]); // This also turns on the router's input strip.
    // A `REF` with the TAP there, while the page's audio waits for a click (a reload: the browser keeps the AudioContext
    // suspended): the page's own copy of the tone waits with it (Generators when-running.ts), so the meters read the
    // TAP's `REF` flow, as for the Bit Buddy. Once the audio runs the page's copy takes over again.
    // Why: the user, 2026-12-19: "i see the flux capacitor and nothing on the meters"; the flux capacitor drew the TAP's
    // `REF` ring while the meters waited on the page's tone, and the hunt never saw it (reaches: no node, no flow).
    if (id.startsWith('pod33') && (webRouter as any).daemonOnline && audio.ctx?.state !== 'running') {
      window.dispatchEvent(new CustomEvent('xtm:meter-flow', { detail: { port: 8467, flowId: referenceFlowId(id) } }));
    }
  } else if (id === 'tab') {
    audio.connectSystemAudio('browser');
  }
  // The routing above can change mode / lastModeKey. Mark this mode as connected, and keep this key on.
  sync.lastModeKey = model.mode + ':' + (model.mode === 'A' ? model.a.src : model.mode === 'D' ? model.d.src : model.s.pair[0]);
  model.selectedInput = inputNumber;
  model.inputAssigned = true;
  model.notify();
  verifyInput(context, sync, inputNumber, id);
}

/**
 * Starts the tone from the TONE key beside NO INPUT (src/views/no-input.ts): the INPUT key that plays the POD-33
 * (TEST `GEN`), else the tone on no key. Why: the same tone and the same lit key as when the user presses TEST `GEN`.
 */
export function startTone(context: AppContext, sync: AudioSync): void {
  const { model } = context;
  window.audioReady = true;
  void window.audioContext?.resume();
  const inputNumber = [1, 2, 3, 4].find((candidate) => inputAssignment(candidate).startsWith('pod33'));
  if (inputNumber) { selectAssignedInput(context, sync, inputNumber); return; }
  model.clearInput();
  model.mode = 'S';
  void sync.syncAudioWithHardwareMode(model);
}

/**
 * Stops all sound for an empty input (nothing routed to its `MTR` column). The generators stop and the needles fall.
 *
 * Why: an empty input plays nothing. The key stays on, because it is the selected input.
 */
function silenceInput(context: AppContext, sync: AudioSync, inputNumber: number): void {
  const { model, audio, webRouter } = context;
  webRouter?.quietPod33();
  if (webRouter?.bitBuddyEngaged) webRouter.setBitBuddy(false);
  (audio as any).stopCurrentSource?.();
  // The hardware-mode sync must not connect a source again under it.
  sync.isAudioStarted = true;
  sync.lastModeKey = model.mode + ':' + (model.mode === 'A' ? model.a.src : model.mode === 'D' ? model.d.src : model.s.pair[0]);
  model.selectedInput = inputNumber;
  model.inputAssigned = true;
  model.flash('NO INPUT');
  model.notify();
}

/** Tells if the meter reads the source of input `id`. Why: the hunt and the check after a press use it. */
function reaches(context: AppContext, id: string): boolean {
  const audioState: any = context.audio;
  const flow = audioState.mxlFeed?.flowId as string | undefined;
  return id === 'tab' ? audioState.sourceType === 'system'
    : id.startsWith('pod33') ? !!audioState.pod33Node || flow === referenceFlowId(id) || (audioState.sourceType === 'test' && !(context.webRouter as any)?.daemonOnline)
    : id === 'bitbuddy' ? !!audioState.bitBuddyNode || flow === 'wbs-flow-bit-spitter'
    : id === 'netrx' || id === 'moiprx' ? flow === inputFlowId(id)
    : id === 'dev:' && (context.webRouter as any)?.daemonOnline ? flow === 'wbs-flow-master-stereo'
    : id.startsWith('dev:') ? audioState.sourceType === 'mic' || audioState.sourceType === 'mxl' || audioState.sourceType === 'system'
    : true;
}

/**
 * Looks for the source of the selected input each 3 s, and connects it again when it is not on the meters.
 *
 * Why: the user asked for it (user, 2026-12-10: "it should always be hunting for a [source] to connect with if it's
 * there.... if the tab is online try for it"; "Both").
 * - The hunt runs while the tab is online and visible and the meter is on.
 * - When the Tap answers, the selected input is applied again at once, then maximum one time each 10 s.
 * - With no Tap and nothing playing, the next click or key asks for a tab to share. Chrome shows its picker only
 *   on a gesture.
 */
export function huntInput(context: AppContext, sync: AudioSync): void {
  let tapWas = false, triedAt = 0, armed = false;
  const live = () => navigator.onLine && document.visibilityState === 'visible' && context.model.power && context.model.selectedInput > 0;
  const onGesture = (gestureEvent: Event) => {
    // The answer to the memory question first (#152), and the way to the download (#151).
    if (onConsentBanner(gestureEvent) || onTapDownload(gestureEvent) || onAudioNotice(gestureEvent)) return;
    // No share picker before the audio notice says CONNECT AUDIO (user, 2026-12-18: the capture opened unasked).
    if (!captureAllowed()) return;
    // Moving the focus is no answer either: Tab, or the skip link to the view keys (#160). Why: the picker came up at the
    // first Tab press and took the keyboard.
    if (gestureEvent instanceof KeyboardEvent && (gestureEvent.key === 'Tab' || (gestureEvent.target as Element | null)?.closest?.('.skip-link'))) return;
    armed = false;
    removeEventListener('pointerdown', onGesture, true);
    removeEventListener('keydown', onGesture, true);
    const audioState: any = context.audio, inputNumber = context.model.selectedInput;
    if (!live() || (context.webRouter as any)?.daemonOnline || reaches(context, inputAssignment(inputNumber))) return;
    if (inputAssignment(inputNumber) === 'tab') selectAssignedInput(context, sync, inputNumber);
    else if (audioState.sourceType !== 'system') void context.audio.connectSystemAudio('browser');
  };
  const tick = () => {
    if (!live()) return;
    const inputNumber = context.model.selectedInput, id = inputAssignment(inputNumber);
    const tap = !!(context.webRouter as any)?.daemonOnline;
    const rose = tap && !tapWas;
    tapWas = tap;
    if (reaches(context, id)) return;
    // A pop-out never arms the picker: it follows the share of the window that opened it, when there is one.
    if (isPopOut() && (id === 'tab' || !tap)) { void context.audio.connectSystemAudio('browser'); return; }
    if (tap && id !== 'tab' && (rose || Date.now() - triedAt > 10000)) {
      triedAt = Date.now();
      console.info(`[input] INPUT ${inputNumber} (${id}) not on the meters with the Tap there: applied again`);
      selectAssignedInput(context, sync, inputNumber);
    } else if (!tap && !armed) {
      armed = true;
      addEventListener('pointerdown', onGesture, true);
      addEventListener('keydown', onGesture, true);
    }
  };
  setInterval(tick, 3000);
  addEventListener('online', tick);
  document.addEventListener('visibilitychange', tick);
}

/**
 * The timer of verifyInput.
 */
let verifyTimer = 0;
/**
 * Checks 900 milliseconds after a press that the meter (VU (Volume Unit), loudness) reads that input. If not, it applies the input one more time.
 *
 * Why: a source can fail to connect, or an old feed can stay. The check never asks for a tab again.
 */
function verifyInput(context: AppContext, sync: AudioSync, inputNumber: number, id: string, retry = true): void {
  clearTimeout(verifyTimer);
  verifyTimer = window.setTimeout(() => {
    const audioState: any = context.audio;
    if (!context.model.power || context.model.selectedInput !== inputNumber || inputAssignment(inputNumber) !== id) return; // The user moved on.
    if (reaches(context, id) || !retry) return;
    if (id === 'tab' && !audioState.tabStream?.()) return; // The share stopped. Only a click can ask again.
    console.info(`[input] INPUT ${inputNumber} (${id}) did not reach the meters: applied again`);
    selectAssignedInput(context, sync, inputNumber);
    verifyInput(context, sync, inputNumber, id, false);
  }, 900);
}

/** Sets the input of key n, saves it and calls the listeners. Why: the picker and the router change the assignment. */
export function assignInput(inputNumber: number, id: string): void {
  assigned[inputNumber - 1] = id;
  save();
  assignListeners.forEach((listener) => listener());
}

/** Gives the router input row of each key 1-4, or null when the router has no row for its input. Why: the router mirrors the keys. */
export function routerRowsOfButtons(): (number | null)[] {
  return assigned.map((id) => { const rowIndex = ROUTER_ROWS.indexOf(id); return rowIndex < 0 ? null : rowIndex; });
}

/**
 * Assigns router input `row` to key n and plays it. row < 0 removes the input of the key.
 *
 * Why: the Meter Input 1-4 columns of the Web Router are these keys. A crosspoint click calls this function. An
 * assignment on the key (hold, right-click) moves the crosspoint.
 */
export function routerMeterInput(context: AppContext, sync: AudioSync, inputNumber: number, row: number): void {
  if (inputNumber < 1 || inputNumber > 4) return;
  // The user clicked the crosspoint that is on. This key has no input now.
  // The face is built again (its captions are drawn into the panel art) only when the key's input changes: the router
  // sets its crosspoints again when its state comes in, and each of those rebuilt the whole face (~420 milliseconds, XTM #237).
  if (row < 0) {
    if (inputAssignment(inputNumber) !== 'none') context.view.isBuilt = false;
    assignInput(inputNumber, 'none');
    if (context.model.power && context.model.getSelectedInput() === inputNumber) silenceInput(context, sync, inputNumber); // It was playing.
    return;
  }
  const id = ROUTER_ROWS[row];
  if (!id) return;
  if (inputAssignment(inputNumber) !== id) context.view.isBuilt = false; // The captions are drawn into the panel art.
  assignInput(inputNumber, id);
  selectAssignedInput(context, sync, inputNumber);
}

/**
 * Mirrors the key assignments on the router's meter columns, now and after each change.
 *
 * Why: the router and the keys must show the same assignment. src/app.ts calls it once.
 */
export function bindRouterMeterInputs(context: AppContext): void {
  const webRouter = context.webRouter;
  if (!webRouter) return;
  const mirror = () => webRouter.setMeterInputs(routerRowsOfButtons());
  assignListeners.add(mirror);
  mirror();  // An input renamed on the M498 (its alias): the INPUT captions are in the panel art, so draw it again.
  window.addEventListener('wr-input-names', () => { context.view.isBuilt = false; });
}
