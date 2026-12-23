/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The LAFF BOX rack, after Charlie Douglass's Laff Box (user, 2026-12-23, with a photograph of it), ten module widths: eight modules of four keys, then SPEED and CLUTCH. A key
 * sounds while it is held. The TAP plays it (Cart-Library.WBSps.ca/rust/src/laff.rs, /api/laff). Which file each key
 * plays is in `.sweet.wbs.json` of the Laff Box folder; a click on a key's screen picks another.
 */
import { patchRack } from '../modules/rack-patch';
import { tapBase } from '../core/tap-base';
import { ShownTimer, shownFrames } from '../modules/visible-loop';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu } from './xtm/lib/dot-select';
import { setDotName } from './xtm/lib/dot-name';
import '../../css/components/laff-box.css';

/** One key as /api/laff gives it. */
interface Key { track: string; name: string; playing: boolean; ready: boolean; error: string }
/** The state of GET /api/laff. */
interface Machine { directory: string; speed_percent: number; clutch: boolean; library: { path: string; name: string }[]; keys: Key[]; flow: string; error: string }

/** Draws an audio flux capacitor of a stereo flow into a canvas. */
export interface LaffEyes { stereo(canvas: HTMLCanvasElement, flowId: string): void }

/** The colour of each of the four keys of a module, top to bottom. */
const CAPS = ['red', 'orange', 'amber', 'black'];
/** The number of characters in each row of a screen. */
const COLUMNS = 8;
/** The time between two drawings of the flux capacitor, in milliseconds. */
const EYE_MILLISECONDS = 100;

/** Escapes text for HTML (HyperText Markup Language). */
const escapeHtml = (text: unknown) => String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** Gives the angle of the SPEED knob: 50 to 200 per cent over 270 degrees. */
const knobTurn = (percent: number) => (percent - 50) * 1.8 - 135;

/** The machine before the first answer and with no TAP. */
const blank = (): Machine => ({
  directory: '', speed_percent: 100, clutch: true, library: [], flow: 'wbs-laff', error: '',
  keys: Array.from({ length: 32 }, () => ({ track: '', name: '', playing: false, ready: false, error: '' })),
});

export class LaffBoxView {
  private machine = blank();
  private online = false;
  private drawn = '';
  private eyeAt = 0;
  private timer = new ShownTimer(200, () => void this.ask());

  constructor(private element: HTMLElement, private eyes?: LaffEyes) {}

  /** Draws the rack, connects the events and starts the poll. */
  build(): this {
    this.render();
    this.timer.watch(this.element);
    this.element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.element.addEventListener('pointerdown', (pointerEvent) => {
      const cap = (pointerEvent.target as HTMLElement).closest<HTMLButtonElement>('[data-lb-key]');
      if (!cap || cap.disabled || pointerEvent.button !== 0) return;
      const key = Number(cap.dataset.lbKey);
      void this.ask({ press: key });
      // the release, wherever the pointer is by then
      const release = () => { window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); window.removeEventListener('blur', release); void this.ask({ release: key }); };
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      window.addEventListener('blur', release);
    });
    // by keyboard: held while the key is down
    const keyboard = (held: boolean) => (keyEvent: KeyboardEvent) => {
      const target = keyEvent.target as HTMLElement;
      if (keyEvent.key !== 'Enter' && keyEvent.key !== ' ') return;
      if (target.matches('[data-lb-key]')) { keyEvent.preventDefault(); if (!keyEvent.repeat) void this.ask(held ? { press: Number(target.dataset.lbKey) } : { release: Number(target.dataset.lbKey) }); }
      else if (held && target.matches('.lb-screen')) { keyEvent.preventDefault(); target.click(); }
    };
    this.element.addEventListener('keydown', keyboard(true));
    this.element.addEventListener('keyup', keyboard(false));
    this.element.addEventListener('input', (inputEvent) => {
      const slider = inputEvent.target as HTMLInputElement;
      if (slider.matches('[data-lb-speed]')) slider.parentElement!.style.setProperty('--lb-turn', `${knobTurn(Number(slider.value))}deg`);
    });
    this.element.addEventListener('change', (changeEvent) => {
      const slider = changeEvent.target as HTMLInputElement;
      if (slider.matches('[data-lb-speed]')) void this.ask({ speed: Number(slider.value) });
    });
    shownFrames(this.element, () => this.paintEye());
    return this;
  }

  /** Gets the state, or sends the change `body` and takes the new state. */
  private async ask(body?: Record<string, unknown>): Promise<void> {
    try {
      const response = await fetch(`${tapBase()}/api/laff`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
      if (!response.ok) return;
      this.machine = await response.json() as Machine;
      this.online = true;
    } catch {
      this.online = false;
      this.machine = blank();
    }
    this.render();
  }

  /** Draws the modules again when something other than a held key changed; the held keys are only lit. */
  private render(): void {
    const shape = JSON.stringify([this.online, this.machine], (name, value: unknown) => (name === 'playing' ? false : value));
    if (shape !== this.drawn) {
      this.drawn = shape;
      patchRack(this.element, `<div class="wbs-bay laff-bay">${Array.from({ length: 8 }, (_, module) => this.keysHtml(module)).join('')}${this.speedHtml()}${this.clutchHtml()}</div>`);
      this.element.querySelectorAll<HTMLElement>('.lb-screen').forEach((screen) => setDotName(screen, screen.dataset.text ?? '', COLUMNS, 'red', 2));
    }
    this.element.querySelectorAll<HTMLElement>('[data-lb-key]').forEach((cap) => cap.classList.toggle('active', !!this.machine.keys[Number(cap.dataset.lbKey)]?.playing));
  }

  /** A module of four keys: over each cap, the screen with its file. */
  private keysHtml(module: number): string {
    const keys = CAPS.map((colour, row) => {
      const number = module * 4 + row, key = this.machine.keys[number]!;
      const what = key.track ? `${key.track}${key.error ? ` · ${key.error}` : ''}` : 'empty: click to pick a file';
      return `<div class="wbs-mod-grp lb-key">
        <span class="dm-name lb-screen" role="button" tabindex="0" aria-haspopup="listbox" data-lb-pick="${number}" data-text="${escapeHtml(key.track ? (key.ready || key.error ? key.name : 'LOADING') : '')}" aria-label="${escapeHtml(`Key ${number + 1}: ${what}`)}" title="${escapeHtml(what)}"></span>
        <button type="button" class="lb-cap lb-${colour}" data-lb-key="${number}" aria-label="${escapeHtml(`Play key ${number + 1}, ${key.name || 'empty'}`)}"${key.ready ? '' : ' disabled'}></button>
      </div>`;
    }).join('');
    return `<section class="wbs-mod lb-mod" data-lb="${module}" aria-label="LB100 laff keys #${module + 1}">
      <div class="wbs-mod-top"><span>WBS</span><span class="wbs-screw"></span><span>LB100</span></div>
      ${keys}
      <div class="wbs-mod-does">LAFF KEYS</div>
    </section>`;
  }

  /** The SPEED module, with the flux capacitor of the output over it, and RESCAN. */
  private speedHtml(): string {
    const off = this.online ? '' : ' disabled';
    const where = this.machine.error || (this.online ? `${this.machine.directory}: the sound files and .sweet.wbs.json` : 'start the Ward-Beck Audio Tap: it plays the Laff Box');
    return `<section class="wbs-mod lb-mod" data-lb="speed" aria-label="LB200 speed" title="${escapeHtml(where)}">
      <div class="wbs-mod-top"><span>WBS</span><span class="wbs-screw"></span><span>LB200</span></div>
      <div class="lb-eye"><canvas data-lb-eye role="img" aria-label="The audio flux capacitor of the Laff Box"></canvas></div>
      <div class="wbs-mod-grp lb-slide" data-title="SPEED"><span class="lb-knob" style="--lb-turn: ${knobTurn(this.machine.speed_percent)}deg"><input type="range" data-lb-speed min="50" max="200" step="1" value="${this.machine.speed_percent}" aria-label="Speed, per cent"${off}></span><output>${Math.round(this.machine.speed_percent)} %</output></div>
      <div class="wbs-mod-grp"><button type="button" class="wbs-key" data-lb-rescan${off} title="Read the folder and .sweet.wbs.json again">RESCAN</button></div>
      <div class="wbs-mod-does">SPEED</div>
    </section>`;
  }

  /** The CLUTCH module: engaged, the machine turns. */
  private clutchHtml(): string {
    const engaged = this.machine.clutch;
    return `<section class="wbs-mod lb-mod" data-lb="clutch" aria-label="LB300 clutch">
      <div class="wbs-mod-top"><span>WBS</span><span class="wbs-screw"></span><span>LB300</span></div>
      <div class="wbs-mod-grp lb-pedal"><button type="button" class="lb-cap lb-red${engaged ? ' active' : ''}" data-lb-clutch aria-pressed="${engaged}" aria-label="Clutch"${this.online ? '' : ' disabled'}></button><span>${engaged ? 'ENGAGED' : 'OUT'}</span></div>
      <div class="wbs-mod-does">CLUTCH</div>
    </section>`;
  }

  /** Draws the flux capacitor of the output, ten times a second. */
  private paintEye(): void {
    const now = performance.now();
    const canvas = this.element.querySelector<HTMLCanvasElement>('canvas[data-lb-eye]');
    if (!this.eyes || !canvas || now - this.eyeAt < EYE_MILLISECONDS) return;
    this.eyeAt = now;
    const pixels = Math.round(canvas.clientWidth * (window.devicePixelRatio || 1));
    if (!pixels) return;
    if (canvas.width !== pixels) { canvas.width = pixels; canvas.height = pixels; }
    this.eyes.stereo(canvas, this.machine.flow);
  }

  /** A screen, the clutch or RESCAN. */
  private click(clickEvent: Event): void {
    const target = clickEvent.target as HTMLElement;
    const pick = target.closest<HTMLElement>('[data-lb-pick]');
    if (pick) {
      clickEvent.preventDefault();
      if (dotMenuOpenFrom(pick)) { closeDotMenu(); return; }
      if (!this.online) return;
      const key = Number(pick.dataset.lbPick), current = this.machine.keys[key]!.track;
      const choices = [{ value: '', label: '— EMPTY —' }, ...this.machine.library.map((file) => ({ value: file.path, label: file.name.toUpperCase().slice(0, 24), title: file.path }))];
      openDotMenu(pick, choices, current, (picked) => { if (picked !== current) void this.ask({ assign: key, track: picked }); }, pick, `Laff Box key ${key + 1}`);
      return;
    }
    const button = target.closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    if (button.hasAttribute('data-lb-clutch')) void this.ask({ clutch: !this.machine.clutch });
    else if (button.hasAttribute('data-lb-rescan')) void this.ask({ rescan: true });
  }
}
