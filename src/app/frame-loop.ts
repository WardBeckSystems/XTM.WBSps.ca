/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The frame loop (one run for each display frame, usually 60 FPS (frames per second)).
 *
 * Why it is a separate file: it is the one place that draws all the meters in each frame. Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { TelemetryRecorder } from './telemetry-log';
import type { MeterFrameTelemetry } from '../types/telemetry';
import { framesPaused } from '../modules/visible-loop';

/**
 * Starts the loop. In each frame it does these steps, in this order:
 * 1. Gets the levels and moves the needles.
 * 2. Draws the other displays (XTM (Ward-Beck XTM console), POD-22, scope, data view, router).
 * 3. Records the telemetry, sets the LUFS (Loudness Units relative to Full Scale) glow of the viewport and shows the FPS.
 *
 * Why: the needles come first, so that the other work cannot delay them.
 *
 * It is started before the device scan (src/app.ts). Until the scan answers and the audio gives levels, it draws
 * the needles at rest (the fallback levels below). Why: a needle that does not move looks broken (#101).
 * Do not make it wait for the scan again.
 */
export function startFrameLoop(context: AppContext, recorder: TelemetryRecorder): void {
  const { model, audio, view, podView, dbfsView, dataView, webRouter } = context;
  const viewportElement = document.querySelector('.console-viewport');
  let frameCount = 0;
  let lastTime = performance.now();
  const framesPerSecondElement = document.getElementById('fpsDisplay');
  let first = true;
  /** The glow class on the viewport now ('' = none). Why: the class is written only when it changes. */
  let glow = '';

  /**
   * Draws the displays of one frame: the needles first, then the other displays and the glow of the viewport.
   *
   * Why: the needles get the levels and set their transforms before all other work. It is one function, so that a
   * dark screen (XTM issue 448) leaves out all of the drawing with one test.
   */
  function drawDisplays(levels: MeterFrameTelemetry) {
    view.updateNeedles(levels, model.power, model.meterStyle === 'fisam' || model.meterStyle === 'sifam');
    view.renderSecondary(model, levels);
    podView.render(model, levels);
    if (dataView) dataView.render(model, levels);
    // Requirement 11: the background glow of the viewport follows the momentary LUFS.
    // More than −24 LUFS: green. −18 LUFS or more: orange. −12 LUFS or more: red.
    if (!viewportElement) return;
    const currentLufs = (levels && levels.lufs && typeof levels.lufs.momentary === 'number') ? levels.lufs.momentary : -60;
    const want = !isFinite(currentLufs) || currentLufs <= -24 ? '' : currentLufs >= -12 ? 'lufs-glow-red' : currentLufs >= -18 ? 'lufs-glow-orange' : 'lufs-glow-green';
    if (want !== glow) setGlow(viewportElement, glow, want);
    glow = want;
  }

  function frame(now: number) {
    // Why: tools/perf-launch.mjs reads this mark as firstFrameMs, the time until the needles first move (#101).
    if (first) { first = false; performance.mark('xtm-first-frame'); }
    // =========================================================================
    // STEP 1: GET THE LEVELS AND MOVE THE NEEDLES FIRST (TOP PRIORITY)
    // =========================================================================
    const levels = (audio && audio.getLevels) ? audio.getLevels() : (audio?.currentLevels || {
      vu: [0, 0],
      ppm: [-0.12, -0.12],
      vuDecibels: [-Infinity, -Infinity],
      ppmDecibels: [-Infinity, -Infinity],
      phaseCorrelation: 1.0,
      phaseLed: -1,
      peak: [false, false],
      hasAudio: false
    });

    model.isIdle = !levels.hasAudio;
    // DARK (XTM issue 448): nothing is drawn, but the work that is not drawing goes on.
    if (!framesPaused()) drawDisplays(levels);
    // The loudness view records its history and draws nothing while dark; the router makes its automatic fallback.
    if (dbfsView) dbfsView.render(model, levels);
    if (webRouter) webRouter.render(levels);

    // Requirement 13: record the telemetry for the CSV (Comma-Separated Values) export.
    recorder.recordTelemetry(levels, now);
    recorder.recordTransientEvent(levels);

    // =========================================================================
    // STEP 3: THE FPS DISPLAY (each 500 milliseconds)
    // =========================================================================
    frameCount++;
    if (now - lastTime >= 500) {
      const fps = (frameCount * 1000) / (now - lastTime);
      if (framesPerSecondElement) framesPerSecondElement.textContent = fps.toFixed(1) + ' FPS';
      frameCount = 0;
      lastTime = now;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

/**
 * Changes the LUFS glow class of the viewport, and makes the glow layers the first time (SUB MODULE - Loudness.WBSps.ca/web/lufs-glow.css).
 *
 * Why: the user asked to move drawing to the GPU (Graphics Processing Unit) (user, 2026-12-13: "I would like to offload some of the website
 * rendering to the gpu"). The glow was the viewport's own background and box-shadow, with a 0.25 s transition. Each
 * change painted the whole page again in each frame of the transition. Now each colour is a layer of its own, painted
 * one time, and a change only fades the layers' opacity: the compositor (GPU) does it, and nothing is painted again.
 * The layers are made at the first glow, so a quiet page has none.
 */
function setGlow(element: Element, from: string, to: string): void {
  if (to && !element.querySelector(':scope > .lufs-glow')) {
    element.insertAdjacentHTML('afterbegin', '<div class="lufs-glow" aria-hidden="true"><i class="lufs-glow-g"></i><i class="lufs-glow-o"></i><i class="lufs-glow-r"></i></div>');
  }
  if (from) element.classList.remove(from);
  if (to) element.classList.add(to);
}
