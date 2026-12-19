/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MXL VIDEO buckets (XTM #185): the audio guys' take on video, shown only under the MXL look (and Like.audio,
 * XTM #186). Each bucket is a folder MXL-Video/<FOLDER>/ whose web/index.ts gives
 *   export const bucket = { id, title, order }   and   export function mount(stage: HTMLElement): void
 * The footer drop-up VIDEO holds one key per bucket; a key whose folder is not there is hidden (no empty bucket).
 *
 * Why a list here and not a scan of the folders: the footer keys, the stages and the modes are written before any
 * bucket's code loads (the code loads the first time its bucket shows: lazy off screen).
 */
import { mountLater } from './lazy-mount';

/** One video bucket: its mode id, its folder under MXL-Video/, its key's name. PTZ first (user, 2026-12-19). */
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
] as const;
export type VideoBucketId = (typeof VIDEO_BUCKETS)[number]['id'];
/** The lower unit's mode of a video bucket. Why a prefix: no clash with an audio mode of the same word (TALLY, MV). */
export type VideoMode = `vb${VideoBucketId}`;
export const videoMode = (id: VideoBucketId): VideoMode => `vb${id}`;
export const videoStageId = (id: VideoBucketId): string => `vb${id}Stage`;

interface VideoFace { bucket?: { id: string; title: string; order: number }; mount(stage: HTMLElement): void }
/** Every bucket's face, loaded only when wanted. */
const FACES = import.meta.glob<VideoFace>('../../MXL-Video/*/web/index.ts');
const faceOf = (folder: string) => FACES[`../../MXL-Video/${folder}/web/index.ts`];

/** Tells if a bucket's folder is built (its key shows). */
export const hasVideoBucket = (id: VideoBucketId): boolean => !!faceOf(VIDEO_BUCKETS.find((b) => b.id === id)!.folder);

/**
 * Puts each bucket's stage and its footer key in the page, and mounts the bucket the first time it shows.
 * Why at run time: the stages and keys follow the list above; one place to add a bucket.
 */
export function initVideoBuckets(): void {
  document.documentElement.dataset.videoBuckets = String(VIDEO_BUCKETS.filter((b) => faceOf(b.folder)).length);
  // html.xtm-video-look while the MXL look shows: footer-bar.css shows VIDEO by it (a stylesheet outside css/themes/ may
  // not name a theme class: tools/check-themes.mjs)
  const look = () => document.documentElement.classList.toggle('xtm-video-look', document.body.classList.contains('theme-mxl'));
  look();
  new MutationObserver(look).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const stageAfter = document.getElementById('cbcStage');
  const keyAfter = document.getElementById('btnViewCbc');
  for (const b of VIDEO_BUCKETS) {
    const load = faceOf(b.folder);
    // the key: hidden while the bucket's folder is not built
    if (keyAfter && !document.getElementById(`btnView${b.id}V`)) {
      const k = document.createElement('button');
      k.type = 'button';
      k.className = 'footer-view-btn video-view-btn';
      k.id = `btnView${b.id}V`;
      k.dataset.view = videoMode(b.id);
      k.setAttribute('role', 'menuitemradio');
      k.setAttribute('aria-checked', 'false');
      k.title = `${b.name}: ${b.does} (MXL VIDEO)`;
      k.hidden = !load;
      k.innerHTML = '<span class="footer-view-led"></span><span class="footer-view-name"></span>';
      k.querySelector('.footer-view-name')!.textContent = b.name.toLowerCase();
      keyAfter.parentElement!.appendChild(k);
    }
    let st = document.getElementById(videoStageId(b.id));
    if (!st && stageAfter) {
      st = document.createElement('div');
      st.className = 'meter-unit routing-unit video-unit';
      st.id = videoStageId(b.id);
      st.style.display = 'none';
      st.dataset.videoBucket = b.id;
      stageAfter.parentElement!.appendChild(st);
    }
    if (st && load) {
      const el = st;
      mountLater(el, () => load().then((m) => m.mount(el)), load);
    }
  }
}
