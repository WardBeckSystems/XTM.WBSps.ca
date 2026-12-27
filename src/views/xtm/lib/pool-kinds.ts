/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What kind of flow a flow is, in the POOL MANAGER: its id, its label, what the TAP (Audio Tap) says about video and
 * cameras, and what the user said.
 *
 * Why a separate file: these rules have no window and no network, so a test reads them as they are
 * (tools/check-pool-kinds.mjs). It imports nothing for the same reason.
 */

/** A name that says "this is a camera". */
export const CAMERA_NAME = /\b(CAM|CAMERA|PTZ)\b/i;
/** The STATEBASE key of the user's camera settings: flow id to true (a camera) or false (not a camera). */
export const CAMERA_SETTINGS_KEY = 'xtm.pool.cameras';

/** The kind of the microphones (the big M). */
const MICROPHONES = 'MICROPHONES';
/** The kind of the flows of other MXL (Media eXchange Layer) programs: their ids are UUIDs (Universally Unique Identifiers). */
export const PLUGIN_FLOWS = 'PLUGINS + MXL (Media eXchange Layer)';

/**
 * The kinds of flow, by what makes them (the start of the id): similar groups stand together in one bigger circle.
 *
 * Why: user, 2026-12-14: "these larger groups can be groups... some are intercoms... some are filters... the venns
 * dont need to be perfect, similarities". The first match wins.
 */
export const KINDS: [string, RegExp][] = [
  ['CAMERAS', /^wbs-(cam|ptz)-/],
  ['VIDEO SOURCES', /^wbs-(video|vid|tsg|vgen|cg|mv|replay)-/],
  // the announcers' microphones (M7886): out of the INTERCOM, into their own M; the M7880 panel's microphone (the COMS
  // engine writes it as the panel's Receive flow, what the panel sends to the console), a MICROCOM III panel's microphone, a
  // placement's microphone and the WEB BROWSER MICROPHONE (M470W) too (XTM (Ward-Beck XTM console) #207, #219)
  [MICROPHONES, /^wbs-(coms-mic\d|coms-pnl\d+rx$|mic\b|mic-|[a-z]+-mic-\d+$|microcom-rx-|flow-browser-mic)/],
  ['CLOSED CAPTIONS', /^wbs-(captions|c303|anc)/], // closed captioning in its own C (user, 2026-12-23)
  // reverbs, long delays, the CLD (Crazy Long Delay (the M423C rack of the XTM, CLD.WBSps.ca)) and every module of the
  // TAP's reverb and delay families, with the ids that are not model numbers (XTM #208)
  ['EFFECTS', /^wbs-(cld|reverb|longdelay|rack-(m465[a-z]?|m423|rbx30|remt|dly-1k|rma-404|sonic|m426|m427|m428))(-|$)/],
  ['INTERCOM', /^wbs-(coms|matrix|paging|microcom|crew)-/],
  ['FILTERS + COMPRESSORS', /^wbs-(rack-|faders-(g?filt|g?comp|g?ins)-)/],
  ['AUTOMIXER', /^wbs-a\d+-/], // the A566's buses, in their own A (XTM #214)
  ['AUTOFADER', /^wbs-pod-/], // the P160 `AUTOFADER`'s pods (POD-22)
  ['CONSOLE', /^wbs-(faders|premix)/],
  ['SYNCH', /^wbs-ltc/],
  ['PLAYBACK', /^wbs-(carts|loops|crowd|laff|sprockets|cinema)/],
  ['GENERATORS', /^wbs-flow-(ref-tone|bit-spitter|\d+ch|shepard)/], // the Shepard diagonals too (they stood in OTHERS); the G is GENERATORS (user, 2026-12-20: "GENERATORS", was TONES + TESTS)
  ['SOUND CARDS', /^(wbs-(tap-card|in-|out-)|wbs_out_)/], // wbs_out_: the virtual cards of the console's outputs (XTM #218)
  ['COMPUTER', /^wbs-(flow-browser|flow-master|bt|captions-audio)/], // the browser, the system's own sound, Bluetooth, OBS (Open Broadcaster Software), the C303 captioner's audio sent on (wbs-captions-audio, XTM #219)
  ['NETWORK + INPUTS', /^wbs-(rx|network|ndi)/],
  ['ROUTER', /^wbs-router/],
  ['PLACES', /^wbs-[a-z]+-(mix|zone)(-|$)/],
  [PLUGIN_FLOWS, /^[0-9a-f]{8}-[0-9a-f]{4}-/], // REAPER's tracks (MXL Bridge) and other MXL programs
];

/** The kinds that are inputs from outside: only such a flow is a microphone because its channel has one. A bus or a mix never is. */
const INPUT_KINDS = ['SOUND CARDS', 'NETWORK + INPUTS', PLUGIN_FLOWS, 'OTHERS'];

/** What the TAP and the user say about the flows. */
export interface FlowKnowledge {
  /** The video flows that are not cameras. */
  video: Set<string>;
  /** The video flows that are cameras. */
  cameras: Set<string>;
  /** A camera's tally from the PTZ (Pan-Tilt-Zoom) engine: programme red, preview green. */
  tally: Map<string, 'pgm' | 'pvw'>;
  /** The label of the MXL domain each flow is in. */
  domain: Map<string, string>;
  /** The flow's own MXL label. */
  mxlLabel: Map<string, string>;
  /** The flows of the gateway inputs: the user can say that one is a camera. */
  gatewayInputs: Set<string>;
  /** The user's settings: flow id to true (a camera) or false (not a camera). */
  cameraSettings: Record<string, boolean>;
  /** The flows that play on a console channel which has a microphone chosen on its M470R. */
  channelMicrophones: Set<string>;
}

/** Gives empty knowledge. Why: before the TAP has answered, only the ids and labels speak. */
export const noKnowledge = (): FlowKnowledge => ({ video: new Set(), cameras: new Set(), tally: new Map(), domain: new Map(), mxlLabel: new Map(), gatewayInputs: new Set(), cameraSettings: {}, channelMicrophones: new Set() });

/** The answers of the TAP that name video and cameras, each null when the TAP does not give it. */
export interface VideoAnswers {
  /** GET /api/mxl */
  matrix: unknown;
  /** GET /api/plugins */
  plugins: unknown;
  /** GET /api/ptz/cameras */
  ptz: unknown;
  /** GET /api/gateways */
  gateways: unknown;
}

type MxlFlow = { flow_id?: string; media_type?: string; format?: string; label?: string; source_id?: string; writer?: unknown };
type GatewayLink = { flow_id?: string; direction?: string; label?: string; source_label?: string };

/**
 * Reads the video flows and the cameras out of the TAP's answers into `knowledge`, then applies the user's settings.
 *
 * Why: a camera is named by the PTZ engine (its flow_id), by a camera device's writes, by a shared NMOS (Networked
 * Media Open Specifications) source, or by its name; a video source by its device's writes or its media type
 * (XTM #209, #210). The user's own setting wins over all of them.
 */
export function readVideo(knowledge: FlowKnowledge, answers: VideoAnswers, cameraSettings: Record<string, boolean>): void {
  const { video, cameras, tally, domain: domainOfFlow, mxlLabel, gatewayInputs } = knowledge;
  video.clear(); cameras.clear(); tally.clear(); domainOfFlow.clear(); mxlLabel.clear(); gatewayInputs.clear();
  knowledge.cameraSettings = cameraSettings;
  const engineCameras = ((answers.ptz as { cameras?: { flow_id?: string | null; 'pgm'?: boolean; 'pvw'?: boolean }[] } | null)?.cameras ?? []).filter((camera) => camera.flow_id);
  for (const camera of engineCameras) { cameras.add(camera.flow_id!); if (camera.pgm || camera.pvw) tally.set(camera.flow_id!, camera.pgm ? 'pgm' : 'pvw'); }
  // what the video modules write (each device's kind and writes): the TSG (Test Signal Generator), the test player, the
  // `CG`, the replay, the vision mixer, the multiviewer are video sources; a camera module's are cameras
  for (const patch of (Array.isArray(answers.plugins) ? answers.plugins : []) as { devices?: { kind?: string; writes?: string[] }[] }[])
    for (const device of patch.devices ?? []) for (const write of device.writes ?? []) {
      const id = write.replace(/^mxl:/, '');
      if (/^camera/.test(device.kind ?? '')) cameras.add(id);
      else if (/^(video-(generator|player)|clip-player|vision-mixer|multiviewer|replay|graphics)/.test(device.kind ?? '')) video.add(id);
    }
  // a gateway's input (ST 2110, SRT (Secure Reliable Transport), SDI (Serial Digital Interface)) whose source is named as a camera is one
  const gateways = answers.gateways as { st2110?: unknown; srt?: unknown; sdi?: unknown } | null;
  for (const link of [gateways?.st2110, gateways?.srt, gateways?.sdi].flatMap((links) => (Array.isArray(links) ? links : []) as GatewayLink[])) {
    if (!link.flow_id || /^(egress|output)$/i.test(link.direction ?? '')) continue;
    gatewayInputs.add(link.flow_id);
    if (CAMERA_NAME.test(`${link.label ?? ''} ${link.source_label ?? ''}`)) cameras.add(link.flow_id);
  }
  const domains = Object.entries(((answers.matrix as { domains?: unknown } | null)?.domains ?? {}) as Record<string, { label?: string; flows?: MxlFlow[] }>);
  // a flow that shares its NMOS source with a camera's flow is that camera too (where the domain gives the source)
  const cameraSources = new Set(domains.flatMap(([, domain]) => (domain.flows ?? []).filter((flow) => flow.flow_id && flow.source_id && cameras.has(flow.flow_id)).map((flow) => flow.source_id!)));
  for (const [key, domain] of domains) for (const flow of domain.flows ?? []) {
    if (!flow.flow_id) continue;
    if (flow.label) mxlLabel.set(flow.flow_id, flow.label);
    // one flow in two domains takes the domain where it has a writer, else the first that lists it
    if (flow.writer || !domainOfFlow.has(flow.flow_id)) domainOfFlow.set(flow.flow_id, domain.label || key);
    // video, not the ANC (Ancillary data) data (video/smpte291, format data: the captions and chat of domain-wbs-anc)
    const isVideo = /^video\//.test(flow.media_type ?? '') && !/smpte291/.test(flow.media_type ?? '') && !/format:data$/.test(flow.format ?? '');
    if (!isVideo || cameras.has(flow.flow_id)) continue;
    ((flow.source_id && cameraSources.has(flow.source_id)) || CAMERA_NAME.test(flow.label ?? '') ? cameras : video).add(flow.flow_id);
  }
  for (const id of cameras) video.delete(id);
  for (const [id, isCamera] of Object.entries(cameraSettings)) {
    if (isCamera) { cameras.add(id); video.delete(id); } else if (cameras.delete(id)) video.add(id);
  }
}

/** Gives the kind of a flow (else its list's own group, else OTHERS). */
export function kindOfFlow(id: string, label: string, group: string | undefined, knowledge: FlowKnowledge): string {
  if (/^OBS /.test(label)) return 'COMPUTER';
  if (/\bANNOUNCER \d+ MIC/i.test(label)) return MICROPHONES;
  if (knowledge.cameras.has(id)) return 'CAMERAS';
  if (knowledge.video.has(id)) return 'VIDEO SOURCES';
  // a flow the user said is no camera does not come back into the C by its id
  const found = KINDS.find(([name, pattern]) => !(name === 'CAMERAS' && knowledge.cameraSettings[id] === false) && pattern.test(id))?.[0];
  const kind = found ?? (group ? group.toUpperCase() : 'OTHERS');
  return knowledge.channelMicrophones.has(id) && (INPUT_KINDS.includes(kind) || !found) ? MICROPHONES : kind;
}
