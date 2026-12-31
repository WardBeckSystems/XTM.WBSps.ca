/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The VLC REMOTE bucket (MXL (Media eXchange Layer) VIDEO): the keys of one VLC (VideoLAN Client) media player.
 *
 * Why: the user asked for it (user, 2026-12-24: "under video I would like a rack called VLC remote ... connect to the VLC
 * api and allow the module to control it").
 *
 *   X785 VLC LINK      HOST, PORT and PASSWORD screens (click to type), CONNECT, the state screen, the CUED screen and the
 *                      limits of the rack
 *   X786 VLC DECK      the title, time and countdown (red) screens, PREVIOUS PLAY PAUSE STOP NEXT, the seek keys,
 *                      VOLUME, SHUFFLE LOOP REPEAT FULL
 *   X787 VLC PLAYLIST  eight files of the playlist a page; a press plays one, or cues it while CUE is lit; TAKE plays the
 *                      cued file
 *
 * The limits, printed on X785 (WardBeckSystems/XTM.WBSps.ca#284): VLC has no timed start and no loudness matching in
 * its web interface, so this rack is not frame accurate and not loudness matched. A cued file is loaded by VLC at TAKE.
 *
 * Every key is a wink key. The Tap relays (apps/x-vlc, /api/vlc).
 */

import { ShownTimer } from '../../../src/modules/visible-loop';
import { setDotName } from '../../../src/views/xtm/lib/dot-name';
import { openDotKeyboard } from '../../../src/views/xtm/lib/dot-keyboard';
import { vlc } from './vlc';
import './vlc.css';
import { escapeMarkup } from '../../../src/core/escape-markup';

/** The bucket: its id (#vbvlc), its footer name and its place in the VIDEO drop-up. */
export const bucket = { id: 'vlc', title: 'VLC REMOTE', order: 150 };

const ROWS = 8;
const POLL_MILLISECONDS = 1000;
/** The playlist is read once in this many polls. */
const PLAYLIST_EVERY = 5;
/** The volume of VLC is 0 to 512, where 256 is 100 %; one press moves it 5 %. */
const VOLUME_STEP = 13;

const top = (model: string): string => `<div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>${model}</span></div>`;
/** A wink key with its name printed above it: the shutter hides what is on the lens of a key that is not lit. */
const wink = (label: string, attributes: string, title: string, colour: 'amber' | 'green' | 'red' = 'amber'): string =>
  `<span class="vl-key"><span class="vl-silk">${label}</span><button type="button" class="mf-wink mf-wink-key mf-wink-${colour}" aria-label="${label}" aria-pressed="false" ${attributes} title="${escapeMarkup(title)}"><span class="mf-lens"></span></button></span>`;
const screen = (attributes: string, title: string): string => `<span class="dm-name vl-screen" role="button" tabindex="0" ${attributes} title="${escapeMarkup(title)}"></span>`;
const group = (title: string, inner: string, columns: number): string =>
  `<div class="wbs-mod-grp" data-title="${title}"><div class="vl-keys" style="--vl-keys:${columns}">${inner}</div></div>`;

function html(): string {
  const link = `<section class="wbs-mod vl-mod" aria-label="X785 VLC LINK">
    ${top('X785')}
    <span class="dm-name vl-screen" data-vl-state></span>
    <div class="wbs-mod-grp" data-title="HOST">${screen('data-vl-host', 'the address of the computer that runs VLC: click to type it')}</div>
    <div class="wbs-mod-grp" data-title="PORT">${screen('data-vl-port', 'the port of the web interface of VLC (8080): click to type it')}</div>
    <div class="wbs-mod-grp" data-title="PASSWORD">${screen('data-vl-password', 'the Lua HTTP password set in VLC: click to type it')}</div>
    ${group('LINK', wink('CONNECT', 'data-vl-connect', 'CONNECT: talk to this VLC', 'green'), 1)}
    <div class="wbs-mod-grp" data-title="CUED"><span class="dm-name vl-screen" data-vl-cued></span></div>
    <div class="vl-limits" title="VLC has no timed start and no loudness matching: for matched sound, play it from CARTS">NOT FRAME ACCURATE<br>NOT LOUDNESS MATCHED</div>
    <div class="wbs-mod-does">VLC LINK</div>
  </section>`;
  const transport = (label: string, command: string, title: string, colour: 'amber' | 'green' | 'red' = 'amber') => wink(label, `data-vl-command="${command}"`, title, colour);
  const deck = `<section class="wbs-mod vl-mod vl-deck" data-rack-units="2" style="--rack-units:2" aria-label="X786 VLC DECK">
    ${top('X786')}
    <span class="dm-name vl-screen" data-vl-title></span>
    <span class="dm-name vl-screen" data-vl-time></span>
    <div class="wbs-mod-grp" data-title="REMAINING"><span class="dm-name vl-screen" data-vl-remaining></span></div>
    ${group('TRANSPORT', transport('PREV', 'pl_previous', 'PREVIOUS file') + transport('PLAY', 'pl_forceresume', 'PLAY', 'green') + transport('PAUSE', 'pl_pause', 'PAUSE and resume')
      + transport('STOP', 'pl_stop', 'STOP', 'red') + transport('NEXT', 'pl_next', 'NEXT file'), 5)}
    ${group('SEEK', ['-60', '-10', '+10', '+60'].map((seconds) => wink(`${seconds} S`, `data-vl-seek="${seconds}"`, `move ${seconds} seconds`)).join(''), 4)}
    <div class="wbs-mod-grp" data-title="VOLUME"><span class="dm-name vl-screen" data-vl-volume></span>
      <div class="vl-keys" style="--vl-keys:3">${wink('DOWN', `data-vl-volume-step="-${VOLUME_STEP}"`, 'volume 5 % down')}${wink('MUTE', 'data-vl-mute', 'volume to nothing, and back', 'red')}${wink('UP', `data-vl-volume-step="${VOLUME_STEP}"`, 'volume 5 % up')}</div></div>
    ${group('PLAY MODE', transport('SHUFFLE', 'pl_random', 'SHUFFLE: files in any order') + transport('LOOP', 'pl_loop', 'LOOP the playlist')
      + transport('REPEAT', 'pl_repeat', 'REPEAT this file') + transport('FULL', 'fullscreen', 'FULL SCREEN on the VLC computer'), 4)}
    <div class="wbs-mod-does">VLC DECK</div>
  </section>`;
  const list = `<section class="wbs-mod vl-mod vl-list" data-rack-units="2" style="--rack-units:2" aria-label="X787 VLC PLAYLIST">
    ${top('X787')}
    <div class="vl-rows">${Array.from({ length: ROWS }, (_, row) => screen(`data-vl-row="${row}"`, 'press to play this file')).join('')}</div>
    <span class="dm-name vl-screen" data-vl-page></span>
    ${group('CUE', wink('CUE', 'data-vl-cue', 'CUE: while lit, a press on a file cues it and does not play it') + wink('TAKE', 'data-vl-take', 'TAKE: play the cued file', 'red'), 2)}
    ${group('PAGE', wink('BACK', 'data-vl-turn="-1"', 'the eight files before') + wink('NEXT', 'data-vl-turn="1"', 'the eight files after'), 2)}
    <div class="wbs-mod-does">VLC PLAYLIST</div>
  </section>`;
  return `<div class="wbs-bay vl-bay" data-rack-group="VLC REMOTE">${link}${deck}${list}</div>`;
}

/** Gives seconds as hours, minutes and seconds. */
function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const two = (part: number) => String(part).padStart(2, '0');
  return `${whole >= 3600 ? `${Math.floor(whole / 3600)}:` : ''}${two(Math.floor(whole / 60) % 60)}:${two(whole % 60)}`;
}

/** Mounts the bucket in `stage`. Why: the VIDEO drop-up calls it when the bucket is first shown. */
export function mount(stage: HTMLElement): void {
  stage.innerHTML = html();
  const root = stage.querySelector<HTMLElement>('.vl-bay')!;
  const find = (selector: string) => root.querySelector<HTMLElement>(selector);
  let page = 0;
  let polls = 0;
  let volumeBeforeMute = 256;
  let cueing = false;
  /** The identifier of the cued file, or '' for none. */
  let cued = '';

  const lit = (element: Element | null, on: boolean) => {
    element?.classList.toggle('lit', on);
    element?.setAttribute('aria-pressed', String(on));
  };

  const paint = () => {
    const state = vlc.state;
    const online = !!state?.online;
    const words = !vlc.link.connected ? 'OFF' : vlc.tap === false ? 'NO TAP' : vlc.tap === 'old' ? 'NEW TAP' : !state ? '...' : online ? state.state!.toUpperCase() : state.error;
    const bad = vlc.link.connected && (vlc.tap === false || vlc.tap === 'old' || (!!state && !online));
    setDotName(find('[data-vl-state]'), words, 8, online ? 'green' : bad ? 'yellow' : 'red', 2);
    const stateScreen = find('[data-vl-state]')!;
    stateScreen.title = vlc.tap === 'old' ? 'this Audio Tap has no VLC relay: install a newer one' : words;
    setDotName(find('[data-vl-host]'), vlc.link.host, 12, 'yellow');
    setDotName(find('[data-vl-port]'), String(vlc.link.port), 8, 'yellow');
    setDotName(find('[data-vl-password]'), vlc.link.password ? '*'.repeat(Math.min(8, vlc.link.password.length)) : '-', 8, 'yellow');
    lit(find('[data-vl-connect]'), vlc.link.connected);
    setDotName(find('[data-vl-title]'), online ? state.title || '-' : '-', 16, 'red', 2);
    setDotName(find('[data-vl-time]'), online ? `${clock(state.time ?? 0)} / ${clock(state.length ?? 0)}` : '--:-- / --:--', 16, 'green');
    setDotName(find('[data-vl-volume]'), online ? `${Math.round((state.volume ?? 0) / 2.56)} %` : '-- %', 16, 'green');
    lit(find('[data-vl-command="pl_forceresume"]'), online && state.state === 'playing');
    lit(find('[data-vl-command="pl_pause"]'), online && state.state === 'paused');
    lit(find('[data-vl-command="pl_stop"]'), online && state.state === 'stopped');
    lit(find('[data-vl-mute]'), online && state.volume === 0);
    lit(find('[data-vl-command="pl_random"]'), online && !!state.random);
    lit(find('[data-vl-command="pl_loop"]'), online && !!state.loop);
    lit(find('[data-vl-command="pl_repeat"]'), online && !!state.repeat);
    lit(find('[data-vl-command="fullscreen"]'), online && !!state.fullscreen);
    const remaining = online && state.length ? `-${clock(state.length - (state.time ?? 0))}` : '--:--';
    setDotName(find('[data-vl-remaining]'), remaining, 16, 'red');
    // a file that left the playlist, or a lost VLC, is no longer cued
    const cuedFile = vlc.files.find((file) => file.id === cued);
    if (!cuedFile) cued = '';
    setDotName(find('[data-vl-cued]'), cuedFile ? cuedFile.name.replace(/\.\w+$/, '') : '-', 16, 'yellow');
    lit(find('[data-vl-cue]'), cueing);
    lit(find('[data-vl-take]'), !!cuedFile);
    const pages = Math.max(1, Math.ceil(vlc.files.length / ROWS));
    page = Math.min(page, pages - 1);
    for (let row = 0; row < ROWS; row++) {
      const file = vlc.files[page * ROWS + row];
      const element = find(`[data-vl-row="${row}"]`)!;
      setDotName(element, file ? file.name.replace(/\.\w+$/, '') : '', 16, file && file.id === cued ? 'yellow' : file?.current ? 'green' : 'red');
      element.dataset.vlFile = file?.id ?? '';
      element.title = file ? file.name : '';
    }
    setDotName(find('[data-vl-page]'), `${page + 1} / ${pages} · ${vlc.files.length}`, 16, 'red');
  };

  const type = (title: string, value: string, maximum: number, done: (typed: string) => void) => openDotKeyboard({ title, value, maximum: maximum, anyCase: true, done });

  root.addEventListener('click', (clickEvent) => {
    const target = (clickEvent.target as HTMLElement).closest<HTMLElement>('button, [role="button"]');
    if (!target) return;
    const data = target.dataset;
    const send = (command: string, value = '', identifier = '') => { void vlc.ask(command, value, identifier, true); };
    if (data.vlHost !== undefined) type('VLC HOST', vlc.link.host, 40, (host) => vlc.set({ host: host || '127.0.0.1' }));
    else if (data.vlPort !== undefined) type('VLC PORT', String(vlc.link.port), 5, (port) => vlc.set({ port: +port > 0 && +port < 65536 ? +port : 8080 }));
    else if (data.vlPassword !== undefined) type('VLC PASSWORD', vlc.link.password, 32, (password) => vlc.set({ password }));
    else if (data.vlConnect !== undefined) { vlc.set({ connected: !vlc.link.connected }); void vlc.ask('', '', '', true); }
    else if (data.vlCommand) send(data.vlCommand);
    else if (data.vlSeek) send('seek', data.vlSeek);
    else if (data.vlVolumeStep) send('volume', String(Math.max(0, Math.min(512, (vlc.state?.volume ?? 256) + +data.vlVolumeStep))));
    else if (data.vlMute !== undefined) {
      const now = vlc.state?.volume ?? 0;
      if (now) volumeBeforeMute = now;
      send('volume', String(now ? 0 : volumeBeforeMute));
    } else if (data.vlTurn) { page = Math.max(0, page + +data.vlTurn); paint(); }
    else if (data.vlCue !== undefined) { cueing = !cueing; paint(); }
    else if (data.vlTake !== undefined) {
      if (cued) send('pl_play', '', cued);
      cued = '';
      paint();
    } else if (data.vlFile && cueing) { cued = data.vlFile; paint(); }
    else if (data.vlFile) send('pl_play', '', data.vlFile);
  });

  vlc.onChange(paint);
  new ShownTimer(POLL_MILLISECONDS, () => { void vlc.ask('', '', '', polls++ % PLAYLIST_EVERY === 0); }).watch(root);
  paint();
}
