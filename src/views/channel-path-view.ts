/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * `CH PATH` (CONSOLE → `CH PATH`): one channel in a bucket by itself, its whole signal path as a rack of the real module
 * faces in signal order, read hop by hop from the SDP (Session Description Protocol) texts of the Tap (channel-path.ts).
 *
 * Why: user, 2026-12-20: "clicking a single digit should bring up that channel in a bucket by itself", "so selecting
 * 1. open up the WHOLE signal path based on the SDP", and a rack of the real modules. A channel number on the M526
 * CHANNEL STATUS glass (SUB MODULE - Status.WBSps.ca/web/m526.ts) opens it; BACK on its first plate, Escape or any footer key goes
 * back (src/app/lower-unit-switcher.ts keeps the bucket that showed before).
 *
 * - The faces are the modules' own renderers: the M470F of the channel (faderModuleHtml), the M473 sub-groups (m473Html) and
 *   the M479 `AUX` masters (m479Html) that the hops name, the console equaliser that an insert hop names (its InsertRack
 *   face). They show live (the strip's meters, its fader, the groups' meters), but they are read only here: a click on
 *   one opens the bucket where it is worked (its FADERS bank, SUMMING, its `EQ` bank).
 * - A hop of a flow that has no face of its own in the XTM (a receiver, a placement zone, a transmitter) is a plate:
 *   the model or the application that its SDP names, its name, the words of its hop and its level from the Tap's map.
 * - A hop that no SDP tells is a yellow `NO SDP` plate with the reason: nothing is drawn in its place.
 *
 * Reads (GET only): /api/graph and /api/aes67 every 2 seconds while shown, /api/faders through faders.ts.
 * Used by: src/app.ts (mountLazy, #channelPathStage). Style: css/components/channel-path.css.
 */

import { patchRack } from '../modules/rack-patch';
import { module } from '../modules/wbs-module';
import { shownEvery, shownFrames, isShown, onShown } from '../modules/visible-loop';
import { installPgDefinitions } from '../modules/pg-fader';
import { moveDial, SQVU_DEFINITIONS } from '../modules/square-vu';
import { InsertRack } from '../modules/insert-rack';
import { tapBase } from '../core/tap-base';
import { DOMAIN_SHAPES, domainSvg } from '../core/domains';
import { dotName, twoLines, type DotColour } from './xtm/lib/dot-name';
import { openDotMenu, openSelectList } from './xtm/lib/dot-select';
import { flowOptions, heldOption } from '../modules/flow-options';
import { pathStory } from './channel-path-story';
import { viewOfName } from '../app/lower-unit-switcher';
import { faders, CHANNELS } from '../../SUB MODULE - Faders.WBSps.ca/web/faders';
import { setShownSource, shownFlow } from '../../SUB MODULE - Faders.WBSps.ca/web/second-input';
import { faderModuleHtml, chName } from '../../SUB MODULE - Faders.WBSps.ca/web/M470F';
import { m473Html, m479Html } from '../../SUB MODULE - Faders.WBSps.ca/web/summing';
import { StripMeters, toneOf, type StripTone } from '../../SUB MODULE - Faders.WBSps.ca/web/strip-meter';
import { CONSOLE_EQUALISER_FACES } from '../../SUB MODULE - Faders.WBSps.ca/web/console-inserts';
import { PATH_CHANNEL_KEY } from './channel-path-key';
import type { SignalType } from '../core/signal-types';
import { channelPath, flowSignalType, sdpAddress, type PathGraph, type PathHop, type Sender, type PathStrip } from './channel-path';
import { escapeMarkup } from '../core/escape-markup';

/** Gives the state words of a transmitter. Why: a transmitter that is on can send silence, or nothing at all (Ward-Beck-Audio-Tap#123). */
function senderWords(sender: Sender): string {
  if (!sender.running) return 'STOPPED';
  if (sender.blocked) return 'ON · NOT SENDING';
  return sender.idle ? 'SENDING SILENCE' : 'SENDING';
}

/** The words under each role, at the foot of a plate. */
const ROLE_WORDS: Record<PathHop['role'], string> = { source: 'SOURCE', insert: 'INSERT', fader: 'FADER', bus: 'BUS', group: 'SUB GROUP', output: 'OUTPUT' };
/** The columns of a plate's dot screen. */
const PLATE_COLUMNS = 8;
/** The channels in a bank of the console (Channels.WBSps.ca BANK). */
const BANK_WIDTH = 8;

/** Reads the channel whose path to show (the switcher writes it at each M526 click), channel 1 before any. */
function savedChannel(): number {
  try { const saved = Math.round(+(localStorage.getItem(PATH_CHANNEL_KEY) ?? '')); return saved >= 1 && saved <= CHANNELS ? saved : 1; } catch { return 1; }
}

/** Gives a name on two dot screens of PLATE_COLUMNS, without the brand and the model before it ("M477 ARENA MAINS": ARENA / MAINS), in the colour of its type of signal. */
const plateName = (text: string, colour: DotColour, signalType?: SignalType): string => {
  const [first, second] = twoLines(text.replace(/^Ward-Beck\s+/i, '').replace(/^M\d{3}[A-Z]?\s+/, '').toUpperCase(), PLATE_COLUMNS);
  return `<div class="cp-name">${dotName(first, PLATE_COLUMNS, '', colour, signalType)}${dotName(second, PLATE_COLUMNS, '', colour, signalType)}</div>`;
};

/** Gives a face with `inert` on its opening tag: shown live, not worked here. Why: its own bucket works it (the click opens it). */
const readOnly = (faceHtml: string): string => faceHtml.replace(/^(\s*<\w+)/, '$1 inert');

/** Gives a level in dBFS (decibels relative to full scale) as 0 … 1 of a meter: −60 at the foot, 0 at the top. */
const meterShare = (decibels: number | undefined): number => Math.max(0, Math.min(1, ((decibels ?? -120) + 60) / 60));

/** The view of `CH PATH`. Why: the XTM (Ward-Beck XTM console) mounts one view for its stage. */
export class ChannelPathView {
  /** The channel shown. */
  private channel = savedChannel();
  /** The last answers of the Tap (null: no answer yet, or none). */
  private graph: PathGraph | null = null;
  private senders: Sender[] = [];
  /** True once the Tap has answered GET /api/graph or failed to. */
  private asked = false;
  /** The HTML (HyperText Markup Language) of the last build. */
  private built = '';
  /** A build was asked for while the bucket was hidden. */
  private owed = false;
  /** The hops of the last build, in the order of their pieces. */
  private hops: PathHop[] = [];
  /** The hidden picker behind the source browser (right click on a SOURCE piece). */
  private sourcePicker: HTMLSelectElement | null = null;
  /** The meters of the faces, each with where its levels come from. */
  private meterSets: { meters: StripMeters; levels: (key: string) => number[] | null; tone: (key: string) => StripTone | null }[] = [];
  /** The ids of the console equaliser faces. */
  private readonly equaliserIds = new Set(CONSOLE_EQUALISER_FACES.map((face) => face.id));

  constructor(private element: HTMLElement) {}

  /**
   * Connects the view: the channel picked, the Tap's answers, the clicks and the meters.
   * Why: user, 2026-12-20: "clicking a single digit should bring up that channel in a bucket by itself".
   */
  build(): this {
    window.addEventListener('xtm-channel-path-for', (pathEvent) => {
      const channel = Math.round(+((pathEvent as CustomEvent).detail?.channel ?? 0));
      if (channel >= 1 && channel <= CHANNELS && channel !== this.channel) { this.channel = channel; this.render(); }
    });
    faders.onChange(() => this.render());
    faders.watch(this.element);
    shownEvery(this.element, 2000, () => void this.poll());
    onShown(this.element, (shown) => { if (shown) { this.channel = savedChannel(); void this.poll(); if (this.owed) this.render(); } });
    this.element.addEventListener('click', (clickEvent) => this.click(clickEvent));
    this.element.addEventListener('contextmenu', (menuEvent) => this.browseSource(menuEvent));
    this.element.addEventListener('keydown', (keyEvent) => {
      const screen = (keyEvent.target as HTMLElement).closest<HTMLElement>('[data-cp-channels]');
      if (screen && (keyEvent.key === 'Enter' || keyEvent.key === ' ')) { keyEvent.preventDefault(); this.pickChannel(screen); }
    });
    shownFrames(this.element, () => this.paintMeters());
    void this.poll();
    this.render();
    return this;
  }

  /**
   * Reads the Tap's map of hops and its transmitters' SDPs (GET only), then draws again.
   * Why: user, 2026-12-20: "open up the WHOLE signal path based on the SDP".
   */
  private async poll(): Promise<void> {
    const base = tapBase();
    const read = async (path: string): Promise<unknown> => { const response = await fetch(`${base}${path}`, { cache: 'no-store' }); if (!response.ok) throw new Error(`${path}: ${response.status}`); return response.json(); };
    const [graph, transmitters] = await Promise.allSettled([read('/api/graph'), read('/api/aes67')]);
    this.graph = graph.status === 'fulfilled' && Array.isArray((graph.value as PathGraph)?.nodes) ? graph.value as PathGraph : null;
    this.senders = transmitters.status === 'fulfilled' && Array.isArray((transmitters.value as { transmitters?: Sender[] })?.transmitters) ? (transmitters.value as { transmitters: Sender[] }).transmitters : [];
    this.asked = true;
    this.render();
  }

  /**
   * Handles a click: BACK goes back to the bucket before; a face opens the bucket where it is worked.
   * Why: user, 2026-12-20: a way back must return to the previous bucket; the faces here are read only.
   */
  private click(clickEvent: Event): void {
    const target = clickEvent.target as HTMLElement;
    const channelScreen = target.closest<HTMLElement>('[data-cp-channels]');
    if (channelScreen) { clickEvent.stopPropagation(); this.pickChannel(channelScreen); return; }
    if (target.closest('[data-cp-sdp]')) { clickEvent.stopPropagation(); this.tellStory(); return; }
    if (target.closest('[data-cp-back]')) { clickEvent.stopPropagation(); window.dispatchEvent(new CustomEvent('xtm-channel-path-back')); return; }
    // the model number on a face's top opens its circuit board, as in every bucket (tools/check-module-pcb.mjs)
    if (target.closest('.wbs-mod-top, .dv-m498-top')) return;
    const piece = target.closest<HTMLElement>('[data-cp-go]');
    if (!piece) return;
    clickEvent.stopPropagation();
    const bank = piece.dataset.cpBank === undefined ? undefined : +piece.dataset.cpBank;
    window.dispatchEvent(new CustomEvent('xtm-rack-swap', { detail: { from: 'channelpath', to: piece.dataset.cpGo, page: bank ?? 0, ...(bank === undefined ? {} : { bank }) } }));
  }

  /**
   * Opens the list of the channels; a pick shows that channel's path.
   * Why: user, 2026-12-29: "i should be able to choose from the channel browser".
   */
  private pickChannel(screen: HTMLElement): void {
    const choices = Array.from({ length: CHANNELS }, (_, index) => {
      const number = index + 1, first = index - (index % BANK_WIDTH) + 1;
      return { value: String(number), label: `CH ${number}${faders.online ? ` · ${chName(number)}` : ''}`, group: `CH ${first} – ${first + BANK_WIDTH - 1}` };
    });
    openDotMenu(screen, choices, String(this.channel), (value) => {
      this.channel = +value;
      try { localStorage.setItem(PATH_CHANNEL_KEY, value); } catch { /* the choice is not kept */ }
      this.render();
    }, undefined, 'channel');
  }

  /**
   * A right click on a SOURCE piece opens the browser of flows; a pick patches that flow into the channel.
   * Why: user, 2026-12-29: "if I right click the source button, I want the browser to come up".
   */
  private browseSource(menuEvent: Event): void {
    const piece = (menuEvent.target as HTMLElement).closest<HTMLElement>('.cp-piece');
    if (!piece || !faders.online) return;
    // the first piece is the head plate; the pieces after it are the hops
    const index = [...(piece.parentElement?.children ?? [])].indexOf(piece);
    if (this.hops[index - 1]?.role !== 'source') return;
    menuEvent.preventDefault();
    this.sourcePicker?.remove();
    const select = document.createElement('select');
    // The window shows the input that the strip hears (IN 1 / IN 2 on its face, XTM #429), and changes that input.
    const current = shownFlow(faders.ch(this.channel)) ?? '';
    const { options } = flowOptions('faders-ch', () => false, current, { title: (flow) => `${flow.domain} · ${flow.channels} ch · ${flow.id}` });
    select.hidden = true;
    select.dataset.opts = 'faders-ch';
    select.dataset.mfCh = String(this.channel);
    // a source that is gone stays in the list, so that the list cannot erase it (XTM issue 444)
    const held = heldOption('channel-path', current, faders.ch(this.channel).label, 16, 1);
    select.innerHTML = `<option value="">CH ${this.channel} —</option>${held.option}${options}`;
    select.value = current;
    const channel = this.channel;
    select.addEventListener('change', () => setShownSource(channel, select.value));
    document.body.appendChild(select);
    this.sourcePicker = select;
    openSelectList(select, piece);
  }

  /**
   * Shows the path in words, hop by hop, with what each hop inherits from the one before.
   * Why: user, 2026-12-29: "i want an SDP button here that explains the flow --- and the signal inheritance".
   */
  private tellStory(): void {
    const dialog = document.createElement('dialog');
    dialog.className = 'cp-story';
    const steps = pathStory(this.channel, this.hops).map((step) => `<li><b>${escapeMarkup(step.name)}</b><i>${escapeMarkup(step.role)}</i><dl>${step.facts.map(([label, text]) => `<dt>${escapeMarkup(label)}</dt><dd>${escapeMarkup(text)}</dd>`).join('')}</dl></li>`).join('');
    dialog.innerHTML = `<header><b>CH ${this.channel} · SDP</b><button type="button" aria-label="close">✕</button></header><p>SDP (Session Description Protocol): the path in signal order. A fact that a hop does not declare itself comes from the hop before.</p><ol>${steps}</ol>`;
    dialog.addEventListener('close', () => dialog.remove());
    // Escape closes this window only: it is not BACK
    dialog.addEventListener('keydown', (keyEvent) => keyEvent.stopPropagation());
    dialog.addEventListener('click', (clickEvent) => { if (clickEvent.target === dialog || (clickEvent.target as Element).closest('button')) dialog.close(); });
    document.body.appendChild(dialog);
    dialog.showModal();
  }

  /** Gives the strip of the channel as the path reads it, or null without the Tap. */
  private strip(): PathStrip | null {
    if (!faders.online) return null;
    const channel = faders.ch(this.channel);
    return { flow: shownFlow(channel) ?? '', on: !!channel.on, m1: !!channel.m1, m2: !!channel.m2, subs: channel.subs.map(Boolean), aux: channel.aux.map((send) => ({ on: send.on, level_db: send.level_db })) };
  }

  /**
   * Draws the head plate and each hop of the path as a piece of the rack. It holds back while the bucket is hidden.
   * Why: user, 2026-12-20: "so selecting 1. open up the WHOLE signal path based on the SDP".
   */
  private render(): void {
    if (!isShown(this.element) && this.built) { this.owed = true; return; }
    this.owed = false;
    installPgDefinitions();
    if (!document.getElementById('sqvu-defs')) document.body.insertAdjacentHTML('beforeend', SQVU_DEFINITIONS);
    const hops = this.asked ? channelPath(this.channel, this.strip(), this.graph, this.senders, this.equaliserIds) : [];
    this.hops = hops;
    const pieces = [this.headHtml(hops), ...hops.map((hop) => this.pieceHtml(hop))];
    const html = `<div class="wbs-bay cp-bay" data-shows-channel="${this.channel}">${pieces.join('')}</div>`;
    if (html === this.built && this.element.querySelector('.cp-bay')) { this.paintPlates(); return; }
    this.built = html;
    patchRack(this.element, html);
    this.freeNames();
    this.mountEqualisers();
    this.bindMeters();
    this.paintPlates();
  }

  /** Gives the first plate: `CH` n, its name, how many hops and gaps, and BACK. Why: the way back (user, 2026-12-20). */
  private headHtml(hops: PathHop[]): string {
    const gaps = hops.filter((hop) => hop.kind === 'gap' && hop.hard).length;
    const name = faders.online ? chName(this.channel) : '';
    const said = !this.asked ? 'READING THE SDPs…' : `${hops.length} HOPS · ${gaps ? `${gaps} WITHOUT SDP` : 'ALL SIGNALLED'}`;
    return module({
      model: 'PATH',
      does: 'SIGNAL PATH',
      className: 'cp-head',
      attributes: { 'aria-label': `CH PATH: channel ${this.channel}`, title: `The signal path of CH ${this.channel}, hop by hop from the Tap's SDPs (GET /api/graph, /api/aes67). BACK or Escape: the bucket before.` },
      body: `<div class="cp-head-screen" data-cp-channels role="button" tabindex="0" aria-haspopup="listbox" title="Pick the channel">${dotName(`CH ${this.channel}`, PLATE_COLUMNS, '', 'green')}${name ? dotName(name, PLATE_COLUMNS, '', 'yellow') : ''}</div><p class="cp-words">${escapeMarkup(said)}</p><p class="cp-words cp-legend">SOURCE → INSERTS → FADER → BUSES · SUB GROUPS → OUTPUTS</p>`,
      groups: [{ columns: 1, keys: [{ label: 'BACK', title: 'BACK: the bucket that showed before (Escape too)', attributes: { 'data-cp-back': '' } }, { label: 'SDP', title: 'SDP (Session Description Protocol): the path in words, and what each hop inherits', attributes: { 'data-cp-sdp': '' } }] }],
    });
  }

  /** Gives one hop as a piece: a module's own face, read only, or a plate. Why: a rack of the real modules (user, 2026-12-20). */
  private pieceHtml(hop: PathHop): string {
    const bankOf = (channel: number) => Math.floor((channel - 1) / BANK_WIDTH);
    switch (hop.kind) {
      case 'fader':
        return `<div class="cp-piece cp-face" data-cp-go="faders" data-cp-bank="${bankOf(hop.channel)}" title="M470F CH ${hop.channel}: click to work it in its FADERS bank">${readOnly(faderModuleHtml(hop.channel, false))}</div>`;
      case 'group':
        return `<div class="cp-piece cp-face" data-cp-go="summing" title="${escapeMarkup(`M473 SUB-GROUP ${hop.group}, named by the hop: ${hop.line}. Click to work it in SUMMING`)}">${readOnly(m473Html(hop.group))}</div>`;
      case 'auxiliary':
        return `<div class="cp-piece cp-face" data-cp-go="summing" title="${escapeMarkup(`M479 AUX ${hop.auxiliaries.join(', ')}: click to work it in SUMMING`)}">${readOnly(m479Html(hop.top))}</div>`;
      case 'equaliser': {
        const channel = CONSOLE_EQUALISER_FACES.findIndex((face) => face.id === hop.moduleId) + 1;
        return `<div class="cp-piece cp-face cp-eq-slot" data-cp-eq="${escapeMarkup(hop.moduleId)}" data-cp-go="consoleeq" data-cp-bank="${bankOf(channel)}" title="${escapeMarkup(`${hop.moduleId}: named by the hop of ${hop.node.id}. Click to work it in its EQ bank`)}"></div>`;
      }
      default:
        return this.plateHtml(hop);
    }
  }

  /** Gives the plate of a hop that has no face of its own in the XTM, a gap, or more hops. Why: every hop shows, none is invented. */
  private plateHtml(hop: Exclude<PathHop, { kind: 'fader' | 'group' | 'auxiliary' | 'equaliser' }>): string {
    if (hop.kind === 'gap') {
      return `<div class="cp-piece cp-plate${hop.hard ? ' cp-gap' : ' cp-state'}" title="${escapeMarkup(hop.why)}">${module({ model: hop.hard ? 'NO SDP' : 'STATE', does: ROLE_WORDS[hop.role], className: 'cp-plate-mod', body: `${dotName(hop.title, PLATE_COLUMNS, '', hop.hard ? 'yellow' : 'red')}<p class="cp-words">${escapeMarkup(hop.why)}</p>` })}</div>`;
    }
    if (hop.kind === 'more') {
      return `<div class="cp-piece cp-plate cp-more" title="${escapeMarkup(`${hop.why}: ${hop.ids.join(', ')}`)}">${module({ model: `+${hop.ids.length}`, does: ROLE_WORDS[hop.role], className: 'cp-plate-mod', body: `${dotName(`+${hop.ids.length} MORE`, PLATE_COLUMNS, '', 'red')}<p class="cp-words">${escapeMarkup(hop.why)}</p><p class="cp-words cp-ids">${escapeMarkup(hop.ids.slice(0, 6).join(' · '))}${hop.ids.length > 6 ? ' …' : ''}</p>` })}</div>`;
    }
    if (hop.kind === 'origin') {
      return `<div class="cp-piece cp-plate cp-origin" title="${escapeMarkup(`Outside the Tap: ${hop.words}`)}">${module({ model: 'ORIGIN', does: ROLE_WORDS.source, className: 'cp-plate-mod', body: `${dotName('RECEIVED', PLATE_COLUMNS, '', 'red', 'input')}<p class="cp-words">${escapeMarkup(hop.words)}</p>` })}</div>`;
    }
    if (hop.kind === 'sender') {
      const { session, address } = sdpAddress(hop.sender.sdp);
      const domain = hop.tags?.domain && DOMAIN_SHAPES[hop.tags.domain] ? hop.tags.domain : '';
      const model = hop.tags?.model || 'AES67';
      const go = viewOfName('mxl') ? ' data-cp-go="mxl"' : '';
      return `<div class="cp-piece cp-plate cp-sender"${go} title="${escapeMarkup(`AES67 transmitter ${hop.sender.flow_id}: its SDP s=${session} c=${address}${hop.tags ? `, a=x-wbs-app ${hop.tags.model} ${hop.tags.name}, a=x-wbs-domain ${hop.tags.domain}` : ', no a=x-wbs-app in its SDP'}. Click: the transmitters`)}">${module({
        model, does: ROLE_WORDS.output, className: 'cp-plate-mod',
        body: `${domain ? `<i class="cp-gem" aria-hidden="true">${domainSvg(domain)}</i>` : ''}${plateName(session || hop.sender.name, domain ? `domain:${domain}` : hop.sender.running ? 'green' : 'red')}<p class="cp-words">SDP ${escapeMarkup(address || 'no address')}</p><p class="cp-words">${senderWords(hop.sender)}${hop.tags ? '' : ' · NO APP TAG'}</p>`,
      })}</div>`;
    }
    // a flow of the Tap and its hop
    const node = hop.node;
    const senderTags = hop.senders.map((sender) => sender.sdp).find((sdp) => /a=x-wbs-app:/.test(sdp ?? ''));
    const app = /^a=x-wbs-app:(\S+)/m.exec(senderTags ?? '')?.[1];
    const domainLine = /^a=x-wbs-domain:(.+)$/m.exec(senderTags ?? '')?.[1]?.trim().toUpperCase() ?? '';
    const domain = DOMAIN_SHAPES[domainLine] ? domainLine : '';
    const steps = (node.steps ?? []).map((step) => step.what);
    // the model that makes the flow: its SDP's application, else the one its last step (the one that makes it) names
    const model = app || /\bM\d{3}[A-Z]?\b/.exec(steps[steps.length - 1] ?? '')?.[0] || (hop.role === 'bus' ? 'BUS' : 'FLOW');
    const words = hop.line ? `CH: ${hop.line}` : steps.slice(0, 2).join(' · ') || (node.idle ? 'IDLE by design' : '');
    const go = viewOfName(model);
    return `<div class="cp-piece cp-plate cp-flow"${go ? ` data-cp-go="${escapeMarkup(go)}"` : ''} title="${escapeMarkup(`${node.id}: ${node.label ?? ''}\n${steps.join('\n')}${node.fault ? `\nFAULT: ${node.fault}` : ''}`)}">${module({
      model, does: ROLE_WORDS[hop.role], className: 'cp-plate-mod',
      body: `${domain ? `<i class="cp-gem" aria-hidden="true">${domainSvg(domain)}</i>` : ''}${plateName(node.label || node.id, node.fault ? 'yellow' : domain ? `domain:${domain}` : 'red', flowSignalType(node.id, hop.role))}<p class="cp-words">${escapeMarkup(words)}</p><p class="cp-words cp-ids">${escapeMarkup(node.id)}</p><div class="cp-meter" data-cp-meter="${escapeMarkup(node.id)}" aria-hidden="true"><i></i></div><p class="cp-words cp-level" data-cp-level="${escapeMarkup(node.id)}"></p>`,
    })}</div>`;
  }

  /**
   * Takes the name (the model number on the top) of each read-only face out of its inert part: the rest of the face stays
   * inert. Why: a hold on the name opens the circuit board, and when the board closes the focus goes back to the name,
   * which an inert name cannot take (tools/check-module-pcb.mjs: "the focus is not on the name").
   */
  private freeNames(): void {
    this.element.querySelectorAll<HTMLElement>('.cp-face > [inert]').forEach((face) => {
      const name = face.querySelector<HTMLElement>('.wbs-mod-top, .dv-m498-top');
      if (!name) return;
      face.inert = false;
      for (let holder: HTMLElement | null = name; holder && holder !== face; holder = holder.parentElement) {
        for (const sibling of holder.parentElement?.children ?? []) if (sibling !== holder && sibling instanceof HTMLElement) sibling.inert = true;
      }
    });
  }

  /** Fills each equaliser piece with its module's own face, once (as the FADERS rack does for a strip turned to its `EQ`). */
  private mountEqualisers(): void {
    this.element.querySelectorAll<HTMLElement>('.cp-eq-slot[data-cp-eq]:not([data-cp-eq-up])').forEach((slot) => {
      const face = CONSOLE_EQUALISER_FACES.find((candidate) => candidate.id === slot.dataset.cpEq);
      if (!face) return;
      slot.dataset.cpEqUp = '1';
      slot.inert = true;
      new InsertRack(slot, [{ ...face, rackBreak: false, after: undefined }], 'CEQ', { seen: this.element }).build();
    });
  }

  /** Finds the meters of the faces: the strip by its channel, each sub-group by its number (one set each: the keys overlap). */
  private bindMeters(): void {
    this.meterSets = [];
    this.element.querySelectorAll<HTMLElement>('.cp-face').forEach((piece) => {
      const meters = new StripMeters();
      meters.bind(piece);
      const group = !!piece.querySelector('.sg-mod:not(.sg-m479)');
      this.meterSets.push({
        meters,
        levels: (key) => (!faders.online ? null : group ? faders.s.groups.find((candidate) => candidate.group === +key)?.dbfs ?? [] : faders.ch(+key).dbfs),
        // the TONE mark of the strip and of each sub-group (issue 403)
        tone: (key) => toneOf(!faders.online ? null : group ? faders.s.groups.find((candidate) => candidate.group === +key) : faders.ch(+key)),
      });
    });
  }

  /** Moves the faces' meters for one frame, and the square VU (Volume Unit) meters of an M479 (−20 dBFS = 0 on the meter, as SUMMING does). */
  private paintMeters(): void {
    for (const { meters, levels, tone } of this.meterSets) meters.paint(levels, tone);
    this.element.querySelectorAll<HTMLElement>('[data-am-vu]').forEach((meter) => {
      const level = faders.online ? faders.s.buses.aux.dbfs[+meter.dataset.amVu!] ?? -120 : -120, needle = meter.querySelector('.ir-vusq-needle');
      if (needle) moveDial(needle, level + 20);
    });
  }

  /** Sets each plate's meter and level from the Tap's map (its peak at the last read). Why: each hop with its meter. */
  private paintPlates(): void {
    const peaks = new Map((this.graph?.nodes ?? []).map((node) => [node.id, node.peak_db]));
    this.element.querySelectorAll<HTMLElement>('[data-cp-meter]').forEach((meter) => {
      const peak = peaks.get(meter.dataset.cpMeter!);
      meter.style.setProperty('--cp-level', meterShare(peak).toFixed(3));
    });
    this.element.querySelectorAll<HTMLElement>('[data-cp-level]').forEach((level) => {
      const peak = peaks.get(level.dataset.cpLevel!);
      const text = peak === undefined ? 'NO LEVEL' : peak <= -119 ? 'SILENT' : `${peak.toFixed(1)} dBFS PEAK`;
      if (level.textContent !== text) level.textContent = text;
    });
  }
}
