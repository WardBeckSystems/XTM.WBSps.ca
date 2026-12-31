/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Applies each section of a configuration profile to the model, the audio engine and the views.
 *
 * Why: an import and a restore must set the live state from a profile. A separate file, because it is the reverse
 * job of config-build.ts.
 *
 * Used by: src/config/config-manager.ts.
 */

import { loudnessStandardName } from '../../SUB MODULE - Loudness.WBSps.ca/web/dbfs/loudness-standards';
import type { XtmModel } from '../models/xtm-model';
import type { XtmAudioEngine } from '../audio/audio-engine';
import type { Pod22View } from '../../SUB MODULE - POD22.WBSps.ca/web/pod22-view';
import type { DbfsView } from '../../SUB MODULE - Loudness.WBSps.ca/web/dbfs-view';
import type { WbsConsoleConfiguration } from './config-types';

/** Applies the console section to the model. A value that is not in `cfg` stays. Why: a profile can hold only some values. */
export function applyConsoleSection(configuration: WbsConsoleConfiguration, model: XtmModel): void {
  if (configuration.console) {
    if (typeof configuration.console.power === 'boolean') model.power = configuration.console.power;
    if (configuration.console.mode) model.mode = model.previousMode = configuration.console.mode;
    if (configuration.console.meterStyle) model.meterStyle = configuration.console.meterStyle;
    if (configuration.console.dialLamp) model.dialLamp = configuration.console.dialLamp;
    if (configuration.console.vfdMetric) model.vfdMetric = configuration.console.vfdMetric;
    if (configuration.console.highPassFilter !== undefined) model.hp = configuration.console.highPassFilter ? 1 : 0;
    if (configuration.console.termination600Ohm !== undefined) model.term = configuration.console.termination600Ohm ? 1 : 0;

    if (configuration.console.inputA) {
      model.a.src = configuration.console.inputA.src ?? model.a.src;
      model.a.lvl = configuration.console.inputA.lvl ?? model.a.lvl;
    }
    if (configuration.console.inputD) {
      model.d.src = configuration.console.inputD.src ?? model.d.src;
      model.d.lvl = configuration.console.inputD.lvl ?? model.d.lvl;
    }
    if (configuration.console.testGenS?.pair) {
      model.s.pair = [...configuration.console.testGenS.pair];
    }

    if (typeof configuration.console.toneCalibrationDbfs === 'number') {
      const toneIndex = model.toneCalLevels.indexOf(configuration.console.toneCalibrationDbfs);
      if (toneIndex >= 0) model.toneCalibrationIndex = toneIndex;
    }
  }
}

/** Applies the ballistics section to the engine and sets the drawer's selects to match. Why: these values live in the engine. */
export function applyBallisticsSection(configuration: WbsConsoleConfiguration, audio: XtmAudioEngine): void {
  if (configuration.ballistics) {
    if (typeof configuration.ballistics.vuReferenceLevelDbu === 'number') {
      audio.setReferenceLevel(configuration.ballistics.vuReferenceLevelDbu, configuration.console?.mode === 'D');
    }
    if (typeof configuration.ballistics.ppmPeakSensitivityTrimDb === 'number') {
      audio.setPeakSensTrim(configuration.ballistics.ppmPeakSensitivityTrimDb);
      const select = document.getElementById('selectPeakSens') as HTMLSelectElement | null;
      if (select) select.value = String(configuration.ballistics.ppmPeakSensitivityTrimDb);
    }
    if (configuration.ballistics.vuBallisticPreset) {
      audio.setVuBallisticPreset(configuration.ballistics.vuBallisticPreset);
      const select = document.getElementById('selectVuBallistics') as HTMLSelectElement | null;
      if (select) select.value = configuration.ballistics.vuBallisticPreset;
    }
    if (configuration.ballistics.ppmBallisticPreset) {
      audio.setPpmType(configuration.ballistics.ppmBallisticPreset as any);
      const select = document.getElementById('selectPpmBallistics') as HTMLSelectElement | null;
      if (select) select.value = configuration.ballistics.ppmBallisticPreset;
    }
    // The input trim stays 0 decibels: it has no control on the page any more (SETTINGS, user 2026-12-13), so a saved trim
    // would be one the user could not see or undo.
    if (configuration.ballistics.monitorAudio) {
      // Set the volume only. The speakers always load muted, whatever the saved profile says.
      audio.setMonitorVolume(configuration.ballistics.monitorAudio.volume ?? 0.5);
    }
  }
}

/** Applies the POD-22 section to the POD-22 view and its drawer inputs. Why: the POD-22 keeps these values in its view. */
export function applyPod22Section(configuration: WbsConsoleConfiguration, podView: Pod22View): void {
  if (configuration.pod22) {
    if (typeof configuration.pod22.extendedLed22Range === 'boolean') {
      podView.setExtendedRange(configuration.pod22.extendedLed22Range);
    }
    if (configuration.pod22.scaleMode) {
      podView.scaleMode = configuration.pod22.scaleMode;
    }
    if (configuration.pod22.decayType) {
      podView.setDecay(configuration.pod22.decayType);
      const select = document.getElementById('selectPodDecay') as HTMLSelectElement | null;
      if (select) select.value = configuration.pod22.decayType;
    }
    if (typeof configuration.pod22.peakHold === 'boolean') {
      if (podView && podView.dip) podView.dip.BS1 = configuration.pod22.peakHold ? 1 : 0;
      const checkbox = document.getElementById('chkPodHold') as HTMLInputElement | null;
      if (checkbox) checkbox.checked = configuration.pod22.peakHold;
    }
  }
}

/** Applies the scope section to the dBFS and loudness scope. Why: the scope keeps these values in its view. */
export function applyScopeSection(configuration: WbsConsoleConfiguration, dbfsView: DbfsView): void {
  if (configuration.scope) {
    if (configuration.scope.timeMode) {
      dbfsView.setTimeMode(configuration.scope.timeMode);
    }
    if (typeof configuration.scope.captureLengthSeconds === 'number') {
      dbfsView.setCaptureLength(configuration.scope.captureLengthSeconds);
    }
    if (typeof configuration.scope.captureSpeedFps === 'number') {
      dbfsView.captureSpeed = configuration.scope.captureSpeedFps;
    }
    if (typeof configuration.scope.logWarpBeta === 'number') {
      dbfsView.setBeta(configuration.scope.logWarpBeta);
    }

    if (configuration.scope.loudnessStandard) {
      dbfsView.loudnessStandard = loudnessStandardName(configuration.scope.loudnessStandard);
      dbfsView.graphDirty = true;
    }

    if (configuration.scope.traces) {
      if (typeof configuration.scope.traces.channelA === 'boolean') dbfsView.showLeftChannel = configuration.scope.traces.channelA;
      if (typeof configuration.scope.traces.channelB === 'boolean') dbfsView.showRightChannel = configuration.scope.traces.channelB;
      if (typeof configuration.scope.traces.sum === 'boolean') dbfsView.showSum = configuration.scope.traces.sum;
      if (typeof configuration.scope.traces.diff === 'boolean') dbfsView.showDifference = configuration.scope.traces.diff;
      if (typeof configuration.scope.traces.momentaryLufs === 'boolean') dbfsView.showLufs = configuration.scope.traces.momentaryLufs;
      if (typeof configuration.scope.traces.shortTermLufs === 'boolean') dbfsView.showLufsShortTerm = configuration.scope.traces.shortTermLufs;
      if (typeof configuration.scope.traces.integratedLufs === 'boolean') dbfsView.showLufsIntegrated = configuration.scope.traces.integratedLufs;
    }

    if (configuration.scope.display) {
      if (typeof configuration.scope.display.show0DbfsCeilingLine === 'boolean') {
        dbfsView.show0DbfsLine = configuration.scope.display.show0DbfsCeilingLine;
      }
      if (typeof configuration.scope.display.enableWaveformFade === 'boolean') {
        dbfsView.enableFade = configuration.scope.display.enableWaveformFade;
      }
      if (typeof configuration.scope.display.hfFadeDistancePercent === 'number') {
        dbfsView.hfFadeDistance = configuration.scope.display.hfFadeDistancePercent;
      }
      if (typeof configuration.scope.display.showHoverTelemetryHud === 'boolean') {
        dbfsView.showHoverTelemetry = configuration.scope.display.showHoverTelemetryHud;
      }
      if (typeof configuration.scope.display.showCursorTraceLine === 'boolean') {
        dbfsView.showCursorTrace = configuration.scope.display.showCursorTraceLine;
      }
      if (typeof configuration.scope.display.plotPhaseCorrelation === 'boolean') {
        dbfsView.plotPhase = configuration.scope.display.plotPhaseCorrelation;
      }
      if (typeof configuration.scope.display.hudDocked === 'boolean') {
        dbfsView.setDocked(configuration.scope.display.hudDocked);
      }
    }
  }
}
