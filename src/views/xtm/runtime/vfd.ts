/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VFD (Vacuum Fluorescent Display) dot-matrix display: the 8-character text for the current state, and its dot-matrix markup centred in the
 * window. The states are: a flash message, the setup text, `NO INPUT` or `MIC BLOCKED`, the loss-of-signal warning, or the cycle of the loudness
 * and the brand words (WardBeck / Systems, or MEDIA / EXCHANGE / LAYER in the MXL (Media eXchange Layer) theme).
 * The file also gives the status title of the mode.
 *
 * Why: the view asks at each frame what the VFD shows. The rules of the text are in one file.
 * Used by: views/xtm-view.ts.
 */
import type { MeterFrameTelemetry } from '../../../types/telemetry';
import type { XtmModel } from '../../../models/xtm-model';
import { DISPLAY_WINDOW, VFD_PITCH } from '../layout/wbs-layout';
import { renderDotMatrix } from '../lib/dot-matrix';

/** One frame of the VFD: the 8 characters and the lit and unlit dot colours. */
export interface VfdFrame { text: string; on: string; off: string }

/** The green VFD colours. */
const VFD_ON = '#c8f53c';
const VFD_OFF = 'rgba(150,200,60,.06)';
/** The amber colours of the warning. */
const WARN_ON = '#fbbf24';
const WARN_OFF = 'rgba(251,191,36,.08)';

/** Gives the loudness value for the VFD metric of the model (LUFS (Loudness Units relative to Full Scale) I, S, M or LRA (Loudness Range)), at most 8 characters. */
function loudnessText(model: XtmModel, levels: MeterFrameTelemetry): string {
  const metric = model.vfdMetric || 'lufs';
  let value = -60;
  let suffix = 'LU';

  if (metric === 'lus') {
    value = typeof levels.lufs?.shortTerm === 'number' ? levels.lufs.shortTerm : -60;
    suffix = 'S ';
  } else if (metric === 'lum') {
    value = typeof levels.lufs?.momentary === 'number' ? levels.lufs.momentary : -60;
    suffix = 'M ';
  } else if (metric === 'lui') {
    value = typeof levels.lufs?.integrated === 'number' ? levels.lufs.integrated : -60;
    suffix = 'I ';
  } else if (metric === 'lra') {
    value = typeof levels.lufs?.lra === 'number' ? levels.lufs.lra : 0;
    suffix = 'RA';
  } else {
    value = typeof levels.lufs?.integrated === 'number' ? levels.lufs.integrated : -60;
    suffix = 'LU';
  }

  if (metric === 'lra') {
    return (value.toFixed(1) + ' ' + suffix).padStart(8).substring(0, 8);
  } else if (Number.isFinite(value) && value > -59.5) {
    const numberText = value.toFixed(1);
    return (numberText + ' ' + suffix).length <= 8 ? (numberText + ' ' + suffix).padStart(8) : (numberText + suffix);
  }
  return '-INF ' + suffix;
}

/** Gives the VFD frame for the model, the levels and the time. Why: the view calls it at each frame. */
export function vfdFrame(model: XtmModel, levels: MeterFrameTelemetry, now: number, signalLost: boolean): VfdFrame {
  const on = model.power;
  if (!on) return { text: '        ', on: VFD_ON, off: VFD_OFF };
  if (model.flashMessage) return { text: model.flashMessage.padEnd(8).substring(0, 8), on: VFD_ON, off: VFD_OFF };
  if (model.mode === 'SET') return { text: model.getDisplayText(), on: VFD_ON, off: VFD_OFF };
  const warnPhase = Math.floor((now % 1600) / 800);
  if (model.noInput && !levels.hasAudio) {
    return { text: model.noInput === 'NO INPUT' ? 'NO INPUT' : warnPhase === 0 ? '  MIC   ' : 'BLOCKED ', on: WARN_ON, off: WARN_OFF };
  }
  if (signalLost) {
    return { text: warnPhase === 0 ? 'LOSS OF ' : ' SIGNAL ', on: WARN_ON, off: WARN_OFF };
  }
  // The brand words after the value: WardBeck Systems, or MEDIA EXCHANGE LAYER in the MXL theme (user, 2026-12-10).
  const words = typeof document !== 'undefined' && document.body?.classList.contains('theme-mxl')
    ? [' MEDIA  ', 'EXCHANGE', ' LAYER  '] : ['WardBeck', 'Systems '];
  const phaseMilliseconds = now % (4000 + words.length * 1000);
  const text = phaseMilliseconds < 4000 ? loudnessText(model, levels) : words[Math.floor((phaseMilliseconds - 4000) / 1000)];
  return { text: text, on: VFD_ON, off: VFD_OFF };
}

/** Gives the dot-matrix markup of the frame, centred in the VFD window. Why: the view writes it when the text changes. */
export function renderVfd(frame: VfdFrame): string {
  const pitch = VFD_PITCH;
  const eightCellWidth = (8 * 6.2 - 1.2) * pitch;
  const windowLeft = DISPLAY_WINDOW.left + (DISPLAY_WINDOW.width - eightCellWidth) / 2;
  const windowTop = DISPLAY_WINDOW.top + (DISPLAY_WINDOW.height - 6 * pitch) / 2;
  return renderDotMatrix(frame.text, windowLeft, windowTop, pitch, frame.on, frame.off);
}

/** Gives the status title of the current mode (#xtm_mode_title). Why: the view shows it above the panel. */
export function modeTitle(model: XtmModel, signalLost: boolean): string {
  if (signalLost) return '⚠ LOSS OF SIGNAL (NO AUDIO DETECTED)';
  if (model) {
    if (model.mode === 'D') return 'COMPUTER AUDIO OUTPUT';
    if (model.mode === 'S') return 'POD-33 TONE GENERATOR';
    if (model.mode === 'SET') return 'SETUP & CALIBRATION';
  }
  return 'SOUNDCARD INPUT';
}
