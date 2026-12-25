/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SNAPSHOTS rack (XTM (Ward-Beck XTM console) issue 253; user, 2026-12-20: "there needs to be a snapshot a cue mode"): STORE, the snapshots
 * with two presses to RECALL and one to UNDO RECALL (XTM (Ward-Beck XTM console) issue 319), the recall scope and recall safes, and the cue list with GO and BACK. The Audio Tap keeps
 * them (apps/snapshot, /api/snapshot); the rack asks it each second while it shows.
 */
import { patchRack } from '../modules/rack-patch';
import { tapBase } from '../core/tap-base';
import { ShownTimer } from '../modules/visible-loop';
import { PARTS, bucketsOf, freeNumber, moved, pageRoutes, restorePageRoutes, withBuckets, type Crosspoints, type CueLine, type PageState, type SnapshotStatus } from './snapshots-client';
import '../../css/components/snapshots.css';

/** The time between two questions to the Tap, in milliseconds. */
const ASK_MILLISECONDS = 1000;
/** The time in which a second press confirms RECALL, DELETE or a store over a snapshot, in milliseconds. */
const CONFIRM_MILLISECONDS = 3000;

/** Escapes text for HTML (HyperText Markup Language). */
const escapeHtml = (text: unknown) => String(text ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The page's router view and the columns of it that the Tap keeps itself. */
export interface SnapshotRoutes { router: () => Crosspoints | undefined; skip: (column: number) => boolean }

export class SnapshotsView {
  private status: SnapshotStatus = { snapshots: [], safe: { parts: [], paths: [] }, cues: [], cue: 0, recall: null };
  private online = false;
  private said = 'no Audio Tap yet';
  /** the parts that a RECALL press writes; all = the snapshot's own scope */
  private scope = new Set<string>(PARTS);
  private fadeSeconds = 0;
  private armed = '';
  private armedAt = 0;
  private sequence: number | null = null;
  private busy = false;
  private timer = new ShownTimer(ASK_MILLISECONDS, () => void this.ask());

  constructor(private element: HTMLElement, private routes: SnapshotRoutes) {}

  /** Draws the rack, connects the events and starts the poll. */
  build(): this {
    this.render();
    this.timer.watch(this.element);
    this.element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.element.addEventListener('change', (changeEvent) => this.changed(changeEvent.target as HTMLInputElement));
    return this;
  }

  /** Gets the state, or sends the change `body` and takes the new state. */
  private async ask(body?: Record<string, unknown>): Promise<void> {
    if (!body && this.busy) return;
    if (body) this.busy = true;
    try {
      const response = await fetch(`${tapBase()}/api/snapshot`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
      const answer = await response.json().catch(() => null) as SnapshotStatus & { error?: string } | null;
      if (!response.ok || !answer) {
        this.said = response.status === 404 ? 'this Audio Tap has no snapshots: update it' : answer?.error ?? `HTTP ${response.status}`;
        this.online = response.status !== 404;
      } else {
        this.online = true;
        this.take(answer);
      }
    } catch {
      this.online = false;
      this.said = 'no Audio Tap';
    }
    if (body) this.busy = false;
    this.render();
  }

  /** Takes a new state, and sets the page's own routes after a recall that this page has not seen. */
  private take(answer: SnapshotStatus): void {
    const recall = answer.recall;
    const sequence = recall?.sequence ?? 0;
    // the first answer only notes where the Tap is: an old recall is not done again when the rack opens
    if (this.sequence !== null && recall && sequence !== this.sequence) {
      const router = this.routes.router();
      if (router && recall.parts.includes('routes')) restorePageRoutes(router, recall.page, this.routes.skip);
      if (recall.parts.includes('monitor')) {
        const wanted = withBuckets(location.hash, recall.page?.layout);
        if (wanted !== location.hash) location.hash = wanted;
      }
      const trouble = recall.failures.length ? `, ${recall.failures.length} refused: ${recall.failures[0]}` : recall.missing ? `, ${recall.missing} settings not in this Tap` : '';
      this.said = `${recall.undone ? `recall of snapshot ${recall.number} undone` : `snapshot ${recall.number} recalled`}: ${recall.changed} changes${trouble}`;
    } else if (this.sequence === null) this.said = 'ready';
    this.sequence = sequence;
    this.status = answer;
  }

  /** True on the second press of `what` in time. Why: RECALL, DELETE and a store over a snapshot take two presses. */
  private confirmed(what: string): boolean {
    const again = this.armed === what && Date.now() - this.armedAt < CONFIRM_MILLISECONDS;
    this.armed = again ? '' : what;
    this.armedAt = Date.now();
    if (!again) this.said = 'press again to confirm';
    return again;
  }

  /** Gives the page's own routes and buckets now. Why: a store keeps them, and a recall keeps them for its undo. */
  private pageNow(): PageState {
    const router = this.routes.router();
    return { ...(router ? pageRoutes(router, this.routes.skip) : { outputs: [] }), layout: bucketsOf(location.hash) };
  }

  /** Stores the console under `number`, with the page's own routes and buckets. */
  private store(number: number, name: string): void {
    void this.ask({ action: 'store', number, name, page: this.pageNow() });
  }

  /** A key of the rack. */
  private click(clickEvent: Event): void {
    const button = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('button[data-snap]');
    if (!button || button.disabled) return;
    const [action, value = ''] = button.dataset.snap!.split(':');
    const number = Number(value);
    const cues = this.status.cues;
    const sendCues = (list: CueLine[]) => void this.ask({ action: 'cues', list: list.map(({ snapshot, fade_seconds }) => ({ snapshot, fade_seconds })) });
    if (action === 'new') {
      const input = this.element.querySelector<HTMLInputElement>('[data-snap-name]');
      this.store(freeNumber(this.status.snapshots), input?.value ?? '');
      if (input) input.value = '';
    } else if (action === 'over') { if (this.confirmed(`over:${number}`)) this.store(number, ''); }
    else if (action === 'recall') {
      if (this.confirmed(`recall:${number}`)) {
        const parts = this.scope.size === PARTS.length ? undefined : [...this.scope];
        void this.ask({ action: 'recall', number, parts, fade_seconds: this.fadeSeconds, page: this.pageNow() });
      }
    } else if (action === 'undo') void this.ask({ action: 'undo_recall' });
    else if (action === 'keep') void this.ask({ action: 'scope', number, parts: this.scope.size === PARTS.length ? [] : [...this.scope] });
    else if (action === 'delete') { if (this.confirmed(`delete:${number}`)) void this.ask({ action: 'delete', number }); }
    else if (action === 'add') sendCues([...cues, { snapshot: number, fade_seconds: this.fadeSeconds }]);
    else if (action === 'remove') sendCues(cues.filter((_, index) => index !== number));
    else if (action === 'up') sendCues(moved(cues, number, -1));
    else if (action === 'go' || action === 'back') void this.ask({ action, page: this.pageNow() });
    else if (action === 'fire') void this.ask({ action: 'cue', cue: number + 1, page: this.pageNow() });
    else if (action === 'scope') { if (!this.scope.delete(value)) this.scope.add(value); if (!this.scope.size) this.scope.add(value); }
    else if (action === 'safe') {
      const parts = new Set(this.status.safe.parts);
      if (!parts.delete(value)) parts.add(value);
      void this.ask({ action: 'safe', parts: [...parts] });
    }
    this.render();
  }

  /** A name, a fade time or the safe paths were typed. */
  private changed(input: HTMLInputElement): void {
    if (input.hasAttribute('data-snap-fade')) this.fadeSeconds = Math.max(0, Number(input.value) || 0);
    else if (input.dataset.snapRename) { if (input.value.trim()) void this.ask({ action: 'rename', number: Number(input.dataset.snapRename), name: input.value }); }
    else if (input.hasAttribute('data-snap-paths')) void this.ask({ action: 'safe', paths: input.value.split(',').map((path) => path.trim().toLowerCase()).filter(Boolean) });
    else if (input.dataset.snapCueFade !== undefined) {
      const index = Number(input.dataset.snapCueFade);
      void this.ask({ action: 'cues', list: this.status.cues.map((cue, at) => ({ snapshot: cue.snapshot, fade_seconds: at === index ? Math.max(0, Number(input.value) || 0) : cue.fade_seconds })) });
    }
    this.render();
  }

  /** One key of the rack. */
  private key(action: string, label: string, title: string, lit = false, off = false): string {
    return `<button type="button" class="wbs-key${lit ? ' active' : ''}" data-snap="${action}" title="${escapeHtml(title)}"${this.online && !off ? '' : ' disabled'}>${label}</button>`;
  }

  /** Draws the modules that changed. */
  private render(): void {
    const off = this.online ? '' : ' disabled';
    const snapshots = this.status.snapshots.map((snapshot) => `<li class="snap-line">
      <span class="snap-number">${snapshot.number}</span>
      <input class="snap-name" data-snap-rename="${snapshot.number}" value="${escapeHtml(snapshot.name)}" maxlength="48" aria-label="Name of snapshot ${snapshot.number}" title="${snapshot.settings} settings${snapshot.parts.length ? `; recalls only ${snapshot.parts.join(', ')}` : ''}"${off}>
      ${this.key(`recall:${snapshot.number}`, 'RECALL', 'Set the console to this snapshot, with the scope and the fade time (two presses)', this.status.recall?.number === snapshot.number)}
      ${this.key(`over:${snapshot.number}`, 'STORE', 'Store the console now over this snapshot (two presses)')}
      ${this.key(`keep:${snapshot.number}`, snapshot.parts.length ? 'PART' : 'ALL', 'Keep the lit RECALL SCOPE keys as this snapshot’s own scope', snapshot.parts.length > 0)}
      ${this.key(`add:${snapshot.number}`, 'CUE +', 'Add to the end of the cue list, with the fade time')}
      ${this.key(`delete:${snapshot.number}`, 'DEL', 'Delete this snapshot and its cues (two presses)')}
    </li>`).join('');
    const cues = this.status.cues.map((cue, index) => `<li class="snap-line${this.status.cue === index + 1 ? ' snap-current' : ''}"${this.status.cue === index + 1 ? ' aria-current="step"' : ''}>
      ${this.key(`fire:${index}`, String(index + 1), 'Fire this cue')}
      <span class="snap-title">${cue.snapshot} · ${escapeHtml(cue.name)}</span>
      <input class="snap-seconds" type="number" min="0" max="600" step="0.5" value="${cue.fade_seconds}" data-snap-cue-fade="${index}" aria-label="Fade of cue ${index + 1}, seconds" title="Fade time of this cue, seconds"${off}>
      ${this.key(`up:${index}`, '▲', 'Move this cue up')}
      ${this.key(`remove:${index}`, '✕', 'Take this cue out of the list')}
    </li>`).join('');
    const keys = (action: string, lit: (part: string) => boolean, title: string) =>
      `<div class="wbs-keys">${PARTS.map((part) => this.key(`${action}:${part}`, part.toUpperCase(), `${title}: ${part}`, lit(part))).join('')}</div>`;
    patchRack(this.element, `<div class="wbs-bay snap-bay">
      <section class="wbs-mod snap-mod snap-list" data-rack-units="4" style="--rack-units:4" aria-label="Snapshots">
        <div class="wbs-mod-top"><span>WBS</span><span class="wbs-screw"></span><span>SNAPSHOTS</span></div>
        <div class="snap-store"><input class="snap-name" data-snap-name maxlength="48" placeholder="NAME" aria-label="Name of the new snapshot"${off}>${this.key('new', 'STORE NEW', 'Store the console now under the next free number')}${this.key('undo', 'UNDO RECALL', 'Set back what the last recall changed (one press)', false, this.status.undo == null)}</div>
        <ol class="snap-lines">${snapshots || '<li class="snap-empty">no snapshot stored</li>'}</ol>
        <div class="wbs-mod-does" role="status">${escapeHtml(this.said)}</div>
      </section>
      <section class="wbs-mod snap-mod snap-parts" data-rack-units="2" style="--rack-units:2" aria-label="Recall scope and recall safe">
        <div class="wbs-mod-top"><span>WBS</span><span class="wbs-screw"></span><span>RECALL</span></div>
        <div class="wbs-mod-grp" data-title="SCOPE">${keys('scope', (part) => this.scope.has(part), 'RECALL writes')}</div>
        <div class="wbs-mod-grp" data-title="SAFE">${keys('safe', (part) => this.status.safe.parts.includes(part), 'No recall writes')}</div>
        <label class="snap-field">SAFE PATHS<input data-snap-paths value="${escapeHtml(this.status.safe.paths.join(', '))}" placeholder="faders/1, headphones" title="Settings that no recall writes: parameter paths, or the start of paths"${off}></label>
        <label class="snap-field">FADE s<input class="snap-seconds" type="number" min="0" max="600" step="0.5" value="${this.fadeSeconds}" data-snap-fade title="Fade time of RECALL and of the next CUE +: only faders move over it"${off}></label>
      </section>
      <section class="wbs-mod snap-mod snap-cues" data-rack-units="4" style="--rack-units:4" aria-label="Cue list">
        <div class="wbs-mod-top"><span>WBS</span><span class="wbs-screw"></span><span>CUES</span></div>
        <ol class="snap-lines">${cues || '<li class="snap-empty">empty: CUE + adds a snapshot</li>'}</ol>
        <div class="snap-transport">${this.key('back', 'BACK', 'Fire the cue before')}${this.key('go', 'GO', 'Fire the next cue')}</div>
      </section>
    </div>`);
  }
}
