/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MXL (Media eXchange Layer) VIDEO buckets (XTM (Ward-Beck XTM console) #185): the audio guys' take on video, shown only under the MXL look (and Like.audio,
 * XTM #186). Each bucket is a folder MXL-Video/<FOLDER>/ whose web/index.ts gives
 *   `export const bucket = { id, title, order }`   and   `export function mount(stage: HTMLElement): void`
 * The footer drop-up VIDEO holds one key per bucket; a key whose folder is not there is hidden (no empty bucket).
 *
 * Why a list here and not a scan of the folders: the footer keys, the stages and the modes are written before any
 * bucket's code loads (the code loads the first time its bucket shows: lazy off screen).
 */
import { mountLater } from './lazy-mount';

/** One video bucket: its mode id, its folder under MXL-Video/, its key's name. PTZ (Pan-Tilt-Zoom) first (user, 2026-12-19). */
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
export const hasVideoBucket = (id: VideoBucketId): boolean => !!faceOf(VIDEO_BUCKETS.find((bucket) => bucket.id === id)!.folder);

/** Tells if the look shows the video buckets: MXL, or Like.audio (APK.audio's layout with the POD-22, XTM #186). */
const videoLook = (): boolean => {
  const rootClasses = document.documentElement.classList;
  return document.body.classList.contains('theme-mxl') || (rootClasses.contains('xtm-apk-layout') && rootClasses.contains('xtm-apk-pod'));
};

/**
 * A look with no video (wbs-ca, wbs-uk, McCurdy, LEITCH (Leitch Technology) …) never keeps a video bucket on a rack: the address's video
 * views become the switcher's own fallbacks, ROUTER up top, MONITORING below (lower-unit-switcher.ts follows the
 * address). Why: leaving MXL or Like.audio kept PTZ / CCU (Camera Control Unit) on the racks with no VIDEO key to leave them (#185, #186).
 */
function leaveVideo(): void {
  if (videoLook()) return;
  const [head = '', ...rest] = location.hash.slice(1).split('/');
  const parts = head.split('+');
  const isVideo = (text: string) => VIDEO_BUCKETS.some((bucket) => text.split('-')[0] === videoMode(bucket.id));
  if (!parts.some((part, partIndex) => isVideo(partIndex === 0 ? part : part.slice(part.indexOf('=') + 1)))) return;
  const out = parts.map((part, partIndex) => {
    if (partIndex === 0) return isVideo(part) ? 'routing' : part;
    const key = part.slice(0, part.indexOf('=') + 1);
    return isVideo(part.slice(key.length)) ? `${key}${key === 'b=' ? 'monitoring' : 'routing'}` : part;
  });
  location.hash = [out.join('+'), ...rest].join('/');
}

/**
 * Puts each bucket's stage and its footer key in the page, and mounts the bucket the first time it shows.
 * Why at run time: the stages and keys follow the list above; one place to add a bucket.
 */
export function initialiseVideoBuckets(): void {
  document.documentElement.dataset.videoBuckets = String(VIDEO_BUCKETS.filter((bucket) => faceOf(bucket.folder)).length);
  // html.xtm-video-look while the MXL look shows: footer-bar.css shows VIDEO by it (a stylesheet outside css/themes/ may
  // not name a theme class: tools/check-themes.mjs)
  const look = () => {
    document.documentElement.classList.toggle('xtm-video-look', document.body.classList.contains('theme-mxl'));
    leaveVideo();
  };
  look();
  new MutationObserver(look).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // (Like.audio is html.xtm-apk-layout + xtm-apk-pod: its switch on or off changes the html's classes)
  new MutationObserver(leaveVideo).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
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
      key.title = `${bucket.name}: ${bucket.does} (MXL VIDEO)`;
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
