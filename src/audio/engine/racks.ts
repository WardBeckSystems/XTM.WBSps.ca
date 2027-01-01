/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The state of the insert racks (FILTERS, DYNAMICS …) that the Ward-Beck Audio Tap runs (apps/inserts racks.rs,
 * /api/racks), and the calls that change them.
 *
 * Why: the faces (src/modules/insert-rack.ts and the module repositories) draw from one shared state, and only one poll
 * goes to the TAP. A separate file, because the TAP's rack state is one job; the model of each module is in inserts.ts.
 *
 * Each module is an MXL (Media eXchange Layer) receiver → its DSP (Digital Signal Processing) → an MXL transmitter, with 1 … 64 channels. Its output has the name of
 * its source (<source>.Filtered / .Equalized / .Compressed / .Gated).
 *
 * The poll runs only while a rack is on screen: the meters and peaks ten times a second, the flow list each 5 s.
 * A change from a face shows at once and goes to the TAP. The next poll gives the TAP's state.
 *
 * Used by: src/modules/* (insert-rack, flow-options, deep-panel, venue) and many module repositories' faces.
 */

import { inserts } from './inserts';
import type { Sidechain } from '../../modules/dynamics/sidechain';
import { ShownTimer } from '../../modules/visible-loop';
import { tapBase } from '../../core/tap-base';
import { namedFlows } from './flow-names';

/** The local TAP's address. */
const DAEMON = tapBase();

/** One MXL flow that a rack module can receive. */
export interface RackFlow { id: string; label: string; channels: number; rate: number; domain: string }
/** One rack module as the TAP gives it: its source, key, settings, meters and output flow. */
export interface RackModule {
  id: string;
  module: string;
  on: boolean;
  source: string;
  source_label: string;
  /** A keyed module (the M467): its KEY flow. "" = itself. */
  keyed?: boolean;
  key?: string;
  key_label?: string;
  key_dbfs?: number[];
  /** The KEY level, decibels (−20 … +20). It belongs to the module, not to its DSP. */
  'key_db'?: number;
  /** The two bands before the detector of a keyed module (null or absent: none, or a Tap older than them). */
  sidechain?: Sidechain | null;
  channels: number;
  rate: number;
  settings: Record<string, number | boolean | string>;
  meters: Record<string, number | boolean>;
  out_flow: string | null;
  out_label: string | null;
  in_dbfs: number[];
  out_dbfs: number[];
  error: string;
  /**
   * The A and B settings of an equaliser (Tap apps/racks/src/pair.rs, XTM (Ward-Beck XTM console) issue 445): the letter
   * in use, if B was made, and if both are equal. Absent: another model, or a Tap from before the pairs (no key then).
   */
  pair?: RackPair;
}
/** What the Tap tells of the A and B settings of an equaliser. The names are the Tap's own. */
export interface RackPair { 'in_use': 'A' | 'B'; made: boolean; same: boolean }

/** The shared rack state and its poll. Why: all faces read one copy, and one poll goes to the TAP. */
class Racks {
  /**
   * The console whose window this is ('': the ordinary racks). A console's modules are its own in the Tap
   * (`M466@Pauline`), each with its own input, output and settings (user, 2026-12-30). The faces keep their ids.
   */
  console = '';
  /** Gives the id that the Tap knows face `id` by. */
  private tapId(id: string): string { return this.console ? `${id}@${this.console}` : id; }

  /** The modules by rack id, as the TAP last gave them. */
  modules: Record<string, RackModule> = {};
  /** The flows as the TAP gives them. */
  private raw: RackFlow[] = [];
  /**
   * The last names of flows that the TAP no longer has, by id (`away` of GET /api/racks/flows; XTM (Ward-Beck XTM console) issue 444). Empty
   * with an older TAP. Why: a picker of a missing source shows its name and GONE, also after the TAP started again.
   */
  away = new Map<string, string>();
  /** Gives each MXL flow with its known name (namedFlows). Why: the faces' pickers list them. */
  get flows(): RackFlow[] { return namedFlows(this.raw); }
  /** True when the TAP answered the last poll. */
  online = false;
  /** The count of the TAP's answers. A view draws its meters again only when this changed. */
  stamp = 0;
  private listeners = new Set<() => void>();
  /** The last state without the meters. Why: the faces draw again only when it changes. */
  private shape = '';
  /** The poll: ten times a second while a watching rack shows (lazy: nothing while none shows). Each tenth poll is full. */
  private pollCount = 0;
  private timer = new ShownTimer(100, () => void this.poll(this.pollCount++ % 10 === 0));
  /** The time of the last flow list. */
  private flowsAt = 0;

  /** Calls `cb` after each change that is not only meters. Gives the function that stops the calls. Why: the faces draw again. */
  onChange(listener: () => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  /** Calls each listener. */
  private emit(): void { this.listeners.forEach((listener) => listener()); }

  /** Polls while `el` (a rack's view) is on screen. Each watching rack counts. Why: lazy off screen. */
  watch(rackElement: Element): () => void { return this.timer.watch(rackElement); }

  /** True while a poll runs. Why: polls do not overlap. */
  private busy = false;
  /** Gets the modules (and each 5 s the flows), and tells the listeners when more than the meters changed. Why: the faces show the TAP's state. */
  private async poll(full: boolean): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const response = await fetch(`${DAEMON}/api/racks`, { cache: 'no-store' });
      const answer = await response.json();
      this.modules = answer.racks ?? {};
      this.stamp++;
      if (!this.online) full = true;
      this.online = true;
      if (Date.now() - this.flowsAt > 5000) {
        this.flowsAt = Date.now();
        const flowList = await (await fetch(`${DAEMON}/api/racks/flows`, { cache: 'no-store' })).json();
        this.raw = flowList.flows ?? [];
        this.away = new Map((Array.isArray(flowList.away) ? flowList.away as { id: string; label: string }[] : []).map((gone) => [String(gone.id), String(gone.label ?? '')]));
        full = true;
      }
    } catch {
      if (this.online) { this.online = false; this.modules = {}; this.stamp++; this.shape = ''; this.emit(); }
      return;
    } finally {
      this.busy = false;
    }
    // Draw again only when more than the meters changed. A knob that the user turns keeps its element.
    const shape = JSON.stringify(Object.values(this.modules).map((rackModule) => [rackModule.id, rackModule.on, rackModule.source, rackModule.source_label, rackModule.key, rackModule.key_label, rackModule.key_db, rackModule.pair?.in_use, rackModule.pair?.made, rackModule.pair?.same, rackModule.sidechain, rackModule.channels, rackModule.out_label, rackModule.error, rackModule.settings]))
      + this.raw.map((flow) => flow.id + flow.channels).join();
    if (full && shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /** Gives the module when it receives a flow (null: no flow, or no TAP). Why: an idle face shows no meters. */
  live(id: string): RackModule | null {
    const rackModule = this.modules[this.tapId(id)];
    return rackModule && rackModule.source ? rackModule : null;
  }

  /** Gives the module's settings, or the panel's defaults while the TAP does not know it. Why: a face always has values to draw. */
  settingsOf(id: string, initialSettings?: Record<string, number | boolean | string>): Record<string, number | boolean | string> {
    const rackModule = this.modules[this.tapId(id)];
    if (!rackModule) return initialSettings ? { ...inserts.defaultsOf(id), ...initialSettings } : inserts.defaultsOf(id);
    // The KEY level of a keyed module shows beside its settings on the panel.
    // The face's initial values fill a control that a Tap older than the face does not send.
    const settings = { ...initialSettings, ...rackModule.settings };
    return rackModule.keyed ? { ...settings, key_db: rackModule.key_db ?? 0 } : settings;
  }

  /** Gives the module's meters, or null when it receives nothing. Why: the faces draw their meters. */
  meters(id: string): Record<string, number | boolean> | null {
    return this.live(id)?.meters ?? null;
  }

  /** Sends a change with POST /api/racks, keeps the answer and polls again. Why: the TAP's answer is the new state. */
  private send(id: string, body: Record<string, unknown>): void {
    void fetch(`${DAEMON}/api/racks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: this.tapId(id), ...body }) })
      .then(async (response) => { if (response.ok) { this.modules[this.tapId(id)] = await response.json(); this.stamp++; } })
      .catch(() => {})
      .finally(() => { this.shape = ''; void this.poll(true); });
  }

  /**
   * Makes the module receive `flow` (empty: stop). `init`: the settings a module the TAP does not know yet starts with
   * (InsertFace.init). Why: the face's source list.
   */
  receive(id: string, flow: string, initialSettings?: Record<string, number | boolean | string>): void {
    this.send(id, !this.modules[this.tapId(id)] && initialSettings ? { settings: initialSettings, source: flow } : { source: flow });
  }

  /** Keys the module from `flow` (empty: itself, the default). Why: the KEY list of a keyed module. */
  key(id: string, flow: string): void {
    this.send(id, { key: flow });
  }

  /** Sets the sidechain of a keyed module, and shows it at once. Why: the keys of the dynamics chart. */
  sidechain(id: string, sidechain: Sidechain): void {
    const rackModule = this.modules[this.tapId(id)];
    if (!rackModule) return;
    rackModule.sidechain = sidechain;
    this.stamp++;
    this.send(id, { sidechain });
  }

  /** Gives the A and B settings of module `id`, or null: another model, no Tap, or a Tap from before the pairs. */
  pairOf(id: string): RackPair | null {
    return this.modules[this.tapId(id)]?.pair ?? null;
  }

  /**
   * Puts the setting `letter` of an equaliser in use, and shows the letter at once. The Tap changes with no click, and
   * its answer gives the settings of that letter. Gives null, or the reason it did not.
   */
  usePair(id: string, letter: 'A' | 'B'): string | null {
    const pair = this.pairOf(id);
    if (!pair) return 'no A and B';
    if (pair.in_use === letter) return null;
    pair.in_use = letter;
    pair.made = true;
    this.stamp++;
    this.send(id, { use: letter });
    this.emit();
    return null;
  }

  /** Writes the setting in use of an equaliser over the other one, `to`. Gives null, or the reason it did not. */
  copyPair(id: string, to: 'A' | 'B'): string | null {
    const pair = this.pairOf(id);
    if (!pair) return 'no A and B';
    if (pair.in_use === to) return `${to} is in use`;
    pair.made = true;
    pair.same = true;
    this.stamp++;
    this.send(id, { copy_to: to });
    this.emit();
    return null;
  }

  /** Changes some controls of the module, and shows them at once. Gives null, or the reason it did not. Why: the face's knobs and keys. */
  set(id: string, changes: Record<string, number | boolean | string>): string | null {
    const rackModule = this.modules[this.tapId(id)];
    if (!rackModule) return 'no TAP';
    // The KEY level belongs to the module (POST {id, key_db}). The rest are the settings of its DSP.
    const { key_db: keyDecibels, ...rest } = changes;
    if (keyDecibels !== undefined) { rackModule.key_db = +keyDecibels; this.send(id, { key_db: keyDecibels }); }
    if (Object.keys(rest).length) { Object.assign(rackModule.settings, rest); this.send(id, { settings: rest }); }
    this.stamp++; // show the change at once
    return null;
  }
}

/** Gives the other letter. */
export const otherLetter = (letter: 'A' | 'B'): 'A' | 'B' => (letter === 'A' ? 'B' : 'A');

/** The one rack state of the page. Why: the faces share one state and one poll. */
export const racks = new Racks();
