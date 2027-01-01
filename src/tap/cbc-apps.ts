/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CBC (Canadian Broadcasting Corporation) / Radio-Canada MXL (Media eXchange Layer) test set in the CBC rack: one red face for each application of the test stack (TEST
 * GENERATOR, FILE PLAYER, WEBRTC (Web Real-Time Communication) RECEIVER, `MXL INFO`), driven only by the Tap's /api/cbc routes.
 *
 * Why: the owner folded the Tap's /CBC page into the Tap page (2026-12-11, XTM.WBSps.ca#48). The user asked for
 * red modules for the CBC tone generators, one for each application, with screens in Radio-Canada blue (user,
 * 2026-12-11: "a module that is red dedicated to the CBC tone gens", "One module per application", "all the text in
 * these boxes should be radio canada blue", "panic off also needed", "the file player has choices not in the rack",
 * "scan and refresh are needed"). Why a separate file: the test set has its own state and its own reads.
 * Used by: src/tap/main.ts.
 * - Each face: UP (the application answers) and RUN lamps, its rings and keys, and OPEN (its own page in a new window).
 * - A failed command shows as the yellow dot alarm on a screen of its face.
 * - The model number is X and the port of the application (X9600): every MXL number starts with X.
 * - One read of /api/cbc/status each 2 s, only while a face shows (lazy off screen).
 */
import { ShownTimer } from '../modules/visible-loop';
import { lampHtml, ringHtml, screenHtml, setLamp, setRing, setScreen, setKey, step, tapCall, copy } from './face-kit';

/** The poll time of the test set, in milliseconds. Why: the old /CBC page read it each 2 s. */
const POLL_MILLISECONDS = 2000;
/** The applications: [name, port, legend]. Why: one face each; status.services says which are up. */
const APPS = [['generator', 9600, 'TEST GENERATOR'], ['player', 9602, 'FILE PLAYER'], ['webrtc', 9601, 'WEBRTC RECEIVER'], ['info', 9699, 'MXL INFO']] as const;
/** The name of one application. */
type App = typeof APPS[number][0];
/** The LEVEL keys of the generator, in dBFS. */
const LEVELS = [-20, -18, -12, 0];
/** The generator's flows that it shows. */
const FLOW_KEYS = ['video', 'audio1', 'audio2'];
/** The media files that the player can play. */
const MEDIA = /\.(ts|mts|m2ts|mp4|m4v|mov|mkv|mxf|webm|avi|mpg|mpeg|wav|mp3|m4a|aac|flac|ogg)$/i;

/** The address of an application's own page (its port on the Tap's host). Why: OPEN. */
const appUrl = (port: number): string => `${location.protocol === 'file:' ? 'http:' : location.protocol}//${location.hostname || 'localhost'}:${port}/`;
/** Gives the name of a pattern (a string, or an object with a name). */
const patName = (pattern: any): string => (typeof pattern === 'string' ? pattern : (pattern && (pattern.name || pattern.id || pattern.label)) || String(pattern));
/** Gives the role of an MXL flow from its group hint ("…:video"). Why: the receiver sorts the flows by kind. */
const role = (flow: any): string => (String(flow.flow_grouphint || '').split(':').slice(1).join(':') || '').toLowerCase();
/** Gives the name of a flow, or `none`. */
const flowName = (flow: any, none: string): string => (flow ? flow.flow_label || flow.description || flow.flow_uuid : none);

/** Gives the HTML (HyperText Markup Language) of the face of one application: the lamps, its own groups, the note screen and OPEN. Why: CbcApps draws one for each application. */
function appFace(name: App, port: number, label: string): string {
  const run = name === 'info' ? '' : lampHtml('run', 'RUN');
  let body = '';
  if (name === 'generator') {
    body = `<div class="wbs-mod-grp"><div class="wbs-keys" style="--wbs-keys:2">
        <button type="button" class="wbs-key" data-cbc="power" aria-pressed="false" title="POWER: start or stop the four CBC applications">POWER</button>
        <button type="button" class="wbs-key" data-cbc="run" aria-pressed="false" title="START / STOP the test generator">RUN</button></div></div>
      <div class="wbs-mod-grp"><div class="wbs-keys" style="--wbs-keys:1"><button type="button" class="wbs-key tap-panic" data-cbc="panic" title="PANIC OFF: stop the TEST GENERATOR and the FILE PLAYER">PANIC OFF</button></div></div>
      ${ringHtml('audio', 'TONE')}${ringHtml('video', 'PICTURE')}
      <div class="wbs-mod-grp" data-title="LEVEL dBFS"><div class="wbs-keys" style="--wbs-keys:4">${LEVELS.map((level) =>
        `<button type="button" class="wbs-key" data-cbc-level="${level}" aria-pressed="false">${level}</button>`).join('')}</div></div>
      <div class="wbs-mod-grp" data-title="FLOWS"><div class="wbs-keys" style="--wbs-keys:3">${FLOW_KEYS.map((flowKey) =>
        `<button type="button" class="wbs-key" data-cbc-flow="${flowKey}" title="${flowKey}: no flow">${flowKey.toUpperCase().replace('AUDIO', 'AUD ')}</button>`).join('')}</div></div>`;
  } else if (name === 'info') {
    body = screenHtml('info', 'MXL');
  } else if (name === 'player') {
    body = `${ringHtml('pl-d', 'DOMAIN')}${ringHtml('pl-f', 'FILE')}${screenHtml('probe', 'MEDIA')}
      <div class="wbs-mod-grp"><div class="wbs-keys" style="--wbs-keys:3">
        <button type="button" class="wbs-key" data-cbc="pl-refresh" title="REFRESH: read the media folder again">REFRESH</button>
        <button type="button" class="wbs-key" data-cbc="pl-start" aria-pressed="false" title="START: play the file into the domain">START</button>
        <button type="button" class="wbs-key" data-cbc="pl-stop" title="STOP">STOP</button></div></div>`;
  } else if (name === 'webrtc') {
    body = `${ringHtml('wr-d', 'DOMAIN')}${ringHtml('wr-v', 'VIDEO')}${ringHtml('wr-a', 'AUDIO')}<div class="wbs-contents" data-wr-anc style="display:none">${ringHtml('wr-x', 'ANC')}</div>
      <div class="wbs-mod-grp"><div class="wbs-keys" style="--wbs-keys:2">
        <button type="button" class="wbs-key" data-cbc="wr-scan" title="SCAN: look for MXL domains again">SCAN</button>
        <button type="button" class="wbs-key" data-cbc="wr-refresh" title="REFRESH: read the domain's flows again">REFRESH</button>
        <button type="button" class="wbs-key" data-cbc="wr-start" aria-pressed="false" title="START the receiver">START</button>
        <button type="button" class="wbs-key" data-cbc="wr-stop" title="STOP the receiver">STOP</button></div></div>`;
  }
  return `<section class="wbs-mod wr-tapface tap-cbc" data-app="${name}" aria-label="${label}">
    <div class="wbs-mod-top"><span>CBC</span><i class="wbs-screw"></i><span title="${label} :${port}">X${port}</span></div>
    <div class="wbs-mod-grp wr-tapface-lamps tap-lamp-row">${lampHtml('up', 'UP')}${run}</div>
    ${body}
    ${name === 'generator' ? screenHtml('note') : ''}
    <div class="wbs-mod-grp"><div class="wbs-keys" style="--wbs-keys:1"><button type="button" class="wbs-key" data-cbc-open="${port}" title="OPEN: ${label}'s own page in a new window">OPEN</button></div></div>
    <div class="wbs-mod-does">${label}</div>
  </section>`;
}

/** The CBC test-set faces of one element: their state, keys and poll. Why: main.ts makes one in the CBC rack. */
export class CbcApps {
  /** The last /api/cbc/status, or null while the Tap does not answer. */
  private status: any = null;
  /** The player's choices: domains, files, the picked ones, the probe of the file, its status. */
  private player = { domains: [] as any[], domainIndex: 0, files: [] as string[], fileIndex: 0, probe: null as any, error: '', status: null as any };
  /** The receiver's choices: domains, flows, the picked ones (0 = none), its status. */
  private receiver = { domains: [] as any[], domainIndex: 0, flows: [] as any[], v: 0, a: 0, x: 0, status: null as any };
  /** The last command's fault, by face ('' = none). */
  private note: Record<App, string> = { generator: '', player: '', webrtc: '', info: '' };
  /** The faces, by application. */
  private faces = new Map<App, HTMLElement>();

  /** Draws the four faces into `el`, connects the keys and polls while one of them shows. Why: the host makes one. */
  constructor(element: HTMLElement) {
    element.insertAdjacentHTML('beforeend', APPS.map(([applicationName, port, label]) => appFace(applicationName, port, label)).join(''));
    const timer = new ShownTimer(POLL_MILLISECONDS, () => void this.poll());
    for (const [applicationName] of APPS) { const face = element.querySelector<HTMLElement>(`[data-app="${applicationName}"]`)!; this.faces.set(applicationName, face); timer.watch(face); }
    element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.render();
  }

  /** True when application `n` answers. */
  private up(applicationName: App): boolean { return !!this.status?.services?.[applicationName]?.up; }
  /** Gives the patterns of the generator for `k` (audio or video). */
  private pats(kind: string): string[] { return (this.status?.patterns?.[kind] ?? []).map(patName); }
  /** Calls a service of the test stack through the Tap (/api/cbc/svc/<name>/<path>). */
  private service(name: string, path: string, body?: unknown): Promise<any> { return tapCall(`/api/cbc/svc/${name}${path}`, body); }

  /**
   * Gives the receiver's flows by kind, none first; a flow that names no kind is audio (the Ward-Beck test signals).
   * The keys are the letters of the ring names in the markup (`wr-v`, `wr-a`, `wr-x`): video, audio, ancillary.
   */
  private kinds(): Record<'v' | 'a' | 'x', any[]> {
    const flows = this.receiver.flows, video = flows.filter((flow) => role(flow).includes('video')), ancillary = flows.filter((flow) => role(flow).includes('ancillary'));
    return { v: [null, ...video], a: [null, ...flows.filter((flow) => !video.includes(flow) && !ancillary.includes(flow))], x: [null, ...ancillary] };
  }

  /** Runs a command; a failure goes on the face's note screen. Then it reads again. Why: every key of the faces. */
  private async act(face: App, path: string, body: unknown): Promise<void> {
    this.note[face] = '';
    try { await tapCall(path, body); } catch (commandError) { this.note[face] = (commandError as Error).message; }
    void this.poll();
  }

  /** Reads the test set's status, and the player's and receiver's own status when they are up. Why: the poll. */
  private async poll(): Promise<void> {
    try { this.status = await tapCall('/api/cbc/status'); } catch { this.status = null; }
    const wasUp = { player: !!this.player.status, receiver: !!this.receiver.status };
    this.player.status = this.up('player') ? await this.service('player', '/pipeline/status').catch(() => null) : null;
    this.receiver.status = this.up('webrtc') ? await this.service('webrtc', '/pipeline/status').catch(() => null) : null;
    // An application that came up: read its choices once.
    if (this.player.status && !wasUp.player) void this.playerDomains();
    if (this.receiver.status && !wasUp.receiver) void this.receiverDomains(false);
    this.render();
  }

  /** Reads the player's domains and files. */
  private async playerDomains(): Promise<void> {
    try { this.player.domains = (await this.service('player', '/domains')).domains ?? []; } catch { this.player.domains = []; }
    await this.playerFiles();
  }
  /** Reads the player's media files, then probes the picked one. */
  private async playerFiles(): Promise<void> {
    try { this.player.files = ((await this.service('player', '/files')).files ?? []).filter((fileName: string) => MEDIA.test(fileName)); } catch { this.player.files = []; }
    this.player.fileIndex = Math.min(this.player.fileIndex, Math.max(0, this.player.files.length - 1));
    await this.playerProbe();
  }
  /** Reads what the picked file holds (video, audio). */
  private async playerProbe(): Promise<void> {
    const file = this.player.files[this.player.fileIndex];
    this.player.probe = null; this.player.error = '';
    if (file) try { this.player.probe = await this.service('player', `/files/probe?path=${encodeURIComponent(file)}`); } catch (probeError) { this.player.error = (probeError as Error).message; }
    this.render();
  }
  /** Reads the receiver's domains (`scan`: look for them again), then the flows of the picked one. */
  private async receiverDomains(scan: boolean): Promise<void> {
    try { this.receiver.domains = (await (scan ? this.service('webrtc', '/get-domains', {}) : this.service('webrtc', '/domains'))) ?? []; } catch { this.receiver.domains = []; }
    this.receiver.domainIndex = Math.min(this.receiver.domainIndex, Math.max(0, this.receiver.domains.length - 1));
    await this.receiverFlows();
  }
  /** Reads the flows of the receiver's picked domain. */
  private async receiverFlows(): Promise<void> {
    const domain = this.receiver.domains[this.receiver.domainIndex];
    try { this.receiver.flows = domain ? (await this.service('webrtc', `/scan-domain?domain_path=${encodeURIComponent(domain.path)}`)) ?? [] : []; } catch { this.receiver.flows = []; }
    this.receiver.v = this.receiver.a = this.receiver.x = 0;
    this.render();
  }

  /** Does what a key asks. Why: one listener for the four faces. */
  private click(clickEvent: Event): void {
    const button = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    const data = button.dataset, tapStatus = this.status;
    if (data.cbcOpen) { window.open(appUrl(+data.cbcOpen), '_blank', 'noopener'); return; }
    if (data.cbcLevel) { void this.act('generator', '/api/cbc/audio_level', { level_db: +data.cbcLevel }); return; }
    if (data.cbcFlow) { const id = tapStatus?.flows?.[data.cbcFlow]; if (id) copy(typeof id === 'string' ? id : JSON.stringify(id)); return; }
    if (data.ring) {
      const direction = +data.d!, kinds = this.kinds();
      if (data.ring === 'audio' || data.ring === 'video') {
        const list = this.pats(data.ring), patternIndex = list.indexOf(tapStatus?.[`${data.ring}_pattern`]);
        void this.act('generator', '/api/cbc/pattern', { target: data.ring, pattern: list[step(list.length, patternIndex, direction)] });
      } else if (data.ring === 'pl-d') { this.player.domainIndex = step(this.player.domains.length, this.player.domainIndex, direction); this.render(); }
      else if (data.ring === 'pl-f') { this.player.fileIndex = step(this.player.files.length, this.player.fileIndex, direction); void this.playerProbe(); }
      else if (data.ring === 'wr-d') { this.receiver.domainIndex = step(this.receiver.domains.length, this.receiver.domainIndex, direction); void this.receiverFlows(); }
      else { const key = data.ring.slice(3) as 'v' | 'a' | 'x'; this.receiver[key] = step(kinds[key].length, this.receiver[key], direction); this.render(); }
      return;
    }
    switch (data.cbc) {
      case 'power': {
        const on = !APPS.some(([applicationName]) => this.up(applicationName));
        this.note.generator = '';
        void this.act('generator', '/api/cbc/stack', { power: on });
        return;
      }
      case 'run': void this.act('generator', tapStatus?.running ? '/api/cbc/pipeline/stop' : '/api/cbc/pipeline/start', {}); return;
      case 'panic': void this.panic(); return;
      case 'pl-refresh': void this.playerFiles(); return;
      case 'pl-start': {
        const probe = this.player.probe ?? {};
        void this.act('player', '/api/cbc/pipeline/start', { service: 'player', domain: this.player.domains[this.player.domainIndex]?.path, file: this.player.files[this.player.fileIndex], grouphint: 'Clip-Player',
          video: { active: !!probe.has_video, description: 'video-out-1', label: 'clip-player-video' },
          audio: { active: !!probe.has_audio, description: 'audio-out-1', label: 'clip-player-audio' } });
        return;
      }
      case 'pl-stop': void this.act('player', '/api/cbc/pipeline/stop', { service: 'player' }); return;
      case 'wr-scan': void this.receiverDomains(true); return;
      case 'wr-refresh': void this.receiverFlows(); return;
      case 'wr-start': {
        const kinds = this.kinds(), idOf = (flow: any) => (flow ? flow.flow_uuid : null), videoFlow = kinds.v[this.receiver.v];
        void this.act('webrtc', '/api/cbc/svc/webrtc/pipeline/start', { domain_path: this.receiver.domains[this.receiver.domainIndex]?.path, video_flow_uuid: idOf(videoFlow), audio_flow_uuid: idOf(kinds.a[this.receiver.a]),
          ancillary_flow_uuid: idOf(kinds.x[this.receiver.x]), encoder: videoFlow ? { tune: 4, speed_preset: 2, bitrate: 10000, key_int_max: 30, intra_refresh: false } : null, use_mediamtx: true });
        return;
      }
      case 'wr-stop': void this.act('webrtc', '/api/cbc/svc/webrtc/pipeline/stop', {}); return;
    }
  }

  /** PANIC OFF: stops every application that plays, whatever state the Tap last gave. Why: user, 2026-12-11: "panic off also needed". */
  private async panic(): Promise<void> {
    const which = ['generator', 'player'] as const;
    const results = await Promise.allSettled(which.map((service) => tapCall('/api/cbc/pipeline/stop', { service })));
    const bad = results.map((result, resultIndex) => (result.status === 'rejected' && this.up(which[resultIndex]) ? `${which[resultIndex]}: ${(result.reason as Error).message}` : '')).filter(Boolean);
    this.note.generator = bad.length ? `PANIC: ${bad.join(' · ')}` : '';
    void this.poll();
  }

  /** Draws the four faces from the state. Why: each poll and each local change. */
  private render(): void {
    const tapStatus = this.status, online = !!tapStatus?.online, running = !!tapStatus?.running;
    for (const [applicationName] of APPS) {
      const face = this.faces.get(applicationName)!, up = this.up(applicationName);
      setLamp(face, 'up', up, up ? 'UP: it answers' : 'UP: it does not answer');
      face.querySelector<HTMLButtonElement>('[data-cbc-open]')!.disabled = !up;
    }
    // TEST GENERATOR
    const generator = this.faces.get('generator')!, stack = tapStatus?.stack ?? {}, any = APPS.some(([applicationName]) => this.up(applicationName)), busy = stack.state === 'starting' || stack.state === 'stopping';
    setLamp(generator, 'run', running);
    setKey(generator.querySelector('[data-cbc="power"]'), any, !!tapStatus && !busy);
    setKey(generator.querySelector('[data-cbc="run"]'), running, online);
    for (const kind of ['audio', 'video']) {
      const current = tapStatus?.[`${kind}_pattern`] ?? '';
      setScreen(generator, kind, current || '-', null, 'blue');
      setRing(generator, kind, online && this.pats(kind).length > 0);
    }
    generator.querySelectorAll<HTMLButtonElement>('[data-cbc-level]').forEach((button) => setKey(button, !!tapStatus && Number(tapStatus.level_db) === +button.dataset.cbcLevel!, online));
    generator.querySelectorAll<HTMLButtonElement>('[data-cbc-flow]').forEach((button) => {
      const id = tapStatus?.flows?.[button.dataset.cbcFlow!], flowText = id ? (typeof id === 'string' ? id : JSON.stringify(id)) : '';
      button.disabled = !flowText;
      button.title = flowText ? `${button.dataset.cbcFlow}: ${flowText} (click: copy)` : `${button.dataset.cbcFlow}: no flow`;
    });
    const last = (stack.log ?? []).slice(-1)[0] ?? '';
    // The lamps tell UP and RUN; the screen tells what they cannot: the picture format, or what POWER does.
    const generatorNote = busy ? (last || stack.state) : stack.state === 'error' || !tapStatus ? '' : online ? `${tapStatus.resolution ?? ''} ${tapStatus.framerate ?? ''}`.trim() : 'PRESS POWER';
    const generatorAlarm = stack.state === 'error' ? `POWER FAILED: ${last}` : !tapStatus ? 'NO TAP' : this.note.generator;
    setScreen(generator, 'note', generatorNote, generatorAlarm || null, 'blue');
    // FILE PLAYER
    const playerFace = this.faces.get('player')!, player = this.player, playerRunning = !!player.status?.running, playerUp = this.up('player'), playerIdle = playerUp && !playerRunning;
    const domain = player.domains[player.domainIndex], file = player.files[player.fileIndex];
    setLamp(playerFace, 'run', playerRunning);
    setScreen(playerFace, 'pl-d', domain ? domain.label || domain.path : '-', null, 'blue'); setRing(playerFace, 'pl-d', playerIdle && player.domains.length > 1);
    setScreen(playerFace, 'pl-f', file || 'NO FILES', null, 'blue'); setRing(playerFace, 'pl-f', playerIdle && player.files.length > 1);
    const probe = player.error ? '' : !player.probe ? (player.files.length ? 'READING' : 'NO MEDIA') : (player.probe.streams ?? []).map((stream: any) => (stream.type === 'video' ? `V ${stream.codec}` : `A ${stream.channels}CH`)).join(' ') || 'NOTHING';
    // A fault of the player (a refused command, a file it cannot read) shows on its MEDIA screen.
    const playerAlarm = this.note.player || (player.error ? `CAN'T READ: ${player.error}` : '');
    setScreen(playerFace, 'probe', playerRunning ? `PLAYING ${player.status.file ?? ''}` : probe, playerAlarm || null, 'blue');
    setKey(playerFace.querySelector('[data-cbc="pl-start"]'), playerRunning, playerIdle && !!player.probe && !!domain && (player.probe.has_video || player.probe.has_audio));
    setKey(playerFace.querySelector('[data-cbc="pl-refresh"]'), false, playerIdle);
    setKey(playerFace.querySelector('[data-cbc="pl-stop"]'), false, playerUp && playerRunning);
    // WEBRTC RECEIVER
    const receiverFace = this.faces.get('webrtc')!, receiver = this.receiver, receiverRunning = !!receiver.status?.running, receiverUp = this.up('webrtc'), receiverIdle = receiverUp && !receiverRunning, kinds = this.kinds();
    const receiverDomain = receiver.domains[receiver.domainIndex];
    setLamp(receiverFace, 'run', receiverRunning);
    // A fault of the receiver shows on its DOMAIN screen.
    setScreen(receiverFace, 'wr-d', receiverDomain ? receiverDomain.label || receiverDomain.path : '-', this.note.webrtc || receiver.status?.error || null, 'blue'); setRing(receiverFace, 'wr-d', receiverIdle && receiver.domains.length > 1);
    setScreen(receiverFace, 'wr-v', flowName(kinds.v[receiver.v], 'NONE'), null, 'blue'); setRing(receiverFace, 'wr-v', receiverIdle && kinds.v.length > 1);
    setScreen(receiverFace, 'wr-a', flowName(kinds.a[receiver.a], 'NONE'), null, 'blue'); setRing(receiverFace, 'wr-a', receiverIdle && kinds.a.length > 1);
    // ANC (Ancillary data) only when the domain carries any (the old /CBC page did the same).
    receiverFace.querySelector<HTMLElement>('[data-wr-anc]')!.style.display = kinds.x.length > 1 ? 'contents' : 'none';
    setScreen(receiverFace, 'wr-x', flowName(kinds.x[receiver.x], 'NONE'), null, 'blue'); setRing(receiverFace, 'wr-x', receiverIdle && kinds.x.length > 1);
    setKey(receiverFace.querySelector('[data-cbc="wr-scan"]'), false, receiverIdle);
    setKey(receiverFace.querySelector('[data-cbc="wr-refresh"]'), false, receiverIdle && !!receiverDomain);
    setKey(receiverFace.querySelector('[data-cbc="wr-start"]'), receiverRunning, receiverIdle && !!(receiver.v || receiver.a || receiver.x));
    setKey(receiverFace.querySelector('[data-cbc="wr-stop"]'), false, receiverUp && receiverRunning);
    // `MXL INFO`
    // `MXL INFO`: the MXL domains of the test set, as the receiver found them (its own page has the rest).
    const informationFace = this.faces.get('info')!, domainCount = this.receiver.domains.length;
    setScreen(informationFace, 'info', this.up('info') && domainCount ? `${domainCount} DOMAINS` : '-', null, 'blue');
  }
}

