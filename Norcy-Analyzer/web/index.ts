/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The NORCY rack (ANALYZERS → NORCY, #analyzer; #norcy is the Norcy look): one wide module, the M439 audio analyzer, NORCY's "1120 AUDIO
 * ANALYZER" (the homage; the Norcy look shows 1120 in place of M439, css/themes/norcy.css [data-homage]).
 *
 *   face.ts        the face: the window, the readouts, the keys, the jacks, the X-Y recorder, LINE
 *   instrument.ts  what it holds and does: the sine source, the input, the keys, the sweep
 *   measure.ts     the arithmetic: level, frequency, THD+N (total harmonic distortion plus noise), SINAD (signal to
 *                  noise and distortion), S/N (signal to noise), the filters
 *
 * It all runs in the browser: the source is a sine in an AudioContext of its own (looped back to the input, and to
 * this browser's speakers when OUTPUT HIGH picks them), and METERS reads the flow the XTM (Ward-Beck XTM console)
 * meters read. It makes no flow of the Tap.
 *
 * Why: the user's photos of a 1970s audio analyzer (plan section 6, "ANALYZERS: a new rack after the audio analyzer in
 * your photo"). Used by: src/app.ts (NorcyView, mounted lazily on #analyzerStage).
 */

import { onShown, ShownTimer } from '../../src/modules/visible-loop';
import { faceSvg, paint } from './face';
import { Instrument } from './instrument';

/** The module: the WBS (Ward-Beck Systems) top with its model (M439, 1120 in the Norcy look), the face, the foot. */
function moduleHtml(): string {
  return `<section class="wbs-mod norcy-mod" data-rack-units="10" style="--rack-units:10" aria-label="M439 Audio Analyzer">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span data-homage="1120">M439</span></div>
    <div class="norcy-face">${faceSvg()}</div>
    <div class="wbs-mod-does">Audio Analyzer · level · frequency · THD+N · SINAD · S/N · sweep</div>
  </section>`;
}

/** The NORCY view: draws the module once, then lights it from the instrument. Why: src/app.ts builds each view through one class with `build()`. */
export class NorcyView {
  private instrument = new Instrument();
  private svg: SVGSVGElement | null = null;
  /** Measures and lights the face three times a second while the rack shows. */
  private timer = new ShownTimer(300, () => this.tick());

  constructor(private element: HTMLElement) {}

  /** Draws the module and adds the listeners. */
  build(): this {
    this.element.innerHTML = `<div class="wbs-bay norcy-bay">${moduleHtml()}</div>`;
    this.svg = this.element.querySelector<SVGSVGElement>('svg.norcy-svg');
    this.instrument.onChange(() => this.paint());
    this.element.addEventListener('click', (clickEvent) => this.press(clickEvent));
    this.element.addEventListener('keydown', (keyEvent) => {
      if (keyEvent.key !== 'Enter' && keyEvent.key !== ' ') return;
      if (!(keyEvent.target as Element).closest?.('[data-norcy-key]')) return;
      keyEvent.preventDefault();
      this.press(keyEvent);
    });
    this.timer.watch(this.element);
    onShown(this.element, (shown) => this.instrument.show(shown));
    this.paint();
    return this;
  }

  /** A key, jack or LINE pushed. */
  private press(event: Event): void {
    const key = (event.target as Element).closest?.<SVGElement>('[data-norcy-key]');
    if (!key || !this.element.contains(key)) return;
    const name = key.getAttribute('data-norcy-key')!;
    key.classList.remove('norcy-pushed');
    void key.getBoundingClientRect();
    key.classList.add('norcy-pushed');
    setTimeout(() => key.classList.remove('norcy-pushed'), 140);
    this.instrument.press(name);
  }

  /** One beat: a measurement (not while a sweep runs: it measures itself), then the face. */
  private tick(): void {
    if (!this.instrument.sweeping) this.instrument.measureNow();
    this.paint();
  }

  /** Lights the face. */
  private paint(): void {
    if (this.svg) paint(this.svg, this.instrument);
  }
}
