/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LAB TEST BENCH ▸ LAB MANAGER: the bench's host (user, 2026-12-24: "there needs to be a lab manager bucket", "a module
 * for USB ethernet and GPIB", "a docker manager that runs all these lab modules").
 *
 * Modules: DOCKER (each instrument's container: a lamp, START and STOP; DISCOVER), USB (Universal Serial Bus),
 * ETHERNET, `APK STACKS`, GPIB (General Purpose Interface Bus) and REPOSITORIES (every repository the lab builds from).
 * The host is `apk-lab-manager` of the repository
 * `github.com/WardBeckSystems/APK.audio` (LAB/manager), on this computer. With no host the face says so and its keys are
 * off.
 */
import { BENCH_BUCKETS } from '../../src/app/bench-buckets';
import { discover, readInstruments } from './host';
import './lab-bench.css';

/** The host's API (Application Programming Interface): LAB/manager listens on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
const POLL_MILLISECONDS = 3000;
const REPOSITORY = 'https://github.com/WardBeckSystems/APK.audio';
const LIKE_AUDIO = 'https://github.com/LikeDotAudio';
const VISA = 'APK.plugin.instruments.VISA';
const FAMILIES = ['Counter', 'DAQ', 'Distortion', 'DMM', 'Generator', 'LCR', 'Load', 'Oscilloscope', 'Power', 'Router', 'SMU', 'Spectrum', 'TestSet', 'VNA'];
/** Every repository the lab is built from (user, 2026-12-24: "the link to all the repositories for the build"). */
const REPOSITORIES: [string, string][] = [
  ['LAB HOST · APK.audio', REPOSITORY],
  ['PLUGIN SDK', `${LIKE_AUDIO}/APK.plugin.SDK`],
  ['BENCH LIBRARY', `${LIKE_AUDIO}/APK.lib.BENCH`],
  ['VISA INSTRUMENTS', `${LIKE_AUDIO}/${VISA}`],
  ...FAMILIES.map((family): [string, string] => [family, `${LIKE_AUDIO}/${VISA}.${family}`]),
];

interface Lab { docker: { available: boolean; error: string }; modules: { id: string; state: string }[] }
interface Usb { devices: { port: string; vendor: string; product: string; maker: string; name: string; instrument: boolean }[] }
interface Ethernet { ports: { name: string; state: string; address: string; megabits: string }[] }
interface Stacks { stacks: { id: string; state: string; error: string | null }[] }
interface Gpib { driver: boolean; boards: { board: string }[] }

const escapeText = (value: string): string => value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
const key = (words: string, attributes: string, title: string): string =>
  `<button type="button" class="wbs-key bench-key" ${attributes} title="${escapeText(title)}" disabled>${escapeText(words)}</button>`;
const moduleHtml = (units: number, name: string, body: string): string =>
  `<section class="wbs-mod ir-mod bench-mod" data-rack-units="${units}" style="--rack-units:${units}" aria-label="${escapeText(`LAB MANAGER ${name}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>BENCH</span></div>${body}<div class="wbs-mod-does">${escapeText(name)}</div></section>`;
/** A list of the host's: each row its words, lit when `lit`. */
const listHtml = (rows: { words: string; lit: boolean }[], none: string): string =>
  rows.length ? rows.map((row) => `<li class="${row.lit ? 'lit' : ''}"><i></i>${escapeText(row.words)}</li>`).join('') : `<li class="bench-none">${escapeText(none)}</li>`;

function html(): string {
  const instruments = BENCH_BUCKETS.filter((bucket) => bucket.id !== 'manager').map((bucket) => `<div class="bench-container" data-lab="${bucket.id}">
      <i></i><span class="bench-label">${escapeText(bucket.name)}</span><output>—</output>
      ${key('START', 'data-lab-verb="start"', `START the ${bucket.name} container`)}${key('STOP', 'data-lab-verb="stop"', `STOP the ${bucket.name} container`)}</div>`).join('');
  return `<div class="wbs-bay ir-bay bench-bay">${moduleHtml(4, 'DOCKER', `<div class="bench-host" role="status">LOOKING FOR THE LAB HOST</div><div class="bench-containers">${instruments}</div>
      <div class="bench-all" data-lab="all">${key('START ALL', 'data-lab-verb="start"', 'START every instrument\'s container')}${key('STOP ALL', 'data-lab-verb="stop"', 'STOP every instrument\'s container')}</div>
      <div class="bench-all">${key('DISCOVER INSTRUMENTS', 'data-lab-discover', 'discover instruments now; a pass also runs every hour')}<output class="bench-label" data-lab-scan></output></div>
      <a class="bench-label bench-get" href="${REPOSITORY}" target="_blank" rel="noopener">GET THE HOST · DOWNLOAD AT YOUR OWN RISK</a>`)}
    ${moduleHtml(1, 'USB', '<ul class="bench-list" data-lab-list="usb"></ul>')}
    ${moduleHtml(1, 'ETHERNET', '<ul class="bench-list" data-lab-list="ethernet"></ul>')}
    ${moduleHtml(2, 'APK STACKS', '<div class="bench-list bench-stacks" data-lab-stacks></div>')}
    ${moduleHtml(1, 'GPIB', '<ul class="bench-list" data-lab-list="gpib"></ul>')}
    ${moduleHtml(1, 'REPOSITORIES', `<ul class="bench-list bench-repositories">${REPOSITORIES.map(([name, address]) => `<li><a href="${address}" target="_blank" rel="noopener">${escapeText(name)}</a></li>`).join('')}</ul>`)}</div>`;
}

/** Draws the manager on `stage` and reads the host while the stage shows. */
export function mount(stage: HTMLElement): void {
  stage.innerHTML = html();
  const status = stage.querySelector<HTMLElement>('.bench-host')!;
  const list = (name: string, rows: { words: string; lit: boolean }[], none: string): void => {
    stage.querySelector(`[data-lab-list="${name}"]`)!.innerHTML = listHtml(rows, none);
  };
  const read = async <Answer>(path: string): Promise<Answer> => (await fetch(`${HOST}${path}`, { cache: 'no-store' })).json() as Promise<Answer>;

  const scan = stage.querySelector<HTMLOutputElement>('[data-lab-scan]')!, discoverKey = stage.querySelector<HTMLButtonElement>('[data-lab-discover]')!;
  discoverKey.addEventListener('click', () => void discover().then(() => { scan.textContent = 'ASKED'; }));
  const poll = async (): Promise<void> => {
    try {
      const instruments = await readInstruments();
      discoverKey.disabled = !instruments.broker;
      const found = new Set(instruments.modules.flatMap((one) => one.devices.filter((device) => device.connected).map((device) => device.device)));
      scan.textContent = instruments.broker ? `${instruments.scan === 'scanning' ? 'SEARCHING' : 'IDLE'} · ${found.size} CONNECTED` : 'BROKER OFF';
    } catch { discoverKey.disabled = true; scan.textContent = ''; }
    try {
      const [lab, usb, ethernet, gpib, repository] = await Promise.all([read<Lab>(''), read<Usb>('/usb'), read<Ethernet>('/ethernet'), read<Gpib>('/gpib'), read<Stacks>('/stacks')]);
      status.textContent = lab.docker.available ? 'LAB HOST · DOCKER READY' : 'LAB HOST · NO DOCKER';
      status.title = lab.docker.error;
      for (const instrument of lab.modules) {
        const row = stage.querySelector<HTMLElement>(`[data-lab="${instrument.id}"]`);
        if (!row) continue;
        row.classList.toggle('lit', instrument.state === 'running');
        row.querySelector('output')!.textContent = instrument.state.toUpperCase();
      }
      stage.querySelector('[data-lab-stacks]')!.innerHTML = repository.stacks.map((stack) => `<div class="bench-stack${stack.state === 'running' ? ' lit' : ''}" data-lab="${escapeText(stack.id)}" data-lab-kind="stacks" title="${escapeText(stack.error ?? `${stack.id}: ${stack.state}`)}">
          <i></i><span>${escapeText(stack.id.replace(/^(PLUGIN|DATATYPE|PROCESSOR|MANAGER)\./, ''))}${stack.state === 'failed' ? ' · FAILED' : ''}</span>
          ${key('▶', 'data-lab-verb="start"', `START ${stack.id}`)}${key('■', 'data-lab-verb="stop"', `STOP ${stack.id}`)}</div>`).join('');
      stage.querySelectorAll<HTMLButtonElement>('[data-lab-verb]').forEach((button) => { button.disabled = !lab.docker.available; });
      list('usb', usb.devices.map((device) => ({ words: `${[device.maker, device.name].filter(Boolean).join(' ') || `${device.vendor}:${device.product}`}${device.instrument ? ' · INSTRUMENT' : ''}`, lit: device.instrument })), 'NOTHING ON USB');
      list('ethernet', ethernet.ports.map((port) => ({ words: `${port.name} · ${port.state.toUpperCase()} · ${port.address}`, lit: port.state === 'up' })), 'NO ETHERNET PORT');
      list('gpib', gpib.boards.map((board) => ({ words: board.board.toUpperCase(), lit: true })), gpib.driver ? 'NO GPIB BOARD' : 'NO GPIB DRIVER (linux-gpib)');
    } catch {
      status.textContent = 'NO LAB HOST ON THIS COMPUTER';
      stage.querySelectorAll<HTMLButtonElement>('[data-lab-verb]').forEach((button) => { button.disabled = true; });
      for (const name of ['usb', 'ethernet', 'gpib']) list(name, [], 'NO LAB HOST');
      stage.querySelector('[data-lab-stacks]')!.textContent = 'NO LAB HOST';
    }
  };

  stage.addEventListener('click', (clickEvent) => {
    const button = (clickEvent.target as Element).closest<HTMLButtonElement>('[data-lab-verb]');
    const row = button?.closest<HTMLElement>('[data-lab]'), id = row?.dataset.lab;
    if (!button || !row || !id) return;
    void fetch(`${HOST}/${row.dataset.labKind ?? 'modules'}/${encodeURIComponent(id)}/${button.dataset.labVerb}`, { method: 'POST', headers: { 'X-Lab-Manager': '1' } }).then(poll, poll);
  });
  const shown = (): boolean => stage.offsetParent !== null && !document.hidden;
  void poll();
  window.setInterval(() => { if (shown()) void poll(); }, POLL_MILLISECONDS);
}
