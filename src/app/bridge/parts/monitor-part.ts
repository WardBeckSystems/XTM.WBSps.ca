/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The part `monitor` of a meter bridge: MUTE, DIM and MONO of one M475A (XTM (Ward-Beck XTM console) issue 454).
 *
 * | Setting  | Meaning                                                                              |
 * |----------|--------------------------------------------------------------------------------------|
 * | `output` | The output of the M475A: its sink, or the name on its screen ("LS A", "HDMI 2"). Empty: the Cue/HP module |
 *
 * - The state is read from GET /api/headphones once a second while the part shows (the Monitor module's shared read).
 * - A press sends POST /api/headphones with the one key and the `sink` of the chosen output.
 * - A key lights only from the Tap's answer. A refusal shows in the part's status line, in the Tap's words.
 * - No Tap, or an output that the Tap does not list: the keys are off and the line says so.
 */
import { hpStatus, outputName, type MonitorReply } from '../../../../SUB MODULE - Monitor.WBSps.ca/web/headphones-module';
import { monitorPost } from '../../../../SUB MODULE - Monitor.WBSps.ca/web/control-room';
import { tapBase } from '../../../core/tap-base';
import { putText, shownEvery } from '../../../modules/visible-loop';
import type { MountPart } from '../bridge-parts';

/** The three keys, with what the line says when the Tap refuses each. */
const KEYS = [['mute', 'MUTE'], ['dim', 'DIM'], ['mono', 'MONO']] as const;
/** What the part reads of one M475A. */
interface KeyState { sink: string; mute: boolean; dim: boolean; mono: boolean }

/** Finds the M475A of `output` in the Tap's answer: null when the Tap does not list it. */
export function monitorOutput(reply: MonitorReply | null, output: string): KeyState | null {
  if (!reply) return null;
  const wanted = output.trim().toLowerCase();
  if (!wanted) return { sink: '', mute: !!reply.mute, dim: !!reply.dim, mono: !!reply.mono };
  const found = (reply.outputs ?? []).find((candidate) => candidate.sink.toLowerCase() === wanted || outputName(candidate).toLowerCase() === wanted);
  return found ? { sink: found.sink, mute: !!found.mute, dim: !!found.dim, mono: !!found.mono } : null;
}

/** Draws the three keys in `host`. */
export const mountMonitorKeys: MountPart = (host, context) => {
  const daemonUrl = tapBase().replace(/\/$/, '');
  const output = String(context.settings.output ?? '');
  host.classList.add('bridge-monitor');
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', `Monitor ${output || 'Cue/HP'}`);
  host.innerHTML = `${KEYS.map(([key, legend]) => `<button type="button" class="wbs-key bridge-monitor-key" data-monitor-key="${key}" aria-pressed="false" disabled>${legend}</button>`).join('')}<span class="bridge-legend" role="alert"></span>`;
  const says = host.querySelector<HTMLElement>('.bridge-legend')!;
  let state: KeyState | null = null;
  let answered = false;
  let alarm = '';
  const paint = (): void => {
    for (const key of host.querySelectorAll<HTMLButtonElement>('[data-monitor-key]')) {
      const on = !!state?.[key.dataset.monitorKey as 'mute' | 'dim' | 'mono'];
      key.disabled = !state;
      key.classList.toggle('active', on);
      key.setAttribute('aria-pressed', String(on));
    }
    putText(says, alarm || (state ? (output || 'CUE/HP').toUpperCase() : answered && output ? `${output.toUpperCase()}: NOT THERE` : 'NO TAP'));
  };
  const take = (reply: MonitorReply | null): void => { answered = !!reply; state = monitorOutput(reply, output); };
  const onClick = (clickEvent: Event): void => {
    const key = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('[data-monitor-key]');
    if (!key || !state || !host.contains(key)) return;
    const name = key.dataset.monitorKey as 'mute' | 'dim' | 'mono';
    key.setAttribute('aria-busy', 'true');
    monitorPost<MonitorReply>(daemonUrl, { [name]: !state[name], ...(state.sink ? { sink: state.sink } : {}) })
      // the answer is the Tap's whole state; an answer without this output keeps the last state until the next read
      .then((reply) => { state = monitorOutput(reply, output) ?? state; alarm = ''; })
      .catch((error: Error) => { alarm = `${name.toUpperCase()}: ${error.message}`; })
      .finally(() => { key.removeAttribute('aria-busy'); paint(); });
  };
  host.addEventListener('click', onClick);
  paint();
  const stop = shownEvery(host, 1000, () => void hpStatus(daemonUrl).then((reply) => { take(reply); paint(); }));
  return () => { stop(); host.removeEventListener('click', onClick); host.innerHTML = ''; host.classList.remove('bridge-monitor'); };
};
