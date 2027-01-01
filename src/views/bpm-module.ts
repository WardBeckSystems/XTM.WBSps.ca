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

import { heldOptionIn, listOf, noteName } from '../modules/pick-presence';
import { bpmFeed } from '../app/bpm-feed';
import { dotName, setDotName } from './xtm/lib/dot-name';
import { shownFrames } from '../modules/visible-loop';
import { escapeMarkup } from '../core/escape-markup';


/**
 * The face of the BPM module: a flow list, a beat lamp and a dot-matrix screen.
 *
 * Why: the user needs the tempo of a flow in the Logging rack.
 */
export class BpmModule {
  readonly element: HTMLElement;
  private selector: HTMLSelectElement;
  private screen: HTMLElement;
  private lamp: HTMLElement;

  /**
   * Makes the face, starts the feed and starts the beat lamp.
   *
   * Why: `flows` gives the current MXL (Media eXchange Layer) flows, so that the list stays up to date.
   */
  constructor(private flows: () => { flow_id: string; label: string }[]) {
    const element = document.createElement('div');
    element.className = 'bpm-body';
    element.innerHTML = `
      <select class="bpm-pick" aria-label="The flow the tempo is measured on"></select>
      <span class="bpm-lamp" aria-hidden="true"></span>
      ${dotName('---', 5, 'bpm-screen')}
      <span class="bpm-unit">LAST 5 s</span>`;
    this.element = element;
    this.selector = element.querySelector('select')!;
    this.screen = element.querySelector('.bpm-screen')!;
    this.lamp = element.querySelector('.bpm-lamp')!;
    this.selector.addEventListener('change', () => bpmFeed.listen(this.selector.value));
    bpmFeed.onChange(() => this.render());
    bpmFeed.start(element);
    this.render();
    // Lazy: the frame loop of the beat lamp runs only while the module is on screen.
    shownFrames(element, () => {
      const phase = bpmFeed.beatPhase();
      // Light the lamp at the beat. Turn it off after a quarter of the time to the next beat.
      this.lamp.classList.toggle('lit-green', phase !== null && phase < 0.25);
    });
  }

  /** Draws the flow list, the screen and the tooltip from the feed. Why: the feed calls it at each change. */
  render(): void {
    const feed = bpmFeed;
    const flows = this.flows();
    const key = feed.flow + '|' + flows.map((flow) => flow.flow_id).join('|');
    if (key !== this.selector.dataset.key) {
      const options = flows.map((flow) => `<option value="${escapeMarkup(flow.flow_id)}">${escapeMarkup(String(flow.label || flow.flow_id).replace(/\s*\([^)]*\)\s*$/, ''))}</option>`);
      // Keep the current flow in the list while the flow is not on the network.
      // The name and GONE, never the id; the pick stays, and the feed asks for the same flow (XTM (Ward-Beck XTM console) issue 444).
      flows.forEach((flow) => noteName(flow.flow_id, flow.label));
      const held = heldOptionIn('bpm', feed.flow, '', 12, 1, listOf(flows.map((flow) => flow.flow_id)));
      this.selector.title = held.title;
      this.selector.innerHTML = `<option value="">OFF</option>${held.option}` + options.join('');
      this.selector.value = feed.flow;
      this.selector.dataset.key = key;
    }
    const now = feed.now;
    setDotName(this.screen, now ? now.bpm.toFixed(now.bpm < 100 ? 1 : 0) : '---', 5);
    this.element.title = !feed.online ? 'needs the Ward-Beck Audio Tap'
      : feed.error || (now ? `${now.bpm.toFixed(1)} BPM over the last 5 s · ${Math.round(now.confidence * 100)} % sure · ${feed.status}` : feed.status || 'choose a flow');
  }
}
