/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The API (Application Programming Interface) card of the keys and knobs of the centre console: what each key does, for the card that opens when the
 * pointer rests on it (src/app/api-hover.ts).
 *
 * Why: this is a separate job from the drawing in center-console.ts. The keys are the own keys of the meter (LOCAL:
 * the audio and the display of the page). The exception is ▲/▼ on the POD-33 while its tone plays: the TAP's
 * /api/test_tone follows them. The MONITOR and HP knobs give their own card (controls/monitor-knob.ts).
 * Used by: views/xtm/shell/center-console.ts.
 */
import type { ApiTarget } from '../../../app/api-hover';
import type { XtmModel } from '../../../models/xtm-model';
import type { WebRouter } from '../../../../SUB MODULE - WebRouter/src';

/** Gives a level as text with its sign, in decibels. */
const decibelsText = (decibels: number) => `${decibels > 0 ? '+' : ''}${decibels} dB`;
/** Tells if a McCurdy theme shows. */
const isMc = () => document.body.classList.contains('theme-mccurdy') || document.body.classList.contains('theme-mccurdy-dark');

/**
 * Gives the API card for a key or knob of the centre console, or null when `el` is not one of them.
 * Why: registerApiHover calls it for the element below the pointer.
 */
export function consoleApi(element: Element): ApiTarget | null {
  if (!element.closest('#xtm_center_console')) return null;
  const knob = element.matches('#instrument-knob, #mccurdy-vintage-knob-assembly');
  const buttonName = knob ? null : element.matches('[data-btn]') ? element.getAttribute('data-btn') : null;
  if (!knob && !buttonName) return null;
  const model = (window as unknown as { xtmCtx?: { model?: XtmModel } }).xtmCtx?.model;
  const router = (window as unknown as { xtmWebRouter?: WebRouter | null }).xtmWebRouter;
  const module = 'XTM-4 meter';
  const does = 'The meter\'s front panel: mode, input, reference sensitivity';
  // What the key does, from the console: the own handler of the front panel (src/app/model-bindings.ts).
  const press = knob ? 'UP' : buttonName;
  /** Gives a LOCAL card: the key acts in the page. */
  const local = (control: string, value: string, range: string, path: string): ApiTarget =>
    ({ module, does, control, value, range, method: 'LOCAL', path, javascript: `xtmCtx.view.onButtonPressed('${press}')` });
  if (!model) return null;
  const on = model.power;

  // ▲ / ▼ and the sensitivity knobs: the reference level, or the level of the POD-33 in POD-33 mode.
  /** Gives the card of ▲, ▼ or the knob. */
  const step = (direction: 1 | -1, control: string, extra = ''): ApiTarget => {
    if (isMc() && model.mode !== 'S') {
      return local(control, decibelsText(model.getMcCurdySensitivityDecibels()), `RANGE ${model.mcRangeMode}: the 31-step attenuator, 2 dB a step${extra}`, 'the meter\'s sensitivity');
    }
    if (model.mode === 'S' && router) {
      const configuration = router.pod33Configuration;
      const levelDecibels = Math.max(-40, Math.min(0, Math.round(configuration.levelDb) + direction));
      const range = `level_db: -40 … 0 dBFS, 1 dB a step${extra}`;
      if (router.pod33Engaged) {
        return { module: 'POD-33 tone generator', does: 'The XTM-4\'s TEST GEN: the POD-33 output being played (▲/▼ = level)', control, value: `${configuration.levelDb} dBFS`, range,
          method: 'POST', path: '/api/test_tone',
          body: { freq: configuration.freq, freq_r: configuration.freqR ?? null, level_db: levelDecibels, channel: configuration.channelMode, beep_hz: configuration.beep ?? 0, beep_left: !!configuration.beepLeft, pps: configuration.pps ?? 0, restart: true },
          read: '/api/test_tone → level_db' };
      }
      return local(control, `${configuration.levelDb} dBFS`, range, 'the POD-33\'s level (sent to the TAP\'s /api/test_tone while its tone plays)');
    }
    const level = model.mode === 'D' ? model.d.lvl : model.a.lvl;
    return local(control, decibelsText(model.levelDecibels(level)), `-60 … +30 dB, 1 dB a step${extra}`, `the ${model.mode === 'D' ? 'SYST OUT' : 'CARD IN'} reference sensitivity`);
  };

  if (knob) return step(1, 'SENSITIVITY', '; drag or scroll to turn, Ctrl-click: 0 dB');
  if (buttonName === 'UP') return step(1, '▲ UP', '; held: repeats');
  if (buttonName === 'DOWN') return step(-1, '▼ DOWN', '; held: repeats');
  if (buttonName === 'MODE' || buttonName === 'RACKS') return local(buttonName === 'MODE' ? 'MODE' : 'AC', 'the next bucket', 'the first page of each footer bucket in order, round to the first', 'steps the buckets below the meters');
  if (buttonName === 'SOURCE') {
    const input = on ? model.getSelectedInput() : 0;
    return local('SOURCE', input ? `INPUT ${input}` : 'none', 'INPUT 1 → 2 → 3 → 4, the empty ones skipped', 'steps the INPUT keys (the router\'s MTR 1-4)');
  }
  if (buttonName === 'TOGGLE_AUTORANGE') return local('AUTO', model.autoRange ? 'on' : 'off', 'on | off', 'auto-ranging of the meter\'s sensitivity');
  const listNumber = /^LIST_INPUT_(\d)$/.exec(buttonName ?? '')?.[1];
  if (listNumber) return local(`INPUT ${listNumber} list`, 'closed', 'every source an INPUT key can play', `chooses what INPUT ${listNumber} plays`);
  const inputNumber = /^INPUT_(\d)$/.exec(buttonName ?? '')?.[1];
  if (inputNumber) {
    return local(element.getAttribute('aria-label') ?? `INPUT ${inputNumber}`, element.getAttribute('aria-pressed') === 'true' ? 'on' : 'off',
      'one at a time; hold or right-click: choose; Ctrl-click: a new pick', `plays what the router routes to MTR ${inputNumber}`);
  }
  return null;
}
