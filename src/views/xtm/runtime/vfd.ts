/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VFD dot-matrix display: the 8-character text for the current state, and its dot-matrix markup centred in the
 * window. The states are: a flash message, the setup text, NO INPUT or MIC BLOCKED, the loss-of-signal warning, or the cycle of the loudness
 * and the brand words (WardBeck / Systems, or MEDIA / EXCHANGE / LAYER in the MXL theme).
 * The file also gives the status title of the mode.
 *
 * Why: the view asks at each frame what the VFD shows. The rules of the text are in one file.
 * Used by: views/xtm-view.ts.
 */
import type { MeterFrameTelemetry } from '../../../types/telemetry';
import type { XtmModel } from '../../../models/xtm-model';
import { DISP, VFD_PITCH } from '../layout/wbs-layout';
import { renderDotMatrix } from '../lib/dot-matrix';

/** One frame of the VFD: the 8 characters and the lit and unlit dot colours. */
export interface VfdFrame { txt: string; on: string; off: string }

/** The green VFD colours. */
const VFD_ON = '#c8f53c';
const VFD_OFF = 'rgba(150,200,60,.06)';
/** The amber colours of the warning. */
const WARN_ON = '#fbbf24';
const WARN_OFF = 'rgba(251,191,36,.08)';

/** Gives the loudness value for the VFD metric of the model (LUFS I, S, M or LRA), max. 8 characters. */
function loudnessText(model: XtmModel, levels: MeterFrameTelemetry): string {
  const metric = model.vfdMetric || 'lufs';
  let val = -60;
  let suffix = 'LU';

  if (metric === 'lus') {
    val = typeof levels.lufs?.s === 'number' ? levels.lufs.s : -60;
    suffix = 'S ';
  } else if (metric === 'lum') {
    val = typeof levels.lufs?.m === 'number' ? levels.lufs.m : -60;
    suffix = 'M ';
  } else if (metric === 'lui') {
    val = typeof levels.lufs?.i === 'number' ? levels.lufs.i : -60;
    suffix = 'I ';
  } else if (metric === 'lra') {
    val = typeof levels.lufs?.lra === 'number' ? levels.lufs.lra : 0;
    suffix = 'RA';
  } else {
    val = typeof levels.lufs?.i === 'number' ? levels.lufs.i : -60;
    suffix = 'LU';
  }

  if (metric === 'lra') {
    return (val.toFixed(1) + ' ' + suffix).padStart(8).substring(0, 8);
  } else if (Number.isFinite(val) && val > -59.5) {
    const numStr = val.toFixed(1);
    return (numStr + ' ' + suffix).length <= 8 ? (numStr + ' ' + suffix).padStart(8) : (numStr + suffix);
  }
  return '-INF ' + suffix;
}

/** Gives the VFD frame for the model, the levels and the time. Why: the view calls it at each frame. */
export function vfdFrame(model: XtmModel, levels: MeterFrameTelemetry, now: number, signalLost: boolean): VfdFrame {
  const on = model.power;
  if (!on) return { txt: '        ', on: VFD_ON, off: VFD_OFF };
  if (model.flashMsg) return { txt: model.flashMsg.padEnd(8).substring(0, 8), on: VFD_ON, off: VFD_OFF };
  if (model.mode === 'SET') return { txt: model.getDisplayText(), on: VFD_ON, off: VFD_OFF };
  const warnPhase = Math.floor((now % 1600) / 800);
  if (model.noInput && !levels.hasAudio) {
    return { txt: model.noInput === 'NO INPUT' ? 'NO INPUT' : warnPhase === 0 ? '  MIC   ' : 'BLOCKED ', on: WARN_ON, off: WARN_OFF };
  }
  if (signalLost) {
    return { txt: warnPhase === 0 ? 'LOSS OF ' : ' SIGNAL ', on: WARN_ON, off: WARN_OFF };
  }
  // The brand words after the value: WardBeck Systems, or MEDIA EXCHANGE LAYER in the MXL theme (user, 2026-12-10).
  const words = typeof document !== 'undefined' && document.body?.classList.contains('theme-mxl')
    ? [' MEDIA  ', 'EXCHANGE', ' LAYER  '] : ['WardBeck', 'Systems '];
  const phaseMs = now % (4000 + words.length * 1000);
  const txt = phaseMs < 4000 ? loudnessText(model, levels) : words[Math.floor((phaseMs - 4000) / 1000)];
  return { txt, on: VFD_ON, off: VFD_OFF };
}

/** Gives the dot-matrix markup of the frame, centred in the VFD window. Why: the view writes it when the text changes. */
export function renderVfd(f: VfdFrame): string {
  const p = VFD_PITCH;
  const w8 = (8 * 6.2 - 1.2) * p;
  const dx = DISP.x + (DISP.w - w8) / 2;
  const dy = DISP.y + (DISP.h - 6 * p) / 2;
  return renderDotMatrix(f.txt, dx, dy, p, f.on, f.off);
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
