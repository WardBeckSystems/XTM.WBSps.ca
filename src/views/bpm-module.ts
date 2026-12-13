/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The BPM module. It is beside NIELSEN in the Logging rack.
 *
 * Why a separate file: the module has its own face and its own feed. data-stream-view.ts puts it into the rack.
 * - The user picks a flow.
 * - The Tap measures the tempo of the flow over the last 5 s (app/bpm-feed.ts).
 * - The screen shows the tempo. The lamp flashes on the beat.
 * The minute sparkles of the scope burst on the tempo of their minute (dbfs/minute-markers.ts).
 */

import { bpmFeed } from '../app/bpm-feed';
import { dotName, setDotName } from './xtm/lib/dot-name';
import { shownFrames } from '../modules/visible-loop';

/** Escapes text for HTML. Why: flow names come from the network and go into innerHTML. */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * The face of the BPM module: a flow list, a beat lamp and a dot-matrix screen.
 *
 * Why: the user needs the tempo of a flow in the Logging rack.
 */
export class BpmModule {
  readonly el: HTMLElement;
  private sel: HTMLSelectElement;
  private screen: HTMLElement;
  private lamp: HTMLElement;

  /**
   * Makes the face, starts the feed and starts the beat lamp.
   *
   * Why: `flows` gives the current MXL flows, so that the list stays up to date.
   */
  constructor(private flows: () => { flow_id: string; label: string }[]) {
    const el = document.createElement('div');
    el.className = 'bpm-body';
    el.innerHTML = `
      <select class="bpm-pick" aria-label="The flow the tempo is measured on"></select>
      <span class="bpm-lamp" aria-hidden="true"></span>
      ${dotName('---', 5, 'bpm-screen')}
      <span class="bpm-unit">LAST 5 s</span>`;
    this.el = el;
    this.sel = el.querySelector('select')!;
    this.screen = el.querySelector('.bpm-screen')!;
    this.lamp = el.querySelector('.bpm-lamp')!;
    this.sel.addEventListener('change', () => bpmFeed.listen(this.sel.value));
    bpmFeed.onChange(() => this.render());
    bpmFeed.start(el);
    this.render();
    // Lazy: the frame loop of the beat lamp runs only while the module is on screen.
    shownFrames(el, () => {
      const p = bpmFeed.beatPhase();
      // Light the lamp at the beat. Turn it off after a quarter of the time to the next beat.
      this.lamp.classList.toggle('lit-green', p !== null && p < 0.25);
    });
  }

  /** Draws the flow list, the screen and the tooltip from the feed. Why: the feed calls it at each change. */
  render(): void {
    const f = bpmFeed;
    const flows = this.flows();
    const key = f.flow + '|' + flows.map((x) => x.flow_id).join('|');
    if (key !== this.sel.dataset.key) {
      const opts = flows.map((x) => `<option value="${esc(x.flow_id)}">${esc(String(x.label || x.flow_id).replace(/\s*\([^)]*\)\s*$/, ''))}</option>`);
      // Keep the current flow in the list while the flow is not on the network.
      if (f.flow && !flows.some((x) => x.flow_id === f.flow)) opts.unshift(`<option value="${esc(f.flow)}">${esc(f.flow)}</option>`);
      this.sel.innerHTML = `<option value="">OFF</option>` + opts.join('');
      this.sel.value = f.flow;
      this.sel.dataset.key = key;
    }
    const n = f.now;
    setDotName(this.screen, n ? n.bpm.toFixed(n.bpm < 100 ? 1 : 0) : '---', 5);
    this.el.title = !f.online ? 'needs the Ward-Beck Audio Tap'
      : f.error || (n ? `${n.bpm.toFixed(1)} BPM over the last 5 s · ${Math.round(n.confidence * 100)} % sure · ${f.status}` : f.status || 'choose a flow');
  }
}
