/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What the CLIENTS number of the sound server is: the card that a click on the model number M8467 opens.
 *
 * Why: the user asked for it ("the client limit is 36/256 but why, it should be explaining that this needs 36 because
 * of… and there are XXX users connected, when clicked on the M8467 number").
 * - The data is the TAP's GET /api/sound?clients=1: who holds each client, where the limit comes from and the pages
 *   connected. The card says nothing that the answer does not hold.
 * - A TAP without `client_list` in its answer is older: the card says so, and gives the count only. No TAP: it says so.
 * - The look is that of the NO SOUND prompt (pg-fix, src/app/no-sound.ts).
 * - Its code loads on the first click (settings-modules.ts), so it adds nothing to the launch.
 *
 * Used by: src/app/settings-modules.ts (the M8467 module). Checked by tools/check-sound-clients.mjs.
 */
import { PAGE_ID } from '../core/page-id';
import { tapBase } from '../core/tap-base';
import type { SoundStatus } from '../core/sound-status';

/** One group of equal clients of the sound server (Ward-Beck Audio Tap, apps/diagnostics/src/sound_clients.rs). */
export interface ClientGroup {
  owner: 'this_tap' | 'left_over' | 'other_tap' | 'other_program' | 'unknown';
  program: string;
  task: 'records' | 'plays' | 'watches' | '';
  device: string;
  part: string;
  test: boolean;
  count: number;
}

/** One page that is connected to the TAP (host/src/pages.rs). */
export interface ConnectedPage {
  origin: string;
  headless: boolean;
  'open_s': number;
  streams: Record<string, number>;
}

/** The answer of GET /api/sound?clients=1. */
export interface SoundClients extends SoundStatus {
  client_list?: {
    total: number;
    groups: ClientGroup[];
    limit_source: 'user' | 'system' | 'default';
    default_limit: number;
    near_at: number;
    cleanup: string;
  } | null;
  pages?: ConnectedPage[];
}

/** Escapes text for HTML (HyperText Markup Language). Why: program and device names go into innerHTML. */
const escapeText = (value: unknown): string => String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The title of each owner, in the order of the card. */
const OWNERS: [ClientGroup['owner'], string, string][] = [
  ['this_tap', 'This Tap', 'Each meter, input, output and watcher of the Tap is a program of its own, and each program is one client.'],
  ['left_over', 'Left over', 'Started by a Tap that has stopped or restarted. Nothing reads them, and each holds its client until it is stopped.'],
  ['other_tap', 'Other Taps', 'Another Audio Tap runs on this machine.'],
  ['other_program', 'Other programs', 'Not part of the Tap: each program on this machine that plays, records or watches sound takes clients of its own.'],
  ['unknown', 'Unknown', 'The Tap cannot read which process holds these.'],
];

/** Gives what one group of clients is for, from its program, task and device only. */
export function groupWords(group: ClientGroup): string {
  if (group.owner === 'unknown') return 'a client with no readable program';
  if (group.owner === 'other_program') return group.program;
  const task = group.task === 'records' ? `records${group.device ? ` from ${group.device}` : ' sound'}`
    : group.task === 'plays' ? `plays${group.device ? ` into ${group.device}` : ' sound'}`
    : group.task === 'watches' ? 'waits for the sound server to report a change (a plug, a new stream), so nothing has to poll'
    : 'sends a command to the sound server';
  return `${group.program} ${task}${group.part ? ` (part ${group.part})` : ''}${group.test ? ' (of a test copy)' : ''}`;
}

/** Gives a duration in words, for example two hours and five minutes. */
function duration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** Gives the count with its noun, for example "1 page" or "3 pages". */
const counted = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Gives one heading and its lines. */
const block = (title: string, note: string, lines: string[]): string =>
  `<div class="pg-fix-opt sc-block"><div class="pg-fix-opt-head"><b>${escapeText(title)}</b></div>${note ? `<p class="pg-fix-how">${escapeText(note)}</p>` : ''}${lines.length ? `<ul class="sc-list">${lines.map((line) => `<li>${line}</li>`).join('')}</ul>` : ''}</div>`;

/** Gives the pages connected to the TAP. */
function pagesBlock(pages: ConnectedPage[] | undefined): string {
  if (!pages) return block('Connected now', 'This Tap does not say which pages are connected.', []);
  return block(`${counted(pages.length, 'page')} connected to the Tap now`,
    'A page is a browser tab (or a script that runs one). It is not a client of the sound server: the Tap\'s programs are.',
    pages.map((page) => {
      const streams = Object.entries(page.streams ?? {}).map(([kind, count]) => `${count} ${kind}`).join(', ');
      return escapeText(`${page.origin}${page.headless ? ' (headless)' : ''}: for ${duration(page.open_s)}, ${streams ? `live streams: ${streams}` : 'no live stream'}`);
    }));
}

/**
 * Gives the title and the body of the card for an answer of GET /api/sound?clients=1. 'none': no TAP answers. 'old':
 * the TAP has no GET /api/sound.
 *
 * Why: one pure function holds the words; openSoundClients draws them and tools/check-sound-clients.mjs checks them.
 */
export function soundClientsContent(answer: SoundClients | 'none' | 'old'): { title: string; body: string } {
  const paragraph = (text: string) => `<p class="pg-fix-why">${escapeText(text)}</p>`;
  if (answer === 'none') return { title: 'No Audio Tap', body: paragraph('No Audio Tap answers, so there are no clients to show.') };
  if (answer === 'old') return { title: 'Older Audio Tap', body: paragraph('This Tap does not report its sound server. A newer Audio Tap is needed.') };
  const list = answer.client_list;
  const maximum = answer.max_clients;
  const used = list?.total ?? answer.clients;
  const title = used == null || !maximum ? 'Sound server clients' : `${used} of ${maximum} sound server clients in use`;
  const what = paragraph('A client is one program\'s open connection to the sound server (on Linux, PipeWire\'s PulseAudio service, pipewire-pulse).');
  if (!list) {
    return { title, body: what + paragraph(answer.connected
      ? 'This Tap gives the count only: not who holds the clients, and not who is connected. A newer Audio Tap is needed for that.'
      : 'The Tap has no connection to the sound server now, so there is no list of clients.') };
  }
  const groupsOf = (owner: ClientGroup['owner']) => list.groups.filter((group) => group.owner === owner);
  const sumOf = (owner: ClientGroup['owner']) => groupsOf(owner).reduce((total, group) => total + group.count, 0);
  const sum = OWNERS.filter(([owner]) => sumOf(owner)).map(([owner, name]) => `${sumOf(owner)} ${name[0].toLowerCase()}${name.slice(1)}`).join(' + ');
  const blocks = OWNERS.filter(([owner]) => sumOf(owner)).map(([owner, name, note]) =>
    block(`${name}: ${sumOf(owner)}`, note, groupsOf(owner).map((group) => `<b>${group.count} ×</b> ${escapeText(groupWords(group))}`)));
  const cleanup = list.cleanup
    ? `<div class="pg-fix-opt"><div class="pg-fix-opt-head"><b>Free the left over clients</b><span>stops those programs only</span></div><div class="pg-fix-cmd"><code>${escapeText(list.cleanup)}</code><button type="button" data-sc-copy>Copy</button></div></div>` : '';
  const source = list.limit_source === 'user' ? 'set in your own copy of pipewire-pulse.conf (~/.config/pipewire)'
    : list.limit_source === 'system' ? 'set in /etc/pipewire/pipewire-pulse.conf'
    : 'the default of pipewire-pulse: no configuration file that the Tap reads sets another';
  const limit = block(`The limit: ${maximum}`,
    `It is max-clients of pipewire-pulse, ${source}. The default is ${list.default_limit}. With all of them taken, the server refuses the next program, and the Tap's meters, inputs and outputs go silent. NEAR LIMIT lights from ${list.near_at} clients (85 %): it is ${answer.near_limit ? 'lit' : 'not lit'} now.`, []);
  return { title, body: what + (sum ? paragraph(`${used} = ${sum}.`) : '') + blocks.join('') + cleanup + limit + pagesBlock(answer.pages) };
}

/** Reads GET /api/sound?clients=1. */
async function read(): Promise<SoundClients | 'none' | 'old'> {
  try {
    const response = await fetch(`${tapBase()}/api/sound?clients=1&page=${PAGE_ID}`, { cache: 'no-store' });
    if (!response.ok) return response.status === 404 ? 'old' : 'none';
    const answer = await response.json();
    return answer && typeof answer.ok === 'boolean' ? answer as SoundClients : 'old';
  } catch {
    return 'none';
  }
}

/** The open card, or null. */
let shut: (() => void) | null = null;

/** Opens the card, and reads the TAP. Why: the click on M8467. Escape, CLOSE or a click beside the card closes it. */
export async function openSoundClients(): Promise<void> {
  shut?.();
  const before = document.activeElement as HTMLElement | null;
  const backdrop = document.createElement('div');
  backdrop.className = 'pg-fix-backdrop sc-backdrop';
  backdrop.innerHTML = `<div class="pg-fix sc-card" role="dialog" aria-modal="true" aria-labelledby="scTitle">
      <div class="pg-fix-kicker">M8467 · Audio Tap · sound server</div>
      <h3 id="scTitle">Reading the Tap…</h3>
      <div class="sc-body"></div>
      <div class="pg-fix-actions"><button type="button" data-sc-again>Read again</button><button type="button" data-sc-close>Close</button></div>
    </div>`;
  const draw = async (): Promise<void> => {
    const content = soundClientsContent(await read());
    backdrop.querySelector('#scTitle')!.textContent = content.title;
    backdrop.querySelector('.sc-body')!.innerHTML = content.body;
  };
  const onKey = (keyEvent: KeyboardEvent): void => {
    if (keyEvent.key !== 'Escape') return;
    keyEvent.stopPropagation();
    close();
  };
  const close = (): void => {
    backdrop.remove();
    removeEventListener('keydown', onKey, true);
    shut = null;
    before?.focus?.({ preventScroll: true });
  };
  shut = close;
  addEventListener('keydown', onKey, true);
  backdrop.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as HTMLElement;
    const copy = target.closest<HTMLElement>('[data-sc-copy]');
    if (copy) {
      void navigator.clipboard?.writeText(copy.previousElementSibling?.textContent ?? '').then(() => { copy.textContent = 'Copied'; });
    } else if (target.closest('[data-sc-again]')) {
      void draw();
    } else if (target === backdrop || target.closest('[data-sc-close]')) {
      close();
    }
  });
  document.body.append(backdrop);
  backdrop.querySelector<HTMLElement>('[data-sc-close]')!.focus();
  await draw();
}
