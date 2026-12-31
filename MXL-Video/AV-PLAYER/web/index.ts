/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The A/V PLAYER (PLAYOUT): a playlist of picture and sound files with cue, play and next, and a short loop player held
 * in memory (WardBeckSystems/XTM.WBSps.ca#284).
 *
 *   X793 A/V CUE       the state, the file on air, its countdown (red), the CUED screen, what MATCH will do, a fault
 *   X794 A/V DECK      PLAY NEXT STOP, AUTO LOOP REPEAT MATCH, the output FORMAT
 *   X795 A/V PLAYLIST  eight entries a page; a press cues one. REMOVE takes one out. FILES shows the media folder, where
 *                      a press adds a file; ALL adds every file
 *   X796 A/V LOOP      a file picked from the media folder, held whole in memory and looped: LOAD PLAY STOP, countdown
 *
 * The Tap plays (apps/x-player, /api/avplayer): it writes MXL (Media eXchange Layer) picture and sound flows whose takes
 * are on a frame boundary with the sound on its sample. Every key is a wink key.
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName } from '../../../src/views/xtm/lib/dot-name';
import { player, type Cued, type Output } from './player';
import './av-player.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (#vbavplayer), its footer name and its place in the PLAYOUT drop-up. */
export const bucket = { id: 'avplayer', title: 'A/V PLAYER', order: 170 };

const ROWS = 8;
const POLL_MILLISECONDS = 250;

const top = (model: string): string => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A wink key with its name printed above it: the shutter hides what is on the lens of a key that is not lit. */
const wink = (label: string, attributes: string, title: string, colour: 'amber' | 'green' | 'red' = 'amber'): string =>
  `<span class="playout-key"><span class="playout-silk">${label}</span><button type="button" class="mf-wink mf-wink-key mf-wink-${colour}" aria-label="${label}" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}"><span class="mf-lens"></span></button></span>`;
const screen = (attributes: string, title: string, button = false): string =>
  `<span class="dm-name playout-screen" ${button ? 'role="button" tabindex="0" ' : ''}${attributes} title="${escapeMarkup(title)}"></span>`;
const group = (title: string, inner: string): string => `<div class="wbs-mod-grp" data-title="${title}">${inner}</div>`;
const keys = (columns: number, inner: string): string => `<div class="playout-keys" style="--playout-keys:${columns}">${inner}</div>`;

const decibels = (gain: number): string => `${gain >= 0 ? '+' : ''}${gain.toFixed(1)} dB`;
/** The gain of the file on air, or that it plays at its own level. */
const gainOnAir = (deck: Output | undefined): string => {
  if (!deck || deck.state === 'STOPPED' || deck.match_decibels === undefined) return '-';
  return deck.match_decibels === null ? 'NOT MATCHED' : `AIR ${decibels(deck.match_decibels)}`;
};
/** The gain that the cued file will get. PEAK: its true peak holds it under the target. */
const gainOfCued = (cued: Cued | undefined): string => {
  if (!cued?.ready) return '-';
  return cued.match_decibels === null || cued.lufs === null ? 'NOT MEASURED' : `${decibels(cued.match_decibels)}${cued.held_by_peak ? ' PEAK' : ''}`;
};

function html(): string {
  const cue = `<section class="wbs-mod playout-mod" aria-label="X793 A/V CUE">
    ${top('X793')}
    ${screen('data-playout-state', 'the state of the playlist deck')}
    ${group('ON AIR', screen('data-playout-name', 'the file on air'))}
    ${group('REMAINING', screen('data-playout-remaining', 'the time left of the file on air'))}
    ${group('CUED', screen('data-playout-cued', 'the file that comes next') + screen('data-playout-ready', 'OPENING while the Tap decodes it; then its length'))}
    ${group('MATCH GAIN', screen('data-playout-gain-on-air', 'the gain of the file on air') + screen('data-playout-gain', 'the gain that brings the cued file to -23 LUFS'))}
    <div class="wbs-mod-grp" data-title="FAULT">${screen('data-playout-fault', 'why the player does not play')}</div>
    <div class="wbs-mod-does">A/V CUE</div>
  </section>`;
  const deck = `<section class="wbs-mod playout-mod" aria-label="X794 A/V DECK">
    ${top('X794')}
    ${group('TRANSPORT', keys(3, wink('PLAY', 'data-playout-command="play"', 'PLAY: the cued file starts on the next frame', 'green')
    + wink('NEXT', 'data-playout-command="next"', 'NEXT: the next file now') + wink('STOP', 'data-playout-command="stop"', 'STOP: black and silence', 'red')))}
    ${group('MODE', keys(2, wink('AUTO', 'data-playout-switch="auto"', 'AUTO: the next file follows with no gap') + wink('LOOP', 'data-playout-switch="loop"', 'LOOP: the file on air starts again with no gap')
    + wink('REPEAT', 'data-playout-switch="repeat"', 'REPEAT: the playlist starts again after its last file') + wink('MATCH', 'data-playout-switch="match"', 'MATCH: each file plays at -23 LUFS')))}
    ${group('FORMAT', screen('data-playout-format', 'the picture of the output: press for the next one (only while stopped)', true))}
    <div class="wbs-mod-does">A/V DECK</div>
  </section>`;
  const list = `<section class="wbs-mod playout-mod playout-list" data-rack-units="2" style="--rack-units:2" aria-label="X795 A/V PLAYLIST">
    ${top('X795')}
    <div class="playout-rows">${Array.from({ length: ROWS }, (_, row) => screen(`data-playout-row="${row}"`, 'press to cue this file', true)).join('')}</div>
    ${screen('data-playout-page', 'the page and the number of entries')}
    ${group('LIST', keys(3, wink('FILES', 'data-playout-files', 'FILES: show the media folder; a press adds a file') + wink('ALL', 'data-playout-all', 'ALL: add every file of the media folder')
    + wink('REMOVE', 'data-playout-remove', 'REMOVE: while lit, a press on an entry takes it out', 'red')))}
    ${group('PAGE', keys(3, wink('BACK', 'data-playout-turn="-1"', 'the eight before') + wink('NEXT', 'data-playout-turn="1"', 'the eight after') + wink('SCAN', 'data-playout-scan', 'SCAN: read the media folder again')))}
    <div class="wbs-mod-does">A/V PLAYLIST</div>
  </section>`;
  const loop = `<section class="wbs-mod playout-mod" aria-label="X796 A/V LOOP">
    ${top('X796')}
    ${screen('data-playout-loop-state', 'the state of the loop player')}
    ${group('FILE', screen('data-playout-loop-file', 'press for the next file of the media folder', true) + keys(1, wink('LOAD', 'data-playout-load', 'LOAD: hold this file whole in memory')))}
    ${group('LOOP', keys(2, wink('PLAY', 'data-playout-command="loop_play"', 'PLAY: loop the file from memory', 'green') + wink('STOP', 'data-playout-command="loop_stop"', 'STOP the loop', 'red')))}
    ${group('REMAINING', screen('data-playout-loop-remaining', 'the time left of this turn of the loop'))}
    ${group('FAULT', screen('data-playout-loop-fault', 'why the file is not in memory'))}
    <div class="wbs-mod-does">A/V LOOP</div>
  </section>`;
  return `<div class="wbs-bay playout-bay" data-rack-group="A/V PLAYER">${cue}${deck}${list}${loop}</div>`;
}

/** Gives seconds as minutes, seconds and tenths (hours when there are any). */
function clock(seconds: number): string {
  const tenths = Math.max(0, Math.ceil(seconds * 10 - 1e-6));
  const whole = Math.floor(tenths / 10);
  const two = (part: number) => String(part).padStart(2, '0');
  return `${whole >= 3600 ? `${Math.floor(whole / 3600)}:` : ''}${two(Math.floor(whole / 60) % 60)}:${two(whole % 60)}.${tenths % 10}`;
}

const nameOf = (file: string): string => file.replace(/^.*\//, '').replace(/\.\w+$/, '');

/** Mounts the bucket in `stage`. Why: the PLAYOUT drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  stage.innerHTML = html();
  const root = stage.querySelector<HTMLElement>('.playout-bay')!;
  const find = (selector: string) => root.querySelector<HTMLElement>(selector);
  let page = 0;
  let showingFiles = false;
  let removing = false;
  /** The file of the media folder that the loop module shows. */
  let loopPick = '';

  const lit = (element: Element | null, on: boolean) => {
    element?.classList.toggle('lit', on);
    element?.setAttribute('aria-pressed', String(on));
  };

  const paintOutput = (output: Output | undefined, stateScreen: string, remainingScreen: string) => {
    const words = player.tap === false ? 'NO TAP' : player.tap === 'old' ? 'NEW TAP' : output?.state ?? '...';
    setDotName(find(stateScreen), words, 8, output && output.state !== 'STOPPED' ? 'green' : player.tap === true ? 'red' : 'yellow', 2);
    setDotName(find(remainingScreen), output && output.state !== 'STOPPED' ? clock(output.remaining) : '--:--.-', 16, 'red');
  };

  const paint = () => {
    const state = player.state;
    const deck = state?.deck;
    paintOutput(deck, '[data-playout-state]', '[data-playout-remaining]');
    paintOutput(state?.loop_player, '[data-playout-loop-state]', '[data-playout-loop-remaining]');
    setDotName(find('[data-playout-name]'), deck?.name ? nameOf(deck.name) : '-', 16, 'green', 2);
    const cued = deck?.cued;
    setDotName(find('[data-playout-cued]'), cued?.name ? nameOf(cued.name) : '-', 16, 'yellow', 2);
    setDotName(find('[data-playout-ready]'), cued?.ready ? `READY ${clock(cued.seconds ?? 0)}` : cued?.loading ? 'OPENING' : '-', 16, cued?.ready ? 'green' : 'yellow');
    setDotName(find('[data-playout-gain-on-air]'), gainOnAir(deck), 16, 'green');
    setDotName(find('[data-playout-gain]'), state && !state.match ? 'MATCH OFF' : gainOfCued(cued), 16, 'yellow');
    const fault = player.refused || state?.fault || deck?.fault || (player.tap === 'old' ? 'INSTALL A NEWER AUDIO TAP' : '');
    setDotName(find('[data-playout-fault]'), fault || '-', 16, fault ? 'yellow' : 'red', 2);
    setDotName(find('[data-playout-loop-fault]'), state?.loop_player.fault || '-', 16, state?.loop_player.fault ? 'yellow' : 'red', 2);
    for (const mode of ['auto', 'loop', 'repeat', 'match'] as const) lit(find(`[data-playout-switch="${mode}"]`), !!state?.[mode]);
    lit(find('[data-playout-command="play"]'), !!deck && deck.state !== 'STOPPED');
    lit(find('[data-playout-command="loop_play"]'), !!state && state.loop_player.state !== 'STOPPED');
    lit(find('[data-playout-files]'), showingFiles);
    lit(find('[data-playout-remove]'), removing);
    lit(find('[data-playout-load]'), !!state?.loop_player.cued.ready || !!state?.loop_player.cued.loading);
    setDotName(find('[data-playout-format]'), state?.format ?? '-', 16, 'yellow');
    if (!loopPick && state) loopPick = state.loop_player_file || state.library[0] || '';
    setDotName(find('[data-playout-loop-file]'), loopPick ? nameOf(loopPick) : '-', 16, 'yellow', 2);
    const entries = showingFiles
      ? (state?.library ?? []).map((file) => ({ file, on_air: false, cued: false }))
      : state?.playlist ?? [];
    const pages = Math.max(1, Math.ceil(entries.length / ROWS));
    page = Math.min(page, pages - 1);
    for (let row = 0; row < ROWS; row++) {
      const index = page * ROWS + row;
      const entry = entries[index];
      const element = find(`[data-playout-row="${row}"]`)!;
      setDotName(element, entry ? nameOf(entry.file) : '', 16, entry?.cued ? 'yellow' : entry?.on_air ? 'green' : 'red');
      element.dataset.playoutEntry = entry ? String(index) : '';
      element.title = entry ? entry.file : state && !index ? `put media files in ${state.folder}` : '';
    }
    setDotName(find('[data-playout-page]'), `${showingFiles ? 'FILES ' : ''}${page + 1} / ${pages} · ${entries.length}`, 16, 'red');
  };

  const send = (command: Record<string, unknown>) => { void player.ask(command); };

  const press = (target: HTMLElement) => {
    const data = target.dataset;
    const state = player.state;
    if (data.playoutCommand) send({ [data.playoutCommand]: true });
    else if (data.playoutSwitch) send({ [data.playoutSwitch]: 'toggle' });
    else if (data.playoutFormat !== undefined && state) send({ format: state.formats[(state.formats.indexOf(state.format) + 1) % state.formats.length] });
    else if (data.playoutFiles !== undefined) { showingFiles = !showingFiles; removing = false; page = 0; paint(); }
    else if (data.playoutRemove !== undefined) { removing = !removing; showingFiles = false; paint(); }
    else if (data.playoutAll !== undefined) send({ add_all: true });
    else if (data.playoutScan !== undefined) send({ rescan: true });
    else if (data.playoutTurn) { page = Math.max(0, page + +data.playoutTurn); paint(); }
    else if (data.playoutLoopFile !== undefined && state) { loopPick = state.library[(state.library.indexOf(loopPick) + 1) % state.library.length] ?? ''; paint(); }
    else if (data.playoutLoad !== undefined && loopPick) send({ loop_load: loopPick });
    else if (data.playoutEntry && state) {
      const index = +data.playoutEntry;
      if (showingFiles) send({ add: state.library[index] });
      else send({ [removing ? 'remove' : 'cue']: index });
    }
  };

  const targetOf = (event: Event) => (event.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
  root.addEventListener('click', (clickEvent) => {
    const target = targetOf(clickEvent);
    if (target) press(target);
  });
  root.addEventListener('keydown', (keyEvent) => {
    const target = targetOf(keyEvent);
    if (!target || target.tagName === 'BUTTON' || (keyEvent.key !== 'Enter' && keyEvent.key !== ' ')) return;
    keyEvent.preventDefault();
    press(target);
  });

  player.onChange(paint);
  new ShownTimer(POLL_MILLISECONDS, () => { void player.ask(); }).watch(root);
  paint();
}
