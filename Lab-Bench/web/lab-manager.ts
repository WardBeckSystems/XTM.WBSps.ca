/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * LAB TEST BENCH ▸ LAB MANAGER: the bench's host (user, 2026-12-24: "there needs to be a lab manager bucket", "a module
 * for USB ethernet and GPIB", "a docker manager that runs all these lab modules").
 *
 * Modules: HOST (its state and installer), INSTRUMENTS, USB (Universal Serial Bus), ETHERNET, STACKS and
 * GPIB (General Purpose Interface Bus). The host is `test-equipment-host` of the repository
 * github.com/WardBeckSystems/Testing-and-Measurement-Equipment (LAB/manager), on this computer. With no host the face says so and its keys are
 * off.
 */
import { takeDevices, deviceName, lampOf, slotOf, type BenchDevice } from '../../src/app/bench-devices';
import './lab-bench.css';
import { escapeMarkup } from '../../src/core/escape-markup';

/** The host's API (Application Programming Interface): LAB/manager listens on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
const POLL_MILLISECONDS = 3000;
const REPOSITORY = 'https://github.com/WardBeckSystems/Testing-and-Measurement-Equipment';
/** A link of the face that opens in its own tab. */
const link = (address: string, words: string): string => `<a class="bench-label bench-get" href="${address}" target="_blank" rel="noopener">${words}</a>`;

interface Lab { docker: { available: boolean; error: string } }
interface Usb { devices: { port: string; vendor: string; product: string; maker: string; name: string; instrument: boolean }[] }
interface Ethernet { ports: { name: string; state: string; address: string; megabits: string }[] }
/** `cannot`: why the host does not start a stack that is `held`. */
interface Stacks { stacks: { id: string; state: string; error: string | null; cannot?: string[] }[] }
interface Gpib { driver: boolean; boards: { board: string }[] }
interface Instruments { scanning: boolean; scanned: boolean; instruments: BenchDevice[] }

const key = (words: string, attributes: string, title: string): string =>
  `<button type="button" class="wbs-key bench-key" ${attributes} title="${escapeMarkup(title)}" disabled>${escapeMarkup(words)}</button>`;
const moduleHtml = (units: number, name: string, body: string): string =>
  `<section class="wbs-mod ir-mod bench-mod" data-rack-units="${units}" style="--rack-units:${units}" aria-label="${escapeMarkup(`LAB MANAGER ${name}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>BENCH</span></div>${body}<div class="wbs-mod-does">${escapeMarkup(name)}</div></section>`;
/** A list of the host's: each row its words, lit when `lit`. */
const listHtml = (rows: { words: string; lit: boolean }[], none: string): string =>
  rows.length ? rows.map((row) => `<li class="${row.lit ? 'lit' : ''}"><i></i>${escapeMarkup(row.words)}</li>`).join('') : `<li class="bench-none">${escapeMarkup(none)}</li>`;

function html(): string {
  return `<div class="wbs-bay ir-bay bench-bay">${moduleHtml(2, 'HOST', `<div class="bench-host" role="status">LOOKING FOR THE LAB HOST</div>
      <div class="bench-links">${link(`${REPOSITORY}/archive/refs/heads/main.zip`, 'DOWNLOAD THE INSTALLER')}${link(`${REPOSITORY}#install`, 'INSTALL')}${link(`${REPOSITORY}#update`, 'UPDATE')}</div>
      <div class="bench-label bench-risk">TESTING AND MEASUREMENT EQUIPMENT · DOWNLOAD AT YOUR OWN RISK</div>`)}
    ${moduleHtml(3, 'INSTRUMENTS', `<ul class="bench-list" data-lab-list="instruments"></ul><div class="bench-all" data-lab="instruments">${key('SCAN', 'data-lab-verb="scan"', 'SCAN the network, the GPIB gateway and USB for instruments')}</div>
      <form class="bench-ask bench-address"><input name="address" maxlength="256" autocomplete="off" spellcheck="false" placeholder="10.0.0.5:5025 OR gpib:0:22" aria-label="The address of an instrument that SCAN does not find" /><button type="submit" class="wbs-key bench-key" title="ADD the instrument at this address">ADD</button></form>
      <div class="bench-said" role="status" data-lab-said="instruments"></div>`)}
    ${moduleHtml(2, 'USB', '<ul class="bench-list" data-lab-list="usb"></ul>')}
    ${moduleHtml(1, 'ETHERNET', '<ul class="bench-list" data-lab-list="ethernet"></ul>')}
    ${moduleHtml(2, 'STACKS', '<div class="bench-list bench-stacks" data-lab-stacks></div><div class="bench-said" role="status" data-lab-said="stacks"></div>')}
    ${moduleHtml(1, 'GPIB', `<ul class="bench-list" data-lab-list="gpib"></ul>${link(`${REPOSITORY}#gpib-driver`, 'GET THE DRIVER')}${link(`${REPOSITORY}#update`, 'UPDATE THE DRIVER')}`)}</div>`;
}

/** Says why a stack is held, in the words of the host. */
const heldBecause = (stack: Stacks['stacks'][number]): string => [stack.cannot ?? [], stack.error ?? []].flat().filter(Boolean).join(' · ') || 'THE HOST GIVES NO REASON';
/** A stack: its lamp, name, START and STOP. One that is held says why and has no START (issue 97). */
function stackHtml(stack: Stacks['stacks'][number]): string {
  const held = stack.state === 'held', id = escapeMarkup(stack.id);
  const mark = held ? ' · HELD' : stack.state === 'failed' ? ' · FAILED' : '';
  return `<div class="bench-stack${stack.state === 'running' ? ' lit' : ''}${held ? ' held' : ''}" data-lab="${id}" data-lab-kind="stacks" title="${escapeMarkup(stack.error ?? `${stack.id}: ${stack.state}`)}">
          <i></i><span>${escapeMarkup(stack.id.replace(/^(PLUGIN|DATATYPE|PROCESSOR|MANAGER)\./, ''))}${mark}${held ? `<small class="bench-why">${escapeMarkup(heldBecause(stack))}</small>` : ''}</span>
          ${key('▶', `data-lab-verb="start"${held ? ' data-lab-held' : ''}`, held ? `HELD: ${heldBecause(stack)}` : `START ${stack.id}`)}${key('■', 'data-lab-verb="stop"', `STOP ${stack.id}`)}</div>`;
}
/** An instrument: the way to its bucket, why it did not answer, and FORGET for one that a person added. */
const instrumentHtml = (device: BenchDevice): string => `<li class="bench-${lampOf(device)}"><i></i><span><button type="button" class="bench-open" data-open-slot="${slotOf(device.id)}" title="OPEN the bucket of this instrument">${escapeMarkup(deviceName(device))} ▸</button>${
  device.error ? `<small class="bench-why">${escapeMarkup(device.error)}</small>` : ''}</span>${
  device.manual ? `<button type="button" class="wbs-key bench-key bench-forget" data-lab-forget="${escapeMarkup(device.id)}" title="FORGET this address">FORGET</button>` : ''}</li>`;

/** Draws the manager on `stage` and reads the host while the stage shows. */
export function mount(stage: HTMLElement): void {
  stage.innerHTML = html();
  const status = stage.querySelector<HTMLElement>('.bench-host')!;
  const list = (name: string, rows: { words: string; lit: boolean }[], none: string): void => {
    stage.querySelector(`[data-lab-list="${name}"]`)!.innerHTML = listHtml(rows, none);
  };
  const read = async <Answer>(path: string): Promise<Answer> => (await fetch(`${HOST}${path}`, { cache: 'no-store' })).json() as Promise<Answer>;

  /** The host's instruments: listed here, and a bucket for each (bench-devices.ts). A host never scanned scans now. */
  const readInstruments = async (): Promise<void> => {
    const answered = await read<Partial<Instruments>>('/instruments');
    const scanButton = stage.querySelector<HTMLButtonElement>('[data-lab-verb="scan"]')!;
    if (!answered.instruments) { list('instruments', [], 'UPDATE THE HOST TO FIND INSTRUMENTS'); scanButton.disabled = true; return; }
    scanButton.disabled = !!answered.scanning;
    if (!answered.scanned && !answered.scanning) void scan();
    if (answered.scanned) takeDevices(answered.instruments);
    // each row is the way to its bucket; drawn again only on a change, so a click is not lost to the next reading
    const rows = answered.instruments.map(instrumentHtml).join('')
      || `<li class="bench-none">${answered.scanning || !answered.scanned ? 'SCANNING…' : 'NO INSTRUMENT FOUND'}</li>`;
    const instrumentList = stage.querySelector<HTMLElement>('[data-lab-list="instruments"]')!;
    if (instrumentList.dataset.drawn !== rows) { instrumentList.innerHTML = rows; instrumentList.dataset.drawn = rows; }
  };
  const scan = (): Promise<Response> => fetch(`${HOST}/instruments/scan`, { method: 'POST', headers: { 'X-Lab-Manager': '1' } });
  /** Writes what the host said to the last press in the module of `name`. */
  const say = (name: 'instruments' | 'stacks', words: string): void => { stage.querySelector(`[data-lab-said="${name}"]`)!.textContent = words; };
  /** Sends a request, says in the module of `name` why it did not run, and reads the host again. Gives true when it ran. */
  const send = async (name: 'instruments' | 'stacks', path: string, body?: string): Promise<boolean> => {
    let refused = '';
    say(name, '');
    try {
      const response = await fetch(`${HOST}/${path}`, { method: 'POST', headers: { 'X-Lab-Manager': '1' }, body });
      if (!response.ok) refused = ((await response.json().catch(() => ({}))) as { error?: string }).error || (response.status === 404 ? 'UPDATE THE HOST' : `THE HOST ANSWERED ${response.status}`);
    } catch { refused = 'NO LAB HOST ON THIS COMPUTER'; }
    if (refused) say(name, `NOT DONE: ${refused}`);
    await poll();
    return !refused;
  };

  const poll = async (): Promise<void> => {
    try {
      const [lab, usb, ethernet, gpib, repository] = await Promise.all([read<Lab>(''), read<Usb>('/usb'), read<Ethernet>('/ethernet'), read<Gpib>('/gpib'), read<Stacks>('/stacks')]);
      status.textContent = lab.docker.available ? 'LAB HOST · DOCKER READY' : 'LAB HOST · NO DOCKER';
      status.title = lab.docker.error;
      stage.querySelector('[data-lab-stacks]')!.innerHTML = repository.stacks.map(stackHtml).join('');
      stage.querySelectorAll<HTMLButtonElement>('[data-lab-verb]:not([data-lab-verb="scan"], [data-lab-held])').forEach((button) => { button.disabled = !lab.docker.available; });
      list('usb', usb.devices.map((device) => ({ words: `${[device.maker, device.name].filter(Boolean).join(' ') || `${device.vendor}:${device.product}`}${device.instrument ? ' · INSTRUMENT' : ''}`, lit: device.instrument })), 'NOTHING ON USB');
      list('ethernet', ethernet.ports.map((port) => ({ words: `${port.name} · ${port.state.toUpperCase()} · ${port.address}`, lit: port.state === 'up' })), 'NO ETHERNET PORT');
      await readInstruments();
      list('gpib', gpib.boards.map((board) => ({ words: board.board.toUpperCase(), lit: true })), gpib.driver ? 'NO GPIB BOARD' : 'NO GPIB DRIVER (linux-gpib)');
    } catch {
      status.textContent = 'NO LAB HOST ON THIS COMPUTER';
      stage.querySelectorAll<HTMLButtonElement>('[data-lab-verb]').forEach((button) => { button.disabled = true; });
      for (const name of ['usb', 'ethernet', 'gpib']) list(name, [], 'NO LAB HOST');
      stage.querySelector('[data-lab-stacks]')!.textContent = 'NO LAB HOST';
      list('instruments', [], 'NO LAB HOST');
      delete stage.querySelector<HTMLElement>('[data-lab-list="instruments"]')!.dataset.drawn;
    }
  };

  stage.addEventListener('click', (clickEvent) => {
    const open = (clickEvent.target as Element).closest<HTMLElement>('[data-open-slot]');
    if (open) { document.getElementById(`btnViewbenchdevice${open.dataset.openSlot}`)?.click(); return; }
    const forget = (clickEvent.target as Element).closest<HTMLElement>('[data-lab-forget]')?.dataset.labForget;
    if (forget) { void send('instruments', `instruments/${encodeURIComponent(forget)}/forget`); return; }
    const button = (clickEvent.target as Element).closest<HTMLButtonElement>('[data-lab-verb]');
    const row = button?.closest<HTMLElement>('[data-lab]'), id = row?.dataset.lab;
    if (!button || !row || !id) return;
    if (button.dataset.labVerb === 'scan') { button.disabled = true; void scan().then(poll, poll); return; }
    void send('stacks', `${row.dataset.labKind}/${encodeURIComponent(id)}/${button.dataset.labVerb}`);
  });
  stage.querySelector('.bench-address')!.addEventListener('submit', (submitEvent) => {
    submitEvent.preventDefault();
    const field = stage.querySelector<HTMLInputElement>('.bench-address input')!, address = field.value.trim();
    // the field keeps an address that the host refused, to be put right
    if (address) void send('instruments', 'instruments/address', address).then((done) => { if (done && field.value.trim() === address) field.value = ''; });
  });
  const shown = (): boolean => stage.offsetParent !== null && !document.hidden;
  void poll();
  window.setInterval(() => { if (shown()) void poll(); }, POLL_MILLISECONDS);
}
