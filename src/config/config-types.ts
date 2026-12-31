/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The types of a configuration profile (.WBS) and the storage keys of the profile and the consent.
 *
 * Why: the profile code, the consent code and the whole-console code share these. A separate file, so that each
 * of them can import the types without the code.
 *
 * Used by: the other files in src/config/.
 */

import type { VisualizerMode, MeterStyle } from '../types/telemetry';

/** The user's storage consent. 'prompt' = not asked yet. Why: it decides where settings go. */
export type StorageConsentState = 'allowed' | 'session_only' | 'prompt';

/** The localStorage key of the consent. Why: the consent itself must live in localStorage to last. */
export const CONSENT_KEY = 'wbs_storage_consent';
/** The storage key of the saved profile. Why: the page restores the meter from it at start. */
export const CONFIGURATION_STORAGE_KEY = 'wbs_console_config_profile';

/**
 * One configuration profile: the XTM-4 meter's sections, and optionally the whole console.
 *
 * Why: it is the shape of a .WBS file and of the saved profile. The sections console, ballistics, pod22 and scope
 * hold the meter. The fields browser and tap hold the rest of the console (config-whole.ts).
 */
export interface WbsConsoleConfiguration {
  /** The page's own settings, by group (config-whole.ts). */
  browser?: import('./config-whole').WholeBrowser;
  /** The TAP's saved state, or null when the TAP is off (config-whole.ts). */
  tap?: import('./config-whole').WholeTap | null;
  version: string;
  timestamp: string;
  profileName: string;
  console: {
    power: boolean;
    mode: VisualizerMode;
    meterStyle: MeterStyle;
    dialLamp: string;
    vfdMetric: string;
    inputA: { src: number; lvl: number };
    inputD: { src: number; lvl: number };
    testGenS: { pair: number[] };
    highPassFilter: boolean;
    termination600Ohm: boolean;
    toneCalibrationDbfs: number;
  };
  ballistics: {
    vuReferenceLevelDbu: number;
    ppmPeakSensitivityTrimDb: number;
    vuBallisticPreset?: string;
    ppmBallisticPreset?: string;
    inputGainTrimDb: number;
    monitorAudio: {
      enabled: boolean;
      volume: number;
    };
  };
  pod22: {
    extendedLed22Range: boolean;
    scaleMode: 'log' | 'vu' | 'peak' | 'tp';
    decayType: string;
    peakHold: boolean;
  };
  scope: {
    timeMode: 'log' | 'super_log' | 'lin' | 'samples';
    captureLengthSeconds: number;
    captureSpeedFps: number;
    logWarpBeta: number;
    loudnessStandard?: 'a85' | 'r128';
    traces: {
      channelA: boolean;
      channelB: boolean;
      sum: boolean;
      diff: boolean;
      momentaryLufs: boolean;
      shortTermLufs: boolean;
      integratedLufs: boolean;
    };
    display: {
      show0DbfsCeilingLine: boolean;
      enableWaveformFade: boolean;
      hfFadeDistancePercent: number;
      showHoverTelemetryHud: boolean;
      showCursorTraceLine: boolean;
      plotPhaseCorrelation: boolean;
      hudDocked: boolean;
    };
  };
}
