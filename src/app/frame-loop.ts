/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The frame loop (one run for each display frame, usually 60 FPS).
 *
 * Why it is a separate file: it is the one place that draws all the meters in each frame. Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { TelemetryRecorder } from './telemetry-log';

/**
 * Starts the loop. In each frame it does these steps, in this order:
 * 1. Gets the levels and moves the needles.
 * 2. Draws the other displays (XTM, POD-22, scope, data view, router).
 * 3. Records the telemetry, sets the LUFS glow of the viewport and shows the FPS.
 *
 * Why: the needles come first, so that the other work cannot delay them.
 *
 * It is started before the device scan (src/app.ts). Until the scan answers and the audio gives levels, it draws
 * the needles at rest (the fallback levels below). Why: a needle that does not move looks broken (#101).
 * Do not make it wait for the scan again.
 */
export function startFrameLoop(ctx: AppContext, recorder: TelemetryRecorder): void {
  const { model, audio, view, podView, dbfsView, dataView, webRouter } = ctx;
  const viewportEl = document.querySelector('.console-viewport');
  let frameCount = 0;
  let lastTime = performance.now();
  const fpsEl = document.getElementById('fpsDisplay');
  let first = true;

  function frame(now: number) {
    // Why: tools/perf-launch.mjs reads this mark as firstFrameMs, the time until the needles first move (#101).
    if (first) { first = false; performance.mark('xtm-first-frame'); }
    // =========================================================================
    // STEP 1: GET THE LEVELS AND MOVE THE NEEDLES FIRST (TOP PRIORITY)
    // =========================================================================
    const levels = (audio && audio.getLevels) ? audio.getLevels() : (audio?.currentLevels || {
      vu: [0, 0],
      ppm: [-0.12, -0.12],
      vuDb: [-Infinity, -Infinity],
      ppmDb: [-Infinity, -Infinity],
      phaseCorrelation: 1.0,
      phaseLed: -1,
      peak: [false, false],
      hasAudio: false
    });

    // The needles get the levels and set their transforms before all other work.
    view.updateNeedles(levels, model.power, model.meterStyle === 'fisam' || model.meterStyle === 'sifam');

    // =========================================================================
    // STEP 2: THE OTHER DISPLAYS AND CONTROLS
    // =========================================================================
    model.isIdle = !levels.hasAudio;
    view.renderSecondary(model, levels);
    podView.render(model, levels);
    if (dbfsView) dbfsView.render(model, levels);
    if (dataView) dataView.render(model, levels);
    if (webRouter) webRouter.render(levels);

    // Requirement 13: record the telemetry for the CSV export.
    recorder.recordTelemetry(levels, now);
    recorder.recordTransientEvent(levels);

    // Requirement 11: the background glow of the viewport follows the momentary LUFS.
    // More than −24 LUFS: green. −18 LUFS or more: orange. −12 LUFS or more: red.
    if (viewportEl) {
      const curLufs = (levels && levels.lufs && typeof levels.lufs.m === 'number') ? levels.lufs.m : -60;
      if (isFinite(curLufs) && curLufs > -24) {
        if (curLufs >= -12) {
          viewportEl.className = 'console-viewport lufs-glow-red';
        } else if (curLufs >= -18) {
          viewportEl.className = 'console-viewport lufs-glow-orange';
        } else {
          viewportEl.className = 'console-viewport lufs-glow-green';
        }
      } else {
        viewportEl.className = 'console-viewport';
      }
    }

    // =========================================================================
    // STEP 3: THE FPS DISPLAY (each 500 ms)
    // =========================================================================
    frameCount++;
    if (now - lastTime >= 500) {
      const fps = (frameCount * 1000) / (now - lastTime);
      if (fpsEl) fpsEl.textContent = fps.toFixed(1) + ' FPS';
      frameCount = 0;
      lastTime = now;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
