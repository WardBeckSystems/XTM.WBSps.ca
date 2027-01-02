/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MXL (Media eXchange Layer) VIDEO buckets (XTM (Ward-Beck XTM console) #185): the audio guys' take on video, shown in every look (user,
 * 2026-12-24: "video should be visibale in all the modes"; before that only under MXL and Like.audio). Each bucket is a folder SUB MODULE - MXL-Video.WBSps.ca/<FOLDER>/ whose web/index.ts gives
 *   `export const bucket = { id, title, order }`   and   `export function mount(stage: HTMLElement): void`
 * The footer drop-up VIDEO holds one key per bucket; a key whose folder is not there is hidden (no empty bucket).
 *
 * Why a list here and not a scan of the folders: the footer keys, the stages and the modes are written before any
 * bucket's code loads (the code loads the first time its bucket shows: lazy off screen).
 */
import { mountLater } from './lazy-mount';

/** One video bucket: its mode id, its folder under SUB MODULE - MXL-Video.WBSps.ca/, its key's name. PTZ (Pan-Tilt-Zoom) first (user, 2026-12-19). */
export const VIDEO_BUCKETS = [
  { id: 'ptz', folder: 'PTZ', name: 'PTZ', does: 'robotic cameras: select, joystick, lens, ped / dolly, presets' },
  { id: 'ccu', folder: 'CCU', name: 'CCU', does: 'camera shading: iris, black, gain, gamma, shutter, RGB' },
  { id: 'vmix', folder: 'VISION-MIXER', name: 'VISION MIXER', does: 'the production switcher: buses, M/E, keyers, DSK, aux' },
  { id: 'vrouter', folder: 'VIDEO-ROUTER', name: 'VIDEO ROUTER', does: 'video X/Y by NMOS IS-05 with the MXL transport, salvos, fabric mirrors' },
  { id: 'mv', folder: 'MULTIVIEWER', name: 'MULTIVIEWER', does: 'layouts, tiles, UMD labels, tally in' },
  { id: 'replay', folder: 'REPLAY', name: 'REPLAY / ISO', does: 'instant replay, ISO record, clips and playlists' },
  { id: 'conditioning', folder: 'CONDITIONING', name: 'CONDITIONING', does: 'frame sync, colour correction, frame rate' },
  { id: 'gateways', folder: 'GATEWAYS', name: 'GATEWAYS', does: 'ST 2110, SRT, SDI in and out; the intercom bridge' },
  { id: 'tsig', folder: 'TEST-SIGNALS', name: 'TEST SIGNALS', does: 'the video generators: TSG, test player, AV sync' },
  { id: 'gfx', folder: 'GRAPHICS', name: 'GRAPHICS', does: 'CG, clock and timer graphics, prompter' },
  { id: 'tally', folder: 'TALLY', name: 'TALLY', does: 'who is on air: LIVE / REH, TSL out, IS-07' },
  { id: 'encode', folder: 'ENCODE', name: 'ENCODE', does: 'encoder, monitor out, record destination' },
  { id: 'vmeasure', folder: 'VIDEO-MEASURE', name: 'VIDEO MEASURE', does: 'video input meter and scope setup, as numbers' },
  { id: 'lighting', folder: 'LIGHTING', name: 'LIGHTING', does: 'sACN scenes, cues and channels' },
  { id: 'lightplace', folder: 'LIGHTING-PLACEMENT', name: 'LIGHTING PLACEMENT', does: 'the rig in a studio in three dimensions, lit at its levels' },
  { id: 'vlc', folder: 'VLC-REMOTE', name: 'VLC REMOTE', does: 'the keys and playlist of a VLC media player' },
  { id: 'companions', folder: 'COMPANIONS', name: 'COMPANIONS', does: 'plugins of Bitfocus Companion, run by the Tap' },
  { id: 'avplayer', folder: 'AV-PLAYER', name: 'A/V PLAYER', does: 'picture and sound playlist: cue, play, next, countdown, loop' },
] as const;
export type VideoBucketId = (typeof VIDEO_BUCKETS)[number]['id'];
/** The buckets that are mounted as these are, but stand under NMOS (Networked Media Open Specifications), not VIDEO. */
export const PROTOCOL_BUCKETS: readonly VideoBucketId[] = ['vlc', 'companions'];
/** The buckets that stand under PLAYOUT, not VIDEO (XTM.WBSps.ca#284). */
export const PLAYOUT_BUCKETS: readonly VideoBucketId[] = ['avplayer'];
/** The lower unit's mode of a video bucket. Why a prefix: no clash with an audio mode of the same word (TALLY, MV). */
export type VideoMode = `vb${VideoBucketId}`;
export const videoMode = (id: VideoBucketId): VideoMode => `vb${id}`;
export const videoStageId = (id: VideoBucketId): string => `vb${id}Stage`;

interface VideoFace { bucket?: { id: string; title: string; order: number }; mount(stage: HTMLElement): void }
/** Every bucket's face, loaded only when wanted. */
const FACES = import.meta.glob<VideoFace>('../../SUB MODULE - MXL-Video.WBSps.ca/*/web/index.ts');
const faceOf = (folder: string) => FACES[`../../SUB MODULE - MXL-Video.WBSps.ca/${folder}/web/index.ts`];

/** Tells if a bucket's folder is built (its key shows). */
export const hasVideoBucket = (id: VideoBucketId): boolean => !!faceOf(VIDEO_BUCKETS.find((bucket) => bucket.id === id)!.folder);

/**
 * Puts each bucket's stage and its footer key in the page, and mounts the bucket the first time it shows.
 * Why at run time: the stages and keys follow the list above; one place to add a bucket.
 */
export function initialiseVideoBuckets(): void {
  document.documentElement.dataset.videoBuckets = String(VIDEO_BUCKETS.filter((bucket) => faceOf(bucket.folder)).length);
  const stageAfter = document.getElementById('cbcStage');
  const keyAfter = document.getElementById('btnViewCbc');
  for (const bucket of VIDEO_BUCKETS) {
    const load = faceOf(bucket.folder);
    // the key: hidden while the bucket's folder is not built
    if (keyAfter && !document.getElementById(`btnView${bucket.id}V`)) {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'footer-view-btn video-view-btn';
      key.id = `btnView${bucket.id}V`;
      key.dataset.view = videoMode(bucket.id);
      key.setAttribute('role', 'menuitemradio');
      key.setAttribute('aria-checked', 'false');
      key.title = `${bucket.name}: ${bucket.does}${[...PROTOCOL_BUCKETS, ...PLAYOUT_BUCKETS].includes(bucket.id) ? '' : ' (MXL VIDEO)'}`;
      key.dataset.does = bucket.does;
      key.hidden = !load;
      key.innerHTML = '<span class="footer-view-led"></span><span class="footer-view-name"></span>';
      key.querySelector('.footer-view-name')!.textContent = bucket.name.toLowerCase();
      keyAfter.parentElement!.appendChild(key);
    }
    let st = document.getElementById(videoStageId(bucket.id));
    if (!st && stageAfter) {
      st = document.createElement('div');
      st.className = 'meter-unit routing-unit video-unit';
      st.id = videoStageId(bucket.id);
      st.style.display = 'none';
      st.dataset.videoBucket = bucket.id;
      stageAfter.parentElement!.appendChild(st);
    }
    if (st && load) {
      const element = st;
      mountLater(element, () => load().then((videoModule) => videoModule.mount(element)), load);
    }
  }
}
