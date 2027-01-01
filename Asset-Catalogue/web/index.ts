/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ASSETS face: production asset management of the Ward-Beck Audio Tap, as six modules in one bay.
 *
 * Why: every part of the asset management had routes and no page (WardBeckSystems/WBSps.ca-Site-building-tools #136
 * and #150 to #163). The design is the Audio Tap's docs/PAM-DESIGN.md; its section 8 has the rules of this face:
 * it asks the Tap only through tapBase(), reads only while it shows, sends a POST only on a click, asks for the token
 * at each privileged action and forgets it, and holds no asset data of its own.
 *
 * ASSETS (find.ts): the question and the ranked takes. DETAILS (details.ts): one asset, and the two fields that are
 * typed here. AUDITION (audition.ts): player 1, MATCH, A/B in a stack. NOTES (notes.ts): the review notes on the
 * waveform. UNREGISTERED (unregistered.ts): files that the catalogue does not know. STORE (store.ts): import,
 * quarantine, ledger, tiers and the legal hold.
 *
 * The model number slot of each module is empty until the owner gives a number.
 *
 * Acronyms: UUID (Universally Unique Identifier).
 */
import './asset-catalogue.css';
import { clearDotAlarm, setDotAlarm } from '../../src/views/xtm/lib/dot-name';
import { openDotKeyboard } from '../../src/views/xtm/lib/dot-keyboard';
import { openDotMenu } from '../../src/views/xtm/lib/dot-select';
import { ShownTimer } from '../../src/modules/visible-loop';
import { registerApiHover, type ApiTarget } from '../../src/app/api-hover';
import type { Health } from '../../src/modules/module-behaviour';
import { ask } from './tap';
import { make, screenIn, show } from './parts';
import { findPanel } from './find';
import { detailsPanel } from './details';
import { auditionPanel } from './audition';
import { notesPanel } from './notes';
import { unregisteredPanel } from './unregistered';
import { storePanel } from './store';
import type { AddressReply, AssetReply, DataType, LifecycleReply, LineageReply, Panel, Shared } from './shared';

interface CatalogueReply { state?: string; error?: string; assets?: number; data_types?: DataType[] }
/** How many ticks of a second lie between two looks at the state of the catalogue. */
const STATE_EVERY = 5;
/** The keys whose press is one fixed request: what the card of a resting pointer shows. [control, path, body]. */
const CARDS: Record<string, [string, string, Record<string, unknown>]> = {
  'player-play': ['PLAY', '/api/recording-player', { action: 'play', players: [1] }],
  'player-stop': ['STOP', '/api/recording-player', { action: 'stop', players: [1] }],
  'player-match': ['MATCH', '/api/recording-player', { action: 'match', on: true }],
  'choose-first': ['A', '/api/recording-player', { action: 'choose', player: 1 }],
  'choose-second': ['B', '/api/recording-player', { action: 'choose', player: 2 }],
};

/** The view. Why: the XTM (Ward-Beck XTM console) (src/app.ts) mounts it on RECORDING ▸ ASSETS. */
export class AssetsView {
  private panels: Panel[] = [];
  private shared: Shared;
  /** the words of the last action and their health; null: the state of the catalogue shows. */
  private said: [string, Health] | null = null;
  /** the state of the catalogue when it is not ready ('' ready). */
  private fault = '';
  private ticks = 0;
  private busy = false;
  private timer = new ShownTimer(1000, () => void this.tick());

  constructor(private element: HTMLElement) {
    this.shared = {
      online: false, assets: 0, dataTypes: {}, picked: null, audition: null, playhead: null,
      pick: (uuid, audition = null) => this.pick(uuid, audition),
      reload: () => this.reload(),
      say: (words, health = 'nominal') => { this.said = [words, health]; this.paint(); },
      type: (title, value, maximum = 64) => new Promise((resolve) => { openDotKeyboard({ title, value, maximum, anyCase: true, done: resolve }); }),
      choose: (anchor, label, choices, current) => new Promise((resolve) => { openDotMenu(anchor, choices, current, resolve, anchor, label); }),
      paint: () => this.paint(),
    };
  }

  build(): this {
    this.panels = [findPanel, detailsPanel, auditionPanel, notesPanel, unregisteredPanel, storePanel].map((panel) => panel(this.shared));
    this.element.replaceChildren(make('div', 'wbs-bay ac-bay', { 'data-rack-group': 'ASSETS' }, this.panels.map((panel) => panel.element)));
    this.element.addEventListener('click', (event) => this.press(event));
    this.element.addEventListener('keydown', (event) => {
      const pressed = event.target as HTMLElement;
      if ((event.key !== 'Enter' && event.key !== ' ') || !pressed.matches('[role="button"]')) return;
      event.preventDefault();
      pressed.click();
    });
    registerApiHover((element) => this.cardOf(element));
    this.timer.watch(this.element);
    this.paint();
    return this;
  }

  /** A press on a key or on a screen that takes one. Every POST of the face starts here. */
  private press(event: MouseEvent): void {
    const pressed = (event.target as Element).closest<HTMLElement>('[data-ac]');
    if (!pressed || !this.element.contains(pressed) || (pressed as HTMLButtonElement).disabled) return;
    const action = this.panels.map((panel) => panel.actions[pressed.dataset.ac!]).find(Boolean);
    if (!action) return;
    event.preventDefault();
    this.said = null;
    if (!this.shared.online) { this.paint(); return; }
    void Promise.resolve(action(pressed, event.clientX)).then(() => this.paint());
  }

  private async pick(uuid: string | null, audition: Shared['audition']): Promise<void> {
    if (!uuid) return;
    this.shared.audition = audition;
    this.shared.picked = { uuid, asset: null, lifecycle: null, lineage: null, address: null };
    await this.reload();
  }

  /** Reads the picked asset: its record, its state and holds, its lineage and its place. */
  private async reload(): Promise<void> {
    const uuid = this.shared.picked?.uuid;
    if (!uuid) return;
    const named = encodeURIComponent(uuid);
    const [asset, lifecycle, lineage, address] = await Promise.all([
      ask<AssetReply>(`/api/catalogue?uuid=${named}`), ask<LifecycleReply>(`/api/catalogue?lifecycle=${named}`),
      ask<LineageReply>(`/api/catalogue?lineage=${named}`), ask<AddressReply>(`/api/catalogue?address=${encodeURIComponent(`urn:uuid:${uuid}`)}`),
    ]);
    // another asset was picked while the Tap answered: its answers win
    if (this.shared.picked?.uuid !== uuid) return;
    this.shared.picked = {
      uuid, asset: asset.error ? null : asset.body, lifecycle: lifecycle.error ? null : { ...lifecycle.body, holds: lifecycle.body.holds ?? [] },
      lineage: lineage.error ? null : { ancestors: lineage.body.ancestors ?? [], descendants: lineage.body.descendants ?? [], complete: lineage.body.complete },
      address: address.error ? null : { ...address.body, files: address.body.files ?? [] },
    };
    if (asset.error) this.said = [asset.status === 404 ? 'THIS ASSET IS NOT IN THE CATALOGUE' : asset.error, 'dead'];
    await Promise.all(this.panels.map((panel) => panel.picked?.()));
    this.paint();
  }

  /** One second while the face shows: the state of the catalogue at each fifth, the players at each. */
  private async tick(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      if (this.ticks % STATE_EVERY === 0) await this.readState();
      this.ticks += 1;
      if (this.shared.online) await Promise.all(this.panels.map((panel) => panel.tick?.()));
    } finally { this.busy = false; }
  }

  private async readState(): Promise<void> {
    const answer = await ask<CatalogueReply>('/api/catalogue');
    const was = this.shared.online;
    this.shared.online = answer.status !== 0 && answer.status !== 404;
    this.fault = !this.shared.online || answer.body.state === 'ready' ? '' : `CATALOGUE ${answer.body.state ?? 'FAULT'}: ${answer.body.error ?? answer.error}`;
    this.shared.assets = answer.body.assets ?? 0;
    this.shared.dataTypes = Object.fromEntries((answer.body.data_types ?? []).map((dataType) => [dataType.name, dataType]));
    if (this.shared.online && !was) await Promise.all(this.panels.map((panel) => panel.refresh?.()));
    if (!this.shared.online && was) this.shared.playhead = null;
    this.paint();
  }

  private paint(): void {
    const { online } = this.shared;
    this.element.querySelectorAll<HTMLButtonElement>('.ac-mod button').forEach((button) => { button.disabled = !online; });
    for (const panel of this.panels) panel.paint();
    const says = screenIn(this.element, 'says');
    if (online && this.fault && !this.said) { setDotAlarm(says, this.fault, 14); return; }
    clearDotAlarm(says);
    const [words, health] = this.said ?? (online ? [`READY: ${this.shared.assets} ASSET${this.shared.assets === 1 ? '' : 'S'}`, 'nominal' as Health] : ['NO TAP', 'dead' as Health]);
    show(says, words, health);
  }

  /** What a key is on the Tap: the card that a resting pointer opens. */
  private cardOf(element: Element): ApiTarget | null {
    const pressed = this.element.contains(element) ? element.closest<HTMLElement>('[data-ac]') : null;
    const card = pressed ? CARDS[pressed.dataset.ac!] : undefined;
    if (!pressed || !card) return null;
    const [control, path, body] = card;
    return { module: 'ASSETS', does: 'Production asset management of the Audio Tap', control, value: pressed.getAttribute('aria-pressed') ?? '', method: 'POST', path, body };
  }
}
