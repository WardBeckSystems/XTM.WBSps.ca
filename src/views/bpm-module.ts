/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * BPM module, beside NIELSEN in the Logging rack: the receiver picks a flow, the Tap measures its tempo over
 * the last 5 seconds (app/bpm-feed.ts), the screen shows it and the lamp flashes on the beat. The scope's minute
 * sparkles burst on the tempo heard at their own minute (dbfs/minute-markers.ts).
 */

import { bpmFeed } from '../app/bpm-feed';
import { dotName, setDotName } from './xtm/lib/dot-name';
import { shownFrames } from '../modules/visible-loop';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export class BpmModule {
  readonly el: HTMLElement;
  private sel: HTMLSelectElement;
  private screen: HTMLElement;
  private lamp: HTMLElement;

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
    // lazy: the beat lamp's frame loop only while the module is on screen
    shownFrames(el, () => {
      const p = bpmFeed.beatPhase();
      // a flash at the beat, gone by a quarter of the way to the next
      this.lamp.classList.toggle('lit-green', p !== null && p < 0.25);
    });
  }

  render(): void {
    const f = bpmFeed;
    const flows = this.flows();
    const key = f.flow + '|' + flows.map((x) => x.flow_id).join('|');
    if (key !== this.sel.dataset.key) {
      const opts = flows.map((x) => `<option value="${esc(x.flow_id)}">${esc(String(x.label || x.flow_id).replace(/\s*\([^)]*\)\s*$/, ''))}</option>`);
      // the flow listened to stays listed while it is away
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
