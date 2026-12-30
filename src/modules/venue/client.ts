/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The client of a place (ARENA, STADIUM, STUDIO, GATHERING, STUDIO AUDIENCE, CONCERT HALL, OPEN FIELD; in the TAP:
 * SUB MODULE - ENGINE.PLACE.WBSps.ca/rust/venues, /api/<place>). A place has sixteen positions, each one a receiver. Where a
 * position stands is its pan. How tall it stands is its level (−60 off … +10 decibels). It has one M477 MASTER, 2.0 / 4.0 / 5.1.
 *
 * The client polls ten times each second while the place shows. A change shows at once and goes to the TAP. The next
 * poll gives the value of the TAP. Without the TAP, the place still shows (dim). Its positions still move, but only here.
 *
 * Why a separate file: this is the state and the API (Application Programming Interface) of a place; the faces and the set draw it. Used by: view.ts,
 * set.ts, faces.ts, sport.ts and the faces of the PLACE repositories.
 */

import { ShownTimer } from '../visible-loop';
import { PROPERTIES, type Property } from './props';
import { inputOf, setInput, shareInputs } from './inputs';
import { onState } from '../../state/statebase';
import { refill } from '../masking-tape';
import { tapBase } from '../../core/tap-base';

/** The address of the TAP. */
const DAEMON = tapBase();

/** One position, as the TAP gives it. */
export interface PlacePosition { n: number; flow: string; label: string; x: number; y: number; /** PICK: −1 down … +1 up */ z?: number; level_db: number; on: boolean; dbfs: number[]; delay_ms: number }
/** The output format of a place. */
export type Format = '2.0' | '4.0' | '5.1';
/** The M477 MASTER (RETURN) of a place, as the TAP gives it. */
export interface Master { format: Format; master_db: number; channels: number; out_flow: string; out_label: string; out_dbfs: number[] }
/** One PA (Public Address) zone, as the floor shows it (zones.rs in the TAP; its M495 in LOUDSPEAKERS). */
export interface ZoneDot { n: number; name: string; x: number; y: number; mute: boolean; talk: boolean; keyed?: boolean; out_dbfs: number[] }
/** The state of a place, as GET /api/<place> gives it. */
export interface PlaceState { positions: PlacePosition[]; master: Master; error: string; zones?: ZoneDot[] }

/** The number of positions of a place. */
export const POSITIONS = 16;
/** The range of a position level in decibels. */
export const LEVEL: [number, number] = [-60, 10];
/** The formats, in the order of the FORMAT keys. */
export const FORMATS: Format[] = ['2.0', '4.0', '5.1'];
/** Matches the mix of each place (and of the STAGE). Why: a position must not take a mix as its source. */
export const OWN_MIXES = /^wbs-(arena|stadium|studio|gathering|audience|concerthall|openfield|bobsleigh|tennis|pingpong|hockey|boxing|swimming|sports|places)-mix$|^wbs-stage-mix/;

/** The client of one place. Why: each place view makes one with the key of its API. */
export class PlaceClient {
  state: PlaceState;
  online = false;
  /** It increases at each change. The frame loops draw only when it changes. */
  stamp = 0;
  /** The position that the user holds now (0: none). The poll does not move it. */
  held = 0;
  private listeners = new Set<() => void>();
  private shape = '';
  private timer = new ShownTimer(100, () => void this.poll());
  private busy = false;
  /** The shared inputs that this client asked of its mix (inputs.ts). */
  private sent = new Map<number, string>();

  constructor(readonly key: string, private home: (index: number) => [number, number], format0: Format) {
    this.state = {
      positions: Array.from({ length: POSITIONS }, (_, index) => this.fresh(index)),
      master: { format: format0, master_db: 0, channels: 2, out_flow: `wbs-${key}-mix`, out_label: '', out_dbfs: [] },
      error: '',
    };
  }

  /** Gives position k+1 at its home, with the shared input. */
  private fresh(index: number): PlacePosition { const [across, depth] = this.home(index); return { n: index + 1, flow: inputOf(index + 1, this.key) ?? '', label: '', x: across, y: depth, level_db: 0, on: true, dbfs: [], delay_ms: 0 }; }
  /** Listens for a change of the shape (flows, labels, ON, format, error). */
  onChange(callback: () => void): void { this.listeners.add(callback); }
  /** Calls the listeners. */
  private emit(): void { this.listeners.forEach((callback) => callback()); }
  /** Polls while `el` shows. Returns a stop. */
  watch(element: Element): () => void { return this.timer.watch(element); }
  /** Gives position n. */
  position(position: number): PlacePosition { return this.state.positions[position - 1] ?? this.fresh(position - 1); }

  /** Reads the place from the TAP one time. */
  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const answer = await (await fetch(`${DAEMON}/api/${this.key}`, { cache: 'no-store' })).json();
      const keep = this.held ? this.position(this.held) : null;
      this.state = { positions: (answer.positions ?? []).length ? answer.positions : this.state.positions, master: answer.master ?? this.state.master, error: answer.error ?? '', zones: Array.isArray(answer.zones) ? answer.zones : [] };
      if (keep) this.state.positions[keep.n - 1] = { ...this.state.positions[keep.n - 1], x: keep.x, y: keep.y, z: keep.z, level_db: keep.level_db };
      shareInputs(this.state.positions, this.sent, (position, flow) => this.send({ n: position, flow }), this.key);
      this.online = true;
      this.stamp++;
    } catch {
      if (this.online) { this.online = false; this.stamp++; this.shape = ''; this.emit(); }
      else if (!this.shape) { this.shape = 'off'; this.emit(); }
      return;
    } finally {
      this.busy = false;
    }
    const shape = JSON.stringify([this.state.positions.map((position) => [position.flow, position.label, position.on]), this.state.master.format, this.state.error]);
    if (shape !== this.shape) { this.shape = shape; this.emit(); }
  }

  /** Sets values of position n. They show at once. Without the TAP, the place keeps them here (the value of the TAP wins when it comes back). */
  setPosition(position: number, body: Partial<PlacePosition>): void {
    if (body.flow !== undefined) setInput(position, body.flow, this.key);
    Object.assign(this.state.positions[position - 1], body);
    this.stamp++;
    if (this.online) this.send({ n: position, ...body });
  }

  /** Sets the format or the return level of the mix. Only with the TAP. */
  setMix(body: { format?: Format; master_db?: number }): void {
    if (!this.online) return;
    Object.assign(this.state.master, body);
    this.stamp++;
    this.send({ master: 1, ...body });
    if (body.format) { this.shape = ''; this.emit(); }
  }

  /** Sends one POST to the API of the place. */
  private send(body: Record<string, unknown>): void {
    void fetch(`${DAEMON}/api/${this.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  }
}

/** What stands at each position (props.ts): the pick of the user, else the default of the place. This browser keeps it for each place. */
export class PlaceProperties {
  readonly properties: Record<string, Property>;
  constructor(private storeKey: string, private defaultOf: (position: number) => Property) {
    this.properties = (() => { try { return JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch { return {}; } })();
  }
  /** Gives what stands at position n. */
  of(position: number): Property { const property = this.properties[position]; return property && PROPERTIES.includes(property) ? property : this.defaultOf(position); }
  /** Sets what stands at position n and keeps it. */
  set(position: number, value: Property): void {
    this.properties[position] = value;
    try { localStorage.setItem(this.storeKey, JSON.stringify(this.properties)); } catch {}
  }
}

/** The names of the positions from the user, on yellow, eight letters (dot keyboard). This browser keeps them for each place, and the statebase shares them. */
export class PlaceNames {
  readonly names: Record<string, string>;
  /** `who`: the names of the marks of a picked field (`SERVER`, `REF` …). */
  constructor(private storeKey: string, private who?: (n: number) => string) {
    this.names = (() => { try { return JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch { return {}; } })();
    onState((key) => key === storeKey, () => refill(this.names, storeKey));
  }
  /** Gives the name of a position: the name from the user, from the field, from the TAP, else POSITION n. */
  of(position: PlacePosition): string { return (this.names[position.n] || this.who?.(position.n) || position.label || `POS ${position.n}`).toUpperCase().slice(0, 8); }
  /** Sets the name of position n and keeps it. An empty name removes it. */
  set(position: number, value: string): void {
    if (value) this.names[position] = value; else delete this.names[position];
    try { localStorage.setItem(this.storeKey, JSON.stringify(this.names)); } catch {}
  }
}

/** Gives the height 0 … 1 of a position for its level in decibels. */
export const tall = (decibels: number): number => Math.max(0, Math.min(1, (decibels - LEVEL[0]) / (LEVEL[1] - LEVEL[0])));
/** Gives the level in decibels for a height 0 … 1, in steps of 0.5 decibels. */
export const decibelsOf = (height: number): number => Math.round((LEVEL[0] + Math.max(0, Math.min(1, height)) * (LEVEL[1] - LEVEL[0])) * 2) / 2;
/** Gives a level as text: OFF, or +n.n decibels. */
export const formatDecibels = (decibels: number): string => (decibels <= LEVEL[0] ? 'OFF' : `${decibels > 0 ? '+' : ''}${decibels.toFixed(1)} dB`);
