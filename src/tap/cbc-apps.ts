/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CBC (Canadian Broadcasting Corporation) / Radio-Canada MXL (Media eXchange Layer) test set in the CBC rack: one red face for each application of the test stack (TEST
 * GENERATOR, FILE PLAYER, WEBRTC (Web Real-Time Communication) RECEIVER, MXL INFO), driven only by the Tap's /api/cbc routes.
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
const POLL_MS = 2000;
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
const patName = (p: any): string => (typeof p === 'string' ? p : (p && (p.name || p.id || p.label)) || String(p));
/** Gives the role of an MXL flow from its group hint ("…:video"). Why: the receiver sorts the flows by kind. */
const role = (f: any): string => (String(f.flow_grouphint || '').split(':').slice(1).join(':') || '').toLowerCase();
/** Gives the name of a flow, or `none`. */
const flowName = (f: any, none: string): string => (f ? f.flow_label || f.description || f.flow_uuid : none);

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
      <div class="wbs-mod-grp" data-title="LEVEL dBFS"><div class="wbs-keys" style="--wbs-keys:4">${LEVELS.map((d) =>
        `<button type="button" class="wbs-key" data-cbc-level="${d}" aria-pressed="false">${d}</button>`).join('')}</div></div>
      <div class="wbs-mod-grp" data-title="FLOWS"><div class="wbs-keys" style="--wbs-keys:3">${FLOW_KEYS.map((k) =>
        `<button type="button" class="wbs-key" data-cbc-flow="${k}" title="${k}: no flow">${k.toUpperCase().replace('AUDIO', 'AUD ')}</button>`).join('')}</div></div>`;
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
  private st: any = null;
  /** The player's choices: domains, files, the picked ones, the probe of the file, its status. */
  private pl = { domains: [] as any[], d: 0, files: [] as string[], f: 0, probe: null as any, err: '', status: null as any };
  /** The receiver's choices: domains, flows, the picked ones (0 = none), its status. */
  private wr = { domains: [] as any[], d: 0, flows: [] as any[], v: 0, a: 0, x: 0, status: null as any };
  /** The last command's fault, by face ('' = none). */
  private note: Record<App, string> = { generator: '', player: '', webrtc: '', info: '' };
  /** The faces, by application. */
  private faces = new Map<App, HTMLElement>();

  /** Draws the four faces into `el`, connects the keys and polls while one of them shows. Why: the host makes one. */
  constructor(el: HTMLElement) {
    el.insertAdjacentHTML('beforeend', APPS.map(([n, p, l]) => appFace(n, p, l)).join(''));
    const timer = new ShownTimer(POLL_MS, () => void this.poll());
    for (const [n] of APPS) { const f = el.querySelector<HTMLElement>(`[data-app="${n}"]`)!; this.faces.set(n, f); timer.watch(f); }
    el.addEventListener('click', (e) => this.click(e));
    this.render();
  }

  /** True when application `n` answers. */
  private up(n: App): boolean { return !!this.st?.services?.[n]?.up; }
  /** Gives the patterns of the generator for `k` (audio or video). */
  private pats(k: string): string[] { return (this.st?.patterns?.[k] ?? []).map(patName); }
  /** Calls a service of the test stack through the Tap (/api/cbc/svc/<name>/<path>). */
  private svc(name: string, path: string, body?: unknown): Promise<any> { return tapCall(`/api/cbc/svc/${name}${path}`, body); }

  /** Gives the receiver's flows by kind, none first; a flow that names no kind is audio (the Ward-Beck test signals). */
  private kinds(): { v: any[]; a: any[]; x: any[] } {
    const fl = this.wr.flows, v = fl.filter((f) => role(f).includes('video')), x = fl.filter((f) => role(f).includes('ancillary'));
    return { v: [null, ...v], a: [null, ...fl.filter((f) => !v.includes(f) && !x.includes(f))], x: [null, ...x] };
  }

  /** Runs a command; a failure goes on the face's note screen. Then it reads again. Why: every key of the faces. */
  private async act(face: App, path: string, body: unknown): Promise<void> {
    this.note[face] = '';
    try { await tapCall(path, body); } catch (e) { this.note[face] = (e as Error).message; }
    void this.poll();
  }

  /** Reads the test set's status, and the player's and receiver's own status when they are up. Why: the poll. */
  private async poll(): Promise<void> {
    try { this.st = await tapCall('/api/cbc/status'); } catch { this.st = null; }
    const was = { p: !!this.pl.status, w: !!this.wr.status };
    this.pl.status = this.up('player') ? await this.svc('player', '/pipeline/status').catch(() => null) : null;
    this.wr.status = this.up('webrtc') ? await this.svc('webrtc', '/pipeline/status').catch(() => null) : null;
    // An application that came up: read its choices once.
    if (this.pl.status && !was.p) void this.plDomains();
    if (this.wr.status && !was.w) void this.wrDomains(false);
    this.render();
  }

  /** Reads the player's domains and files. */
  private async plDomains(): Promise<void> {
    try { this.pl.domains = (await this.svc('player', '/domains')).domains ?? []; } catch { this.pl.domains = []; }
    await this.plFiles();
  }
  /** Reads the player's media files, then probes the picked one. */
  private async plFiles(): Promise<void> {
    try { this.pl.files = ((await this.svc('player', '/files')).files ?? []).filter((n: string) => MEDIA.test(n)); } catch { this.pl.files = []; }
    this.pl.f = Math.min(this.pl.f, Math.max(0, this.pl.files.length - 1));
    await this.plProbe();
  }
  /** Reads what the picked file holds (video, audio). */
  private async plProbe(): Promise<void> {
    const file = this.pl.files[this.pl.f];
    this.pl.probe = null; this.pl.err = '';
    if (file) try { this.pl.probe = await this.svc('player', `/files/probe?path=${encodeURIComponent(file)}`); } catch (e) { this.pl.err = (e as Error).message; }
    this.render();
  }
  /** Reads the receiver's domains (`scan`: look for them again), then the flows of the picked one. */
  private async wrDomains(scan: boolean): Promise<void> {
    try { this.wr.domains = (await (scan ? this.svc('webrtc', '/get-domains', {}) : this.svc('webrtc', '/domains'))) ?? []; } catch { this.wr.domains = []; }
    this.wr.d = Math.min(this.wr.d, Math.max(0, this.wr.domains.length - 1));
    await this.wrFlows();
  }
  /** Reads the flows of the receiver's picked domain. */
  private async wrFlows(): Promise<void> {
    const d = this.wr.domains[this.wr.d];
    try { this.wr.flows = d ? (await this.svc('webrtc', `/scan-domain?domain_path=${encodeURIComponent(d.path)}`)) ?? [] : []; } catch { this.wr.flows = []; }
    this.wr.v = this.wr.a = this.wr.x = 0;
    this.render();
  }

  /** Does what a key asks. Why: one listener for the four faces. */
  private click(e: Event): void {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    const d = b.dataset, st = this.st;
    if (d.cbcOpen) { window.open(appUrl(+d.cbcOpen), '_blank', 'noopener'); return; }
    if (d.cbcLevel) { void this.act('generator', '/api/cbc/audio_level', { level_db: +d.cbcLevel }); return; }
    if (d.cbcFlow) { const id = st?.flows?.[d.cbcFlow]; if (id) copy(typeof id === 'string' ? id : JSON.stringify(id)); return; }
    if (d.ring) {
      const dir = +d.d!, k = this.kinds();
      if (d.ring === 'audio' || d.ring === 'video') {
        const list = this.pats(d.ring), i = list.indexOf(st?.[`${d.ring}_pattern`]);
        void this.act('generator', '/api/cbc/pattern', { target: d.ring, pattern: list[step(list.length, i, dir)] });
      } else if (d.ring === 'pl-d') { this.pl.d = step(this.pl.domains.length, this.pl.d, dir); this.render(); }
      else if (d.ring === 'pl-f') { this.pl.f = step(this.pl.files.length, this.pl.f, dir); void this.plProbe(); }
      else if (d.ring === 'wr-d') { this.wr.d = step(this.wr.domains.length, this.wr.d, dir); void this.wrFlows(); }
      else { const key = d.ring.slice(3) as 'v' | 'a' | 'x'; this.wr[key] = step(k[key].length, this.wr[key], dir); this.render(); }
      return;
    }
    switch (d.cbc) {
      case 'power': {
        const on = !APPS.some(([n]) => this.up(n));
        this.note.generator = '';
        void this.act('generator', '/api/cbc/stack', { power: on });
        return;
      }
      case 'run': void this.act('generator', st?.running ? '/api/cbc/pipeline/stop' : '/api/cbc/pipeline/start', {}); return;
      case 'panic': void this.panic(); return;
      case 'pl-refresh': void this.plFiles(); return;
      case 'pl-start': {
        const p = this.pl.probe ?? {};
        void this.act('player', '/api/cbc/pipeline/start', { service: 'player', domain: this.pl.domains[this.pl.d]?.path, file: this.pl.files[this.pl.f], grouphint: 'Clip-Player',
          video: { active: !!p.has_video, description: 'video-out-1', label: 'clip-player-video' },
          audio: { active: !!p.has_audio, description: 'audio-out-1', label: 'clip-player-audio' } });
        return;
      }
      case 'pl-stop': void this.act('player', '/api/cbc/pipeline/stop', { service: 'player' }); return;
      case 'wr-scan': void this.wrDomains(true); return;
      case 'wr-refresh': void this.wrFlows(); return;
      case 'wr-start': {
        const k = this.kinds(), id = (f: any) => (f ? f.flow_uuid : null), v = k.v[this.wr.v];
        void this.act('webrtc', '/api/cbc/svc/webrtc/pipeline/start', { domain_path: this.wr.domains[this.wr.d]?.path, video_flow_uuid: id(v), audio_flow_uuid: id(k.a[this.wr.a]),
          ancillary_flow_uuid: id(k.x[this.wr.x]), encoder: v ? { tune: 4, speed_preset: 2, bitrate: 10000, key_int_max: 30, intra_refresh: false } : null, use_mediamtx: true });
        return;
      }
      case 'wr-stop': void this.act('webrtc', '/api/cbc/svc/webrtc/pipeline/stop', {}); return;
    }
  }

  /** PANIC OFF: stops every application that plays, whatever state the Tap last gave. Why: user, 2026-12-11: "panic off also needed". */
  private async panic(): Promise<void> {
    const which = ['generator', 'player'] as const;
    const r = await Promise.allSettled(which.map((service) => tapCall('/api/cbc/pipeline/stop', { service })));
    const bad = r.map((x, i) => (x.status === 'rejected' && this.up(which[i]) ? `${which[i]}: ${(x.reason as Error).message}` : '')).filter(Boolean);
    this.note.generator = bad.length ? `PANIC: ${bad.join(' · ')}` : '';
    void this.poll();
  }

  /** Draws the four faces from the state. Why: each poll and each local change. */
  private render(): void {
    const st = this.st, online = !!st?.online, running = !!st?.running;
    for (const [n] of APPS) {
      const f = this.faces.get(n)!, up = this.up(n);
      setLamp(f, 'up', up, up ? 'UP: it answers' : 'UP: it does not answer');
      f.querySelector<HTMLButtonElement>('[data-cbc-open]')!.disabled = !up;
    }
    // TEST GENERATOR
    const g = this.faces.get('generator')!, sk = st?.stack ?? {}, any = APPS.some(([n]) => this.up(n)), busy = sk.state === 'starting' || sk.state === 'stopping';
    setLamp(g, 'run', running);
    setKey(g.querySelector('[data-cbc="power"]'), any, !!st && !busy);
    setKey(g.querySelector('[data-cbc="run"]'), running, online);
    for (const k of ['audio', 'video']) {
      const cur = st?.[`${k}_pattern`] ?? '';
      setScreen(g, k, cur || '-', null, 'blue');
      setRing(g, k, online && this.pats(k).length > 0);
    }
    g.querySelectorAll<HTMLButtonElement>('[data-cbc-level]').forEach((b) => setKey(b, !!st && Number(st.level_db) === +b.dataset.cbcLevel!, online));
    g.querySelectorAll<HTMLButtonElement>('[data-cbc-flow]').forEach((b) => {
      const id = st?.flows?.[b.dataset.cbcFlow!], v = id ? (typeof id === 'string' ? id : JSON.stringify(id)) : '';
      b.disabled = !v;
      b.title = v ? `${b.dataset.cbcFlow}: ${v} (click: copy)` : `${b.dataset.cbcFlow}: no flow`;
    });
    const last = (sk.log ?? []).slice(-1)[0] ?? '';
    // The lamps tell UP and RUN; the screen tells what they cannot: the picture format, or what POWER does.
    const gNote = busy ? (last || sk.state) : sk.state === 'error' || !st ? '' : online ? `${st.resolution ?? ''} ${st.framerate ?? ''}`.trim() : 'PRESS POWER';
    const gAlarm = sk.state === 'error' ? `POWER FAILED: ${last}` : !st ? 'NO TAP' : this.note.generator;
    setScreen(g, 'note', gNote, gAlarm || null, 'blue');
    // FILE PLAYER
    const p = this.faces.get('player')!, pl = this.pl, pRun = !!pl.status?.running, pUp = this.up('player'), pIdle = pUp && !pRun;
    const dom = pl.domains[pl.d], file = pl.files[pl.f];
    setLamp(p, 'run', pRun);
    setScreen(p, 'pl-d', dom ? dom.label || dom.path : '-', null, 'blue'); setRing(p, 'pl-d', pIdle && pl.domains.length > 1);
    setScreen(p, 'pl-f', file || 'NO FILES', null, 'blue'); setRing(p, 'pl-f', pIdle && pl.files.length > 1);
    const probe = pl.err ? '' : !pl.probe ? (pl.files.length ? 'READING' : 'NO MEDIA') : (pl.probe.streams ?? []).map((x: any) => (x.type === 'video' ? `V ${x.codec}` : `A ${x.channels}CH`)).join(' ') || 'NOTHING';
    // A fault of the player (a refused command, a file it cannot read) shows on its MEDIA screen.
    const pAlarm = this.note.player || (pl.err ? `CAN'T READ: ${pl.err}` : '');
    setScreen(p, 'probe', pRun ? `PLAYING ${pl.status.file ?? ''}` : probe, pAlarm || null, 'blue');
    setKey(p.querySelector('[data-cbc="pl-start"]'), pRun, pIdle && !!pl.probe && !!dom && (pl.probe.has_video || pl.probe.has_audio));
    setKey(p.querySelector('[data-cbc="pl-refresh"]'), false, pIdle);
    setKey(p.querySelector('[data-cbc="pl-stop"]'), false, pUp && pRun);
    // WEBRTC RECEIVER
    const w = this.faces.get('webrtc')!, wr = this.wr, wRun = !!wr.status?.running, wUp = this.up('webrtc'), wIdle = wUp && !wRun, k = this.kinds();
    const wd = wr.domains[wr.d];
    setLamp(w, 'run', wRun);
    // A fault of the receiver shows on its DOMAIN screen.
    setScreen(w, 'wr-d', wd ? wd.label || wd.path : '-', this.note.webrtc || wr.status?.error || null, 'blue'); setRing(w, 'wr-d', wIdle && wr.domains.length > 1);
    setScreen(w, 'wr-v', flowName(k.v[wr.v], 'NONE'), null, 'blue'); setRing(w, 'wr-v', wIdle && k.v.length > 1);
    setScreen(w, 'wr-a', flowName(k.a[wr.a], 'NONE'), null, 'blue'); setRing(w, 'wr-a', wIdle && k.a.length > 1);
    // ANC (Ancillary data) only when the domain carries any (the old /CBC page did the same).
    w.querySelector<HTMLElement>('[data-wr-anc]')!.style.display = k.x.length > 1 ? 'contents' : 'none';
    setScreen(w, 'wr-x', flowName(k.x[wr.x], 'NONE'), null, 'blue'); setRing(w, 'wr-x', wIdle && k.x.length > 1);
    setKey(w.querySelector('[data-cbc="wr-scan"]'), false, wIdle);
    setKey(w.querySelector('[data-cbc="wr-refresh"]'), false, wIdle && !!wd);
    setKey(w.querySelector('[data-cbc="wr-start"]'), wRun, wIdle && !!(wr.v || wr.a || wr.x));
    setKey(w.querySelector('[data-cbc="wr-stop"]'), false, wUp && wRun);
    // MXL INFO
    // MXL INFO: the MXL domains of the test set, as the receiver found them (its own page has the rest).
    const i = this.faces.get('info')!, doms = this.wr.domains.length;
    setScreen(i, 'info', this.up('info') && doms ? `${doms} DOMAINS` : '-', null, 'blue');
  }
}

