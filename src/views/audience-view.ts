/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The AUDIENCE rack, ten module widths (user, 2026-12-23): the audience loader, five loop players, two laugh players
 * and two hoots-and-hollers players, each player with its audio flux capacitor. The TAP plays them
 * (Cart-Library.WBSps.ca/rust/src/crowd.rs, /api/crowd). Which file each key plays is in `.sweet.wbs.json` of the
 * audience folder.
 *
 * Why a separate file: the view draws the modules and sends the clicks; app.ts uses it.
 */
import { patchRack } from '../modules/rack-patch';
import { tapBase } from '../core/tap-base';
import { ShownTimer, shownFrames } from '../modules/visible-loop';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu } from './xtm/lib/dot-select';
import { setDotName } from './xtm/lib/dot-name';
import '../../css/components/audience.css';

/** One key of a player as /api/crowd gives it. */
interface Slot { track: string; name: string; seconds: number; position_seconds: number; playing: boolean; ready: boolean; error: string }
/** One player: its flow, its kind and its keys. */
interface Player { flow: string; kind: 'loop' | 'laugh' | 'hoot'; slots: Slot[] }
/** The state of GET /api/crowd. */
interface Crowd { directory: string; audiences: string[]; audience: string; size: string; library: { path: string; name: string }[]; modules: Player[]; error: string }

/** Draws an audio flux capacitor of a stereo flow into a canvas. */
export interface CrowdEyes { stereo(canvas: HTMLCanvasElement, flowId: string): void }

/** The audience sizes, as the engine names them. */
const SIZES = ['small', 'medium', 'large', 'arena'];
/** The face of each kind of player: the model, what the module does and its name. */
const KINDS = { loop: ['AU200', 'LOOP PLAYER'], laugh: ['AU300', 'LAUGHS'], hoot: ['AU400', 'HOOTS AND HOLLERS'] } as const;
/** The number of characters in each row of a screen. */
const COLUMNS = 8;
/** The time between two drawings of the flux capacitors, in milliseconds. */
const EYE_MILLISECONDS = 100;

/** Escapes text for HTML (HyperText Markup Language). */
const escapeHtml = (text: unknown) => String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The rack before the first answer and with no TAP. */
const blank = (): Crowd => ({
  directory: '', audiences: [], audience: '', size: 'medium', library: [], error: '',
  modules: (['loop', 'loop', 'loop', 'loop', 'loop', 'laugh', 'laugh', 'hoot', 'hoot'] as const).map((kind, number) => ({
    flow: `wbs-crowd-${number + 1}`, kind, slots: Array.from({ length: kind === 'loop' ? 1 : 4 }, () => ({ track: '', name: '', seconds: 0, position_seconds: 0, playing: false, ready: false, error: '' })),
  })),
});

export class AudienceView {
  private crowd = blank();
  private online = false;
  private drawn = '';
  private eyeAt = 0;
  private timer = new ShownTimer(200, () => void this.ask());

  constructor(private element: HTMLElement, private eyes?: CrowdEyes) {}

  /** Draws the rack, connects the events and starts the poll. */
  build(): this {
    this.render();
    this.timer.watch(this.element);
    this.element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.element.addEventListener('keydown', (keyEvent) => {
      if ((keyEvent.key === 'Enter' || keyEvent.key === ' ') && (keyEvent.target as HTMLElement).matches('.au-screen')) { keyEvent.preventDefault(); (keyEvent.target as HTMLElement).click(); }
    });
    shownFrames(this.element, () => this.paintEyes());
    return this;
  }

  /** Gets the state, or sends the change `body` and takes the new state. */
  private async ask(body?: Record<string, unknown>): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/crowd`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
      if (!response.ok) return;
      this.crowd = await response.json() as Crowd;
      this.online = true;
    } catch {
      this.online = false;
      this.crowd = blank();
    }
    this.render();
  }

  /** Draws the modules again when something other than a play position changed. */
  private render(): void {
    const shape = JSON.stringify([this.online, this.crowd], (key, value: unknown) => (key === 'position_seconds' ? 0 : value));
    if (shape === this.drawn) return;
    this.drawn = shape;
    patchRack(this.element, `<div class="wbs-bay audience-bay">${this.loaderHtml()}${this.crowd.modules.map((player, number) => this.playerHtml(player, number)).join('')}</div>`);
    this.element.querySelectorAll<HTMLElement>('.au-screen').forEach((screen) => setDotName(screen, screen.dataset.text ?? '', COLUMNS, screen.dataset.colour === 'green' ? 'green' : 'red', 2));
  }

  /** A screen of two rows that opens a list. */
  private screenHtml(pick: string, text: string, title: string, playing = false): string {
    return `<span class="dm-name au-screen" role="button" tabindex="0" aria-haspopup="listbox" data-au-pick="${pick}" data-text="${escapeHtml(text)}" data-colour="${playing ? 'green' : 'red'}" aria-label="${escapeHtml(title)}" title="${escapeHtml(title)}"></span>`;
  }

  /** The first module: the audience, its size and RESCAN. */
  private loaderHtml(): string {
    const off = this.online ? '' : ' disabled';
    const where = this.crowd.error || (this.online ? `${this.crowd.directory}: one folder for each audience, with loops, laughs, hoots and .sweet.wbs.json` : 'start the Ward-Beck Audio Tap: it plays the audience');
    return `<section class="wbs-mod au-mod" data-au="loader" aria-label="AU100 audience loader" title="${escapeHtml(where)}">
      <div class="wbs-mod-top"><span>WBS</span><span class="wbs-screw"></span><span>AU100</span></div>
      <div class="wbs-mod-grp au-key" data-title="AUDIENCE">${this.screenHtml('audience', this.crowd.audience, 'Pick the audience')}</div>
      <div class="wbs-mod-grp au-key" data-title="SIZE">${SIZES.map((size) => `<button type="button" class="wbs-key${size === this.crowd.size ? ' active' : ''}" data-au-size="${size}" aria-pressed="${size === this.crowd.size}"${off}>${size.toUpperCase()}</button>`).join('')}</div>
      <div class="wbs-mod-grp au-key"><button type="button" class="wbs-key" data-au-rescan${off} title="Read the audience folders and .sweet.wbs.json again">RESCAN</button></div>
      <div class="wbs-mod-does">AUDIENCE</div>
    </section>`;
  }

  /** One player: its flux capacitor, then a screen and a PLAY key for each of its keys. */
  private playerHtml(player: Player, number: number): string {
    const [model, does] = KINDS[player.kind];
    const keys = player.slots.map((slot, key) => {
      const what = slot.track ? `${slot.track}${slot.error ? ` · ${slot.error}` : ''}` : 'empty: click to pick a file';
      return `<div class="wbs-mod-grp au-key">${this.screenHtml(`${number}:${key}`, slot.track ? (slot.ready || slot.error ? slot.name : 'LOADING') : '', what, slot.playing)}
        <button type="button" class="wbs-key${slot.playing ? ' active' : ''}" data-au-play="${number}:${key}" aria-pressed="${slot.playing}"${slot.ready ? '' : ' disabled'} title="${escapeHtml(player.kind === 'loop' ? 'PLAY: loops until pushed again' : 'PLAY once; again to stop')}">PLAY</button></div>`;
    }).join('');
    return `<section class="wbs-mod au-mod" data-au="${number}" aria-label="${model} ${does} #${number + 1}" title="${escapeHtml(`${does}: ${player.flow} (stereo)`)}">
      <div class="wbs-mod-top"><span>WBS</span><span class="wbs-screw"></span><span>${model}</span></div>
      <div class="au-eye"><canvas data-au-eye="${number}" role="img" aria-label="${escapeHtml(`The audio flux capacitor of ${player.flow}`)}"></canvas></div>
      ${keys}
      <div class="wbs-mod-does">${does}</div>
    </section>`;
  }

  /** Draws the flux capacitor of each player, ten times a second. */
  private paintEyes(): void {
    const now = performance.now();
    if (!this.eyes || now - this.eyeAt < EYE_MILLISECONDS) return;
    this.eyeAt = now;
    this.element.querySelectorAll<HTMLCanvasElement>('canvas[data-au-eye]').forEach((canvas) => {
      const pixels = Math.round(canvas.clientWidth * (window.devicePixelRatio || 1));
      const player = this.crowd.modules[Number(canvas.dataset.auEye)];
      if (!pixels || !player) return;
      if (canvas.width !== pixels) { canvas.width = pixels; canvas.height = pixels; }
      this.eyes!.stereo(canvas, player.flow);
    });
  }

  /** Each click becomes one command to the TAP. */
  private click(clickEvent: Event): void {
    const target = clickEvent.target as HTMLElement;
    const pick = target.closest<HTMLElement>('[data-au-pick]');
    if (pick) {
      clickEvent.preventDefault();
      if (dotMenuOpenFrom(pick)) { closeDotMenu(); return; }
      if (!this.online) return;
      if (pick.dataset.auPick === 'audience') {
        const choices = this.crowd.audiences.map((name) => ({ value: name, label: name.toUpperCase() }));
        openDotMenu(pick, choices, this.crowd.audience, (picked) => void this.ask({ audience: picked }), pick, 'Audience');
        return;
      }
      const [number, key] = pick.dataset.auPick!.split(':').map(Number) as [number, number];
      const current = this.crowd.modules[number]!.slots[key]!.track;
      const choices = [{ value: '', label: '— EMPTY —' }, ...this.crowd.library.map((file) => ({ value: file.path, label: file.name.toUpperCase().slice(0, 24), title: file.path }))];
      openDotMenu(pick, choices, current, (picked) => { if (picked !== current) void this.ask({ assign: [number, key], track: picked }); }, pick, `Player ${number + 1} key ${key + 1}`);
      return;
    }
    const button = target.closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    if (button.dataset.auPlay) void this.ask({ play: button.dataset.auPlay.split(':').map(Number) });
    else if (button.dataset.auSize) void this.ask({ size: button.dataset.auSize });
    else if (button.hasAttribute('data-au-rescan')) void this.ask({ rescan: true });
  }
}
