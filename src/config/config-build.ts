/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Builds a configuration profile from the live model, the audio engine and the views.
 *
 * Why: the export and the save need the current state as a profile. A separate file, because reading the state is
 * one job and writing it back (config-apply.ts) is another.
 *
 * Used by: src/config/config-manager.ts.
 */

import type { XtmModel } from '../models/xtm-model';
import type { XtmAudioEngine } from '../audio/audio-engine';
import type { Pod22View } from '../../SUB MODULE - POD22.WBSps.ca/web/pod22-view';
import type { DbfsView } from '../../SUB MODULE - Loudness.WBSps.ca/web/dbfs-view';
import type { WbsConsoleConfiguration } from './config-types';

/** Gives the console section (power, mode, inputs, filter, tone level) from the model. Why: the meter's front panel goes into the profile. */
export function buildConsoleSection(model: XtmModel): WbsConsoleConfiguration['console'] {
  const calLevel = model.toneCalLevels[model.toneCalibrationIndex] ?? 0;
  return {
    power: model.power,
    mode: model.mode,
    meterStyle: model.meterStyle,
    dialLamp: model.dialLamp,
    vfdMetric: model.vfdMetric,
    inputA: { src: model.a.src, lvl: model.a.lvl },
    inputD: { src: model.d.src, lvl: model.d.lvl },
    testGenS: { pair: [...model.s.pair] },
    highPassFilter: model.hp === 1,
    termination600Ohm: model.term === 1,
    toneCalibrationDbfs: calLevel
  };
}

/** Gives the ballistics section (reference level, trims, presets, monitor) from the engine. Why: these live in the audio engine, not in the model. */
export function buildBallisticsSection(audio: XtmAudioEngine): WbsConsoleConfiguration['ballistics'] {
  return {
    vuReferenceLevelDbu: audio.referenceLevelDecibels,
    ppmPeakSensitivityTrimDb: audio.peakSensTrim,
    vuBallisticPreset: audio.vuBallisticPreset,
    ppmBallisticPreset: audio.ppmBallisticPreset,
    inputGainTrimDb: audio.inputTrimDecibels,
    monitorAudio: {
      enabled: audio.monitorEnabled,
      volume: audio.monitorVolume
    }
  };
}

/** Gives the POD-22 section from the POD-22 view. Why: the POD-22 keeps its range, scale and decay in its view. */
export function buildPod22Section(podView: Pod22View): WbsConsoleConfiguration['pod22'] {
  return {
    extendedLed22Range: podView.extendedLed22,
    scaleMode: podView.scaleMode,
    decayType: podView.decayType || 'type2',
    peakHold: podView.dip?.BS1 === 1
  };
}

/** Gives the scope section (time mode, capture, traces, display) from the dBFS view. Why: the scope keeps its settings in its view. */
export function buildScopeSection(dbfsView: DbfsView): WbsConsoleConfiguration['scope'] {
  return {
    timeMode: dbfsView.timeMode,
    captureLengthSeconds: dbfsView.captureLength,
    captureSpeedFps: dbfsView.captureSpeed,
    logWarpBeta: dbfsView.beta,
    loudnessStandard: dbfsView.loudnessStandard,
    traces: {
      channelA: dbfsView.showLeftChannel,
      channelB: dbfsView.showRightChannel,
      sum: dbfsView.showSum,
      diff: dbfsView.showDifference,
      momentaryLufs: dbfsView.showLufs,
      shortTermLufs: dbfsView.showLufsShortTerm,
      integratedLufs: dbfsView.showLufsIntegrated
    },
    display: {
      show0DbfsCeilingLine: dbfsView.show0DbfsLine,
      enableWaveformFade: dbfsView.enableFade,
      hfFadeDistancePercent: dbfsView.hfFadeDistance,
      showHoverTelemetryHud: dbfsView.showHoverTelemetry,
      showCursorTraceLine: dbfsView.showCursorTrace,
      plotPhaseCorrelation: dbfsView.plotPhase,
      hudDocked: dbfsView.isDocked
    }
  };
}

/** Gives the whole meter profile, with version, time and name. Why: one call builds the profile for the save and the export. */
export function buildFullConfiguration(
  model: XtmModel,
  audio: XtmAudioEngine,
  podView: Pod22View,
  dbfsView: DbfsView
): WbsConsoleConfiguration {
  return {
    version: '1.1.0',
    timestamp: new Date().toISOString(),
    profileName: 'Ward-Beck Systems Broadcast Mastering Suite Profile',
    console: buildConsoleSection(model),
    ballistics: buildBallisticsSection(audio),
    pod22: buildPod22Section(podView),
    scope: buildScopeSection(dbfsView)
  };
}
